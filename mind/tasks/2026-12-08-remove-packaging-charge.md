---
title: "Permanently Remove Packaging Charge (₹9) Across Pricing, Checkout & UI"
date: 2026-12-08
status: completed
tags:
  - task
  - payment
  - storefront
  - admin
---

# Task: Permanently Remove Packaging Charge (₹9) Across Pricing, Checkout & UI

> [!info] Objective
> Permanently remove the ₹9 packaging charge from checkout pricing calculations, Razorpay order amount calculation, API validation/verification routes, cart drawer, checkout UI, order emails, and order detail pages, then verify payment totals and push to `origin/main`.

## Context & Links
- Relates to: [[PRD]], [[architecture]], [[security]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Audit every occurrence of packaging fee / `PACKAGING_FEE` / ₹9 across APIs, pricing helpers, UI, and emails
- [x] Update `lib/pricing.ts` and all checkout, Razorpay, UI, and email callers cleanly
- [x] Run thorough pricing/payment assertions, `tsc --noEmit`, and `next build`
- [x] Update `mind/tasks/README.md` and push to `origin/main`

## Changes Made
- `lib/pricing.ts`: Removed `PACKAGING_FEE` (₹9) and `packagingFee`; `calculateOrderPricing` now computes `total = safeSubtotal + shippingFee`.
- `lib/razorpay.ts`: Removed `packagingFee` from `calculateVerifiedCartTotal`.
- `app/api/create-order/route.ts` & `app/api/verify-payment/route.ts`: Removed `packaging_fee` metadata and `packagingFee` email argument so Razorpay order totals, DB order rows, and confirmation emails reflect zero packaging fee.
- `components/storefront/cart-drawer.tsx`, `app/(storefront)/cart/page.tsx`, `app/(storefront)/checkout/page.tsx`: Removed `Packaging Charge` rows and payload fields from UI and checkout requests.

## Review & Notes
- Critical payment path change; must verify server-side Razorpay total matches client display (`subtotal + shippingFee` only, zero packaging fee) and ensure historical orders with `packaging_fee` still render cleanly or ignore 0.
