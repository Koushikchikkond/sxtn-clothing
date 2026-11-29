import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyReturnFeePayment } from "@/lib/razorpay";
import { RETURN_EXCHANGE_FEE } from "@/lib/pricing";
import { validateReturnEligibility } from "@/lib/returns";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminDb = createAdminClient();

    // Verify order ownership or admin
    const { data: order } = await (adminDb.from("orders") as any)
      .select("id, user_id")
      .eq("id", id)
      .single();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.user_id !== user.id) {
      // Check if user is admin
      const { data: profile } = await (adminDb.from("profiles") as any)
        .select("role")
        .eq("id", user.id)
        .single();

      if (profile?.role !== "admin") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const { data: returns, error: fetchErr } = await (adminDb.from("order_returns") as any)
      .select("*")
      .eq("order_id", id)
      .order("created_at", { ascending: false });

    if (fetchErr) {
      console.error("[GET /api/orders/[id]/returns] fetch error:", fetchErr);
      return NextResponse.json({ error: "Failed to fetch returns" }, { status: 500 });
    }

    return NextResponse.json({ returns: returns || [] });
  } catch (err: unknown) {
    console.error("[GET /api/orders/[id]/returns] unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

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
      customerNotes,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in to submit a request." }, { status: 401 });
    }

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string"
    ) {
      return NextResponse.json(
        { error: `Payment of ₹${RETURN_EXCHANGE_FEE} is required to submit a return or exchange request.` },
        { status: 400 }
      );
    }

    const adminDb = createAdminClient();

    // Idempotency / replay guard before eligibility check so network retries succeed cleanly
    const { data: usedPayment } = await (adminDb.from("order_returns") as any)
      .select("*")
      .ilike("admin_notes", `%${razorpay_payment_id}%`)
      .maybeSingle();

    if (usedPayment) {
      if (usedPayment.order_id === id && usedPayment.user_id === user.id) {
        return NextResponse.json({
          success: true,
          message: `Your ${usedPayment.type} request has been submitted successfully.`,
          returnRequest: usedPayment,
        });
      }
      return NextResponse.json(
        { error: "This payment has already been used for another return request." },
        { status: 409 }
      );
    }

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

    try {
      await verifyReturnFeePayment({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        expectedOrderId: id,
        expectedUserId: user.id,
        expectedAmountPaise: RETURN_EXCHANGE_FEE * 100,
      });
    } catch (payErr: unknown) {
      return NextResponse.json(
        { error: payErr instanceof Error ? payErr.message : "Payment verification failed." },
        { status: 400 }
      );
    }

    const paymentAuditNote = `[Fee Paid: ₹${RETURN_EXCHANGE_FEE} | Payment: ${razorpay_payment_id} | RzpOrder: ${razorpay_order_id}]`;

    // Insert into order_returns
    const { data: createdReturn, error: insertErr } = await (adminDb.from("order_returns") as any)
      .insert({
        order_id: id,
        order_item_id: orderItemId || null,
        user_id: user.id,
        type,
        status: "requested",
        product_name: productName || "Apparel Item",
        original_size: originalSize || null,
        requested_size: type === "exchange" ? requestedSize : null,
        reason: String(reason).trim(),
        customer_notes: customerNotes?.trim() || null,
        admin_notes: paymentAuditNote,
      })
      .select()
      .single();

    if (insertErr) {
      console.error("[POST /api/orders/[id]/returns] Insert error:", insertErr);
      return NextResponse.json({ error: "Failed to record return request in database." }, { status: 500 });
    }

    return NextResponse.json(
      {
        success: true,
        message: `Your ${type} request has been submitted successfully. Our team will review and update you shortly.`,
        returnRequest: createdReturn,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("[POST /api/orders/[id]/returns] unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

