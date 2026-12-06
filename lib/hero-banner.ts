/**
 * Hero Banner helpers — reads/writes the homepage hero images.
 * Stored in Supabase site_settings + cached in Upstash Redis.
 *
 * SERVER-ONLY: imported only in server components / API routes.
 */

import { createAdminClient } from "@/lib/supabase/admin";
import { Redis } from "@upstash/redis";

// ── Types ─────────────────────────────────────────────────────────
export interface HeroBannerTag {
  id: string;
  /** Horizontal coordinate percentage (0..100) relative to banner image */
  x: number;
  /** Vertical coordinate percentage (0..100) relative to banner image */
  y: number;
  product_id: string;
  product_slug: string;
  product_name: string;
  product_image: string;
}

export interface HeroBannerSlide {
  id: string;
  desktop_url: string;
  mobile_url: string;
  alt_text?: string;
  desktop_tags?: HeroBannerTag[];
  mobile_tags?: HeroBannerTag[];
}

export interface HeroBannerConfig {
  desktop_url: string;
  mobile_url: string;
  alt_text?: string;
  slides?: HeroBannerSlide[];
  updated_at?: string;
}

export const DEFAULT_HERO_BANNER: HeroBannerConfig = {
  desktop_url:
    "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?q=80&w=3000&auto=format&fit=crop",
  mobile_url:
    "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?q=80&w=3000&auto=format&fit=crop",
  alt_text: "6XTN Hero",
  slides: [
    {
      id: "1",
      desktop_url:
        "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?q=80&w=3000&auto=format&fit=crop",
      mobile_url:
        "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?q=80&w=3000&auto=format&fit=crop",
      alt_text: "6XTN Hero 1",
    },
  ],
};

export function parseHeroBannerTags(raw: unknown): HeroBannerTag[] {
  if (!Array.isArray(raw)) return [];
  const clampCoord = (val: unknown): number | null => {
    const num = typeof val === "number" ? val : Number(val);
    if (!Number.isFinite(num)) return null;
    return Math.round(Math.min(98, Math.max(2, num)) * 10) / 10;
  };

  return raw
    .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === "object")
    .map((t, idx): HeroBannerTag | null => {
      const x = clampCoord(t.x);
      const y = clampCoord(t.y);
      const product_id = typeof t.product_id === "string" ? t.product_id.trim() : "";
      const product_slug = typeof t.product_slug === "string" ? t.product_slug.trim() : "";
      if (x === null || y === null || !product_id || !product_slug) return null;
      return {
        id: typeof t.id === "string" && t.id ? t.id : `tag-${idx + 1}`,
        x,
        y,
        product_id,
        product_slug,
        product_name: typeof t.product_name === "string" ? t.product_name.trim() : "",
        product_image: typeof t.product_image === "string" ? t.product_image.trim() : "",
      };
    })
    .filter((t): t is HeroBannerTag => t !== null);
}

// ── Safe JSON parser ───────────────────────────────────────────────
function parseConfig(raw: unknown): HeroBannerConfig | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  let slides: HeroBannerSlide[] = [];
  if (Array.isArray(obj.slides)) {
    slides = obj.slides
      .filter((s) => s && typeof s === "object")
      .map((s, idx) => {
        const item = s as Record<string, unknown>;
        const dUrl = typeof item.desktop_url === "string" ? item.desktop_url : "";
        const mUrl = typeof item.mobile_url === "string" ? item.mobile_url : "";
        const dTags = parseHeroBannerTags(item.desktop_tags);
        const mTags = parseHeroBannerTags(item.mobile_tags);
        return {
          id: typeof item.id === "string" && item.id ? item.id : String(idx + 1),
          desktop_url: dUrl || mUrl,
          mobile_url: mUrl || dUrl,
          alt_text: typeof item.alt_text === "string" ? item.alt_text : undefined,
          ...(dTags.length > 0 ? { desktop_tags: dTags } : {}),
          ...(mTags.length > 0 ? { mobile_tags: mTags } : {}),
        };
      })
      .filter((s) => s.desktop_url || s.mobile_url);
  }

  const desktop_url =
    typeof obj.desktop_url === "string" && obj.desktop_url
      ? obj.desktop_url
      : slides[0]?.desktop_url || "";
  const mobile_url =
    typeof obj.mobile_url === "string" && obj.mobile_url
      ? obj.mobile_url
      : slides[0]?.mobile_url || "";

  if (!desktop_url && !mobile_url && slides.length === 0) return null;

  if (slides.length === 0 && (desktop_url || mobile_url)) {
    slides = [
      {
        id: "1",
        desktop_url: desktop_url || mobile_url,
        mobile_url: mobile_url || desktop_url,
        alt_text: typeof obj.alt_text === "string" ? obj.alt_text : undefined,
      },
    ];
  }

  return {
    desktop_url: desktop_url || slides[0]?.desktop_url || "",
    mobile_url: mobile_url || slides[0]?.mobile_url || "",
    alt_text: typeof obj.alt_text === "string" ? obj.alt_text : undefined,
    slides,
    updated_at: typeof obj.updated_at === "string" ? obj.updated_at : undefined,
  };
}

// ── Read ───────────────────────────────────────────────────────────
export async function getHeroBanner(client?: any): Promise<HeroBannerConfig> {
  // 1. Supabase site_settings (source of truth)
  try {
    const supabase = client || createAdminClient();
    const { data, error } = await (supabase as any)
      .from("site_settings")
      .select("value")
      .eq("key", "hero_banner")
      .maybeSingle();

    if (!error && data && data.value) {
      const parsed = parseConfig(data.value);
      if (parsed) return parsed;
    }
  } catch {
    // Table not yet created or unreachable — fall through
  }

  // 2. Upstash Redis cache (fast-path)
  try {
    const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/^["']|["']$/g, "");
    const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim().replace(/^["']|["']$/g, "");
    if (url && token) {
      const redis = new Redis({ url, token });
      const cached = await redis.get<unknown>("sxtn:hero_banner");
      const parsed = parseConfig(cached);
      if (parsed) return parsed;
    }
  } catch {
    // Redis unavailable — fall through
  }

  // 3. Hardcoded default
  return DEFAULT_HERO_BANNER;
}

// ── Write ──────────────────────────────────────────────────────────
export async function saveHeroBanner(
  config: Omit<HeroBannerConfig, "updated_at">,
  client?: any
): Promise<{ success: boolean; error?: string }> {
  const payload: HeroBannerConfig = {
    ...config,
    updated_at: new Date().toISOString(),
  };

  let dbSaved = false;
  let dbError = "";

  // 1. Supabase upsert (prefer authenticated admin client if passed)
  try {
    const supabase = client || createAdminClient();
    const { error } = await (supabase as any).from("site_settings").upsert(
      {
        key: "hero_banner",
        value: payload,
        updated_at: payload.updated_at,
      },
      { onConflict: "key" }
    );

    if (error) {
      dbError = error.message || JSON.stringify(error);
      console.error("[saveHeroBanner] Supabase upsert error:", dbError);
    } else {
      dbSaved = true;
    }
  } catch (err: unknown) {
    dbError = err instanceof Error ? err.message : String(err);
    console.error("[saveHeroBanner] Supabase exception:", dbError);
  }

  // 2. Redis cache write
  let redisSaved = false;
  try {
    const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/^["']|["']$/g, "");
    const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim().replace(/^["']|["']$/g, "");
    if (url && token) {
      const redis = new Redis({ url, token });
      await redis.set("sxtn:hero_banner", payload);
      redisSaved = true;
    }
  } catch (redisErr) {
    console.warn("[saveHeroBanner] Redis write warning:", redisErr);
  }

  if (dbSaved || redisSaved) {
    return { success: true };
  }

  return {
    success: false,
    error: dbError
      ? `Database error: ${dbError}`
      : "Could not save to database or cache. Please check Supabase permissions.",
  };
}
