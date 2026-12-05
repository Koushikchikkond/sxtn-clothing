// shortcut: uses existing products.tags ("upcoming") alongside is_active so no manual SQL schema migration is required.

export const UPCOMING_TAG = "upcoming";

export type ProductCatalogStatus = "live" | "upcoming" | "draft";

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
