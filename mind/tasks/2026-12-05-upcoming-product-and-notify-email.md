---
title: "Live Product vs Upcoming Drop Status + Notify Me Back-in-Catalog Email"
date: 2026-12-05
status: completed
tags:
  - task
  - admin
  - storefront
  - email
---

# Task: Live Product vs Upcoming Drop Status + Notify Me Back-in-Catalog Email

> [!info] Objective
> Allow admins to mark new or existing products as either **Live Product** (visible on storefront, purchasable) or **Upcoming** (visible on storefront without price, cannot be added to cart, displays "UPCOMING" and a "Notify Me" signup). When an admin switches an Upcoming product to Live Product, automatically send a styled HTML/CSS email (including the product T-shirt image) to waiting subscribers.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Create shared helper `lib/product-status.ts` using `is_active` + `"upcoming"` tag in `products.tags` (zero schema migration required)
- [x] Update `components/admin/product-form.tsx`, `app/admin/products/page.tsx`, `app/admin/products/[id]/page.tsx`, and add `components/admin/admin-product-status-toggle.tsx`
- [x] Create `POST /api/admin/products/[id]/catalog-status` to switch statuses, revalidate storefront routes immediately, and email pending `product_demands` subscribers when going Live
- [x] Build HTML/CSS `getProductLiveNotificationHtml` (featuring T-shirt image, product details, and Shop Now CTA) + `sendProductLiveNotificationEmail` in `lib/email/templates.ts` & `lib/email/resend.ts`
- [x] Update storefront `ProductCard`, `ProductDetails`, `NotifyMeModal`, `app/page.tsx`, `app/(storefront)/products/[slug]/page.tsx`, and `app/(storefront)/account/wishlist/page.tsx`
- [x] Enforce upcoming purchase block in `/api/cart/validate` and `lib/razorpay.ts`
- [x] Run assert self-check, `npx tsc --noEmit`, and `npm run build`
- [x] Update `mind/tasks/README.md`

## Changes Made
- [lib/product-status.ts](file:///d:/personal%20project/SXTN_Webapp/lib/product-status.ts): Added `UPCOMING_TAG`, `isUpcomingProduct`, `getProductCatalogStatus`, `applyUpcomingTag`.
- [lib/email/templates.ts](file:///d:/personal%20project/SXTN_Webapp/lib/email/templates.ts): Added HTML + CSS `getProductLiveNotificationHtml` showing the product T-shirt image and shop link.
- [lib/email/resend.ts](file:///d:/personal%20project/SXTN_Webapp/lib/email/resend.ts): Added `sendProductLiveNotificationEmail` using `updates@6xtn.in`.
- [app/api/admin/products/[id]/catalog-status/route.ts](file:///d:/personal%20project/SXTN_Webapp/app/api/admin/products/%5Bid%5D/catalog-status/route.ts): Admin endpoint to switch catalog status, revalidate pages, and email pending subscribers.
- [components/admin/admin-product-status-toggle.tsx](file:///d:/personal%20project/SXTN_Webapp/components/admin/admin-product-status-toggle.tsx): Inline Live / Upcoming / Draft switcher in `/admin/products`.
- [components/admin/product-form.tsx](file:///d:/personal%20project/SXTN_Webapp/components/admin/product-form.tsx): Added 3-way Product Catalog Status selector, optional price while Upcoming, and auto-notification trigger when publishing Upcoming → Live.
- [app/admin/products/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/admin/products/page.tsx) & [app/admin/products/[id]/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/admin/products/%5Bid%5D/page.tsx): Updated status badges and integrated quick toggle.
- [components/storefront/notify-me-modal.tsx](file:///d:/personal%20project/SXTN_Webapp/components/storefront/notify-me-modal.tsx): Added `mode="upcoming"` copy.
- [components/storefront/product-card.tsx](file:///d:/personal%20project/SXTN_Webapp/components/storefront/product-card.tsx) & [components/storefront/product-details.tsx](file:///d:/personal%20project/SXTN_Webapp/components/storefront/product-details.tsx): Hidden prices for upcoming items, displayed `UPCOMING`, disabled cart/add-to-bag controls, and rendered Notify Me.
- [app/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/page.tsx), [app/(storefront)/products/[slug]/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/(storefront)/products/%5Bslug%5D/page.tsx), [app/(storefront)/account/wishlist/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/(storefront)/account/wishlist/page.tsx): Added `tags` selection and `UPCOMING` price masking.
- [app/api/cart/validate/route.ts](file:///d:/personal%20project/SXTN_Webapp/app/api/cart/validate/route.ts) & [lib/razorpay.ts](file:///d:/personal%20project/SXTN_Webapp/lib/razorpay.ts): Server-side block against adding/purchasing upcoming drops.

## Review & Notes
- Assertions, `npx tsc --noEmit`, and `npm run build` verified cleanly.
