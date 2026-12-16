import type { SizeGuideEntry } from "@/types/database.types";
import type { ProductFitNoteType } from "@/lib/product-status";
import { compareSizes } from "@/lib/size-guide";

export type SizeFitPreference = "fitted" | "regular" | "oversized";

export interface DefaultSizeBand {
  size: string;
  minHeightCm: number;
  maxHeightCm: number;
  minWeightKg: number;
  maxWeightKg: number;
}

export const DEFAULT_SIZE_BANDS: Record<string, DefaultSizeBand> = {
  XXS: { size: "XXS", minHeightCm: 145, maxHeightCm: 155, minWeightKg: 38, maxWeightKg: 48 },
  XS:  { size: "XS",  minHeightCm: 155, maxHeightCm: 163, minWeightKg: 44, maxWeightKg: 54 },
  S:   { size: "S",   minHeightCm: 163, maxHeightCm: 171, minWeightKg: 52, maxWeightKg: 65 },
  M:   { size: "M",   minHeightCm: 171, maxHeightCm: 178, minWeightKg: 63, maxWeightKg: 75 },
  L:   { size: "L",   minHeightCm: 178, maxHeightCm: 185, minWeightKg: 73, maxWeightKg: 86 },
  XL:  { size: "XL",  minHeightCm: 185, maxHeightCm: 192, minWeightKg: 84, maxWeightKg: 96 },
  "2XL": { size: "2XL", minHeightCm: 192, maxHeightCm: 200, minWeightKg: 94, maxWeightKg: 110 },
  XXL:   { size: "XXL", minHeightCm: 192, maxHeightCm: 200, minWeightKg: 94, maxWeightKg: 110 },
  "3XL": { size: "3XL", minHeightCm: 200, maxHeightCm: 212, minWeightKg: 108, maxWeightKg: 125 },
};

const BASE_RANK_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL"];

export function getDefaultSizeBand(size: string): {
  minHeightCm: string;
  maxHeightCm: string;
  minWeightKg: string;
  maxWeightKg: string;
} {
  const band = DEFAULT_SIZE_BANDS[size.trim().toUpperCase()];
  if (!band) {
    return { minHeightCm: "", maxHeightCm: "", minWeightKg: "", maxWeightKg: "" };
  }
  return {
    minHeightCm: String(band.minHeightCm),
    maxHeightCm: String(band.maxHeightCm),
    minWeightKg: String(band.minWeightKg),
    maxWeightKg: String(band.maxWeightKg),
  };
}

export function heightToCm(params: {
  unit: "cm" | "inch";
  cm?: string | number | null;
  feet?: string | number | null;
  inches?: string | number | null;
}): number | null {
  if (params.unit === "cm") {
    const val = Number(params.cm);
    return Number.isFinite(val) && val > 0 ? Math.round(val * 10) / 10 : null;
  }

  const ft = Number(params.feet || 0);
  const inc = Number(params.inches || 0);
  if (!Number.isFinite(ft) || !Number.isFinite(inc) || ft < 0 || inc < 0) {
    return null;
  }

  const totalInches = ft * 12 + inc;
  if (totalInches <= 0) return null;
  return Math.round(totalInches * 2.54 * 10) / 10;
}

function toFiniteNumber(val: string | number | undefined | null): number | null {
  if (val === undefined || val === null || String(val).trim() === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export interface SizeRecommendationResult {
  recommendedSize: string;
  isRecommendedInStock: boolean;
  closestInStockSize: string | null;
  source: "custom" | "algorithm";
  reason: string;
}

export function recommendProductSize(params: {
  heightCm: number;
  weightKg?: number | null;
  fitPreference?: SizeFitPreference;
  fitType: ProductFitNoteType;
  availableVariants: Array<{ size: string; stock: number }>;
  sizeChart?: SizeGuideEntry[] | null;
}): SizeRecommendationResult | null {
  const {
    heightCm,
    weightKg,
    fitPreference = "regular",
    fitType,
    availableVariants,
    sizeChart,
  } = params;

  if (!Number.isFinite(heightCm) || heightCm <= 0 || availableVariants.length === 0) {
    return null;
  }

  // Deduplicate sizes preserving total stock per size, sorted XS -> S -> M -> L...
  const stockBySize = new Map<string, number>();
  availableVariants.forEach((v) => {
    const sz = v.size.trim().toUpperCase();
    if (!sz) return;
    stockBySize.set(sz, Math.max(stockBySize.get(sz) ?? 0, Number(v.stock) || 0));
  });

  const sortedSizes = Array.from(stockBySize.keys()).sort(compareSizes);
  if (sortedSizes.length === 0) return null;

  const findClosestInStock = (targetSize: string): string | null => {
    if ((stockBySize.get(targetSize) ?? 0) > 0) return targetSize;
    const targetIdx = sortedSizes.indexOf(targetSize);
    let best: string | null = null;
    let bestDist = Infinity;
    sortedSizes.forEach((sz, idx) => {
      if ((stockBySize.get(sz) ?? 0) > 0) {
        const d = Math.abs(idx - targetIdx);
        if (d < bestDist) {
          bestDist = d;
          best = sz;
        }
      }
    });
    return best;
  };

  // 1. Check Admin per-size custom height/weight bounds if configured on size_chart
  const chartMap = new Map<string, SizeGuideEntry>();
  if (Array.isArray(sizeChart)) {
    sizeChart.forEach((entry) => {
      if (entry.size) chartMap.set(entry.size.trim().toUpperCase(), entry);
    });
  }

  const customCandidates = sortedSizes
    .map((sz, idx) => {
      const entry = chartMap.get(sz);
      const minH = toFiniteNumber(entry?.min_height_cm);
      const maxH = toFiniteNumber(entry?.max_height_cm);
      if (minH === null && maxH === null) return null;
      const minW = toFiniteNumber(entry?.min_weight_kg);
      const maxW = toFiniteNumber(entry?.max_weight_kg);

      const lowH = minH ?? (maxH! - 8);
      const highH = maxH ?? (minH! + 8);
      let penalty = 0;
      if (heightCm < lowH) penalty += lowH - heightCm;
      else if (heightCm > highH) penalty += heightCm - highH;

      // Slight tie-breaker toward midpoint of matching range
      penalty += Math.abs(heightCm - (lowH + highH) / 2) * 0.05;

      if (weightKg && Number.isFinite(weightKg) && (minW !== null || maxW !== null)) {
        const lowW = minW ?? (maxW! - 12);
        const highW = maxW ?? (minW! + 12);
        if (weightKg < lowW) penalty += (lowW - weightKg) * 0.6;
        else if (weightKg > highW) penalty += (weightKg - highW) * 0.6;
      }

      // Preference shift bias
      if (fitPreference === "fitted") penalty += idx * 0.4;
      if (fitPreference === "oversized") penalty -= idx * 0.4;

      // Slight preference for in-stock items on near-ties
      if ((stockBySize.get(sz) ?? 0) <= 0) penalty += 1.5;

      return { size: sz, penalty };
    })
    .filter((c): c is { size: string; penalty: number } => c !== null);

  if (customCandidates.length > 0) {
    customCandidates.sort((a, b) => a.penalty - b.penalty);
    const winner = customCandidates[0].size;
    const inStock = (stockBySize.get(winner) ?? 0) > 0;
    const parts = [`${Math.round(heightCm)} cm height`];
    if (weightKg && Number.isFinite(weightKg)) parts.push(`${Math.round(weightKg)} kg`);
    parts.push("store size range");

    return {
      recommendedSize: winner,
      isRecommendedInStock: inStock,
      closestInStockSize: findClosestInStock(winner),
      source: "custom",
      reason: `Matched from ${parts.join(" · ")}`,
    };
  }

  // 2. Built-in default smart algorithm
  let rankScore = 2; // M baseline
  if (heightCm < 155) rankScore = 0;
  else if (heightCm < 163) rankScore = 1 + (heightCm - 155) / 8 - 0.5;
  else if (heightCm < 171) rankScore = 2 + (heightCm - 163) / 8 - 0.5;
  else if (heightCm < 178) rankScore = 3 + (heightCm - 171) / 7 - 0.5;
  else if (heightCm < 185) rankScore = 4 + (heightCm - 178) / 7 - 0.5;
  else if (heightCm < 192) rankScore = 5 + (heightCm - 185) / 7 - 0.5;
  else if (heightCm < 200) rankScore = 6 + (heightCm - 192) / 8 - 0.5;
  else rankScore = 7;

  // Weight build adjustment when optional weight is supplied
  if (weightKg && Number.isFinite(weightKg) && weightKg > 0) {
    const idealWeightForHeight = Math.max(42, (heightCm - 104)); // e.g., 173 cm -> 69 kg
    const diffKg = weightKg - idealWeightForHeight;
    rankScore += Math.max(-0.85, Math.min(1.1, diffKg / 14));
  }

  // Cut + fit preference refinement
  if (fitType === "boxy") {
    if (fitPreference === "fitted") rankScore -= 0.7;
    else if (fitPreference === "regular") rankScore -= 0.15;
    else if (fitPreference === "oversized") rankScore += 0.35;
  } else {
    if (fitPreference === "fitted") rankScore -= 0.35;
    else if (fitPreference === "oversized") rankScore += 0.75;
  }

  const clampedRank = Math.max(0, Math.min(BASE_RANK_SIZES.length - 1, Math.round(rankScore)));
  const idealSize = BASE_RANK_SIZES[clampedRank];

  // Snap to closest size actually sold by this product
  let bestSize = sortedSizes[0];
  let bestDiff = Infinity;
  sortedSizes.forEach((sz) => {
    const norm = sz === "XXL" ? "2XL" : sz === "XXXL" ? "3XL" : sz;
    const band = DEFAULT_SIZE_BANDS[norm];
    const szRank = band ? BASE_RANK_SIZES.indexOf(norm) : -1;
    const diff = szRank >= 0 ? Math.abs(szRank - rankScore) : Math.abs(compareSizes(sz, idealSize));
    const stockPenalty = (stockBySize.get(sz) ?? 0) > 0 ? 0 : 0.6;
    if (diff + stockPenalty < bestDiff) {
      bestDiff = diff + stockPenalty;
      bestSize = sz;
    }
  });

  const inStock = (stockBySize.get(bestSize) ?? 0) > 0;
  const details = [`${Math.round(heightCm)} cm`];
  if (weightKg && Number.isFinite(weightKg)) details.push(`${Math.round(weightKg)} kg`);
  details.push(fitType === "boxy" ? "Boxy cut" : "Regular cut");
  if (fitPreference !== "regular") details.push(`${fitPreference} feel`);

  return {
    recommendedSize: bestSize,
    isRecommendedInStock: inStock,
    closestInStockSize: findClosestInStock(bestSize),
    source: "algorithm",
    reason: `Calculated for ${details.join(" · ")}`,
  };
}
