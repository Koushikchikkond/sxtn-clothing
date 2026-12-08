---
title: "Admin Product Fit Note Popup Selector (Normal Size Confirmation vs Boxy / Oversized Fit)"
date: 2026-12-08
status: completed
tags:
  - task
  - admin
  - storefront
---

# Task: Admin Product Fit Note Popup Selector (Normal Size Confirmation vs Boxy / Oversized Fit)

> [!info] Objective
> Add a **Fit Note Popup** selector in the Admin Add/Edit Product page (`components/admin/product-form.tsx`) with two options:
> 1. **Boxy / Oversized Fit** — retains the existing `FIT NOTE: BOXY VS REGULAR` comparison modal and boxy-fit cut notices.
> 2. **Normal Size Confirmation** — displays a clean normal/standard-fit size confirmation message popup when adding to bag or opening Fit Guide (without boxy/oversized warnings).

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add `ProductFitNoteType`, `getProductFitNote`, and `applyFitNoteTag` to `lib/product-status.ts` (reusing `products.tags` cleanly with zero DB migration)
- [x] Add Fit Note Popup two-option selector in `components/admin/product-form.tsx`
- [x] Update `components/storefront/fit-guide-modal.tsx` and `components/storefront/product-details.tsx` to support both `"boxy"` and `"normal"` modes
- [x] Run assertions, `tsc --noEmit`, `next build`, update docs, and push to `origin/main`

## Changes Made
- `lib/product-status.ts`: Added `FIT_NORMAL_TAG`, `FIT_BOXY_TAG`, `ProductFitNoteType`, `getProductFitNote`, and `applyFitNoteTag`.
- `components/admin/product-form.tsx`: Added the two-option **Fit Note Popup** selector (`Boxy / Oversized Fit` vs `Normal Size Confirmation`) and saved `fit:normal` / `fit:boxy` in `products.tags`.
- `components/storefront/fit-guide-modal.tsx`: Added `fitType` (`"boxy" | "normal"`) supporting both the current Boxy vs Regular visual diagram and the concise Standard Regular Fit confirmation message.
- `components/storefront/product-details.tsx`: Wired `getProductFitNote(product)` to control Fit Note popup mode, cut label, and Add to Bag confirmation trigger.

## Review & Notes
- Preserves legacy product behavior when neither `fit:boxy` nor `fit:normal` tag is present.
