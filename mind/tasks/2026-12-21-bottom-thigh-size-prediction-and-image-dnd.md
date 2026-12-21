---
title: "Bottom & Thigh Size Columns, Column-Aware Size Prediction, and Drag-and-Drop Image Reordering"
date: 2026-12-21
status: completed
tags:
  - task
  - admin
  - storefront
---

# Task: Bottom & Thigh Size Columns, Column-Aware Size Prediction, and Drag-and-Drop Image Reordering

> [!info] Objective
> 1. Add `Bottom` and `Thigh` size chart columns in Admin Add/Edit Product and Storefront Size Guide.
> 2. Update the Size Finder algorithm and popup to support bottomwear/sweatpants (`bottom`, `thigh`, `waist`, `length`) and predict sizes dynamically based on whichever active size chart columns are configured for that specific product.
> 3. Add drag-and-drop image reordering (plus mobile move controls) in Admin Product Images so any uploaded image can be moved to first, last, or any position.

## Context & Links
- Relates to: [[2026-12-16-size-finder-fit-note-wizard]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add `bottom` & `thigh` to `types/database.types.ts` and `lib/size-guide.ts`
- [x] Update `lib/size-recommender.ts` & `components/storefront/fit-guide-modal.tsx` for column-aware size prediction (including sweatpants/bottomwear height + bottom/waist/thigh)
- [x] Update `components/storefront/product-details.tsx` to pass product category/context if needed and display `Bottom` & `Thigh` cleanly
- [x] Add drag-and-drop image reordering in `components/admin/image-upload.tsx`
- [x] Run TypeScript check, unit assertions, and `next build`, update task notes, and push to `origin/main`

## Changes Made
- `types/database.types.ts` — Added optional `bottom` and `thigh` fields to `SizeGuideEntry`.
- `lib/size-guide.ts` — Added `bottom` and `thigh` to `SIZE_MEASURES` (automatically exposes removable/add-back columns in Admin Product Form and storefront Size Guide).
- `lib/size-recommender.ts` — Added `parseChartNumericValue`, `isBottomWearSizeChart`, optional `waistInches`, and column-aware bottomwear/sweatpant size prediction matching `bottom`, `length`, `waist`, and `thigh` columns against height, optional waist, optional weight, and fit preference.
- `components/storefront/fit-guide-modal.tsx` — Added optional `Waist` (`in` / `cm`) input in Step 2 when bottomwear size chart columns are present and wired `waistInches` into `recommendProductSize`.
- `components/admin/image-upload.tsx` — Added HTML5 drag-and-drop image reordering with drop-target highlighting, `"1 · COVER"` badge, and `←` / `→` touch fallback buttons.

## Review & Notes
- `components/admin/product-form.tsx` already persists `activeMeasures` from `SIZE_MEASURES` and saves `images` array order as `position: idx` in `product_images`, so adding `bottom`/`thigh` to `SIZE_MEASURES` and DnD reordering in `ImageUpload` integrates directly without SQL changes.
