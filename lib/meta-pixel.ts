export const META_PIXEL_ID =
  (process.env.NEXT_PUBLIC_META_PIXEL_ID || "1497861352551999").replace(
    /[^0-9]/g,
    ""
  ) || "1497861352551999";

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
  }
}

export function trackMetaEvent(
  eventName: string,
  params?: Record<string, unknown>,
  eventId?: string
): boolean {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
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
