import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createStaticClient } from "@/lib/supabase/static";
import { ProductDetails } from "@/components/storefront/product-details";
import { isUpcomingProduct } from "@/lib/product-status";
import { getProductFitNoteContent } from "@/lib/fit-notes";
import { ShoppingBag } from "lucide-react";
import type { Product, ProductImage, ProductVariant } from "@/types/database.types";

// Enable Incremental Static Regeneration (ISR)
// Caches rendered HTML at Edge CDN for 60 seconds. High traffic on launch day serves in ~30ms!
export const revalidate = 60;

type ProductWithRelations = Product & {
  product_images: ProductImage[];
  product_variants: ProductVariant[];
};

type SuggestionProduct = Pick<Product, "id" | "name" | "slug" | "price" | "compare_at_price" | "tags"> & {
  product_images: Pick<ProductImage, "url" | "position">[];
};

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Pre-generate static HTML for all active products at build time.
 * Makes the very first visit instantaneous for every product.
 */
export async function generateStaticParams() {
  try {
    const supabase = createStaticClient();
    const { data: products } = await supabase
      .from("products")
      .select("slug")
      .eq("is_active", true);

    return (products || []).map((p) => ({
      slug: p.slug,
    }));
  } catch {
    return [];
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const supabase = createStaticClient();

  // Fetch the main product
  const { data: product, error } = await supabase
    .from("products")
    .select(`
      *,
      product_images ( id, url, alt_text, position ),
      product_variants ( id, size, color, sku, stock, price_override )
    `)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !product) {
    notFound();
  }

  const typedProduct = product as unknown as ProductWithRelations;
  const fitNoteContent = await getProductFitNoteContent(typedProduct.id, supabase);

  const sortedImages = [...(typedProduct.product_images || [])].sort(
    (a, b) => a.position - b.position
  );

  // Fetch suggestions — same category, exclude current product, max 4
  const { data: suggestionsRaw } = await supabase
    .from("products")
    .select(`
      id, name, slug, price, compare_at_price, tags,
      product_images ( url, position )
    `)
    .eq("is_active", true)
    .eq("category_id", typedProduct.category_id ?? "")
    .neq("id", typedProduct.id)
    .limit(4);

  // If not enough from same category, fall back to latest products
  let suggestions = (suggestionsRaw as unknown as SuggestionProduct[]) ?? [];
  if (suggestions.length < 4) {
    const { data: fallbackRaw } = await supabase
      .from("products")
      .select(`
        id, name, slug, price, compare_at_price, tags,
        product_images ( url, position )
      `)
      .eq("is_active", true)
      .neq("id", typedProduct.id)
      .order("created_at", { ascending: false })
      .limit(4);
    suggestions = (fallbackRaw as unknown as SuggestionProduct[]) ?? [];
  }

  return (
    <div className="min-h-screen">
      {/* ── Product Detail ────────────────────────── */}
      <div className="pt-32 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <ProductDetails
          product={typedProduct}
          images={sortedImages}
          variants={typedProduct.product_variants || []}
          fitNoteContent={fitNoteContent}
        />
      </div>

      {/* ── You May Also Like ─────────────────────── */}
      {suggestions.length > 0 && (
        <section className="py-20 border-t border-white/10 w-full">
          <div className="px-4 sm:px-6 lg:px-12 mb-10">
            <h2 className="font-display text-4xl md:text-5xl uppercase tracking-wide">
              You May Also Like
            </h2>
          </div>
          <div className="grid w-full grid-cols-2 md:grid-cols-4 gap-x-0 gap-y-10 md:gap-y-12 px-0">
            {suggestions.map((s) => {
              const cover = [...(s.product_images ?? [])].sort(
                (a, b) => a.position - b.position
              )[0];
              return (
                <Link
                  key={s.id}
                  href={`/products/${s.slug}`}
                  prefetch={true}
                  className="group flex flex-col gap-3"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-900">
                    {cover ? (
                      <Image
                        src={cover.url}
                        alt={s.name}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ShoppingBag className="w-8 h-8 text-white/20" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 px-2 pt-2 pb-1">
                    <h3 className="font-display font-bold tracking-tight uppercase text-base sm:text-lg md:text-xl text-white leading-snug">
                      {s.name}
                    </h3>
                    {isUpcomingProduct(s) ? (
                      <div className="mt-1">
                        <span className="font-display text-sm sm:text-base font-bold uppercase tracking-widest text-amber-400">
                          Upcoming
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 mt-1">
                        <p className="font-display font-bold tracking-tight text-base sm:text-lg md:text-xl text-white">
                          INR {s.price.toLocaleString("en-IN")}
                        </p>
                        {s.compare_at_price && (
                          <p className="text-xs sm:text-sm text-white/40 line-through">
                            INR {s.compare_at_price.toLocaleString("en-IN")}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
