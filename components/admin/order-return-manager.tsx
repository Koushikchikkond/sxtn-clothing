"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  RotateCcw,
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
  Truck,
  Clock,
  Loader2,
  Package,
  Save,
} from "lucide-react";
import type { OrderReturn } from "@/types/database.types";

interface OrderReturnManagerProps {
  orderId: string;
  initialReturns: OrderReturn[];
  customerEmail?: string | null;
}

const STATUS_BADGE_STYLE: Record<
  OrderReturn["status"],
  { bg: string; text: string; border: string; label: string }
> = {
  requested: { bg: "#fef3c7", text: "#92400e", border: "#f59e0b", label: "Requested" },
  approved:  { bg: "#ede9fe", text: "#5b21b6", border: "#8b5cf6", label: "Approved (Pickup Pending)" },
  picked_up: { bg: "#e0f2fe", text: "#0369a1", border: "#0284c7", label: "Picked Up (In Transit)" },
  completed: { bg: "#d1fae5", text: "#065f46", border: "#10b981", label: "Completed" },
  rejected:  { bg: "#fee2e2", text: "#991b1b", border: "#ef4444", label: "Rejected" },
};

export function OrderReturnManager({ orderId, initialReturns, customerEmail }: OrderReturnManagerProps) {
  const router = useRouter();
  const [returns, setReturns] = useState<OrderReturn[]>(initialReturns);
  const [activeReturnId, setActiveReturnId] = useState<string>(initialReturns[0]?.id || "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const activeReturn = returns.find((r) => r.id === activeReturnId) || returns[0];

  const extractFeeTag = (raw?: string | null) => raw?.match(/\[Fee Paid:[^\]]*\]/i)?.[0] || "";
  const extractTrackingUrl = (raw?: string | null) => raw?.match(/Tracking URL:\s*(\S+)/i)?.[1] || "";
  const stripMetaNotes = (raw?: string | null) =>
    (raw || "")
      .replace(/\[Fee Paid:[^\]]*\]/gi, "")
      .replace(/Tracking URL:\s*\S+/gi, "")
      .trim();

  // Form states for the currently selected return
  const [status, setStatus] = useState<OrderReturn["status"]>(activeReturn?.status || "requested");
  const [returnAwb, setReturnAwb] = useState<string>(activeReturn?.return_awb || "");
  const [returnCourier, setReturnCourier] = useState<string>(activeReturn?.return_courier || "Delhivery");
  const [adminNotes, setAdminNotes] = useState<string>(stripMetaNotes(activeReturn?.admin_notes));

  // Manual Dispatch modal state (mirrors OrderStatusManager)
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [dispatchCourier, setDispatchCourier] = useState<string>(activeReturn?.return_courier || "Delhivery");
  const [dispatchAwb, setDispatchAwb] = useState<string>(activeReturn?.return_awb || "");
  const [dispatchTrackingUrl, setDispatchTrackingUrl] = useState<string>(extractTrackingUrl(activeReturn?.admin_notes));
  const [dispatchNotes, setDispatchNotes] = useState<string>("");

  if (!activeReturn) return null;

  const feeTag = extractFeeTag(activeReturn.admin_notes);

  async function handleUpdateStatus(
    newStatus?: OrderReturn["status"],
    opts?: {
      courier?: string;
      awb?: string;
      trackingUrl?: string;
      notes?: string;
      sendEmail?: boolean;
    }
  ) {
    setLoading(true);
    setMessage(null);

    const targetStatus = newStatus || status;
    const courierVal = (opts?.courier ?? returnCourier).trim();
    const awbVal = (opts?.awb ?? returnAwb).trim();
    const notesVal = (opts?.notes ?? adminNotes).trim();
    const shouldSendEmail = opts?.sendEmail ?? Boolean(newStatus);

    try {
      const res = await fetch(`/api/admin/returns/${activeReturn.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: targetStatus,
          returnAwb: awbVal || undefined,
          returnCourier: courierVal || undefined,
          trackingUrl: opts?.trackingUrl?.trim() || undefined,
          adminNotes: notesVal,
          sendEmail: shouldSendEmail,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update return request.");
      }

      setStatus(targetStatus);
      setReturnCourier(courierVal);
      setReturnAwb(awbVal);
      if (opts?.notes !== undefined) setAdminNotes(notesVal);
      setShowDispatchModal(false);
      setReturns((prev) =>
        prev.map((r) => (r.id === activeReturn.id ? { ...r, ...data.returnRequest } : r))
      );

      const emailSuffix = data.emailSent
        ? ` Email sent to ${customerEmail || "customer"}.`
        : "";
      setMessage({ text: `Request marked as ${targetStatus}.${emailSuffix}`, type: "success" });
      router.refresh();
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : "Error updating return status",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  const badge = STATUS_BADGE_STYLE[activeReturn.status] || STATUS_BADGE_STYLE.requested;

  return (
    <div
      style={{
        background: "#fff",
        border: "2px solid #000",
        borderRadius: "4px",
        marginBottom: "1.5rem",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "#000",
          color: "#fff",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {activeReturn.type === "exchange" ? (
            <ArrowLeftRight style={{ width: "16px", height: "16px", color: "#facc15" }} />
          ) : (
            <RotateCcw style={{ width: "16px", height: "16px", color: "#60a5fa" }} />
          )}
          <span style={{ fontSize: "0.75rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase" }}>
            Customer {activeReturn.type === "exchange" ? "Exchange (Size Swap)" : "Return (Refund)"} Request
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {feeTag && (
            <span
              style={{
                fontSize: "0.65rem",
                fontWeight: 700,
                padding: "3px 8px",
                backgroundColor: "#064e3b",
                color: "#6ee7b7",
                border: "1px solid #10b981",
                fontFamily: "monospace",
              }}
              title={feeTag}
            >
              ₹59 Fee Paid
            </span>
          )}
          <span
            style={{
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              padding: "3px 10px",
              backgroundColor: badge.bg,
              color: badge.text,
              border: `1px solid ${badge.border}`,
            }}
          >
            {activeReturn.type === "exchange" && activeReturn.status === "picked_up"
              ? "Dispatched (In Transit)"
              : badge.label}
          </span>
        </div>
      </div>

      <div style={{ padding: "16px" }}>
        {customerEmail && (
          <p style={{ fontSize: "0.75rem", color: "#666", margin: "0 0 12px 0" }}>
            Notification Email: <strong style={{ color: "#000" }}>{customerEmail}</strong>
          </p>
        )}
        {/* Request Overview Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "14px",
            background: "#f9f9f9",
            border: "1px solid #e5e5e5",
            padding: "14px",
            marginBottom: "16px",
          }}
        >
          <div>
            <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "#888", textTransform: "uppercase", display: "block", letterSpacing: "0.08em" }}>
              Product / Item
            </span>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#000" }}>
              {activeReturn.product_name}
            </span>
          </div>

          <div>
            <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "#888", textTransform: "uppercase", display: "block", letterSpacing: "0.08em" }}>
              Original Size
            </span>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, fontFamily: "monospace", color: "#000" }}>
              {activeReturn.original_size || "—"}
            </span>
          </div>

          {activeReturn.type === "exchange" && (
            <div>
              <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "#888", textTransform: "uppercase", display: "block", letterSpacing: "0.08em" }}>
                Replacement Size Requested
              </span>
              <span
                style={{
                  fontSize: "0.9rem",
                  fontWeight: 900,
                  fontFamily: "monospace",
                  color: "#d97706",
                  background: "#fef3c7",
                  padding: "2px 8px",
                  borderRadius: "2px",
                }}
              >
                {activeReturn.requested_size || "—"}
              </span>
            </div>
          )}

          <div>
            <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "#888", textTransform: "uppercase", display: "block", letterSpacing: "0.08em" }}>
              Customer Reason
            </span>
            <span style={{ fontSize: "0.82rem", color: "#222", fontWeight: 600 }}>
              {activeReturn.reason}
            </span>
          </div>

          <div>
            <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "#888", textTransform: "uppercase", display: "block", letterSpacing: "0.08em" }}>
              Requested On
            </span>
            <span style={{ fontSize: "0.8rem", color: "#555" }}>
              {new Date(activeReturn.created_at).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {activeReturn.customer_notes && (
          <div
            style={{
              padding: "10px 14px",
              background: "#fff",
              border: "1px solid #e5e5e5",
              marginBottom: "16px",
              fontSize: "0.8rem",
              color: "#444",
            }}
          >
            <strong style={{ color: "#000", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: "4px" }}>
              Customer Remarks:
            </strong>
            {activeReturn.customer_notes}
          </div>
        )}

        {/* Quick Action Buttons */}
        <div style={{ marginBottom: "16px" }}>
          <label
            style={{
              fontSize: "0.7rem",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "#000",
              display: "block",
              marginBottom: "8px",
            }}
          >
            Action / Status Transition:
          </label>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleUpdateStatus("approved")}
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                padding: "8px 14px",
                background: "#7c3aed",
                color: "#fff",
                border: "none",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.6 : 1,
              }}
            >
              ✓ Confirm / Approve &amp; Email
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setDispatchCourier(returnCourier || "Delhivery");
                setDispatchAwb(returnAwb);
                setDispatchTrackingUrl(extractTrackingUrl(activeReturn.admin_notes));
                setDispatchNotes(adminNotes);
                setShowDispatchModal(true);
              }}
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                padding: "8px 14px",
                background: "#0284c7",
                color: "#fff",
                border: "none",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.6 : 1,
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <Truck style={{ width: "13px", height: "13px" }} />
              Manual Dispatch
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleUpdateStatus("completed")}
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                padding: "8px 14px",
                background: "#059669",
                color: "#fff",
                border: "none",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.6 : 1,
              }}
            >
              ✓ Mark Completed &amp; Email
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleUpdateStatus("rejected")}
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                padding: "8px 14px",
                background: "#dc2626",
                color: "#fff",
                border: "none",
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.6 : 1,
                marginLeft: "auto",
              }}
            >
              ✕ Reject &amp; Email
            </button>
          </div>
        </div>

        {/* Reverse Logistics & Admin Notes Fields */}
        <div
          style={{
            borderTop: "1px solid #eee",
            paddingTop: "14px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "12px",
          }}
        >
          <div>
            <label style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", color: "#666", display: "block", marginBottom: "4px" }}>
              Courier Name (Exchange / Reverse)
            </label>
            <input
              type="text"
              value={returnCourier}
              onChange={(e) => setReturnCourier(e.target.value)}
              placeholder="e.g. Delhivery, Bluedart, Shiprocket"
              style={{
                width: "100%",
                padding: "7px 10px",
                border: "1px solid #ccc",
                fontSize: "0.8rem",
                borderRadius: "3px",
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", color: "#666", display: "block", marginBottom: "4px" }}>
              AWB / Tracking Number
            </label>
            <input
              type="text"
              value={returnAwb}
              onChange={(e) => setReturnAwb(e.target.value)}
              placeholder="e.g. 14209384723"
              style={{
                width: "100%",
                padding: "7px 10px",
                border: "1px solid #ccc",
                fontSize: "0.8rem",
                fontFamily: "monospace",
                borderRadius: "3px",
              }}
            />
          </div>

          <div style={{ gridColumn: "1 / -1" }}>
            <label style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", color: "#666", display: "block", marginBottom: "4px" }}>
              Admin Notes / Instructions (Visible to Customer)
            </label>
            <textarea
              rows={2}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="e.g. Request approved. Reverse pickup scheduled for tomorrow. Please keep packet ready with brand tags intact."
              style={{
                width: "100%",
                padding: "7px 10px",
                border: "1px solid #ccc",
                fontSize: "0.8rem",
                borderRadius: "3px",
              }}
            />
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px", gap: "10px", alignItems: "center" }}>
          {message && (
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: 600,
                color: message.type === "success" ? "#059669" : "#dc2626",
              }}
            >
              {message.text}
            </span>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => handleUpdateStatus(undefined, { sendEmail: false })}
            style={{
              fontSize: "0.72rem",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              padding: "7px 16px",
              background: "#000",
              color: "#fff",
              border: "none",
              cursor: loading ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            {loading ? <Loader2 style={{ width: "12px", height: "12px", animation: "spin 1s linear infinite" }} /> : <Save style={{ width: "12px", height: "12px" }} />}
            Save Tracking &amp; Notes
          </button>
        </div>
      </div>

      {/* ── Manual Dispatch Modal (Return / Exchange) ───────────────────────── */}
      {showDispatchModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "1rem",
          }}
        >
          <div style={{ background: "#fff", borderRadius: "6px", maxWidth: "440px", width: "100%", padding: "20px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)" }}>
            <h4 style={{ fontSize: "1rem", fontWeight: 800, textTransform: "uppercase", margin: "0 0 8px 0", color: "#000" }}>
              Manual Dispatch ({activeReturn.type === "exchange" ? "Exchange" : "Return"})
            </h4>
            <p style={{ fontSize: "0.75rem", color: "#666", margin: "0 0 16px 0", lineHeight: 1.5 }}>
              Enter courier &amp; AWB details to update Supabase and email tracking info to{" "}
              <strong>{customerEmail || "the customer"}</strong> from <code>shipping@6xtn.in</code>.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", color: "#555", marginBottom: "4px" }}>
                  Courier Service Name
                </label>
                <input
                  value={dispatchCourier}
                  onChange={(e) => setDispatchCourier(e.target.value)}
                  placeholder="e.g. Delhivery, Bluedart, DTDC"
                  style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", border: "1px solid #ccc", borderRadius: "4px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", color: "#555", marginBottom: "4px" }}>
                  Tracking / AWB Number
                </label>
                <input
                  value={dispatchAwb}
                  onChange={(e) => setDispatchAwb(e.target.value)}
                  placeholder="e.g. 14238741829"
                  style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", border: "1px solid #ccc", borderRadius: "4px", boxSizing: "border-box", fontFamily: "monospace" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", color: "#555", marginBottom: "4px" }}>
                  Tracking Link URL (Optional)
                </label>
                <input
                  value={dispatchTrackingUrl}
                  onChange={(e) => setDispatchTrackingUrl(e.target.value)}
                  placeholder="https://track.courier.com/..."
                  style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", border: "1px solid #ccc", borderRadius: "4px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", color: "#555", marginBottom: "4px" }}>
                  Note to Customer (Optional)
                </label>
                <textarea
                  rows={2}
                  value={dispatchNotes}
                  onChange={(e) => setDispatchNotes(e.target.value)}
                  placeholder="e.g. Replacement Size L dispatched via Delhivery."
                  style={{ width: "100%", padding: "8px 10px", fontSize: "0.85rem", border: "1px solid #ccc", borderRadius: "4px", boxSizing: "border-box" }}
                />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setShowDispatchModal(false)}
                style={{ padding: "8px 14px", fontSize: "0.75rem", border: "1px solid #ccc", background: "#fff", color: "#555", borderRadius: "4px", cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading || !dispatchAwb.trim()}
                onClick={() =>
                  handleUpdateStatus("picked_up", {
                    courier: dispatchCourier.trim() || "Courier",
                    awb: dispatchAwb.trim(),
                    trackingUrl: dispatchTrackingUrl.trim(),
                    notes: dispatchNotes.trim(),
                    sendEmail: true,
                  })
                }
                style={{ padding: "8px 16px", fontSize: "0.75rem", fontWeight: 700, background: "#0284c7", color: "#fff", border: "none", borderRadius: "4px", cursor: loading || !dispatchAwb.trim() ? "not-allowed" : "pointer", opacity: loading || !dispatchAwb.trim() ? 0.6 : 1 }}
              >
                {loading ? "Sending..." : "Dispatch & Send Email"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

