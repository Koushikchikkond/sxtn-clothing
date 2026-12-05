---
title: "Flexible 6-Measure Size Chart (Removable Columns) & Auto-Uppercase Copy"
date: 2026-12-05
status: completed
tags:
  - task
  - admin
  - storefront
---

# Task: Flexible 6-Measure Size Chart (Removable Columns) & Auto-Uppercase Copy

> [!info] Objective
> 1. Remove `Product Apparel Type` (`T-Shirt` / `Hoodie`) selector from Admin product form (`components/admin/product-form.tsx`).
> 2. Provide all 6 measurement columns by default (`Length`, `Chest`, `Shoulder`, `Sleeves`, `Bust`, `Waist`), each with a Remove (`×`) button (and ability to restore any removed column if needed), so admins keep only the measures relevant to each garment.
> 3. Render dynamic measurement columns cleanly in the storefront Size Guide table (`components/storefront/product-details.tsx`) without breaking existing saved products.
> 4. Automatically convert `Description`, `Features`, and `Composition & Wash Care` entries to UPPERCASE when typed/saved in Admin and displayed on storefront.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Inspect all `size_chart` and `product_type` usages across types, admin, and storefront
- [x] Extend `SizeGuideEntry` in `types/database.types.ts` for `sleeves`, `bust`, `waist` (alongside `length`, `chest`, `shoulder`)
- [x] Update `components/admin/product-form.tsx` to replace `Product Apparel Type` with dynamic 6-measure columns (`Length`, `Chest`, `Shoulder`, `Sleeves`, `Bust`, `Waist`) + per-column Remove button, and uppercase `Description`, `Features`, and `Wash Care`
- [x] Update `components/storefront/product-details.tsx` to dynamically show whichever measurement columns exist for that product, and display Description, Features, and Wash Care in uppercase
- [x] Run assertions, `npx tsc --noEmit`, and `npm run build`
- [x] Complete task note and update `mind/tasks/README.md`

## Changes Made
- Created `lib/size-guide.ts` with canonical `SIZE_MEASURES` (`length`, `chest`, `shoulder`, `sleeves`, `bust`, `waist`), `ALL_MEASURE_KEYS`, and `getActiveMeasuresFromChart(chart)`.
- Updated `types/database.types.ts` (`SizeGuideEntry`) to support optional `length`, `chest`, `shoulder`, `sleeves`, `bust`, and `waist` fields.
- Updated `components/admin/product-form.tsx` to remove the `Product Apparel Type` selector UI, render all 6 measure columns by default with a `× Remove` button on every column (and `+ Measure` restore buttons if removed), and force UPPERCASE on `Description`, `Features`, and `Composition & Wash Care` inputs and saved payload.
- Updated `components/storefront/product-details.tsx` to derive `visibleMeasures` dynamically via `getActiveMeasuresFromChart` (with Length & Chest fallback) and apply `uppercase` styling to Description, Features, and Composition & Wash Care.

## Review & Notes
- Ponytail mode active.
