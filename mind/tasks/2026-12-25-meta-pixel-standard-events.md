---
title: "Install Meta Pixel (Dataset 1497861352551999) and Standard Conversion Events"
date: 2026-12-25
status: completed
tags:
  - task
  - storefront
  - analytics
---

# Task: Install Meta Pixel and Standard Conversion Events

> [!info] Objective
> Install Meta Pixel (`1497861352551999`) via Meta's official `fbevents.js` script and configure Standard Events (`PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase`) to track product views, cart adds, checkouts, and completed Razorpay orders accurately.

## Context & Links
- Relates to: [[architecture]], [[PRD]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Create `lib/meta-pixel.ts` typed `fbq` wrapper and standard event helpers
- [x] Create `components/analytics/meta-pixel.tsx` and mount in `app/layout.tsx`
- [x] Wire `ViewContent` and `AddToCart` in `components/storefront/product-details.tsx`
- [x] Wire `InitiateCheckout` and `Purchase` in `app/(storefront)/checkout/page.tsx` (with safe dedup fallback in `app/(storefront)/order-success/page.tsx`)
- [x] Run `tsc --noEmit` and `next build`, update task notes

## Changes Made
- `lib/meta-pixel.ts` — Read Pixel ID strictly from `NEXT_PUBLIC_META_PIXEL_ID` (no hardcoded ID fallback), add `ensureMetaPixelInitialized()` stub/init guard so child events (`ViewContent`, `AddToCart`, etc.) never miss `init` or drop on initial SSR product loads, plus typed `window.fbq` Standard Event helpers (`PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase` with `eventID` and `sessionStorage` dedup key).
- `components/analytics/meta-pixel.tsx` — Added Meta Pixel SDK loader (`connect.facebook.net/en_US/fbevents.js` via `next/script` + `<noscript>` fallback) and deduped `PageView` tracker (automatically skipped when `NEXT_PUBLIC_META_PIXEL_ID` is unset or on `/admin` routes).
- `app/layout.tsx` — Mounted `<MetaPixel />` before `{children}` inside `<Suspense fallback={null}>`.
- `components/storefront/product-details.tsx` — Wired `ViewContent` on product view and `AddToCart` when items are added to bag.
- `app/(storefront)/checkout/page.tsx` — Wired `InitiateCheckout` on checkout load (when cart has items) and `Purchase` upon verified Razorpay payment completion.
- `app/(storefront)/order-success/page.tsx` — Added deduped fallback check so `Purchase` fires once if the checkout tab hadn't flushed `fbq` prior to navigation.

## Review & Notes
- Browser Meta Pixel loads Meta's official `https://connect.facebook.net/en_US/fbevents.js` directly via `next/script`; no external npm wrapper package is needed.
- `Purchase` passes `eventID` and `currency: "INR"` with exact order total before clearing the cart on verified Razorpay payment completion.
