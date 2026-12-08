// shortcut: uses existing products.tags ("upcoming", "fit:normal", "fit:boxy") alongside is_active so no manual SQL schema migration is required.

export const UPCOMING_TAG = "upcoming";
export const FIT_NORMAL_TAG = "fit:normal";
export const FIT_BOXY_TAG = "fit:boxy";

export type ProductCatalogStatus = "live" | "upcoming" | "draft";
export type ProductFitNoteType = "boxy" | "normal";

export function isUpcomingProduct(product?: { tags?: string[] | null } | null): boolean {
  return Array.isArray(product?.tags) && product.tags.includes(UPCOMING_TAG);
}

export function getProductCatalogStatus(
  product?: { is_active?: boolean | null; tags?: string[] | null } | null
): ProductCatalogStatus {
  if (product?.is_active === false) return "draft";
  if (isUpcomingProduct(product)) return "upcoming";
  return "live";
}

export function applyUpcomingTag(
  tags: string[] | null | undefined,
  upcoming: boolean
): string[] {
  const clean = (Array.isArray(tags) ? tags : []).filter((t) => t !== UPCOMING_TAG);
  return upcoming ? [...clean, UPCOMING_TAG] : clean;
}

export function getProductFitNote(
  product?: { tags?: string[] | null; product_type?: string | null; name?: string | null } | null
): ProductFitNoteType {
  const tags = Array.isArray(product?.tags) ? product.tags : [];
  if (tags.includes(FIT_NORMAL_TAG)) return "normal";
  if (tags.includes(FIT_BOXY_TAG)) return "boxy";
  if (product) {
    const isLegacyTeeOrBoxy =
      product.product_type !== "hoodie" ||
      /tee|t-?shirt|boxy/i.test(product.name ?? "");
    return isLegacyTeeOrBoxy ? "boxy" : "normal";
  }
  return "boxy";
}

export function applyFitNoteTag(
  tags: string[] | null | undefined,
  fitType: ProductFitNoteType
): string[] {
  const clean = (Array.isArray(tags) ? tags : []).filter(
    (t) => t !== FIT_NORMAL_TAG && t !== FIT_BOXY_TAG
  );
  return [...clean, fitType === "normal" ? FIT_NORMAL_TAG : FIT_BOXY_TAG];
}
