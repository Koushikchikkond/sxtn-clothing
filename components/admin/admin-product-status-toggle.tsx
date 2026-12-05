"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ProductCatalogStatus } from "@/lib/product-status";

interface AdminProductStatusToggleProps {
  productId: string;
  initialStatus: ProductCatalogStatus;
}

export function AdminProductStatusToggle({
  productId,
  initialStatus,
}: AdminProductStatusToggleProps) {
  const router = useRouter();
  const [status, setStatus] = useState<ProductCatalogStatus>(initialStatus);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleChange(nextStatus: ProductCatalogStatus) {
    if (nextStatus === status || loading) return;
    setLoading(true);
    setNotice(null);

    try {
      const res = await fetch(`/api/admin/products/${productId}/catalog-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update product status");
      }

      setStatus(nextStatus);
      if (data.notifiedCount > 0) {
        setNotice(`Notified ${data.notifiedCount} subscriber${data.notifiedCount > 1 ? "s" : ""}`);
      }
      router.refresh();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }

  const borderColor =
    status === "live" ? "#16a34a" : status === "upcoming" ? "#d97706" : "#dc2626";
  const textColor =
    status === "live" ? "#15803d" : status === "upcoming" ? "#b45309" : "#b91c1c";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <select
        value={status}
        disabled={loading}
        onChange={(e) => handleChange(e.target.value as ProductCatalogStatus)}
        aria-label="Product catalog status"
        style={{
          fontSize: "0.7rem",
          fontWeight: 800,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          padding: "4px 8px",
          border: `1.5px solid ${borderColor}`,
          color: textColor,
          background: "#fff",
          cursor: loading ? "wait" : "pointer",
        }}
      >
        <option value="live">Live Product</option>
        <option value="upcoming">Upcoming</option>
        <option value="draft">Draft (Hidden)</option>
      </select>
      {notice && (
        <span style={{ fontSize: "0.65rem", color: "#15803d", fontWeight: 700 }}>
          {notice}
        </span>
      )}
    </div>
  );
}
