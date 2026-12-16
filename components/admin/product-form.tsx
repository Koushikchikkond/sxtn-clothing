"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ImageUpload } from "./image-upload";
import { createClient } from "@/lib/supabase/client";
import {
  applyFitNoteTag,
  applySizeFinderTag,
  applyUpcomingTag,
  getProductCatalogStatus,
  getProductFitNote,
  isSizeFinderEnabled,
  type ProductCatalogStatus,
  type ProductFitNoteType,
} from "@/lib/product-status";
import { getDefaultSizeBand } from "@/lib/size-recommender";
import {
  ALL_MEASURE_KEYS,
  SIZE_MEASURES,
  compareSizes,
  getActiveMeasuresFromChart,
  type SizeMeasureKey,
} from "@/lib/size-guide";

// ── Bullet Editor ─────────────────────────────────────────────
function BulletEditor({
  label,
  items,
  onChange,
  placeholder,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const trimmed = draft.trim().toUpperCase();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft("");
  };

  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i));

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  };

  return (
    <div>
      <label style={labelStyle}>{label}</label>
      {items.length > 0 && (
        <ul style={{ listStyle: "disc", paddingLeft: "20px", marginBottom: "10px", color: "#000" }}>
          {items.map((item, i) => (
            <li
              key={i}
              style={{
                fontSize: "0.9rem",
                marginBottom: "6px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: "#f5f5f5",
                padding: "4px 8px",
                border: "1px solid #e5e5e5",
              }}
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => remove(i)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#cc0000",
                  fontWeight: 700,
                  fontSize: "1.1rem",
                  marginLeft: "8px",
                  lineHeight: 1,
                }}
                aria-label="Remove item"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: "flex", gap: "8px" }}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value.toUpperCase())}
          onKeyDown={handleKey}
          placeholder={placeholder}
          style={{ ...inputStyle, flex: 1, textTransform: "uppercase" }}
        />
        <button
          type="button"
          onClick={add}
          style={{
            padding: "10px 16px",
            background: "#000",
            color: "#fff",
            border: "2px solid #000",
            fontWeight: 700,
            fontSize: "0.8rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            cursor: "pointer",
          }}
        >
          + Add
        </button>
      </div>
      <p style={{ fontSize: "0.75rem", color: "#888", marginTop: "5px" }}>
        Press Enter or click + Add to add each bullet point.
      </p>
    </div>
  );
}

// ── Shared styles ──────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: "100%",
  border: "2px solid #000",
  padding: "10px 12px",
  outline: "none",
  background: "#fff",
  color: "#000",
  fontSize: "0.95rem",
  boxSizing: "border-box",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "0.75rem",
  fontWeight: 700,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  marginBottom: "6px",
  color: "#000",
};

const sectionHeadingStyle: React.CSSProperties = {
  fontSize: "1.1rem",
  fontWeight: 900,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  borderBottom: "2px solid #000",
  paddingBottom: "8px",
  marginBottom: "16px",
  color: "#000",
};

interface VariantItem {
  id?: string;
  size: string;
  stock: number;
}

export function buildVariantSku(
  slugOrName: string,
  productId: string,
  size: string
): string {
  const baseSlug =
    (slugOrName || "ITEM")
      .slice(0, 16)
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "ITEM";
  const idTag = String(productId || "")
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 6)
    .toUpperCase();
  const cleanSize = size
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return idTag
    ? `6XTN-${baseSlug}-${idTag}-${cleanSize}`
    : `6XTN-${baseSlug}-${cleanSize}`;
}

const DEFAULT_MEASURE_VALUES: Record<string, Partial<Record<SizeMeasureKey, string>>> = {
  XS:    { length: "23", chest: "44", shoulder: "20" },
  S:     { length: "24", chest: "46", shoulder: "21" },
  M:     { length: "25", chest: "48", shoulder: "22" },
  L:     { length: "26", chest: "50", shoulder: "23" },
  XL:    { length: "27", chest: "52", shoulder: "24" },
  "2XL": { length: "28", chest: "54", shoulder: "25" },
  "3XL": { length: "29", chest: "56", shoulder: "26" },
};

interface ProductFormProps {
  initialProduct?: any;
}

// ── Main Form ──────────────────────────────────────────────────
export function ProductForm({ initialProduct }: ProductFormProps = {}) {
  const router = useRouter();
  const supabase = createClient();
  const db = supabase as any;
  const isEditMode = !!initialProduct;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [notifiedCount, setNotifiedCount] = useState(0);

  // Basic fields
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [description, setDescription] = useState(
    (initialProduct?.description ?? "").toUpperCase()
  );
  const [price, setPrice] = useState(
    initialProduct?.price != null ? String(initialProduct.price) : ""
  );
  const [compareAtPrice, setCompareAtPrice] = useState(
    initialProduct?.compare_at_price != null ? String(initialProduct.compare_at_price) : ""
  );
  const initialCatalogStatus = getProductCatalogStatus(initialProduct);
  const [catalogStatus, setCatalogStatus] = useState<ProductCatalogStatus>(initialCatalogStatus);
  const [fitNoteType, setFitNoteType] = useState<ProductFitNoteType>(() =>
    getProductFitNote(initialProduct)
  );
  const [sizeFinderEnabled, setSizeFinderEnabled] = useState<boolean>(() =>
    isSizeFinderEnabled(initialProduct)
  );
  const [fitNoteTitle, setFitNoteTitle] = useState<string>(
    initialProduct?.fit_note_title ?? ""
  );
  const [fitNoteMessage, setFitNoteMessage] = useState<string>(
    initialProduct?.fit_note_message ?? ""
  );
  const existingTags: string[] = Array.isArray(initialProduct?.tags) ? initialProduct.tags : [];

  // Images
  const initialImages = initialProduct?.product_images
    ? [...initialProduct.product_images]
        .sort((a: any, b: any) => a.position - b.position)
        .map((img: any) => img.url)
    : [];
  const [images, setImages] = useState<string[]>(initialImages);

  // Variants / Sizes (always kept in canonical apparel order)
  const defaultVariants: VariantItem[] = initialProduct?.product_variants?.length
    ? [...initialProduct.product_variants]
        .map((v: any) => ({
          id: v.id,
          size: v.size,
          stock: v.stock ?? 100,
        }))
        .sort((a: VariantItem, b: VariantItem) => compareSizes(a.size, b.size))
    : [
        { size: "S", stock: 100 },
        { size: "M", stock: 100 },
        { size: "L", stock: 100 },
        { size: "XL", stock: 100 },
      ];
  const [variantsList, setVariantsList] = useState<VariantItem[]>(defaultVariants);
  const [newSizeName, setNewSizeName] = useState("");
  const [newSizeStock, setNewSizeStock] = useState("100");

  // Active measure columns for the size guide (defaults to all 6 on new products)
  const [activeMeasures, setActiveMeasures] = useState<SizeMeasureKey[]>(() => {
    const existingChart = initialProduct?.size_chart;
    if (Array.isArray(existingChart) && existingChart.length > 0) {
      const detected = getActiveMeasuresFromChart(existingChart);
      return detected.length > 0 ? detected : [...ALL_MEASURE_KEYS];
    }
    return [...ALL_MEASURE_KEYS];
  });

  // Size Guide measurements map: { [size: string]: Partial<Record<SizeMeasureKey, string>> }
  const [sizeGuideMap, setSizeGuideMap] = useState<
    Record<string, Partial<Record<SizeMeasureKey, string>>>
  >(() => {
    const existingChart = initialProduct?.size_chart;
    const initialMap: Record<string, Partial<Record<SizeMeasureKey, string>>> = {};

    if (Array.isArray(existingChart) && existingChart.length > 0) {
      existingChart.forEach((item) => {
        if (item.size) {
          const entry: Partial<Record<SizeMeasureKey, string>> = {};
          ALL_MEASURE_KEYS.forEach((key) => {
            entry[key] = item[key] != null ? String(item[key]) : "";
          });
          initialMap[item.size] = entry;
        }
      });
      return initialMap;
    }

    const cloned: Record<string, Partial<Record<SizeMeasureKey, string>>> = {};
    Object.entries(DEFAULT_MEASURE_VALUES).forEach(([sz, vals]) => {
      cloned[sz] = { ...vals };
    });
    return cloned;
  });

  const updateSizeGuideField = (
    size: string,
    field: SizeMeasureKey,
    val: string
  ) => {
    setSizeGuideMap((prev) => ({
      ...prev,
      [size]: {
        ...(prev[size] ?? {}),
        [field]: val,
      },
    }));
  };

  const removeMeasureColumn = (key: SizeMeasureKey) => {
    setActiveMeasures((prev) => prev.filter((k) => k !== key));
  };

  const restoreMeasureColumn = (key: SizeMeasureKey) => {
    setActiveMeasures((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      return ALL_MEASURE_KEYS.filter((k) => next.includes(k));
    });
  };

  // Optional per-size height/weight bounds for Size Finder suggestions
  type SizeRangeFields = {
    min_height_cm: string;
    max_height_cm: string;
    min_weight_kg: string;
    max_weight_kg: string;
  };
  const [sizeRangeMap, setSizeRangeMap] = useState<Record<string, SizeRangeFields>>(() => {
    const existingChart = initialProduct?.size_chart;
    const map: Record<string, SizeRangeFields> = {};
    if (Array.isArray(existingChart)) {
      existingChart.forEach((item: any) => {
        if (item?.size) {
          map[item.size] = {
            min_height_cm: item.min_height_cm != null ? String(item.min_height_cm) : "",
            max_height_cm: item.max_height_cm != null ? String(item.max_height_cm) : "",
            min_weight_kg: item.min_weight_kg != null ? String(item.min_weight_kg) : "",
            max_weight_kg: item.max_weight_kg != null ? String(item.max_weight_kg) : "",
          };
        }
      });
    }
    return map;
  });

  const updateSizeRangeField = (
    size: string,
    field: keyof SizeRangeFields,
    val: string
  ) => {
    setSizeRangeMap((prev) => ({
      ...prev,
      [size]: {
        min_height_cm: prev[size]?.min_height_cm ?? "",
        max_height_cm: prev[size]?.max_height_cm ?? "",
        min_weight_kg: prev[size]?.min_weight_kg ?? "",
        max_weight_kg: prev[size]?.max_weight_kg ?? "",
        [field]: val,
      },
    }));
  };

  const fillDefaultSizeRanges = () => {
    setSizeRangeMap((prev) => {
      const next = { ...prev };
      variantsList.forEach((v) => {
        const def = getDefaultSizeBand(v.size);
        next[v.size] = {
          min_height_cm: next[v.size]?.min_height_cm || def.minHeightCm,
          max_height_cm: next[v.size]?.max_height_cm || def.maxHeightCm,
          min_weight_kg: next[v.size]?.min_weight_kg || def.minWeightKg,
          max_weight_kg: next[v.size]?.max_weight_kg || def.maxWeightKg,
        };
      });
      return next;
    });
  };

  // Bullet points (kept uppercase per storefront spec)
  const [features, setFeatures] = useState<string[]>(() =>
    Array.isArray(initialProduct?.features)
      ? initialProduct.features.map((item: unknown) => String(item).toUpperCase())
      : []
  );
  const [washCare, setWashCare] = useState<string[]>(() =>
    Array.isArray(initialProduct?.wash_care)
      ? initialProduct.wash_care.map((item: unknown) => String(item).toUpperCase())
      : []
  );

  // Category
  const [categoryId, setCategoryId] = useState<string>(initialProduct?.category_id ?? "");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [createNewCategory, setCreateNewCategory] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  // Load categories
  useEffect(() => {
    db.from("categories")
      .select("id, name")
      .order("name")
      .then(({ data }: any) => {
        setCategories((data as any[]) ?? []);
      });
  }, []);

  const handleNameChange = (v: string) => {
    setName(v);
    if (!isEditMode) {
      setSlug(v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
    }
  };

  const addVariant = () => {
    const trimmed = newSizeName.trim().toUpperCase();
    if (!trimmed) return;
    if (variantsList.some((v) => v.size === trimmed)) {
      alert("This size is already in the list.");
      return;
    }
    setVariantsList(
      [...variantsList, { size: trimmed, stock: parseInt(newSizeStock, 10) || 0 }].sort(
        (a, b) => compareSizes(a.size, b.size)
      )
    );
    if (!sizeGuideMap[trimmed]) {
      const fallback = DEFAULT_MEASURE_VALUES[trimmed] || {};
      setSizeGuideMap((prev) => ({
        ...prev,
        [trimmed]: { ...fallback },
      }));
    }
    setNewSizeName("");
    setNewSizeStock("100");
  };

  const updateVariantStock = (index: number, stock: number) => {
    const updated = [...variantsList];
    updated[index].stock = Math.max(0, stock);
    setVariantsList(updated);
  };

  const removeVariant = (index: number) => {
    setVariantsList(variantsList.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      let resolvedCategoryId: string | null = categoryId || null;

      // 0. Create new category if needed
      if (createNewCategory && newCategoryName.trim()) {
        const newSlug = newCategoryName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        const { data: cat, error: catError } = await db
          .from("categories")
          .insert({ name: newCategoryName.trim(), slug: newSlug } as any)
          .select("id")
          .single();
        if (catError) throw catError;
        resolvedCategoryId = (cat as any).id;
      }

      // Prepare size_chart payload for all current variants using active measure columns + optional finder ranges
      const sortedVariantsForChart = [...variantsList].sort((a, b) =>
        compareSizes(a.size, b.size)
      );
      const hasAnyCustomRanges = sortedVariantsForChart.some((v) => {
        const r = sizeRangeMap[v.size];
        return (
          r &&
          (r.min_height_cm.trim() ||
            r.max_height_cm.trim() ||
            r.min_weight_kg.trim() ||
            r.max_weight_kg.trim())
        );
      });
      const sizeChartPayload =
        activeMeasures.length > 0 || (sizeFinderEnabled && hasAnyCustomRanges)
          ? sortedVariantsForChart.map((v) => {
              const m = sizeGuideMap[v.size] || {};
              const r = sizeRangeMap[v.size];
              const entry: Record<string, string> = {
                size: v.size,
              };
              activeMeasures.forEach((key) => {
                entry[key] = m[key] ?? "";
              });
              if (sizeFinderEnabled && r) {
                if (r.min_height_cm.trim()) entry.min_height_cm = r.min_height_cm.trim();
                if (r.max_height_cm.trim()) entry.max_height_cm = r.max_height_cm.trim();
                if (r.min_weight_kg.trim()) entry.min_weight_kg = r.min_weight_kg.trim();
                if (r.max_weight_kg.trim()) entry.max_weight_kg = r.max_weight_kg.trim();
              }
              return entry;
            })
          : [];

      const parsedPrice = price.trim() === "" ? 0 : parseFloat(price);
      if (catalogStatus !== "upcoming" && (!price.trim() || Number.isNaN(parsedPrice) || parsedPrice <= 0)) {
        throw new Error("Please enter a valid price for a Live product.");
      }

      const uppercaseFeatures = features
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean);
      const uppercaseWashCare = washCare
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean);

      const productPayload = {
        name,
        slug,
        description: description.trim().toUpperCase(),
        price: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
        compare_at_price: compareAtPrice ? parseFloat(compareAtPrice) : null,
        category_id: resolvedCategoryId,
        is_active: catalogStatus !== "draft",
        tags: applySizeFinderTag(
          applyFitNoteTag(
            applyUpcomingTag(existingTags, catalogStatus === "upcoming"),
            fitNoteType
          ),
          sizeFinderEnabled
        ),
        features: uppercaseFeatures.length > 0 ? uppercaseFeatures : null,
        wash_care: uppercaseWashCare.length > 0 ? uppercaseWashCare : null,
        product_type: initialProduct?.product_type || "tshirt",
        size_chart: sizeChartPayload.length > 0 ? sizeChartPayload : null,
        updated_at: new Date().toISOString(),
      };

      let productId = initialProduct?.id;

      if (isEditMode) {
        // ── UPDATE MODE ──────────────────────────────────────
        const { error: updateError } = await db
          .from("products")
          .update(productPayload as any)
          .eq("id", productId);

        if (updateError) throw updateError;

        // Re-sync images: delete existing and re-insert
        const { error: imgDeleteError } = await db
          .from("product_images")
          .delete()
          .eq("product_id", productId);
        if (imgDeleteError) throw imgDeleteError;

        if (images.length > 0) {
          const { error: imgInsertError } = await db.from("product_images").insert(
            images.map((url, idx) => ({ product_id: productId, url, position: idx })) as any
          );
          if (imgInsertError) throw imgInsertError;
        }

        // Preserve existing variant IDs so cart items and historical order_items stay intact
        const keepIds = variantsList
          .map((v) => v.id)
          .filter((id): id is string => Boolean(id));
        const removedIds = (initialProduct?.product_variants || [])
          .map((v: { id?: string }) => v.id)
          .filter((id: unknown): id is string => typeof id === "string" && !keepIds.includes(id));

        if (removedIds.length > 0) {
          const { error: varDeleteError } = await db
            .from("product_variants")
            .delete()
            .in("id", removedIds);
          if (varDeleteError) throw varDeleteError;
        }

        const existingVariants = variantsList.filter((v) => Boolean(v.id));
        for (const v of existingVariants) {
          const { error: varUpdateError } = await db
            .from("product_variants")
            .update({
              size: v.size.trim().toUpperCase(),
              stock: Number(v.stock) || 0,
            } as any)
            .eq("id", v.id);
          if (varUpdateError) throw varUpdateError;
        }

        const newVariants = variantsList.filter((v) => !v.id);
        if (newVariants.length > 0) {
          const { error: varInsertError } = await db.from("product_variants").insert(
            newVariants.map((v) => ({
              product_id: productId,
              size: v.size.trim().toUpperCase(),
              stock: Number(v.stock) || 0,
              sku: buildVariantSku(slug || name, productId, v.size),
            })) as any
          );
          if (varInsertError) throw varInsertError;
        }
      } else {
        // ── CREATE MODE ──────────────────────────────────────
        const { data: productRaw, error: productError } = await db
          .from("products")
          .insert(productPayload as any)
          .select("id")
          .single();

        if (productError) throw productError;
        productId = (productRaw as any).id;

        // Save images
        if (images.length > 0) {
          const { error: imgInsertError } = await db.from("product_images").insert(
            images.map((url, idx) => ({ product_id: productId, url, position: idx })) as any
          );
          if (imgInsertError) throw imgInsertError;
        }

        // Save size variants
        if (variantsList.length > 0) {
          const { error: varInsertError } = await db.from("product_variants").insert(
            variantsList.map((v) => ({
              product_id: productId,
              size: v.size.trim().toUpperCase(),
              stock: Number(v.stock) || 0,
              sku: buildVariantSku(slug || name, productId, v.size),
            })) as any
          );
          if (varInsertError) throw varInsertError;
        }
      }

      // Revalidate storefront cache and notify pending subscribers if moved from Upcoming -> Live
      const wentLive =
        isEditMode && initialCatalogStatus === "upcoming" && catalogStatus === "live";
      try {
        const syncRes = await fetch(`/api/admin/products/${productId}/catalog-status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: catalogStatus,
            skipDbUpdate: true,
            notifySubscribers: wentLive,
            fitNote: {
              title: fitNoteTitle.trim(),
              message: fitNoteMessage.trim(),
            },
          }),
        });
        if (syncRes.ok) {
          const syncData = await syncRes.json().catch(() => ({}));
          if (syncData.notifiedCount > 0) {
            setNotifiedCount(syncData.notifiedCount);
          }
        }
      } catch {
        // Non-fatal: product row is already saved
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/admin/products");
        router.refresh();
      }, 1200);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to save product");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!initialProduct?.id) return;
    const confirmed = window.confirm(
      `Are you sure you want to delete "${name}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      // Delete child records first
      await db.from("product_images").delete().eq("product_id", initialProduct.id);
      await db.from("product_variants").delete().eq("product_id", initialProduct.id);
      const { error: deleteErr } = await db
        .from("products")
        .delete()
        .eq("id", initialProduct.id);

      if (deleteErr) throw deleteErr;

      router.push("/admin/products");
      router.refresh();
    } catch (err: any) {
      alert("Failed to delete product: " + err.message);
      setIsDeleting(false);
    }
  };

  if (success) {
    return (
      <div
        style={{
          textAlign: "center",
          padding: "4rem 2rem",
          border: "2px solid #000",
          background: "#f9f9f9",
          maxWidth: "860px",
        }}
      >
        <p style={{ fontSize: "1.5rem", fontWeight: 900, color: "#000" }}>
          ✓ {isEditMode ? "Product Updated!" : "Product Created!"}
        </p>
        {notifiedCount > 0 && (
          <p style={{ color: "#15803d", fontWeight: 700, marginTop: "8px" }}>
            Launch notification emails sent to {notifiedCount} waiting subscriber{notifiedCount > 1 ? "s" : ""}!
          </p>
        )}
        <p style={{ color: "#555", marginTop: "8px" }}>Redirecting to products list…</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ maxWidth: "860px", display: "flex", flexDirection: "column", gap: "2.5rem" }}
    >
      {error && (
        <div
          style={{
            padding: "12px 16px",
            background: "#fff0f0",
            border: "2px solid #cc0000",
            color: "#cc0000",
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      {/* ── Section 1: Basic Details ─────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <h2 style={{ ...sectionHeadingStyle, flex: 1, margin: 0 }}>Basic Details</h2>
        </div>

        {/* Storefront Catalog Mode: Live Product / Upcoming / Draft */}
        <div style={{ background: "#f9f9f9", border: "2px solid #000", padding: "14px" }}>
          <label style={labelStyle}>Product Catalog Status *</label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px" }}>
            {[
              {
                key: "live" as const,
                title: "● Live Product",
                desc: "Shown in store · Order & Add to Cart enabled",
                activeBg: "#16a34a",
                activeBorder: "#15803d",
              },
              {
                key: "upcoming" as const,
                title: "⏳ Upcoming",
                desc: "Shown in store · No price · Notify Me only",
                activeBg: "#d97706",
                activeBorder: "#b45309",
              },
              {
                key: "draft" as const,
                title: "○ Draft (Hidden)",
                desc: "Hidden from storefront",
                activeBg: "#dc2626",
                activeBorder: "#b91c1c",
              },
            ].map((opt) => {
              const selected = catalogStatus === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setCatalogStatus(opt.key)}
                  style={{
                    padding: "10px 12px",
                    textAlign: "left",
                    border: `2px solid ${selected ? opt.activeBorder : "#d4d4d4"}`,
                    background: selected ? opt.activeBg : "#fff",
                    color: selected ? "#fff" : "#111",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontSize: "0.78rem", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    {opt.title}
                  </div>
                  <div style={{ fontSize: "0.7rem", marginTop: "3px", opacity: selected ? 0.92 : 0.65 }}>
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
          {isEditMode && initialCatalogStatus === "upcoming" && catalogStatus === "live" && (
            <p style={{ fontSize: "0.75rem", color: "#15803d", fontWeight: 700, margin: "10px 0 0 0" }}>
              ✓ Saving as Live Product will automatically email waiting subscribers with this product&apos;s image and shop link.
            </p>
          )}
        </div>

        {/* Storefront Fit Note Popup & Size Finder Config */}
        <div style={{ background: "#f9f9f9", border: "2px solid #000", padding: "14px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <div>
            <label style={labelStyle}>Fit Note Popup *</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
              {[
                {
                  key: "boxy" as const,
                  title: "Boxy / Oversized Fit",
                  desc: "Shows current Boxy vs Regular guide image & oversized size-down tip",
                },
                {
                  key: "normal" as const,
                  title: "Normal Size Confirmation",
                  desc: "Shows a simple regular-fit size confirmation message",
                },
              ].map((opt) => {
                const selected = fitNoteType === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFitNoteType(opt.key)}
                    style={{
                      padding: "10px 12px",
                      textAlign: "left",
                      border: `2px solid ${selected ? "#000" : "#d4d4d4"}`,
                      background: selected ? "#000" : "#fff",
                      color: selected ? "#fff" : "#111",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontSize: "0.78rem", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                      {selected ? `✓ ${opt.title}` : opt.title}
                    </div>
                    <div style={{ fontSize: "0.7rem", marginTop: "3px", opacity: selected ? 0.88 : 0.65 }}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Interactive Size Finder Toggle */}
          <div style={{ paddingTop: "10px", borderTop: "1px dashed #ccc" }}>
            <label style={labelStyle}>Height / Weight Size Suggestion Popup (Optional)</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setSizeFinderEnabled(true)}
                style={{
                  padding: "10px 12px",
                  textAlign: "left",
                  border: `2px solid ${sizeFinderEnabled ? "#000" : "#d4d4d4"}`,
                  background: sizeFinderEnabled ? "#000" : "#fff",
                  color: sizeFinderEnabled ? "#fff" : "#111",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: "0.76rem", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {sizeFinderEnabled ? "✓ Enabled (Default)" : "Enabled (Default)"}
                </div>
                <div style={{ fontSize: "0.69rem", marginTop: "3px", opacity: sizeFinderEnabled ? 0.88 : 0.65 }}>
                  Clicking size opens Fit Note → asks Height (cm/inch) + optional Weight → suggests size (with Skip)
                </div>
              </button>
              <button
                type="button"
                onClick={() => setSizeFinderEnabled(false)}
                style={{
                  padding: "10px 12px",
                  textAlign: "left",
                  border: `2px solid ${!sizeFinderEnabled ? "#000" : "#d4d4d4"}`,
                  background: !sizeFinderEnabled ? "#000" : "#fff",
                  color: !sizeFinderEnabled ? "#fff" : "#111",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: "0.76rem", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {!sizeFinderEnabled ? "✓ Disabled (Fit Note Only)" : "Disabled (Fit Note Only)"}
                </div>
                <div style={{ fontSize: "0.69rem", marginTop: "3px", opacity: !sizeFinderEnabled ? 0.88 : 0.65 }}>
                  Do not ask height/weight or suggest sizes for this product
                </div>
              </button>
            </div>
          </div>

          {/* Editable Fit Note Alert Notification Text */}
          <div style={{ paddingTop: "10px", borderTop: "1px dashed #ccc", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div>
              <label style={labelStyle}>Popup Alert Title (Optional — leaves default if empty)</label>
              <input
                type="text"
                maxLength={120}
                value={fitNoteTitle}
                onChange={(e) => setFitNoteTitle(e.target.value)}
                placeholder={
                  fitNoteType === "normal"
                    ? "Fit Note: Size Confirmation"
                    : "Fit Note: Boxy vs Regular"
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Popup Alert Notification Message (Optional — leaves default if empty)</label>
              <textarea
                rows={3}
                maxLength={600}
                value={fitNoteMessage}
                onChange={(e) => setFitNoteMessage(e.target.value)}
                placeholder={
                  fitNoteType === "normal"
                    ? "This piece has a Standard Regular Fit — designed to match your normal size. Please check the measurements or use our quick size finder."
                    : "Our t-shirts are designed with a signature Boxy Fit — cut with dropped shoulders, a wider chest, and a relaxed streetwear drape."
                }
                style={{ ...inputStyle, resize: "vertical" }}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px",
          }}
        >
          <div>
            <label style={labelStyle}>Product Name</label>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Oversized Heavyweight Tee"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Slug (URL)</label>
            <input
              required
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. oversized-heavyweight-tee"
              style={inputStyle}
            />
          </div>
        </div>

        <div>
          <label style={labelStyle}>Description</label>
          <textarea
            required
            value={description}
            onChange={(e) => setDescription(e.target.value.toUpperCase())}
            rows={4}
            placeholder="DESCRIBE THE PRODUCT, FIT, AND MATERIALS…"
            style={{ ...inputStyle, resize: "vertical", textTransform: "uppercase" }}
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px",
          }}
        >
          <div>
            <label style={labelStyle}>
              Price (₹) {catalogStatus === "upcoming" ? "(Optional while Upcoming — hidden in store)" : ""}
            </label>
            <input
              required={catalogStatus !== "upcoming"}
              type="number"
              min="0"
              step="1"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={catalogStatus === "upcoming" ? "Optional until live (hidden)" : "e.g. 1299"}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Compare At Price (₹) — Optional</label>
            <input
              type="number"
              min="0"
              step="1"
              value={compareAtPrice}
              onChange={(e) => setCompareAtPrice(e.target.value)}
              placeholder="e.g. 1799 (strikethrough)"
              style={inputStyle}
            />
          </div>
        </div>
      </section>

      {/* ── Section 2: Collection ───────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={sectionHeadingStyle}>Collection</h2>

        <div style={{ display: "flex", gap: "8px", marginBottom: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setCreateNewCategory(false)}
            style={{
              padding: "8px 16px",
              border: `2px solid ${!createNewCategory ? "#000" : "#ccc"}`,
              background: !createNewCategory ? "#000" : "#fff",
              color: !createNewCategory ? "#fff" : "#555",
              fontSize: "0.8rem",
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            Existing Collection
          </button>
          <button
            type="button"
            onClick={() => setCreateNewCategory(true)}
            style={{
              padding: "8px 16px",
              border: `2px solid ${createNewCategory ? "#000" : "#ccc"}`,
              background: createNewCategory ? "#000" : "#fff",
              color: createNewCategory ? "#fff" : "#555",
              fontSize: "0.8rem",
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            + Create New
          </button>
        </div>

        {createNewCategory ? (
          <div>
            <label style={labelStyle}>New Collection Name</label>
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g. Acid Wash Drop 2025"
              style={inputStyle}
            />
          </div>
        ) : (
          <div>
            <label style={labelStyle}>Select Collection</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              style={{ ...inputStyle, appearance: "auto" }}
            >
              <option value="">— No collection —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* ── Section 3: Images ────────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={sectionHeadingStyle}>Product Images</h2>
        <p style={{ fontSize: "0.85rem", color: "#555", marginTop: "-8px" }}>
          Upload photos. The first image will be used as the cover on the storefront.
        </p>
        <ImageUpload value={images} onChange={setImages} productSlug={slug || "product"} />
      </section>

      {/* ── Section 4: Sizes & Stock ─────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={sectionHeadingStyle}>Sizes &amp; Inventory</h2>
        <p style={{ fontSize: "0.85rem", color: "#555", marginTop: "-8px" }}>
          Manage available sizes and real-time stock counts. If stock is 0, customers will see it as &quot;Out of Stock&quot;.
        </p>

        {/* Existing variants table */}
        <div style={{ border: "2px solid #000", background: "#fff", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#000", color: "#fff" }}>
                <th style={{ padding: "10px 14px", textAlign: "left", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                  Size
                </th>
                <th style={{ padding: "10px 14px", textAlign: "left", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                  Stock Available
                </th>
                <th style={{ padding: "10px 14px", textAlign: "center", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", width: "80px" }}>
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {variantsList.length === 0 ? (
                <tr>
                  <td colSpan={3} style={{ padding: "16px", textAlign: "center", color: "#888", fontSize: "0.85rem" }}>
                    No sizes added yet. Add at least one size below.
                  </td>
                </tr>
              ) : (
                variantsList.map((v, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ padding: "10px 14px", fontWeight: 800, fontSize: "0.95rem" }}>
                      {v.size}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <input
                        type="number"
                        min="0"
                        value={v.stock}
                        onChange={(e) => updateVariantStock(idx, parseInt(e.target.value, 10) || 0)}
                        style={{
                          width: "110px",
                          padding: "6px 10px",
                          border: "1px solid #000",
                          fontSize: "0.9rem",
                          fontWeight: 700,
                        }}
                      />
                      {v.stock === 0 && (
                        <span style={{ marginLeft: "8px", fontSize: "0.7rem", color: "#dc2626", fontWeight: 700 }}>
                          Out of Stock
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "10px 14px", textAlign: "center" }}>
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        style={{
                          background: "#fff0f0",
                          border: "1px solid #cc0000",
                          color: "#cc0000",
                          fontWeight: 700,
                          fontSize: "0.75rem",
                          padding: "4px 8px",
                          cursor: "pointer",
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Add Size row */}
        <div style={{ display: "flex", gap: "10px", alignItems: "flex-end", flexWrap: "wrap" }}>
          <div>
            <label style={labelStyle}>Add Size</label>
            <input
              type="text"
              value={newSizeName}
              onChange={(e) => setNewSizeName(e.target.value)}
              placeholder="e.g. 2XL, M, 32"
              style={{ ...inputStyle, width: "120px" }}
            />
          </div>
          <div>
            <label style={labelStyle}>Initial Stock</label>
            <input
              type="number"
              min="0"
              value={newSizeStock}
              onChange={(e) => setNewSizeStock(e.target.value)}
              style={{ ...inputStyle, width: "120px" }}
            />
          </div>
          <button
            type="button"
            onClick={addVariant}
            style={{
              padding: "11px 18px",
              background: "#000",
              color: "#fff",
              border: "2px solid #000",
              fontWeight: 700,
              fontSize: "0.8rem",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            + Add Size
          </button>
        </div>

        {/* ── Size Guide Sub-Block (All 6 removable measures) ── */}
        <div style={{ marginTop: "12px", paddingTop: "20px", borderTop: "2px dashed #e5e5e5", display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "6px" }}>
            <label style={{ ...labelStyle, margin: 0 }}>
              Size Guide Measurements (Inches)
            </label>
            <span style={{ fontSize: "0.75rem", color: "#666" }}>
              Remove any measure column not needed for this garment
            </span>
          </div>

          {(() => {
            const activeMeasureDefs = SIZE_MEASURES.filter((m) =>
              activeMeasures.includes(m.key)
            );
            const removedMeasureDefs = SIZE_MEASURES.filter(
              (m) => !activeMeasures.includes(m.key)
            );

            return (
              <>
                {removedMeasureDefs.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                    <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#666", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                      Add back:
                    </span>
                    {removedMeasureDefs.map((measure) => (
                      <button
                        key={measure.key}
                        type="button"
                        onClick={() => restoreMeasureColumn(measure.key)}
                        style={{
                          padding: "4px 10px",
                          border: "1px solid #000",
                          background: "#fff",
                          color: "#000",
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          letterSpacing: "0.06em",
                          textTransform: "uppercase",
                          cursor: "pointer",
                        }}
                      >
                        + {measure.label}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ border: "2px solid #000", background: "#fff", overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: "#000", color: "#fff" }}>
                        <th style={{ padding: "10px 14px", textAlign: "left", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", width: "90px" }}>
                          Size
                        </th>
                        {activeMeasureDefs.map((measure) => (
                          <th
                            key={measure.key}
                            style={{
                              padding: "10px 12px",
                              textAlign: "left",
                              fontSize: "0.72rem",
                              fontWeight: 800,
                              letterSpacing: "0.08em",
                              textTransform: "uppercase",
                              minWidth: "140px",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                              <span>{measure.label} (in)</span>
                              <button
                                type="button"
                                onClick={() => removeMeasureColumn(measure.key)}
                                title={`Remove ${measure.label} column`}
                                style={{
                                  background: "transparent",
                                  color: "#ff6b6b",
                                  border: "1px solid #555",
                                  padding: "2px 6px",
                                  fontSize: "0.65rem",
                                  fontWeight: 800,
                                  letterSpacing: "0.05em",
                                  textTransform: "uppercase",
                                  cursor: "pointer",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                × Remove
                              </button>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {variantsList.length === 0 ? (
                        <tr>
                          <td colSpan={activeMeasureDefs.length + 1} style={{ padding: "16px", textAlign: "center", color: "#888", fontSize: "0.85rem" }}>
                            No sizes added. Add sizes in the table above first.
                          </td>
                        </tr>
                      ) : activeMeasureDefs.length === 0 ? (
                        <tr>
                          <td colSpan={1} style={{ padding: "16px", textAlign: "center", color: "#888", fontSize: "0.85rem" }}>
                            All measure columns removed. Restore a measure above or submit without a size guide.
                          </td>
                        </tr>
                      ) : (
                        variantsList.map((v) => {
                          const m = sizeGuideMap[v.size] || {};
                          return (
                            <tr key={v.size} style={{ borderBottom: "1px solid #eee" }}>
                              <td style={{ padding: "10px 14px", fontWeight: 800, fontSize: "0.95rem" }}>
                                {v.size}
                              </td>
                              {activeMeasureDefs.map((measure) => (
                                <td key={measure.key} style={{ padding: "10px 12px" }}>
                                  <input
                                    type="text"
                                    value={m[measure.key] ?? ""}
                                    onChange={(e) =>
                                      updateSizeGuideField(v.size, measure.key, e.target.value)
                                    }
                                    placeholder={measure.placeholder}
                                    style={{
                                      width: "110px",
                                      padding: "6px 10px",
                                      border: "1px solid #000",
                                      fontSize: "0.9rem",
                                      fontWeight: 700,
                                    }}
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>

        {/* ── Optional Per-Size Height & Weight Suggestion Ranges ── */}
        {sizeFinderEnabled && variantsList.length > 0 && (
          <div style={{ marginTop: "12px", paddingTop: "20px", borderTop: "2px dashed #e5e5e5", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <div>
                <label style={{ ...labelStyle, margin: 0 }}>
                  Size Finder Height &amp; Weight Ranges (Optional)
                </label>
                <span style={{ fontSize: "0.75rem", color: "#666", display: "block", marginTop: "2px" }}>
                  Leave blank to use automatic smart size algorithm defaults, or override per size.
                </span>
              </div>
              <button
                type="button"
                onClick={fillDefaultSizeRanges}
                style={{
                  padding: "6px 12px",
                  border: "1px solid #000",
                  background: "#fff",
                  color: "#000",
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  cursor: "pointer",
                }}
              >
                Fill Default Ranges
              </button>
            </div>

            <div style={{ border: "2px solid #000", background: "#fff", overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "520px" }}>
                <thead>
                  <tr style={{ background: "#000", color: "#fff" }}>
                    <th style={{ padding: "9px 12px", textAlign: "left", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                      Size
                    </th>
                    <th style={{ padding: "9px 12px", textAlign: "left", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                      Min Height (cm)
                    </th>
                    <th style={{ padding: "9px 12px", textAlign: "left", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                      Max Height (cm)
                    </th>
                    <th style={{ padding: "9px 12px", textAlign: "left", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                      Min Weight (kg)
                    </th>
                    <th style={{ padding: "9px 12px", textAlign: "left", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                      Max Weight (kg)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {variantsList.map((v) => {
                    const def = getDefaultSizeBand(v.size);
                    const r = sizeRangeMap[v.size] || {
                      min_height_cm: "",
                      max_height_cm: "",
                      min_weight_kg: "",
                      max_weight_kg: "",
                    };
                    return (
                      <tr key={`range-${v.size}`} style={{ borderBottom: "1px solid #eee" }}>
                        <td style={{ padding: "8px 12px", fontWeight: 800, fontSize: "0.9rem" }}>
                          {v.size}
                        </td>
                        {(
                          [
                            ["min_height_cm", def.minHeightCm || "e.g. 165"],
                            ["max_height_cm", def.maxHeightCm || "e.g. 173"],
                            ["min_weight_kg", def.minWeightKg || "e.g. 55"],
                            ["max_weight_kg", def.maxWeightKg || "e.g. 68"],
                          ] as const
                        ).map(([fieldKey, ph]) => (
                          <td key={fieldKey} style={{ padding: "8px 10px" }}>
                            <input
                              type="number"
                              min="0"
                              value={r[fieldKey]}
                              onChange={(e) =>
                                updateSizeRangeField(v.size, fieldKey, e.target.value)
                              }
                              placeholder={ph}
                              style={{
                                width: "96px",
                                padding: "6px 8px",
                                border: "1px solid #000",
                                fontSize: "0.85rem",
                                fontWeight: 700,
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* ── Section 5: Features ──────────────────────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={sectionHeadingStyle}>Features</h2>
        <p style={{ fontSize: "0.85rem", color: "#555", marginTop: "-8px" }}>
          These bullet points appear under &quot;Features&quot; on the product page.
        </p>
        <BulletEditor
          label="Feature Points"
          items={features}
          onChange={setFeatures}
          placeholder="e.g. 240 GSM heavy combed cotton"
        />
      </section>

      {/* ── Section 6: Composition & Wash Care ─────────── */}
      <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={sectionHeadingStyle}>Composition &amp; Wash Care</h2>
        <p style={{ fontSize: "0.85rem", color: "#555", marginTop: "-8px" }}>
          These bullet points appear under &quot;Composition and wash care&quot; on the product page.
        </p>
        <BulletEditor
          label="Wash Care Points"
          items={washCare}
          onChange={setWashCare}
          placeholder="e.g. 100% Cotton, Machine wash cold inside out"
        />
      </section>

      {/* ── Submit & Actions ────────────────────────────── */}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px", borderTop: "2px solid #000", paddingTop: "24px" }}>
        <button
          type="submit"
          disabled={isSubmitting}
          style={{
            background: isSubmitting ? "#555" : "#000",
            color: "#fff",
            border: "2px solid #000",
            padding: "16px",
            fontSize: "0.95rem",
            fontWeight: 800,
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            cursor: isSubmitting ? "not-allowed" : "pointer",
            transition: "background 0.2s, color 0.2s",
          }}
        >
          {isSubmitting
            ? isEditMode
              ? "Saving Changes…"
              : "Creating Product…"
            : isEditMode
            ? "Save Changes"
            : "Create Product"}
        </button>

        {isEditMode && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #ddd" }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: "0.85rem", color: "#cc0000", margin: 0 }}>Danger Zone</p>
              <p style={{ fontSize: "0.75rem", color: "#666", margin: "2px 0 0 0" }}>Permanently remove this product from the database.</p>
            </div>
            <button
              type="button"
              onClick={handleDeleteProduct}
              disabled={isDeleting}
              style={{
                background: "#fff",
                color: "#cc0000",
                border: "2px solid #cc0000",
                padding: "10px 18px",
                fontSize: "0.78rem",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                cursor: isDeleting ? "not-allowed" : "pointer",
              }}
            >
              {isDeleting ? "Deleting…" : "Delete Product"}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
