import type { SizeGuideEntry } from "@/types/database.types";

export const SIZE_MEASURES = [
  { key: "length", label: "Length", placeholder: "e.g. 26" },
  { key: "chest", label: "Chest", placeholder: "e.g. 46" },
  { key: "shoulder", label: "Shoulder", placeholder: "e.g. 21" },
  { key: "sleeves", label: "Sleeves", placeholder: "e.g. 9" },
  { key: "bust", label: "Bust", placeholder: "e.g. 38" },
  { key: "waist", label: "Waist", placeholder: "e.g. 32" },
  { key: "bottom", label: "Bottom", placeholder: "e.g. 40" },
  { key: "thigh", label: "Thigh", placeholder: "e.g. 24" },
] as const;

export type SizeMeasureKey = (typeof SIZE_MEASURES)[number]["key"];

export const ALL_MEASURE_KEYS: SizeMeasureKey[] = SIZE_MEASURES.map((m) => m.key);

const SIZE_ORDER: Record<string, number> = {
  XXS: 0,
  "2XS": 0,
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
  XXL: 6,
  "2XL": 6,
  XXXL: 7,
  "3XL": 7,
  "4XL": 8,
  "5XL": 9,
  FREE: 100,
  "FREE SIZE": 100,
  "ONE SIZE": 100,
};

export function compareSizes(a: string, b: string): number {
  const normA = String(a ?? "").trim().toUpperCase();
  const normB = String(b ?? "").trim().toUpperCase();

  const rankA = SIZE_ORDER[normA];
  const rankB = SIZE_ORDER[normB];

  if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
  if (rankA !== undefined) return -1;
  if (rankB !== undefined) return 1;

  const numA = Number(normA);
  const numB = Number(normB);
  if (Number.isFinite(numA) && Number.isFinite(numB) && normA !== "" && normB !== "") {
    return numA - numB;
  }

  return normA.localeCompare(normB);
}

export function sortSizes(sizes: Array<string | null | undefined>): string[] {
  return Array.from(
    new Set(sizes.map((s) => String(s ?? "").trim()).filter(Boolean))
  ).sort(compareSizes);
}

export function getActiveMeasuresFromChart(
  chart: SizeGuideEntry[] | null | undefined
): SizeMeasureKey[] {
  if (!Array.isArray(chart) || chart.length === 0) return [];
  const present = SIZE_MEASURES.filter((m) =>
    chart.some((row) => row[m.key] != null && String(row[m.key]).trim() !== "")
  ).map((m) => m.key);
  return present;
}
