"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus, Minus, CornerDownRight } from "lucide-react";
import type { HeroBannerConfig, HeroBannerSlide, HeroBannerTag } from "@/lib/hero-banner";

interface HeroBannerSliderProps {
  banner: HeroBannerConfig;
}

export function HeroBannerSlider({ banner }: HeroBannerSliderProps) {
  // Extract slides from banner; fallback to single slide if no slides array
  const slides: HeroBannerSlide[] =
    banner.slides && banner.slides.length > 0
      ? banner.slides
      : [
          {
            id: "1",
            desktop_url: banner.desktop_url,
            mobile_url: banner.mobile_url,
            alt_text: banner.alt_text,
          },
        ];

  const total = slides.length;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [activeTagKey, setActiveTagKey] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  const nextSlide = useCallback(() => {
    setActiveTagKey(null);
    setCurrentIdx((prev) => (prev + 1) % total);
  }, [total]);

  const prevSlide = useCallback(() => {
    setActiveTagKey(null);
    setCurrentIdx((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goToSlide = (idx: number) => {
    setActiveTagKey(null);
    setCurrentIdx(idx);
  };

  // Auto-advance loop timer (pauses while a shopper opens a tagged product card)
  useEffect(() => {
    if (total <= 1 || isPaused || activeTagKey !== null) return;

    const interval = setInterval(() => {
      nextSlide();
    }, 5000); // 5 seconds per slide

    return () => clearInterval(interval);
  }, [total, isPaused, activeTagKey, nextSlide]);

  // Touch swipe support for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const diff = touchStartX.current - touchEndX.current;
    const threshold = 50; // min swipe distance in px

    if (diff > threshold) {
      // Swiped left -> next slide
      nextSlide();
    } else if (diff < -threshold) {
      // Swiped right -> prev slide
      prevSlide();
    }

    touchStartX.current = null;
    touchEndX.current = null;
  };

  const currentSlide = slides[currentIdx];

  const renderTagsLayer = (
    tags: HeroBannerTag[] | undefined,
    slideKey: string,
    visibilityClass: string
  ) => {
    if (!tags || tags.length === 0) return null;

    return (
      <div className={`absolute inset-0 z-30 pointer-events-none ${visibilityClass}`}>
        {tags.map((tag) => {
          const tagKey = `${slideKey}-${tag.id}`;
          const isOpen = activeTagKey === tagKey;
          const horizClass = tag.x > 55 ? "right-9 sm:right-10" : "left-9 sm:left-10";
          const vertClass = tag.y < 38 ? "top-0" : "bottom-0";

          return (
            <div
              key={tag.id}
              style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label={
                  isOpen
                    ? `Close ${tag.product_name || "product"} preview`
                    : `View ${tag.product_name || "tagged product"}`
                }
                aria-expanded={isOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTagKey(isOpen ? null : tagKey);
                }}
                className="group relative w-9 h-9 flex items-center justify-center rounded-full cursor-pointer touch-manipulation outline-none"
              >
                <span
                  className={`flex items-center justify-center w-7 h-7 rounded-full bg-white text-black shadow-lg ring-4 ring-white/25 transition-opacity ${
                    isOpen
                      ? "opacity-100 scale-100"
                      : "animate-hero-tag-blink group-hover:[animation:none] group-hover:opacity-100"
                  }`}
                >
                  {isOpen ? (
                    <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  )}
                </span>
              </button>

              {isOpen && (
                <Link
                  href={`/products/${tag.product_slug}`}
                  prefetch={true}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute ${horizClass} ${vertClass} z-40 block w-[144px] sm:w-[168px] bg-white text-black p-1.5 shadow-2xl border border-black/10 transition-transform hover:scale-[1.02]`}
                >
                  <div className="relative aspect-square w-full bg-zinc-100 overflow-hidden">
                    {tag.product_image ? (
                      <Image
                        src={tag.product_image}
                        alt={tag.product_name || "Shop tagged product"}
                        fill
                        className="object-cover"
                        sizes="170px"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-400 uppercase tracking-widest">
                        No Image
                      </div>
                    )}
                  </div>
                  <div className="pt-1.5 px-0.5 flex items-center justify-between gap-1.5">
                    <span className="text-[12px] sm:text-[13px] font-medium text-black truncate leading-tight">
                      {tag.product_name}
                    </span>
                    <CornerDownRight className="w-3.5 h-3.5 text-black/80 shrink-0" />
                  </div>
                </Link>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section
      className="relative h-screen w-full flex items-center justify-center overflow-hidden bg-black select-none"
      onClick={() => setActiveTagKey(null)}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      aria-label="Hero Carousel"
    >
      {/* ── Slide Images ────────────────────────────────────── */}
      <div className="absolute inset-0 z-0">
        {slides.map((slide, index) => {
          const isActive = index === currentIdx;
          const isNext = index === (currentIdx + 1) % total;
          const alt = slide.alt_text || banner.alt_text || `6XTN Hero ${index + 1}`;

          return (
            <div
              key={slide.id || index}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out pointer-events-none ${
                isActive ? "opacity-100 z-10" : "opacity-0 z-0"
              }`}
              aria-hidden={!isActive}
            >
              {/* Desktop Screen View (16:9 Landscape) */}
              <div className="hidden md:block absolute inset-0">
                <Image
                  src={slide.desktop_url || slide.mobile_url}
                  alt={alt}
                  fill
                  className="object-cover opacity-60"
                  priority={index === 0}
                  loading={index === 0 || isNext ? "eager" : "lazy"}
                  sizes="100vw"
                />
              </div>

              {/* Mobile Screen View (9:16 Portrait) */}
              <div className="block md:hidden absolute inset-0">
                <Image
                  src={slide.mobile_url || slide.desktop_url}
                  alt={alt}
                  fill
                  className="object-cover opacity-60"
                  priority={index === 0}
                  loading={index === 0 || isNext ? "eager" : "lazy"}
                  sizes="100vw"
                />
              </div>
            </div>
          );
        })}

        {/* Cinematic dark vignette / gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black pointer-events-none z-20" />
      </div>

      {/* ── Optional Shoppable '+' Tags Layer for Active Slide ── */}
      {currentSlide &&
        renderTagsLayer(
          currentSlide.desktop_tags,
          `desktop-${currentSlide.id || currentIdx}`,
          "hidden md:block"
        )}
      {currentSlide &&
        renderTagsLayer(
          currentSlide.mobile_tags,
          `mobile-${currentSlide.id || currentIdx}`,
          "block md:hidden"
        )}

      {/* ── Navigation Indicators (Shown when multiple slides exist) ── */}
      {total > 1 && (
        <div className="absolute bottom-10 left-0 right-0 z-30 flex items-center justify-center gap-2.5 px-4 pointer-events-auto">
          {slides.map((_, idx) => {
            const isActive = idx === currentIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => goToSlide(idx)}
                aria-label={`Go to slide ${idx + 1} of ${total}`}
                className={`group relative h-1.5 transition-all duration-300 rounded-full cursor-pointer touch-manipulation p-0 border-0 outline-none ${
                  isActive
                    ? "w-8 sm:w-10 bg-white"
                    : "w-2.5 sm:w-3 bg-white/30 hover:bg-white/60"
                }`}
              >
                <span className="sr-only">Slide {idx + 1}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
