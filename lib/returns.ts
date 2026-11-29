import type { SupabaseClient } from "@supabase/supabase-js";

export interface ValidateReturnInput {
  orderId: string;
  userId: string;
  type: unknown;
  orderItemId?: string | null;
  productName?: string | null;
  originalSize?: string | null;
  requestedSize?: string | null;
  reason: unknown;
}

export type ValidateReturnResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

/**
 * Shared server-side eligibility validation for return/exchange requests.
 * Called both before charging the ₹59 Razorpay fee and when recording the return.
 */
export async function validateReturnEligibility(
  adminDb: SupabaseClient,
  input: ValidateReturnInput
): Promise<ValidateReturnResult> {
  const { orderId, userId, type, orderItemId, productName, originalSize, requestedSize, reason } =
    input;

  if (type !== "return" && type !== "exchange") {
    return { ok: false, status: 400, error: "Invalid type. Must be 'return' or 'exchange'." };
  }

  if (!reason || typeof reason !== "string" || !reason.trim()) {
    return { ok: false, status: 400, error: "A valid reason is required." };
  }

  if (type === "exchange") {
    if (!requestedSize || typeof requestedSize !== "string" || !requestedSize.trim()) {
      return { ok: false, status: 400, error: "Please select your replacement size for exchange." };
    }
    if (originalSize && originalSize.trim().toLowerCase() === requestedSize.trim().toLowerCase()) {
      return { ok: false, status: 400, error: "Replacement size must be different from your current size." };
    }

    let productId: string | null = null;
    if (orderItemId) {
      const { data: item } = await (adminDb.from("order_items") as any)
        .select("id, variant_id, product_name")
        .eq("id", orderItemId)
        .single();

      if (item?.variant_id) {
        const { data: v } = await (adminDb.from("product_variants") as any)
          .select("product_id")
          .eq("id", item.variant_id)
          .single();
        productId = v?.product_id || null;
      }
      if (!productId && item?.product_name) {
        const { data: p } = await (adminDb.from("products") as any)
          .select("id")
          .ilike("name", item.product_name)
          .single();
        productId = p?.id || null;
      }
    } else if (productName) {
      const { data: p } = await (adminDb.from("products") as any)
        .select("id")
        .ilike("name", productName)
        .single();
      productId = p?.id || null;
    }

    if (productId) {
      const { data: targetVariant } = await (adminDb.from("product_variants") as any)
        .select("id, size, stock")
        .eq("product_id", productId)
        .ilike("size", requestedSize.trim())
        .single();

      if (targetVariant && targetVariant.stock <= 0) {
        return {
          ok: false,
          status: 400,
          error: `Size ${requestedSize.trim().toUpperCase()} is currently out of stock. Please choose another size or request a return.`,
        };
      }
    }
  }

  const { data: order, error: orderErr } = await (adminDb.from("orders") as any)
    .select("id, user_id, status, updated_at")
    .eq("id", orderId)
    .single();

  if (orderErr || !order) {
    return { ok: false, status: 404, error: "Order not found." };
  }
  if (order.user_id !== userId) {
    return { ok: false, status: 403, error: "Unauthorized access to this order." };
  }
  if (order.status !== "delivered") {
    return {
      ok: false,
      status: 400,
      error: "Returns and exchanges can only be requested once the order has been delivered.",
    };
  }

  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const deliveryTs = order.updated_at ? new Date(order.updated_at).getTime() : NaN;
  if (!isNaN(deliveryTs) && Date.now() - deliveryTs > ONE_DAY_MS) {
    return {
      ok: false,
      status: 400,
      error:
        "The exchange and return window for this order has expired. Return or exchange requests must be submitted within 24 hours of delivery.",
    };
  }

  const { data: existingActive } = await (adminDb.from("order_returns") as any)
    .select("id, status, type")
    .eq("order_id", orderId)
    .in("status", ["requested", "approved", "picked_up"]);

  if (existingActive && existingActive.length > 0) {
    return {
      ok: false,
      status: 400,
      error: `An active ${existingActive[0].type} request (status: ${existingActive[0].status}) already exists for this order.`,
    };
  }

  return { ok: true };
}
