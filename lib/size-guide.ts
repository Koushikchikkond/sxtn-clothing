import type { SizeGuideEntry } from "@/types/database.types";

export const SIZE_MEASURES = [
  { key: "length", label: "Length", placeholder: "e.g. 26" },
  { key: "chest", label: "Chest", placeholder: "e.g. 46" },
  { key: "shoulder", label: "Shoulder", placeholder: "e.g. 21" },
  { key: "sleeves", label: "Sleeves", placeholder: "e.g. 9" },
  { key: "bust", label: "Bust", placeholder: "e.g. 38" },
  { key: "waist", label: "Waist", placeholder: "e.g. 32" },
] as const;

export type SizeMeasureKey = (typeof SIZE_MEASURES)[number]["key"];

export const ALL_MEASURE_KEYS: SizeMeasureKey[] = SIZE_MEASURES.map((m) => m.key);

export function getActiveMeasuresFromChart(
  chart: SizeGuideEntry[] | null | undefined
): SizeMeasureKey[] {
  if (!Array.isArray(chart) || chart.length === 0) return [];
  const present = SIZE_MEASURES.filter((m) =>
    chart.some((row) => row[m.key] != null && String(row[m.key]).trim() !== "")
  ).map((m) => m.key);
  return present;
}
