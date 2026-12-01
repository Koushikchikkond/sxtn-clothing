import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth-guard";
import { sendReturnStatusEmail } from "@/lib/email/resend";

export const runtime = "nodejs";

const VALID_STATUSES = ["requested", "approved", "rejected", "picked_up", "completed"];

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.isAdmin) {
      return auth.errorResponse!;
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const {
      status,
      adminNotes,
      returnAwb,
      returnCourier,
      trackingUrl,
      sendEmail = true,
    } = body;

    if (!status || !VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}` },
        { status: 400 }
      );
    }

    const adminDb = createAdminClient();

    // 1. Fetch current return request
    const { data: currentReturn, error: fetchErr } = await (adminDb.from("order_returns") as any)
      .select("*, orders(id, user_id, guest_email, shipping_address)")
      .eq("id", id)
      .single();

    if (fetchErr || !currentReturn) {
      return NextResponse.json({ error: "Return request not found." }, { status: 404 });
    }

    // Preserve any recorded ₹59 payment proof tag when admin updates notes
    const existingFeeTag = currentReturn.admin_notes?.match(/\[Fee Paid:[^\]]*\]/i)?.[0] || "";
    const cleanTrackingUrl = typeof trackingUrl === "string" ? trackingUrl.trim() : "";

    const updateData: Record<string, any> = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (typeof adminNotes === "string" || cleanTrackingUrl) {
      const baseNote =
        typeof adminNotes === "string"
          ? adminNotes.replace(/\[Fee Paid:[^\]]*\]/gi, "").replace(/Tracking URL:\s*\S+/gi, "").trim()
          : (currentReturn.admin_notes || "").replace(/\[Fee Paid:[^\]]*\]/gi, "").replace(/Tracking URL:\s*\S+/gi, "").trim();

      const parts = [
        existingFeeTag,
        baseNote,
        cleanTrackingUrl ? `Tracking URL: ${cleanTrackingUrl}` : "",
      ].filter(Boolean);

      updateData.admin_notes = parts.join("\n") || null;
    }

    if (typeof returnAwb === "string") {
      updateData.return_awb = returnAwb.trim() || null;
    }
    if (typeof returnCourier === "string") {
      updateData.return_courier = returnCourier.trim() || null;
    }

    // 3. Update return record
    const { data: updatedReturn, error: updateErr } = await (adminDb.from("order_returns") as any)
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (updateErr) {
      console.error("[POST /api/admin/returns/[id]/status] Update error:", updateErr);
      return NextResponse.json(
        { error: "Failed to update return request status." },
        { status: 500 }
      );
    }

    // 4. Send customer status / dispatch email if transitioning to a notifiable status
    let emailSent = false;
    const order = currentReturn.orders;
    const customerEmail = order?.guest_email || order?.shipping_address?.email;
    const recipientName =
      order?.shipping_address?.full_name ||
      order?.shipping_address?.fullName ||
      "Customer";

    if (
      sendEmail &&
      customerEmail &&
      ["approved", "picked_up", "completed", "rejected"].includes(status)
    ) {
      const emailRes = await sendReturnStatusEmail({
        to: customerEmail,
        orderId: currentReturn.order_id,
        type: currentReturn.type === "exchange" ? "exchange" : "return",
        status: status as "approved" | "picked_up" | "completed" | "rejected",
        recipientName,
        productName: currentReturn.product_name,
        originalSize: currentReturn.original_size,
        requestedSize: currentReturn.requested_size,
        courierName: updatedReturn.return_courier,
        trackingNumber: updatedReturn.return_awb,
        trackingUrl: cleanTrackingUrl || null,
        notes: updatedReturn.admin_notes,
      });
      emailSent = !!emailRes?.success;
    }

    return NextResponse.json({
      success: true,
      emailSent,
      message: `Return request marked as ${status}.`,
      returnRequest: updatedReturn,
    });
  } catch (err: unknown) {
    console.error("[POST /api/admin/returns/[id]/status] Unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

