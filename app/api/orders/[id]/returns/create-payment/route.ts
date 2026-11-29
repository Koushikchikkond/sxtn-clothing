import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRazorpayOrder } from "@/lib/razorpay";
import { RETURN_EXCHANGE_FEE } from "@/lib/pricing";
import { validateReturnEligibility } from "@/lib/returns";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const {
      type,
      orderItemId,
      productName,
      originalSize,
      requestedSize,
      reason,
    } = body;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please log in to submit a request." },
        { status: 401 }
      );
    }

    const adminDb = createAdminClient();
    const check = await validateReturnEligibility(adminDb, {
      orderId: id,
      userId: user.id,
      type,
      orderItemId,
      productName,
      originalSize,
      requestedSize,
      reason,
    });

    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const amountInPaise = RETURN_EXCHANGE_FEE * 100;
    const rzpOrder = await createRazorpayOrder({
      amount: amountInPaise,
      currency: "INR",
      receipt: `ret_${id.slice(0, 8)}_${Date.now().toString(36)}`,
      notes: {
        kind: "return_exchange_fee",
        order_id: id,
        user_id: user.id,
        return_type: String(type),
      },
    });

    return NextResponse.json({
      order_id: rzpOrder.order_id,
      orderId: rzpOrder.orderId,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      key_id: rzpOrder.key_id,
      keyId: rzpOrder.keyId,
      fee: RETURN_EXCHANGE_FEE,
    });
  } catch (err: unknown) {
    console.error("[POST /api/orders/[id]/returns/create-payment] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to initialize payment." },
      { status: 500 }
    );
  }
}
