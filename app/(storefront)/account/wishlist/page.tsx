"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Bookmark, ShoppingBag } from "lucide-react";
import { useWishlistStore } from "@/lib/stores/wishlist.store";
import { isUpcomingProduct } from "@/lib/product-status";

interface WishlistProduct {
  product_id: string;
  created_at: string;
  products: {
    id: string;
    name: string;
    slug: string;
    price: number;
    compare_at_price: number | null;
    tags: string[] | null;
    product_images: { url: string; position: number }[];
  } | null;
}

export default function WishlistPage() {
  const supabase = createClient();
  const router = useRouter();
  const [items, setItems] = useState<WishlistProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/login"); return; }
    const { data } = await supabase
      .from("wishlists")
      .select(`
        product_id,
        created_at,
        products (
          id, name, slug, price, compare_at_price, tags,
          product_images ( url, position )
        )
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setItems((data as unknown as WishlistProduct[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const removeFromWishlist = async (productId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("wishlists").delete().eq("user_id", user.id).eq("product_id", productId);
    useWishlistStore.getState().removeItem(productId);
    setItems((prev) => prev.filter((i) => i.product_id !== productId));
  };

  return (
    <div className="pt-28 pb-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto min-h-screen">
      <div className="mb-10 flex items-end justify-between">
        <div>
          <Link href="/account" className="text-xs uppercase tracking-widest text-white/30 hover:text-white transition-colors">
            ← Account
          </Link>
          <h1 className="font-display text-5xl sm:text-6xl uppercase tracking-tight text-white mt-2">
            Wishlist
          </h1>
        </div>
        <p className="text-white/30 text-sm">{items.length} items</p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-white/30 text-sm">Loading…</div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center border border-white/10">
          <Bookmark className="w-8 h-8 text-white/20 mx-auto mb-3" />
          <p className="text-white/30 text-sm mb-4">Your wishlist is empty.</p>
          <Link
            href="/collections/all"
            className="inline-block text-xs uppercase tracking-widest text-white border-b border-white/40 pb-0.5 hover:border-white transition-colors"
          >
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-0 gap-y-10 md:gap-y-12">
          {items.map(({ product_id, products }) => {
            if (!products) return null;
            const sortedImages = [...(products.product_images ?? [])].sort(
              (a, b) => a.position - b.position
            );
            const primaryImage = sortedImages[0];
            const secondaryImage = sortedImages.length > 1 ? sortedImages[1] : null;
            return (
              <div key={product_id} className="group relative">
                {/* Image */}
                <Link href={`/products/${products.slug}`} prefetch={true} className="block relative aspect-[3/4] bg-zinc-900 overflow-hidden">
                  {primaryImage ? (
                    <>
                      <Image
                        src={primaryImage.url}
                        alt={products.name}
                        fill
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      {secondaryImage && (
                        <Image
                          src={secondaryImage.url}
                          alt={products.name}
                          fill
                          className="object-cover absolute inset-0 opacity-0 transition-all duration-500 ease-in-out group-hover:opacity-100 group-hover:scale-105"
                        />
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ShoppingBag className="w-8 h-8 text-white/20" />
                    </div>
                  )}
                  {/* Remove button */}
                  <button
                    onClick={(e) => { e.preventDefault(); removeFromWishlist(product_id); }}
                    className="absolute top-3 right-3 p-2 bg-black/60 backdrop-blur-sm border border-white/20 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500 hover:border-red-500"
                    aria-label="Remove from wishlist"
                  >
                    <Bookmark className="w-3.5 h-3.5 fill-current" />
                  </button>
                </Link>
                {/* Info */}
                <div className="mt-2 space-y-0.5 px-2.5 sm:px-3 pb-1">
                  <Link href={`/products/${products.slug}`} prefetch={true} className="block">
                    <p className="font-sans text-[13px] sm:text-sm font-medium tracking-[-0.01em] text-white leading-snug truncate group-hover:underline underline-offset-2">
                      {products.name}
                    </p>
                  </Link>
                  {isUpcomingProduct(products) ? (
                    <span className="font-sans text-xs sm:text-[13px] font-medium uppercase tracking-wider text-amber-400 block">
                      Upcoming
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="font-sans text-xs sm:text-[13px] font-normal text-white/60 tracking-normal">
                        INR {products.price.toLocaleString("en-IN")}
                      </span>
                      {products.compare_at_price && (
                        <span className="font-sans text-[11px] sm:text-xs font-normal text-white/35 line-through">
                          INR {products.compare_at_price.toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
