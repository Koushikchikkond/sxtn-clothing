import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateOrderPricing } from "@/lib/pricing";
import { isUpcomingProduct } from "@/lib/product-status";

export interface CreateOrderParams {
  amount: number; // in paise (e.g. 50000 = ₹500.00). Minimum 100 paise
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderResponse {
  order_id: string;
  orderId: string;
  amount: number;
  currency: string;
  receipt?: string;
  key_id: string;
  keyId: string;
}

export interface VerifyPaymentParams {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

function clean(val: string | undefined): string {
  if (!val) return "";
  return val.trim().replace(/^["']|["']$/g, "").replace(/[\r\n]/g, "");
}

/**
 * Returns server-side Razorpay credentials securely.
 * KEY_SECRET is NEVER returned to client side.
 */
export function getRazorpayCredentials() {
  const keyId = clean(
    process.env.RAZORPAY_KEY_ID ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  );
  const keySecret = clean(process.env.RAZORPAY_KEY_SECRET);

  if (!keyId || !keySecret) {
    const missing: string[] = [];
    if (!keyId) missing.push("RAZORPAY_KEY_ID (or NEXT_PUBLIC_RAZORPAY_KEY_ID)");
    if (!keySecret) missing.push("RAZORPAY_KEY_SECRET");
    throw new Error(
      `Razorpay credentials missing in environment variables: ${missing.join(" and ")}. Please configure them in Vercel Settings -> Environment Variables.`
    );
  }

  return { keyId, keySecret };
}

/**
 * Creates a Razorpay order via the Razorpay REST API.
 * Amount must be in paise (minimum 100 paise = ₹1.00).
 */
export async function createRazorpayOrder({
  amount,
  currency = "INR",
  receipt,
  notes,
}: CreateOrderParams): Promise<RazorpayOrderResponse> {
  const { keyId, keySecret } = getRazorpayCredentials();

  // Validate minimum order amount (Razorpay requires minimum 100 paise = ₹1.00)
  if (!amount || amount < 100) {
    throw new Error("Invalid order amount. Minimum amount is 100 paise (₹1.00).");
  }

  const credentials = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${credentials}`,
    },
    body: JSON.stringify({
      amount: Math.round(amount),
      currency: currency.toUpperCase(),
      receipt: receipt || `rcpt_${Date.now()}`,
      notes: notes || {},
    }),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    console.error("[Razorpay API] Order creation error:", {
      status: response.status,
      keyIdPreview: `${keyId.substring(0, 8)}... (len: ${keyId.length})`,
      secretLength: keySecret.length,
      errorBody,
    });
    const errorMsg =
      errorBody?.error?.description ||
      `Razorpay order creation failed with status ${response.status}`;
    throw new Error(errorMsg);
  }

  const data = await response.json();

  return {
    order_id: data.id,
    orderId: data.id,
    amount: data.amount,
    currency: data.currency,
    receipt: data.receipt,
    key_id: keyId,
    keyId: keyId,
  };
}

/**
 * Verifies Razorpay payment signature using HMAC-SHA256 with timing-safe comparison.
 * Algorithm: HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
 */
export function verifyRazorpaySignature({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
}: VerifyPaymentParams): boolean {
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false;
  }

  const { keySecret } = getRazorpayCredentials();

  const generatedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  try {
    const sigA = Buffer.from(generatedSignature, "utf8");
    const sigB = Buffer.from(razorpay_signature, "utf8");

    if (sigA.length !== sigB.length) {
      return false;
    }

    return crypto.timingSafeEqual(sigA, sigB);
  } catch {
    return false;
  }
}

/**
 * Server-side anti-tampering validation:
 * Recalculates genuine cart totals from the database to prevent Developer Mode price tampering.
 */
export async function calculateVerifiedCartTotal(
  items: Array<{ variantId: string; quantity: number }>
): Promise<{
  subtotal: number;
  shippingFee: number;
  packagingFee: number;
  total: number;
  items: Array<{
    variantId: string;
    name: string;
    size: string;
    color: string | null;
    price: number;
    quantity: number;
  }>;
}> {
  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new Error("No cart items provided for order verification.");
  }

  const supabase = createAdminClient();
  const variantIds = items.map((i) => i.variantId).filter(Boolean);

  const { data: variants, error } = await supabase
    .from("product_variants")
    .select(`
      id,
      size,
      color,
      stock,
      price_override,
      products (
        id,
        name,
        price,
        is_active,
        tags
      )
    `)
    .in("id", variantIds);

  if (error || !variants || variants.length === 0) {
    console.error("[Anti-Tampering] Variant lookup failed in database:", error);
    throw new Error("Unable to verify product items in database. Please try again.");
  }

  type VariantRow = {
    id: string;
    size: string;
    color: string | null;
    stock: number;
    price_override: number | null;
    products: {
      id: string;
      name: string;
      price: number;
      is_active: boolean;
      tags: string[] | null;
    } | null;
  };

  const variantMap = new Map<string, VariantRow>();
  for (const v of variants as unknown as VariantRow[]) {
    variantMap.set(v.id, v);
  }

  // ── Stock validation: check every item BEFORE accepting the order ──
  const stockErrors: string[] = [];
  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const variant = variantMap.get(item.variantId);
    if (!variant) continue; // handled below as not-found
    if (variant.stock < qty) {
      const label = `${variant.products?.name ?? "Item"} (${variant.size})`;
      stockErrors.push(
        `"${label}" has only ${variant.stock} left in stock but ${qty} were requested.`
      );
    }
  }
  if (stockErrors.length > 0) {
    throw new Error(
      `Insufficient stock:\n${stockErrors.join("\n")}\nPlease update your bag and try again.`
    );
  }

  let verifiedSubtotal = 0;
  const verifiedItems: Array<{
    variantId: string;
    name: string;
    size: string;
    color: string | null;
    price: number;
    quantity: number;
    stock: number;
  }> = [];

  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const variant = variantMap.get(item.variantId);

    if (variant && variant.products) {
      if (!variant.products.is_active) {
        throw new Error(
          `Product "${variant.products.name}" is currently unavailable or unlisted.`
        );
      }
      if (isUpcomingProduct(variant.products)) {
        throw new Error(
          `Product "${variant.products.name}" is an upcoming drop and cannot be purchased yet.`
        );
      }
      // Prioritize price_override if set on variant, otherwise product base price
      const genuinePrice = variant.price_override ?? variant.products.price;
      verifiedSubtotal += genuinePrice * qty;
      verifiedItems.push({
        variantId: variant.id,
        name: variant.products.name,
        size: variant.size,
        color: variant.color,
        price: genuinePrice,
        quantity: qty,
        stock: variant.stock,
      });
    } else {
      throw new Error(`Product variant "${item.variantId}" is invalid or no longer available.`);
    }
  }

  // Calculate authoritative shipping (free >= ₹2000), packaging (₹9), and total
  const pricing = calculateOrderPricing(verifiedSubtotal);

  return {
    subtotal: pricing.subtotal,
    shippingFee: pricing.shippingFee,
    packagingFee: pricing.packagingFee,
    total: pricing.total,
    items: verifiedItems,
  };
}

export interface RazorpayRefundResponse {
  id: string;
  entity: "refund";
  amount: number;
  currency: string;
  payment_id: string;
  status: string;
  receipt?: string;
  notes?: Record<string, string>;
  created_at: number;
}

/**
 * Initiates an automatic refund for a payment via the Razorpay API.
 */
export async function createRazorpayRefund(params: {
  paymentId: string;
  amount?: number; // in paise (optional, defaults to full amount)
  notes?: Record<string, string>;
  receipt?: string;
}): Promise<RazorpayRefundResponse> {
  const { keyId, keySecret } = getRazorpayCredentials();

  if (!params.paymentId) {
    throw new Error("Missing required paymentId for refund.");
  }

  const credentials = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const payload: Record<string, any> = {};

  if (params.amount && params.amount > 0) {
    payload.amount = Math.round(params.amount);
  }
  if (params.notes) {
    payload.notes = params.notes;
  }
  if (params.receipt) {
    payload.receipt = params.receipt;
  }

  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${params.paymentId}/refund`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify(payload),
    }
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    console.error("[Razorpay API] Refund creation error:", {
      status: response.status,
      paymentId: params.paymentId,
      errorBody,
    });
    const errorMsg =
      errorBody?.error?.description ||
      `Razorpay refund failed with status ${response.status}`;
    throw new Error(errorMsg);
  }

  const data = await response.json();
  return data;
}

/**
 * Full server-side verification for return/exchange fee payments:
 * checks HMAC signature, fetches payment & order from Razorpay API, auto-captures if authorized,
 * and binds amount, currency, order ID, and user ID.
 */
export async function verifyReturnFeePayment(params: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  expectedOrderId: string;
  expectedUserId: string;
  expectedAmountPaise: number;
}): Promise<void> {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    expectedOrderId,
    expectedUserId,
    expectedAmountPaise,
  } = params;

  if (
    !verifyRazorpaySignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    })
  ) {
    throw new Error("Invalid payment signature. Payment could not be verified.");
  }

  const { keyId, keySecret } = getRazorpayCredentials();
  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

  const [paymentRes, orderRes] = await Promise.all([
    fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, {
      headers: { Authorization: authHeader },
    }),
    fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpay_order_id)}`, {
      headers: { Authorization: authHeader },
    }),
  ]);

  if (!paymentRes.ok || !orderRes.ok) {
    throw new Error("Could not verify payment status with Razorpay. Please try again.");
  }

  const payment = await paymentRes.json();
  const rzpOrder = await orderRes.json();

  if (payment.order_id !== razorpay_order_id) {
    throw new Error("Payment does not match the Razorpay order.");
  }
  if (
    payment.currency !== "INR" ||
    rzpOrder.currency !== "INR" ||
    Number(payment.amount) !== expectedAmountPaise ||
    Number(rzpOrder.amount) !== expectedAmountPaise
  ) {
    throw new Error(`Invalid payment amount. Expected ₹${expectedAmountPaise / 100}.`);
  }
  if (
    rzpOrder.notes?.kind !== "return_exchange_fee" ||
    rzpOrder.notes?.order_id !== expectedOrderId ||
    rzpOrder.notes?.user_id !== expectedUserId
  ) {
    throw new Error("Payment order metadata does not match this return request.");
  }

  if (payment.status === "authorized") {
    const captureRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}/capture`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify({ amount: expectedAmountPaise, currency: "INR" }),
      }
    );
    if (!captureRes.ok) {
      throw new Error("Payment was authorized but could not be captured. Please contact support.");
    }
  } else if (payment.status !== "captured") {
    throw new Error(`Payment not completed (status: ${payment.status}).`);
  }
}

