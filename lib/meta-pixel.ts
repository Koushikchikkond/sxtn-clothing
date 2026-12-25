export const META_PIXEL_ID = (
  process.env.NEXT_PUBLIC_META_PIXEL_ID || ""
).replace(/[^0-9]/g, "");

export const LAST_PURCHASE_STORAGE_KEY = "sxtn_meta_last_purchase";

type FbqFunction = {
  (action: "init", pixelId: string): void;
  (
    action: "track",
    eventName: string,
    params?: Record<string, unknown>,
    options?: { eventID?: string }
  ): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: FbqFunction;
  loaded?: boolean;
  version?: string;
};

declare global {
  interface Window {
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
    __sxtnMetaPixelInited?: boolean;
  }
}

export function ensureMetaPixelInitialized(): boolean {
  if (!META_PIXEL_ID || typeof window === "undefined") {
    return false;
  }

  if (window.location?.pathname?.startsWith("/admin")) {
    return false;
  }

  if (typeof window.fbq !== "function") {
    const fbqStub = function (...args: unknown[]) {
      if (fbqStub.callMethod) {
        fbqStub.callMethod.apply(fbqStub, args);
      } else {
        fbqStub.queue?.push(args);
      }
    } as FbqFunction;
    fbqStub.push = fbqStub;
    fbqStub.loaded = true;
    fbqStub.version = "2.0";
    fbqStub.queue = [];
    window.fbq = fbqStub;
    if (!window._fbq) window._fbq = fbqStub;
  }

  if (!window.__sxtnMetaPixelInited) {
    window.__sxtnMetaPixelInited = true;
    window.fbq("init", META_PIXEL_ID);
  }

  return true;
}

export function trackMetaEvent(
  eventName: string,
  params?: Record<string, unknown>,
  eventId?: string
): boolean {
  if (!ensureMetaPixelInitialized() || typeof window.fbq !== "function") {
    return false;
  }

  try {
    const options = eventId ? { eventID: eventId } : undefined;
    window.fbq("track", eventName, params ?? {}, options);
    return true;
  } catch {
    return false;
  }
}

export function trackMetaPageView() {
  trackMetaEvent("PageView");
}

export function trackMetaViewContent(params: {
  contentId: string;
  contentName: string;
  value: number;
  currency?: string;
}) {
  trackMetaEvent("ViewContent", {
    content_ids: [params.contentId],
    content_name: params.contentName,
    content_type: "product",
    value: Number(params.value) || 0,
    currency: params.currency || "INR",
  });
}

export function trackMetaAddToCart(params: {
  contentId: string;
  contentName: string;
  value: number;
  numItems: number;
  currency?: string;
}) {
  trackMetaEvent("AddToCart", {
    content_ids: [params.contentId],
    content_name: params.contentName,
    content_type: "product",
    value: Number(params.value) || 0,
    num_items: params.numItems,
    currency: params.currency || "INR",
  });
}

export function trackMetaInitiateCheckout(params: {
  contentIds: string[];
  value: number;
  numItems: number;
  currency?: string;
}) {
  trackMetaEvent("InitiateCheckout", {
    content_ids: params.contentIds,
    content_type: "product",
    value: Number(params.value) || 0,
    num_items: params.numItems,
    currency: params.currency || "INR",
  });
}

export interface MetaPurchasePayload {
  orderId: string;
  contentIds: string[];
  value: number;
  numItems: number;
  currency?: string;
}

export function trackMetaPurchase(params: MetaPurchasePayload): boolean {
  const sent = trackMetaEvent(
    "Purchase",
    {
      content_ids: params.contentIds,
      content_type: "product",
      value: Number(params.value) || 0,
      num_items: params.numItems,
      currency: params.currency || "INR",
    },
    params.orderId
  );

  // Dedupe guard so navigating to /order-success never fires the same order twice
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(
        LAST_PURCHASE_STORAGE_KEY,
        JSON.stringify({ ...params, sent })
      );
    } catch {
      // Ignore storage errors in private browsing
    }
  }

  return sent;
}
