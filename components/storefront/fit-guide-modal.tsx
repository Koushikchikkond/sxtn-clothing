"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { X, Info, Check, ArrowRight, ArrowLeft, Ruler, Sparkles } from "lucide-react";
import type { ProductFitNoteType } from "@/lib/product-status";
import type { ProductFitNoteContent } from "@/lib/fit-notes";
import type { SizeGuideEntry } from "@/types/database.types";
import { SIZE_MEASURES } from "@/lib/size-guide";
import {
  heightToCm,
  isBottomWearSizeChart,
  recommendProductSize,
  type SizeFitPreference,
  type SizeRecommendationResult,
} from "@/lib/size-recommender";
import { cn } from "@/lib/utils";

// Cloudflare R2 Public URL with local fallback
const R2_IMAGE_URL =
  "https://pub-424a99ce2b4c4f80be87dfa7907a0911.r2.dev/site/fit-guide-boxy-vs-regular.webp";
const LOCAL_FALLBACK_URL = "/images/fit-guide.webp";

interface FitGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSkip?: () => void;
  onSelectSize?: (size: string) => void;
  onConfirm?: (size?: string) => void;
  mode?: "select" | "confirm" | "view";
  fitType?: ProductFitNoteType;
  sizeFinderEnabled?: boolean;
  fitNoteContent?: ProductFitNoteContent | null;
  availableVariants?: Array<{ size: string; stock: number }>;
  sizeChart?: SizeGuideEntry[] | null;
  selectedSize?: string | null;
}

export function FitGuideModal({
  isOpen,
  onClose,
  onSkip,
  onSelectSize,
  onConfirm,
  mode = "confirm",
  fitType = "boxy",
  sizeFinderEnabled = true,
  fitNoteContent,
  availableVariants = [],
  sizeChart = null,
  selectedSize,
}: FitGuideModalProps) {
  const [imgSrc, setImgSrc] = useState(R2_IMAGE_URL);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 2 measurement inputs
  const [heightUnit, setHeightUnit] = useState<"cm" | "inch">("cm");
  const [heightCmInput, setHeightCmInput] = useState("");
  const [heightFeetInput, setHeightFeetInput] = useState("");
  const [heightInchesInput, setHeightInchesInput] = useState("");
  const [weightKgInput, setWeightKgInput] = useState("");
  const [waistUnit, setWaistUnit] = useState<"in" | "cm">("in");
  const [waistInput, setWaistInput] = useState("");
  const [fitPreference, setFitPreference] = useState<SizeFitPreference>("regular");
  const [heightError, setHeightError] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<SizeRecommendationResult | null>(
    null
  );

  // Reset step whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setHeightError(null);
    }
  }, [isOpen]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isConfirmMode = mode === "confirm" && typeof onConfirm === "function";
  const isNormalFit = fitType === "normal";
  const isBottomWear = isBottomWearSizeChart(sizeChart);

  const alertTitle =
    fitNoteContent?.title?.trim() ||
    (isNormalFit ? "Fit Note: Size Confirmation" : "Fit Note: Boxy vs Regular");

  const liveHeightCm = heightToCm({
    unit: heightUnit,
    cm: heightCmInput,
    feet: heightFeetInput,
    inches: heightInchesInput,
  });

  const handleSkipAction = () => {
    onSkip?.();
    if (isConfirmMode) {
      onConfirm?.(selectedSize ?? undefined);
    }
    onClose();
  };

  const handleCalculateSuggestion = (e: React.FormEvent) => {
    e.preventDefault();
    const cm = heightToCm({
      unit: heightUnit,
      cm: heightCmInput,
      feet: heightFeetInput,
      inches: heightInchesInput,
    });

    if (cm === null || cm < 100 || cm > 240) {
      setHeightError(
        heightUnit === "cm"
          ? "Please enter your height in cm (between 100 and 240 cm)."
          : "Please enter a valid height in ft / inches (e.g. 5 ft 8 in)."
      );
      return;
    }

    setHeightError(null);
    const weightVal = weightKgInput.trim() ? Number(weightKgInput) : null;
    const safeWeight =
      weightVal !== null && Number.isFinite(weightVal) && weightVal > 20 && weightVal < 250
        ? weightVal
        : null;

    const rawWaist = waistInput.trim() ? Number(waistInput) : null;
    const waistInches =
      rawWaist !== null && Number.isFinite(rawWaist) && rawWaist > 0
        ? waistUnit === "cm"
          ? Math.round((rawWaist / 2.54) * 10) / 10
          : rawWaist
        : null;
    const safeWaistInches =
      waistInches !== null && waistInches >= 20 && waistInches <= 60
        ? waistInches
        : null;

    const result = recommendProductSize({
      heightCm: cm,
      weightKg: safeWeight,
      waistInches: safeWaistInches,
      fitPreference,
      fitType,
      availableVariants,
      sizeChart,
    });

    setRecommendation(result);
    setStep(3);
  };

  const handleApplySize = (chosenSize: string) => {
    onSelectSize?.(chosenSize);
    if (isConfirmMode) {
      onConfirm?.(chosenSize);
    }
    onClose();
  };

  // Suggested size button fallback if best match is out of stock
  const targetSuggestedSize = recommendation
    ? recommendation.isRecommendedInStock
      ? recommendation.recommendedSize
      : recommendation.closestInStockSize || recommendation.recommendedSize
    : selectedSize || "";

  const matchedMeasurements =
    recommendation && Array.isArray(sizeChart)
      ? sizeChart.find(
          (entry) =>
            entry.size?.trim().toUpperCase() ===
            recommendation.recommendedSize.trim().toUpperCase()
        )
      : undefined;

  const measurementSummary = matchedMeasurements
    ? SIZE_MEASURES.map((m) => {
        const val = matchedMeasurements[m.key];
        return val != null && String(val).trim() !== "" ? `${m.label}: ${val}"` : null;
      }).filter((x): x is string => Boolean(x))
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fit-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm sm:max-w-md max-h-[92dvh] overflow-y-auto bg-[#111111] border border-white/15 rounded-sm p-4 sm:p-6 text-white shadow-2xl select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {step === 1 ? (
              <Info className="w-4 h-4 text-white/80 shrink-0" />
            ) : step === 2 ? (
              <Ruler className="w-4 h-4 text-white/80 shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <h3
              id="fit-guide-title"
              className="font-display text-sm sm:text-base font-bold uppercase tracking-wider text-white truncate"
            >
              {step === 1
                ? alertTitle
                : step === 2
                ? "Find Your Size"
                : "Recommended Size"}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {sizeFinderEnabled && (
              <span className="text-[10px] font-mono uppercase tracking-widest text-white/45">
                {step} / 3
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fit guide"
              className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-sm transition-colors touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step Progress Dots (when Size Finder enabled) */}
        {sizeFinderEnabled && (
          <div className="grid grid-cols-3 gap-1.5 mb-4" aria-hidden="true">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1 rounded-full transition-colors",
                  idx <= step ? "bg-white" : "bg-white/15"
                )}
              />
            ))}
          </div>
        )}

        {/* ── STEP 1: Fit Note Alert ───────────────────────────── */}
        {step === 1 && (
          <>
            {!isNormalFit && (
              <div className="relative w-full aspect-[2/1] max-h-40 sm:max-h-48 bg-white rounded-sm overflow-hidden mb-4 border border-white/10">
                <Image
                  src={imgSrc}
                  alt="Regular Fit vs Boxy Fit Silhouette Guide"
                  fill
                  sizes="(max-width: 640px) 90vw, 420px"
                  className="object-contain"
                  priority
                  onError={() => {
                    if (imgSrc !== LOCAL_FALLBACK_URL) {
                      setImgSrc(LOCAL_FALLBACK_URL);
                    }
                  }}
                />
              </div>
            )}

            <div className="space-y-2.5 mb-5 text-xs sm:text-sm text-sxtn-gray-200 leading-relaxed font-normal">
              {fitNoteContent?.message ? (
                <p className="whitespace-pre-line">{fitNoteContent.message}</p>
              ) : isNormalFit ? (
                <>
                  <p>
                    This piece has a{" "}
                    <strong className="text-white font-semibold">
                      Standard Regular Fit
                    </strong>{" "}
                    — designed to match your normal size.
                  </p>
                  <p className="text-white/60 text-[11px] sm:text-xs">
                    Check your best fit using your height in the next step, or skip if you already know your size.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Our t-shirts and hoodies are designed with a signature{" "}
                    <strong className="text-white font-semibold">Boxy Fit</strong> — cut with
                    dropped shoulders, a wider chest, and a relaxed streetwear drape.
                  </p>
                  <p className="text-white/60 text-[11px] sm:text-xs">
                    💡 <strong className="text-white/90">Sizing tip:</strong> If you prefer a traditional fitted silhouette, we recommend choosing one size smaller.
                  </p>
                </>
              )}

              {selectedSize && (
                <p className="text-white font-mono text-xs pt-1">
                  Selected size:{" "}
                  <span className="underline font-bold text-white">{selectedSize}</span>
                </p>
              )}
            </div>

            {sizeFinderEnabled ? (
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSkipAction}
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  className="w-full sm:w-auto shrink-0 h-11 sm:h-12 px-5 inline-flex items-center justify-center border border-white/25 text-white/80 hover:text-white hover:border-white/50 font-display font-bold text-xs sm:text-sm tracking-wider uppercase leading-none transition-colors rounded-sm cursor-pointer"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  className="w-full sm:w-auto sm:flex-1 h-11 sm:h-12 px-5 inline-flex items-center justify-center gap-2 bg-white text-black hover:bg-white/90 font-display font-bold text-xs sm:text-sm tracking-widest uppercase leading-none transition-colors rounded-sm cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto shrink-0 h-11 sm:h-12 px-5 inline-flex items-center justify-center border border-white/20 text-white/70 hover:text-white hover:border-white/40 font-display font-bold text-xs sm:text-sm tracking-wider uppercase leading-none transition-colors rounded-sm cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSkip?.();
                    if (isConfirmMode) {
                      onConfirm?.(selectedSize ?? undefined);
                    }
                    onClose();
                  }}
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  className="w-full sm:w-auto sm:flex-1 h-11 sm:h-12 px-5 inline-flex items-center justify-center gap-2 bg-white text-black hover:bg-white/90 font-display font-bold text-xs sm:text-sm tracking-widest uppercase leading-none transition-colors rounded-sm cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{isConfirmMode ? "Understood & Add to Bag" : "Understood"}</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* ── STEP 2: Height (Required) + Optional Weight & Fit ─ */}
        {step === 2 && sizeFinderEnabled && (
          <form onSubmit={handleCalculateSuggestion} className="space-y-4">
            {/* Height Unit Toggle */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="text-xs font-bold uppercase tracking-wider text-white">
                  Height <span className="text-amber-400">*</span>
                </label>
                <div className="inline-flex border border-white/25 rounded-sm overflow-hidden">
                  {(["cm", "inch"] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => {
                        setHeightUnit(unit);
                        setHeightError(null);
                      }}
                      className={cn(
                        "px-3 py-1 text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer",
                        heightUnit === unit
                          ? "bg-white text-black font-bold"
                          : "bg-transparent text-white/60 hover:text-white"
                      )}
                    >
                      {unit === "cm" ? "CM" : "INCH / FT"}
                    </button>
                  ))}
                </div>
              </div>

              {heightUnit === "cm" ? (
                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="100"
                    max="240"
                    step="0.5"
                    value={heightCmInput}
                    onChange={(e) => {
                      setHeightCmInput(e.target.value);
                      setHeightError(null);
                    }}
                    placeholder="e.g. 173"
                    autoFocus
                    className="w-full h-11 bg-black border border-white/25 focus:border-white px-3.5 pr-12 text-sm font-medium text-white outline-none rounded-sm"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-white/45 uppercase">
                    cm
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="8"
                        value={heightFeetInput}
                        onChange={(e) => {
                          setHeightFeetInput(e.target.value);
                          setHeightError(null);
                        }}
                        placeholder="5"
                        autoFocus
                        className="w-full h-11 bg-black border border-white/25 focus:border-white px-3.5 pr-10 text-sm font-medium text-white outline-none rounded-sm"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-white/45">
                        ft
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="90"
                        step="0.5"
                        value={heightInchesInput}
                        onChange={(e) => {
                          setHeightInchesInput(e.target.value);
                          setHeightError(null);
                        }}
                        placeholder="8"
                        className="w-full h-11 bg-black border border-white/25 focus:border-white px-3.5 pr-10 text-sm font-medium text-white outline-none rounded-sm"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-white/45">
                        in
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-white/45">
                    Enter feet &amp; inches (e.g. 5 ft 8 in) or leave ft blank and type total inches.
                    {liveHeightCm && liveHeightCm >= 100 && liveHeightCm <= 240
                      ? ` ≈ ${Math.round(liveHeightCm)} cm`
                      : ""}
                  </p>
                </div>
              )}

              {heightError && (
                <p className="mt-1.5 text-xs text-amber-400">{heightError}</p>
              )}
            </div>

            {/* Weight (Optional) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/75 mb-2">
                Weight <span className="text-white/40 font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  min="25"
                  max="220"
                  step="0.5"
                  value={weightKgInput}
                  onChange={(e) => setWeightKgInput(e.target.value)}
                  placeholder="e.g. 68"
                  className="w-full h-11 bg-black border border-white/20 focus:border-white px-3.5 pr-12 text-sm font-medium text-white outline-none rounded-sm"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-white/45 uppercase">
                  kg
                </span>
              </div>
            </div>

            {/* Waist (Optional - shown for Bottomwear / Sweatpants) */}
            {isBottomWear && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-white/75">
                    Waist <span className="text-white/40 font-normal">(Optional)</span>
                  </label>
                  <div className="inline-flex border border-white/25 rounded-sm overflow-hidden">
                    {(["in", "cm"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setWaistUnit(u)}
                        className={cn(
                          "px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider transition-colors cursor-pointer",
                          waistUnit === u
                            ? "bg-white text-black font-bold"
                            : "bg-transparent text-white/60 hover:text-white"
                        )}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={waistUnit === "in" ? "20" : "50"}
                    max={waistUnit === "in" ? "60" : "150"}
                    step="0.5"
                    value={waistInput}
                    onChange={(e) => setWaistInput(e.target.value)}
                    placeholder={waistUnit === "in" ? "e.g. 32" : "e.g. 81"}
                    className="w-full h-11 bg-black border border-white/20 focus:border-white px-3.5 pr-12 text-sm font-medium text-white outline-none rounded-sm"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-white/45 uppercase">
                    {waistUnit}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-white/45">
                  Height predicts bottom length; waist &amp; weight refine waist and thigh fit.
                </p>
              </div>
            )}

            {/* Fit Preference (Optional) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/75 mb-2">
                How Do You Prefer It To Fit?{" "}
                <span className="text-white/40 font-normal">(Optional)</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "fitted", label: "Fitted" },
                    { key: "regular", label: "Regular" },
                    { key: "oversized", label: "Oversized" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFitPreference(opt.key)}
                    className={cn(
                      "h-10 border text-[11px] font-display font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer",
                      fitPreference === opt.key
                        ? "bg-white text-black border-white"
                        : "bg-transparent text-white/70 border-white/20 hover:border-white/50"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 sm:flex-none h-11 sm:h-12 px-3.5 border border-white/20 text-white/70 hover:text-white inline-flex items-center justify-center gap-1.5 text-xs font-display font-bold uppercase tracking-wider leading-none rounded-sm cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleSkipAction}
                  className="flex-1 sm:flex-none h-11 sm:h-12 px-4 border border-white/25 text-white/80 hover:text-white inline-flex items-center justify-center text-xs font-display font-bold uppercase tracking-wider leading-none rounded-sm cursor-pointer"
                >
                  Skip
                </button>
              </div>
              <button
                type="submit"
                style={{ WebkitTapHighlightColor: "transparent" }}
                className="w-full sm:w-auto sm:flex-1 h-11 sm:h-12 px-5 inline-flex items-center justify-center gap-2 bg-white text-black hover:bg-white/90 font-display font-bold text-xs sm:text-sm tracking-widest uppercase leading-none transition-colors rounded-sm cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </form>
        )}

        {/* ── STEP 3: Size Recommendation Result ───────────────── */}
        {step === 3 && sizeFinderEnabled && (
          <div className="space-y-4">
            {recommendation ? (
              <div className="bg-white/[0.04] border border-white/20 p-4 rounded-sm text-center space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/55 block">
                  Recommended Size For You
                </span>
                <div className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
                  {targetSuggestedSize}
                </div>
                <p className="text-xs text-white/65">{recommendation.reason}</p>

                {!recommendation.isRecommendedInStock && (
                  <p className="text-xs text-amber-400 bg-amber-400/10 border border-amber-400/30 px-3 py-1.5 rounded-sm">
                    Size {recommendation.recommendedSize} is currently out of stock
                    {recommendation.closestInStockSize
                      ? ` — suggesting closest in-stock size ${recommendation.closestInStockSize}.`
                      : "."}
                  </p>
                )}

                {measurementSummary.length > 0 && (
                  <div className="pt-2 border-t border-white/10 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] font-mono text-white/55">
                    {measurementSummary.map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </div>
                )}

                {selectedSize && selectedSize !== targetSuggestedSize && (
                  <p className="text-[11px] text-white/55 pt-1">
                    You tapped <strong className="text-white">{selectedSize}</strong> · We suggest{" "}
                    <strong className="text-white">{targetSuggestedSize}</strong>
                  </p>
                )}
              </div>
            ) : (
              <div className="bg-white/[0.04] border border-white/20 p-4 rounded-sm text-center text-xs text-white/70">
                Could not compute a suggestion for this item — please check the Size Guide table.
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
              {selectedSize && targetSuggestedSize !== selectedSize && (
                <button
                  type="button"
                  onClick={() => handleApplySize(selectedSize)}
                  className="w-full sm:w-auto shrink-0 h-11 sm:h-12 px-4 inline-flex items-center justify-center border border-white/25 text-white/80 hover:text-white font-display font-bold text-xs tracking-wider uppercase leading-none rounded-sm cursor-pointer"
                >
                  Keep {selectedSize}
                </button>
              )}
              {targetSuggestedSize && (
                <button
                  type="button"
                  onClick={() => handleApplySize(targetSuggestedSize)}
                  style={{ WebkitTapHighlightColor: "transparent" }}
                  className="w-full sm:w-auto sm:flex-1 h-11 sm:h-12 px-4 inline-flex items-center justify-center gap-2 bg-white text-black hover:bg-white/90 font-display font-bold text-xs sm:text-sm tracking-widest uppercase leading-none transition-colors rounded-sm cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>
                    {isConfirmMode
                      ? `Use ${targetSuggestedSize} & Add to Bag`
                      : `Select Size ${targetSuggestedSize}`}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] font-mono uppercase tracking-wider text-white/50">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="hover:text-white underline underline-offset-4 cursor-pointer"
              >
                ← Change Height
              </button>
              <button
                type="button"
                onClick={handleSkipAction}
                className="hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Skip
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
