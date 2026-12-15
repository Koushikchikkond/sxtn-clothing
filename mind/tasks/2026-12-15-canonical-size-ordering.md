---
title: "Canonical Garment Size Ordering Across Product Details, Size Guide, Notify Me & Admin"
date: 2026-12-15
status: completed
tags:
  - task
  - storefront
  - admin
---

# Task: Canonical Garment Size Ordering Across Product Details, Size Guide, Notify Me & Admin

> [!info] Objective
> Sort garment sizes in canonical apparel order (`XXS`, `XS`, `S`, `M`, `L`, `XL`, `XXL`/`2XL`, `XXXL`/`3XL`, `4XL`, `5XL`, plus numeric sizes ascending) across product pages (`Select Size` and `Size Guide`), `Notify Me` modals, and Admin product editing so database row order never scrambles size buttons (e.g., `S | L | M` or `M | S | L`).

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add `compareSizes` and `sortSizes` shared helper in `lib/size-guide.ts`
- [x] Apply canonical size sorting in `components/storefront/product-details.tsx`, `components/storefront/product-card.tsx`, `components/storefront/notify-me-modal.tsx`, and `components/admin/product-form.tsx`
- [x] Run unit assertions on size ordering, `tsc --noEmit`, and `next build`
- [x] Complete task note, update `mind/tasks/README.md`, and push to `origin/main`

## Changes Made
- `lib/size-guide.ts`: Added `compareSizes` and `sortSizes` ordering (`XXS`, `XS`, `S`, `M`, `L`, `XL`, `XXL`/`2XL`, `XXXL`/`3XL`, `4XL`, `5XL`, `FREE`/`ONE SIZE`, plus numeric sizes).
- `components/storefront/product-details.tsx`: Sorted `Select Size` buttons (`sortSizes`) and `Size Guide` columns (`compareSizes`).
- `components/storefront/product-card.tsx`: Sorted `availableSizes` passed to `NotifyMeModal`.
- `app/(storefront)/account/orders/[id]/page.tsx`: Sorted available exchange variant sizes (`compareSizes`).
- `components/admin/product-form.tsx`: Sorted initial and newly added variants (`compareSizes`) in Admin product editing.

## Review & Notes
- Postgres returns `product_variants` in physical tuple / update order whenever stock decrements or rows are edited. Sorting on read/render in shared code keeps all products cleanly ordered regardless of DB row order.
