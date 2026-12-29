import { Resend } from "resend";
import {
  getOrderConfirmationHtml,
  getOrderStatusUpdateHtml,
  getPaymentFailedHtml,
  getReturnStatusUpdateHtml,
  getProductLiveNotificationHtml,
  getCustomAdminMailHtml,
  getOwnerNewOrderHtml,
  EmailOrderItem,
  EmailAddress,
} from "./templates";

export const OWNER_ORDER_ALERT_EMAIL =
  process.env.OWNER_ORDER_ALERT_EMAIL?.trim() || "prajwalkagiyavar@gmail.com";

export type EmailSenderType =
  | "care"
  | "orders"
  | "shipping"
  | "support"
  | "billing"
  | "updates"
  | "hello"
  | "default";

export function getSenderEmail(type: EmailSenderType = "default"): string {
  const base =
    process.env.RESEND_FROM_EMAIL?.trim().replace(/^["']|["']$/g, "") ||
    "6XTN <orders@6xtn.in>";

  // Extract domain from base, e.g. "6xtn.in"
  const domainMatch = base.match(/@([a-zA-Z0-9.-]+)/);
  const domain = domainMatch ? domainMatch[1] : "6xtn.in";

  if (type === "care") {
    const custom = process.env.RESEND_FROM_CARE?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Care <care@${domain}>`;
  }

  if (type === "orders") {
    const custom = process.env.RESEND_FROM_ORDERS?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Orders <orders@${domain}>`;
  }

  if (type === "shipping") {
    const custom = process.env.RESEND_FROM_SHIPPING?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Shipping <shipping@${domain}>`;
  }

  if (type === "support") {
    const custom = process.env.RESEND_FROM_SUPPORT?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Support <support@${domain}>`;
  }

  if (type === "billing") {
    const custom = process.env.RESEND_FROM_BILLING?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Billing <billing@${domain}>`;
  }

  if (type === "updates") {
    const custom = process.env.RESEND_FROM_UPDATES?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Updates <updates@${domain}>`;
  }

  if (type === "hello") {
    const custom = process.env.RESEND_FROM_HELLO?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN <hello@${domain}>`;
  }

  return base;
}

export function getFromEmail(): string {
  return getSenderEmail("default");
}

export const DEFAULT_FROM_EMAIL = getFromEmail();

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      "[Resend] RESEND_API_KEY is not defined in environment variables. Email will be skipped."
    );
    return null;
  }
  return new Resend(apiKey);
}

/**
 * Send Order Confirmation & Payment Receipt Email
 */
export async function sendOrderConfirmationEmail(params: {
  to: string;
  orderId: string;
  total: number;
  subtotal: number;
  shippingFee: number;
  packagingFee?: number;
  items: EmailOrderItem[];
  address: EmailAddress;
  paymentId?: string;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getOrderConfirmationHtml(params);
    const shortId = params.orderId.slice(0, 8).toUpperCase();
    const sender = getSenderEmail("orders");

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: `Order #${shortId} Confirmed — 6XTN`,
      html,
    });

    if (error) {
      console.error("[Resend] Failed to send order confirmation email:", error);
      return { success: false, error: error.message };
    }

    console.log(`[Resend] Order confirmation email sent to ${params.to} from ${sender} (ID: ${data?.id})`);
    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending confirmation email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}

/**
 * Send Order Status Update Email (Confirmed, Shipped, Delivered, Cancelled)
 */
export async function sendOrderStatusEmail(params: {
  to: string;
  orderId: string;
  status: "confirmed" | "shipped" | "delivered" | "cancelled";
  recipientName: string;
  trackingNumber?: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
  reason?: string | null;
  notes?: string | null;
  total?: number;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getOrderStatusUpdateHtml(params);
    const shortId = params.orderId.slice(0, 8).toUpperCase();

    const subjects: Record<string, string> = {
      confirmed: `Order #${shortId} Confirmed & Preparing — 6XTN`,
      shipped: `Order #${shortId} Dispatched & Out for Delivery — 6XTN`,
      delivered: `Order #${shortId} Delivered Successfully — 6XTN`,
      cancelled: `Order #${shortId} Cancelled — 6XTN`,
    };

    const subject = subjects[params.status] || `Order #${shortId} Status Update — 6XTN`;

    const senderType =
      params.status === "cancelled"
        ? "support"
        : params.status === "shipped" || params.status === "delivered"
        ? "shipping"
        : "orders";

    const sender = getSenderEmail(senderType);

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject,
      html,
    });

    if (error) {
      console.error(`[Resend] Failed to send ${params.status} email:`, error);
      return { success: false, error: error.message };
    }

    console.log(`[Resend] Status email (${params.status}) sent to ${params.to} from ${sender} (ID: ${data?.id})`);
    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending status email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send status email",
    };
  }
}

/**
 * Send Payment Failed Email
 */
export async function sendPaymentFailedEmail(params: {
  to: string;
  orderId?: string;
  total?: number;
  recipientName?: string;
  retryUrl?: string;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getPaymentFailedHtml(params);
    const sender = getSenderEmail("support");

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: `Payment Incomplete — 6XTN Order`,
      html,
    });

    if (error) {
      console.error("[Resend] Failed to send payment failed email:", error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending payment failed email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send payment failed email",
    };
  }
}

/**
 * Send Return / Exchange Status & Dispatch Email
 */
export async function sendReturnStatusEmail(params: {
  to: string;
  orderId: string;
  type: "return" | "exchange";
  status: "approved" | "picked_up" | "completed" | "rejected";
  recipientName: string;
  productName: string;
  originalSize?: string | null;
  requestedSize?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  notes?: string | null;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getReturnStatusUpdateHtml(params);
    const shortId = params.orderId.slice(0, 8).toUpperCase();
    const label = params.type === "exchange" ? "Exchange" : "Return";

    const subjects: Record<string, string> = {
      approved: `Order #${shortId} ${label} Approved — 6XTN`,
      picked_up: `Order #${shortId} ${params.type === "exchange" ? "Exchange Dispatched" : "Return In Transit"} — 6XTN`,
      completed: `Order #${shortId} ${label} Completed — 6XTN`,
      rejected: `Order #${shortId} ${label} Update — 6XTN`,
    };

    const senderType =
      params.status === "rejected"
        ? "support"
        : params.status === "picked_up" || params.status === "completed"
        ? "shipping"
        : "orders";

    const sender = getSenderEmail(senderType);

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: subjects[params.status] || `Order #${shortId} ${label} Update — 6XTN`,
      html,
    });

    if (error) {
      console.error(`[Resend] Failed to send return status (${params.status}) email:`, error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending return status email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send return status email",
    };
  }
}

/**
 * Send Product Live / Back-in-Catalog Notification Email (with T-shirt image)
 */
export async function sendProductLiveNotificationEmail(params: {
  to: string;
  productName: string;
  productSlug: string;
  productImageUrl?: string | null;
  price: number;
  compareAtPrice?: number | null;
  requestedSize?: string | null;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getProductLiveNotificationHtml(params);
    const sender = getSenderEmail("updates");

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: `${params.productName} Is Now Live — 6XTN`,
      html,
    });

    if (error) {
      console.error("[Resend] Failed to send product live notification email:", error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending product live email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send product live email",
    };
  }
}

export async function sendCustomAdminEmail(params: {
  to: string;
  subject: string;
  message: string;
  senderType?: EmailSenderType;
  attachments?: Array<{ url: string; filename?: string }>;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const attachments = Array.isArray(params.attachments) ? params.attachments : [];
    const html = getCustomAdminMailHtml({
      subject: params.subject,
      message: params.message,
      attachments,
    });
    const text =
      attachments.length > 0
        ? `${params.message.trim()}\n\nAttachments:\n${attachments
            .map((a, i) => `- ${a.filename || `Image ${i + 1}`}: ${a.url}`)
            .join("\n")}\n\nTeam 6XTN`
        : `${params.message.trim()}\n\nTeam 6XTN`;

    const sender = getSenderEmail(params.senderType || "care");

    const { data, error } = await resend.emails.send({
      from: sender,
      replyTo: "6xtn.in@gmail.com",
      to: [params.to],
      subject: params.subject,
      html,
      text,
      ...(attachments.length > 0
        ? {
            attachments: attachments.map((a, i) => ({
              path: a.url,
              filename: a.filename || `attachment-${i + 1}.png`,
            })),
          }
        : {}),
    });

    if (error) {
      console.error("[Resend] Failed to send custom admin email:", error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending custom admin email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}

/**
 * Send 6-Digit Checkout Email Verification OTP
 */
export async function sendCheckoutOtpEmail(params: {
  to: string;
  otp: string;
}): Promise<{
  success: boolean;
  skipped?: boolean;
  rateLimited?: boolean;
  error?: string;
}> {
  const resend = getResendClient();
  if (!resend) {
    return { success: false, skipped: true, error: "RESEND_API_KEY missing" };
  }

  try {
    const sender = getSenderEmail("orders");
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#09090b; color:#ffffff; padding:32px 20px;">
        <div style="max-width:440px; margin:0 auto; background:#111113; border:1px solid #27272a; padding:28px;">
          <div style="font-size:12px; letter-spacing:0.25em; text-transform:uppercase; color:#a1a1aa; margin-bottom:10px;">
            6XTN CHECKOUT VERIFICATION
          </div>
          <h1 style="font-size:20px; margin:0 0 12px; font-weight:700; color:#ffffff;">
            Verify your email to complete your order
          </h1>
          <p style="font-size:14px; color:#d4d4d8; line-height:1.5; margin:0 0 22px;">
            Enter this 6-digit code in your 6XTN checkout popup. It expires in 10 minutes.
          </p>
          <div style="background:#000000; border:1px solid #3f3f46; padding:16px; text-align:center; margin-bottom:20px;">
            <span style="font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:30px; font-weight:800; letter-spacing:0.35em; color:#ffffff;">
              ${params.otp}
            </span>
          </div>
          <p style="font-size:12px; color:#71717a; margin:0;">
            If you didn't request this code on 6xtn.in, you can safely ignore this email.
          </p>
        </div>
      </div>
    `;
    const text = `Your 6XTN checkout verification code is: ${params.otp}\n\nEnter this 6-digit code in checkout to continue to payment. It expires in 10 minutes.`;

    const { error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: `Your 6XTN verification code: ${params.otp}`,
      html,
      text,
    });

    if (error) {
      const msg = String(error.message || "").toLowerCase();
      const name = String((error as { name?: string }).name || "").toLowerCase();
      const isRateLimited =
        msg.includes("quota") ||
        msg.includes("rate") ||
        msg.includes("too many") ||
        name.includes("rate_limit") ||
        name.includes("daily_quota");
      console.error("[Resend] Failed to send checkout OTP:", error);
      return {
        success: false,
        rateLimited: isRateLimited,
        error: error.message,
      };
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to send OTP email";
    const isRateLimited =
      msg.toLowerCase().includes("429") ||
      msg.toLowerCase().includes("quota") ||
      msg.toLowerCase().includes("rate");
    console.error("[Resend] Unexpected error sending checkout OTP:", err);
    return {
      success: false,
      rateLimited: isRateLimited,
      error: msg,
    };
  }
}

/**
 * Send New Confirmed Order Alert to Brand Owner ("Boss, you have a new order!")
 */
export async function sendOwnerNewOrderEmail(params: {
  orderId: string;
  total: number;
  subtotal: number;
  shippingFee: number;
  items: EmailOrderItem[];
  address: EmailAddress & { email?: string | null };
  customerEmail?: string | null;
  paymentId?: string;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const shortId = params.orderId.slice(0, 8).toUpperCase();
    const customerName = params.address?.fullName || params.address?.full_name || "Customer";
    const phone = params.address?.phone || "Not provided";
    const secondaryPhone = params.address?.secondaryPhone || params.address?.secondary_phone;
    const customerEmail = params.address?.email || params.customerEmail || "Not provided";
    const addressLine = [
      params.address?.line1,
      params.address?.line2,
      params.address?.city,
      params.address?.state,
      params.address?.pincode,
    ]
      .filter(Boolean)
      .join(", ");

    const itemsSummary = params.items
      .map(
        (it) =>
          `- ${it.name}${it.size ? ` (Size: ${it.size})` : ""}${it.color ? ` [${it.color}]` : ""} x${it.quantity} — INR ${(it.price * it.quantity).toLocaleString("en-IN")}`
      )
      .join("\n");

    const text = [
      "Boss, you have a new order!",
      "",
      `Order ID: #${shortId}`,
      `Total Paid: INR ${params.total.toLocaleString("en-IN")}`,
      params.paymentId ? `Payment ID: ${params.paymentId}` : null,
      "",
      "Customer Details:",
      `Name: ${customerName}`,
      `Phone: ${phone}${secondaryPhone ? ` / Alt: ${secondaryPhone}` : ""}`,
      `Email: ${customerEmail}`,
      addressLine ? `Address: ${addressLine}` : null,
      "",
      "Ordered Products:",
      itemsSummary,
    ]
      .filter((line) => line !== null)
      .join("\n");

    const html = getOwnerNewOrderHtml(params);
    const sender = getSenderEmail("orders");

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [OWNER_ORDER_ALERT_EMAIL],
      subject: `Boss, you have a new order! #${shortId} — INR ${params.total.toLocaleString("en-IN")}`,
      html,
      text,
    });

    if (error) {
      console.error("[Resend] Failed to send owner new order alert:", error);
      return { success: false, error: error.message };
    }

    console.log(
      `[Resend] Owner new order alert sent to ${OWNER_ORDER_ALERT_EMAIL} for #${shortId} (ID: ${data?.id})`
    );
    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending owner new order alert:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}

/**
 * Send both the Customer Confirmation Receipt and the Brand Owner Alert for a confirmed order.
 */
export async function notifyOrderConfirmed(params: {
  customerEmail?: string | null;
  orderId: string;
  total: number;
  subtotal: number;
  shippingFee: number;
  packagingFee?: number;
  items: EmailOrderItem[];
  address: EmailAddress & { email?: string | null };
  paymentId?: string;
}) {
  const tasks: Promise<unknown>[] = [];

  if (params.customerEmail) {
    tasks.push(
      sendOrderConfirmationEmail({
        to: params.customerEmail,
        orderId: params.orderId,
        total: params.total,
        subtotal: params.subtotal,
        shippingFee: params.shippingFee,
        packagingFee: params.packagingFee,
        items: params.items,
        address: params.address,
        paymentId: params.paymentId,
      }).catch((err) => {
        console.warn("[notifyOrderConfirmed] Customer email error:", err);
        return { success: false, error: String(err) };
      })
    );
  }

  tasks.push(
    sendOwnerNewOrderEmail({
      orderId: params.orderId,
      total: params.total,
      subtotal: params.subtotal,
      shippingFee: params.shippingFee,
      items: params.items,
      address: params.address,
      customerEmail: params.customerEmail,
      paymentId: params.paymentId,
    }).catch((err) => {
      console.warn("[notifyOrderConfirmed] Owner alert email error:", err);
      return { success: false, error: String(err) };
    })
  );

  return Promise.allSettled(tasks);
}

export const AVAILABLE_SENDERS = [
  { id: "care", email: "care@6xtn.in", label: "6XTN Care", desc: "Direct admin customer emails & screenshots" },
  { id: "orders", email: "orders@6xtn.in", label: "6XTN Orders", desc: "Order confirmation, payment receipts, order received" },
  { id: "shipping", email: "shipping@6xtn.in", label: "6XTN Shipping", desc: "Out for delivery, dispatched, tracking numbers, delivered" },
  { id: "support", email: "support@6xtn.in", label: "6XTN Support", desc: "Order cancellation with reasons, refund updates, failed payments" },
  { id: "billing", email: "billing@6xtn.in", label: "6XTN Billing", desc: "Invoices, payment reconciliation, tax queries" },
  { id: "updates", email: "updates@6xtn.in", label: "6XTN Updates", desc: "Product drops, restocks, brand notifications" },
  { id: "hello", email: "hello@6xtn.in", label: "6XTN Concierge", desc: "General brand touchpoint & customer queries" },
] as const;

