/**
 * Per-product Fit Note alert title & message overrides.
 * Stored cleanly in Supabase `site_settings` (key: "product_fit_notes") so zero SQL migration is needed.
 */

import { createAdminClient } from "@/lib/supabase/admin";

export interface ProductFitNoteContent {
  title?: string;
  message?: string;
}

const SETTING_KEY = "product_fit_notes";

function sanitizeEntry(raw: unknown): ProductFitNoteContent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === "string" ? obj.title.trim().slice(0, 120) : "";
  const message = typeof obj.message === "string" ? obj.message.trim().slice(0, 600) : "";
  if (!title && !message) return null;
  return {
    ...(title ? { title } : {}),
    ...(message ? { message } : {}),
  };
}

export async function getAllProductFitNotes(
  client?: any
): Promise<Record<string, ProductFitNoteContent>> {
  try {
    const supabase = client || createAdminClient();
    const { data, error } = await (supabase as any)
      .from("site_settings")
      .select("value")
      .eq("key", SETTING_KEY)
      .maybeSingle();

    if (error || !data?.value || typeof data.value !== "object") return {};

    const result: Record<string, ProductFitNoteContent> = {};
    Object.entries(data.value as Record<string, unknown>).forEach(([pid, val]) => {
      const clean = sanitizeEntry(val);
      if (clean) result[pid] = clean;
    });
    return result;
  } catch {
    return {};
  }
}

export async function getProductFitNoteContent(
  productId: string,
  client?: any
): Promise<ProductFitNoteContent | null> {
  if (!productId) return null;
  const all = await getAllProductFitNotes(client);
  return all[productId] || null;
}

export async function saveProductFitNoteContent(
  productId: string,
  content: ProductFitNoteContent | null,
  client?: any
): Promise<void> {
  if (!productId) return;
  const supabase = client || createAdminClient();
  const current = await getAllProductFitNotes(supabase);
  const clean = sanitizeEntry(content);

  if (clean) {
    current[productId] = clean;
  } else {
    delete current[productId];
  }

  const { error } = await (supabase as any).from("site_settings").upsert(
    {
      key: SETTING_KEY,
      value: current,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    console.error("[saveProductFitNoteContent] Error:", error.message || error);
  }
}
