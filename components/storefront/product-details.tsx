"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { Product, ProductImage, ProductVariant, SizeGuideEntry } from "@/types/database.types";
import { cn } from "@/lib/utils";
import { WishlistButton } from "@/components/storefront/wishlist-button";
import { NotifyMeModal } from "@/components/storefront/notify-me-modal";
import { FitGuideModal } from "@/components/storefront/fit-guide-modal";
import { flyProductToBasket } from "@/lib/cart-flight";
import { playCartAddSound, unlockCartSound } from "@/lib/cart-sound";
import { getProductFitNote, isSizeFinderEnabled, isUpcomingProduct } from "@/lib/product-status";
import type { ProductFitNoteContent } from "@/lib/fit-notes";
import { SIZE_MEASURES, compareSizes, getActiveMeasuresFromChart, sortSizes } from "@/lib/size-guide";
import { trackMetaAddToCart, trackMetaViewContent } from "@/lib/meta-pixel";
import { Info } from "lucide-react";

interface ProductDetailsProps {
  product: Product;
  images: ProductImage[];
  variants: ProductVariant[];
  fitNoteContent?: ProductFitNoteContent | null;
}

export function ProductDetails({
  product,
  images,
  variants,
  fitNoteContent = null,
}: ProductDetailsProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const addToBagBtnRef = useRef<HTMLButtonElement>(null);

  // Fit Guide Modal state
  const [showFitGuide, setShowFitGuide] = useState(false);
  const [fitGuideMode, setFitGuideMode] = useState<"select" | "confirm" | "view">("confirm");
  const [fitCheckHandled, setFitCheckHandled] = useState(false);

  // Touch swipe state
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);

  const hasMultipleImages = images && images.length > 1;
  const activeImage = (images && images[activeImageIndex]) || images?.[0];

  const handlePrevImage = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!hasMultipleImages) return;
    setActiveImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImage = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!hasMultipleImages) return;
    setActiveImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
    setTouchStartY(e.touches[0].clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || touchStartY === null) return;
    const diffX = touchStartX - e.changedTouches[0].clientX;
    const diffY = touchStartY - e.changedTouches[0].clientY;

    // Must be predominantly horizontal gesture exceeding 40px
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 40) {
      if (diffX > 0) {
        handleNextImage();
      } else {
        handlePrevImage();
      }
    }
    setTouchStartX(null);
    setTouchStartY(null);
  };

  // Only access Zustand store after client hydration to prevent mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Meta Pixel Standard Event: ViewContent
  useEffect(() => {
    trackMetaViewContent({
      contentId: product.id,
      contentName: product.name,
      value: product.price,
      currency: "INR",
    });
  }, [product.id, product.name, product.price]);

  // Extract unique sizes in canonical order (XS -> S -> M -> L -> XL...)
  const sizes = sortSizes(variants.map((v) => v.size));

  // Find the selected variant based on size
  const selectedVariant = selectedSize
    ? variants.find((v) => v.size === selectedSize)
    : null;

  // Determine current price & upcoming status
  const isUpcoming = isUpcomingProduct(product);
  const currentPrice = selectedVariant?.price_override ?? product.price;
  const isOutOfStock = !isUpcoming && !!(selectedSize && (!selectedVariant || selectedVariant.stock <= 0));

  // Fit note mode & optional interactive size finder configured in Admin
  const fitNoteType = getProductFitNote(product);
  const isBoxyFit = fitNoteType === "boxy";
  const sizeFinderEnabled = isSizeFinderEnabled(product);

  // Dynamic Size Chart resolution (custom product size chart or sensible default)
  const isHoodie =
    product.product_type === "hoodie" ||
    (Array.isArray(product.size_chart) &&
      product.size_chart.some((e) => e.shoulder != null && e.shoulder !== ""));

  const defaultTeeChart: SizeGuideEntry[] = [
    { size: "S", chest: "46", length: "24" },
    { size: "M", chest: "48", length: "25" },
    { size: "L", chest: "50", length: "26" },
    { size: "XL", chest: "52", length: "27" },
    { size: "2XL", chest: "54", length: "28" },
  ];

  const defaultHoodieChart: SizeGuideEntry[] = [
    { size: "S", chest: "46", length: "26", shoulder: "21" },
    { size: "M", chest: "48", length: "27", shoulder: "22" },
    { size: "L", chest: "50", length: "28", shoulder: "23" },
    { size: "XL", chest: "52", length: "29", shoulder: "24" },
    { size: "2XL", chest: "54", length: "30", shoulder: "25" },
  ];

  const rawSizeChart: SizeGuideEntry[] =
    Array.isArray(product.size_chart) && product.size_chart.length > 0
      ? product.size_chart
      : isHoodie
      ? defaultHoodieChart
      : defaultTeeChart;

  const activeSizeChart: SizeGuideEntry[] = [...rawSizeChart].sort((a, b) =>
    compareSizes(a.size, b.size)
  );

  const detectedMeasures = getActiveMeasuresFromChart(activeSizeChart);
  const visibleMeasures =
    detectedMeasures.length > 0
      ? SIZE_MEASURES.filter((m) => detectedMeasures.includes(m.key))
      : SIZE_MEASURES.slice(0, 2); // Length & Chest fallback

  function handleFitGuideConfirm(overrideSize?: string) {
    setFitCheckHandled(true);
    handleAddToCart(true, overrideSize);
  }

  async function handleAddToCart(
    skipFitNotice?: boolean | React.MouseEvent,
    overrideSize?: string
  ) {
    const shouldSkip = typeof skipFitNotice === "boolean" ? skipFitNotice : false;
    const effectiveSize = overrideSize || selectedSize;
    const effectiveVariant = effectiveSize
      ? variants.find((v) => v.size === effectiveSize)
      : null;

    if (!effectiveSize || !effectiveVariant) {
      setSizeError(true);
      setTimeout(() => setSizeError(false), 2000);
      return;
    }

    if (!mounted) return;

    // Show configured Fit Note popup when customer adds to bag if not yet handled
    if (!shouldSkip && !fitCheckHandled) {
      setFitGuideMode("confirm");
      setShowFitGuide(true);
      return;
    }

    // Client-side stock guard
    const availableStock = effectiveVariant.stock ?? 0;
    if (availableStock <= 0) return;

    const { useCartStore } = await import("@/lib/stores/cart.store");
    const cartItems = useCartStore.getState().items;
    const existingInCart = cartItems.find((i) => i.variantId === effectiveVariant.id);
    const currentInCart = existingInCart?.quantity ?? 0;

    // Cap requested qty to what's actually available beyond what's already in bag
    const canAdd = Math.max(0, availableStock - currentInCart);
    if (canAdd === 0) {
      setSizeError(true);
      setTimeout(() => setSizeError(false), 2000);
      return;
    }
    const effectiveQty = Math.min(qty, canAdd);
    unlockCartSound();
    const addItem = useCartStore.getState().addItem;
    const itemImage = images[activeImageIndex]?.url || images[0]?.url || "";

    // 21st.dev Parabolic Bezier arc flight animation into the shopping bag
    flyProductToBasket({
      startElement: addToBagBtnRef.current,
      imageUrl: itemImage,
      onImpact: () => {
        playCartAddSound();
        for (let i = 0; i < effectiveQty; i++) {
          addItem({
            variantId: effectiveVariant.id,
            productId: product.id,
            productSlug: product.slug,
            name: product.name,
            imageUrl: itemImage,
            price: effectiveVariant.price_override ?? product.price,
            size: effectiveSize,
            color: effectiveVariant.color,
            stock: availableStock,
          });
        }
        trackMetaAddToCart({
          contentId: product.id,
          contentName: product.name,
          value: (effectiveVariant.price_override ?? product.price) * effectiveQty,
          numItems: effectiveQty,
          currency: "INR",
        });
        setAdded(true);
        setTimeout(() => setAdded(false), 2000);
      },
    });
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16 items-start">

      {/* ── Image Gallery ──────────────────────────────────────────── */}
      <div className="flex flex-col-reverse md:flex-row gap-4 md:sticky md:top-24 w-full">
        {/* Thumbnails */}
        {hasMultipleImages && (
          <div className="flex md:flex-col gap-3 overflow-x-auto md:overflow-visible no-scrollbar pb-2 md:pb-0">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImageIndex(idx)}
                aria-label={`View image ${idx + 1}`}
                className={cn(
                  "relative shrink-0 w-20 h-24 bg-sxtn-gray-900 border transition-all touch-manipulation",
                  activeImageIndex === idx
                    ? "border-white"
                    : "border-transparent opacity-60 hover:opacity-100"
                )}
              >
                <Image
                  src={img.url}
                  alt={img.alt_text || product.name}
                  fill
                  className="object-cover"
                  sizes="80px"
                />
              </button>
            ))}
          </div>
        )}

        {/* Main Image with Swipe & Slide Controls */}
        <div
          className="relative flex-1 aspect-[3/4] bg-sxtn-gray-900 overflow-hidden select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {activeImage ? (
            <Image
              key={activeImage.id || activeImageIndex}
              src={activeImage.url}
              alt={activeImage.alt_text || product.name}
              fill
              priority
              className="object-contain transition-opacity duration-300"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sxtn-gray-500 font-display tracking-widest">
              NO IMAGE
            </div>
          )}

          {/* Slide Counter / Indicator */}
          {hasMultipleImages && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 bg-black/70 backdrop-blur-sm border border-white/20 text-[11px] font-mono tracking-widest text-white/90 uppercase pointer-events-none">
              {activeImageIndex + 1} / {images.length}
            </div>
          )}
        </div>
      </div>

      {/* ── Product Info ────────────────────────────────────────────── */}
      <div className="flex flex-col pt-4 md:pt-10">
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold uppercase tracking-tight text-white mb-4 leading-tight">
          {product.name}
        </h1>

        {isUpcoming ? (
          <div className="mb-8 inline-flex items-center gap-2.5 border border-amber-400/40 bg-amber-400/10 px-4 py-2 self-start">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="font-display text-lg sm:text-xl font-bold uppercase tracking-widest text-amber-400">
              Upcoming
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-4 mb-8">
            <span className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight">
              INR {currentPrice.toLocaleString("en-IN")}
            </span>
            {product.compare_at_price && (
              <span className="text-base sm:text-lg text-white/40 line-through">
                INR {product.compare_at_price.toLocaleString("en-IN")}
              </span>
            )}
          </div>
        )}

        <div className="text-sm sm:text-base text-sxtn-gray-200 mb-10 leading-relaxed font-normal uppercase">
          <p>{product.description}</p>
        </div>

        {isUpcoming ? (
          <div className="mb-8 space-y-4">
            <div className="p-4 border border-white/15 bg-white/[0.03] text-xs sm:text-sm text-white/75 leading-relaxed">
              This drop is currently <strong className="text-white uppercase tracking-wider">Upcoming</strong> and not yet open for orders. Click <strong className="text-white">Notify Me</strong> below to receive an email with product details as soon as it goes live in our catalog.
            </div>
            <div className="flex items-center gap-3 w-full">
              <div className="flex-1">
                <NotifyMeModal
                  productId={product.id}
                  productName={product.name}
                  availableSizes={sizes}
                  mode="upcoming"
                  triggerClassName="w-full h-14 flex items-center justify-center gap-2 bg-white text-black hover:bg-white/90 font-display font-bold text-sm sm:text-base tracking-widest uppercase transition-colors"
                  buttonLabel="Notify Me When Live"
                />
              </div>
              <WishlistButton
                productId={product.id}
                productName={product.name}
                variant="button"
                className="shrink-0"
              />
            </div>
          </div>
        ) : (
          <>
        {/* Size Selector */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-white/60">
              Select Size
            </span>
            <button
              type="button"
              onClick={() => {
                setFitGuideMode("view");
                setShowFitGuide(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white uppercase tracking-wider underline underline-offset-4 decoration-white/40 hover:decoration-white transition-colors touch-manipulation"
            >
              <Info className="w-3.5 h-3.5" />
              {isBoxyFit ? "Fit Guide (Boxy vs Regular)" : "Fit Guide (Standard Fit)"}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {sizes.map((size) => {
              const variant = variants.find((v) => v.size === size);
              const isOOS = !variant || variant.stock <= 0;

              return (
                <button
                  key={size}
                  type="button"
                  disabled={isOOS}
                  onClick={() => {
                    if (!isOOS) {
                      setSelectedSize(size);
                      if (sizeFinderEnabled && !fitCheckHandled) {
                        setFitGuideMode("select");
                        setShowFitGuide(true);
                      }
                    }
                  }}
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  className={cn(
                    "h-14 border text-sm sm:text-base font-display font-bold uppercase tracking-wider touch-manipulation select-none",
                    isOOS
                      ? "opacity-30 cursor-not-allowed border-white/20 text-white/50"
                      : selectedSize === size
                      ? "border-white bg-white text-black"
                      : "border-white/20 text-white"
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-white/70 bg-white/[0.03] border border-white/10 px-3 py-2 rounded-sm">
            <div className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-white/70 shrink-0" />
              <span>
                {isBoxyFit
                  ? "Cut: Signature Boxy Fit (Relaxed & Dropped Shoulders)"
                  : "Cut: Standard Regular Fit (True to Size)"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFitGuideMode("view");
                setShowFitGuide(true);
              }}
              className="text-white underline underline-offset-2 hover:text-white/80 uppercase font-mono text-[11px] tracking-wider shrink-0 ml-2 touch-manipulation"
            >
              View Fit
            </button>
          </div>
        </div>

        {/* Size / stock error */}
        {sizeError && (
          <p className="text-amber-400 text-xs sm:text-sm text-center py-2 mb-3 bg-amber-400/10">
            {!selectedSize
              ? "Please select a size first"
              : "Maximum available stock already in your bag"}
          </p>
        )}

        {/* Quantity Selector */}
        <div className="mb-5">
          <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-white/60 block mb-3">
            Quantity
          </span>
          <div className="inline-flex items-center border border-white/20">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="h-12 w-12 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/5 transition-colors text-lg touch-manipulation select-none"
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span className="h-12 w-12 flex items-center justify-center font-display font-bold text-white text-base sm:text-lg select-none">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => {
                const maxQty = selectedVariant ? selectedVariant.stock : 10;
                setQty((q) => Math.min(maxQty, q + 1));
              }}
              disabled={selectedVariant ? qty >= selectedVariant.stock : false}
              className="h-12 w-12 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/5 transition-colors text-lg touch-manipulation select-none disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
          {selectedVariant && selectedVariant.stock > 0 && selectedVariant.stock <= 5 && (
            <p className="text-amber-400 text-xs mt-2">
              Only {selectedVariant.stock} left in stock
            </p>
          )}
        </div>

        {/* Add to Bag and Wishlist Action Group */}
        <div className="flex items-center gap-3 w-full">
          <button
            ref={addToBagBtnRef}
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            style={{ WebkitTapHighlightColor: "transparent" }}
            className={cn(
              "flex-1 h-14 flex items-center justify-center font-display font-bold text-base sm:text-lg tracking-widest uppercase touch-manipulation transition-colors duration-200",
              isOutOfStock
                ? "bg-white/10 text-white/40 cursor-not-allowed"
                : added
                ? "bg-green-500/20 text-green-400 border border-green-500/30"
                : "bg-white text-black hover:bg-white/90"
            )}
          >
            {isOutOfStock ? "Out of Stock" : added ? "✓ Added to Bag" : "Add to Bag"}
          </button>

          <WishlistButton
            productId={product.id}
            productName={product.name}
            variant="button"
            className="shrink-0"
          />
        </div>

        {/* Notify Me when Out of Stock */}
        {isOutOfStock && (
          <div className="mt-3">
            <NotifyMeModal
              productId={product.id}
              productName={product.name}
              variantId={selectedVariant?.id}
              size={selectedSize}
              availableSizes={sizes}
              triggerClassName="w-full h-12 flex items-center justify-center gap-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 font-display text-xs font-bold uppercase tracking-widest transition-colors"
              buttonLabel={`Notify Me When ${selectedSize || "Item"} Is Back`}
            />
          </div>
        )}
          </>
        )}


        <div className="mt-12 space-y-8 border-t border-white/10 pt-8">

          {/* Features */}
          {product.features && product.features.length > 0 && (
            <div className="border-t border-white/10 pt-6">
              <h4 className="font-display text-sm font-bold uppercase tracking-widest text-white mb-4">Features</h4>
              <ul className="space-y-2.5">
                {product.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm sm:text-base text-sxtn-gray-200 leading-relaxed uppercase">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-white/60 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Composition & Wash Care */}
          {product.wash_care && product.wash_care.length > 0 && (
            <div className="border-t border-white/10 pt-6">
              <h4 className="font-display text-sm font-bold uppercase tracking-widest text-white mb-4">Composition &amp; Wash Care</h4>
              <ul className="space-y-2.5">
                {product.wash_care.map((w, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm sm:text-base text-sxtn-gray-200 leading-relaxed uppercase">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-white/60 shrink-0" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Size Chart */}
          <div className="border-t border-white/10 pt-6">
            <h4 className="font-display text-sm font-bold uppercase tracking-widest text-white mb-4">
              Size Guide
            </h4>

            <div className="overflow-x-auto border border-white/10 rounded-sm">
              <table className="w-full text-sm sm:text-base text-left whitespace-nowrap">
                <thead className="bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3 font-display uppercase tracking-widest text-white font-normal border-r border-white/10">
                      Size (Inches)
                    </th>
                    {activeSizeChart.map((entry, idx) => (
                      <th
                        key={entry.size}
                        className={cn(
                          "px-4 py-3 font-display uppercase tracking-widest text-white font-normal text-center",
                          idx < activeSizeChart.length - 1 && "border-r border-white/10"
                        )}
                      >
                        {entry.size}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {visibleMeasures.map((measure) => (
                    <tr key={measure.key} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 font-medium text-white border-r border-white/10">
                        {measure.label}
                      </td>
                      {activeSizeChart.map((entry, idx) => (
                        <td
                          key={`${measure.key}-${entry.size}`}
                          className={cn(
                            "px-4 py-3 text-sxtn-gray-300 text-center",
                            idx < activeSizeChart.length - 1 && "border-r border-white/10"
                          )}
                        >
                          {entry[measure.key] || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-sxtn-gray-400 uppercase tracking-wider text-center">
              All in inches, expect tolerance by +/- 1in
            </p>
          </div>
        </div>
      </div>
      {/* Fit Guide & Size Recommender Modal */}
      <FitGuideModal
        isOpen={showFitGuide}
        onClose={() => setShowFitGuide(false)}
        onSkip={() => setFitCheckHandled(true)}
        onSelectSize={(chosenSize) => {
          setSelectedSize(chosenSize);
          setFitCheckHandled(true);
        }}
        onConfirm={handleFitGuideConfirm}
        mode={fitGuideMode}
        fitType={fitNoteType}
        sizeFinderEnabled={sizeFinderEnabled}
        fitNoteContent={fitNoteContent}
        availableVariants={variants.map((v) => ({ size: v.size, stock: v.stock }))}
        sizeChart={activeSizeChart}
        selectedSize={selectedSize}
      />
    </div>
  );
}
