---
title: "Fix Missing Sizes on Black Boxy Dual Zipup Hoodie & Variant SKU Collision Bug"
date: 2026-12-09
status: completed
tags:
  - task
  - admin
  - db
  - storefront
---

# Task: Fix Missing Sizes on Black Boxy Dual Zipup Hoodie & Variant SKU Collision Bug

> [!info] Objective
> Investigate and fix why **BLACK BOXY DUAL ZIPUP HOODIE [UNISEX]** (`black-boxy-dual-zipper-hoodie`) showed no size options on the storefront, restore its missing `S`, `M`, `L` variants in Supabase, and fix the underlying SKU collision + silent error bug in `components/admin/product-form.tsx`.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Verify root cause in Supabase (`product_variants` SKU collision with `black-boxy-hoodie` due to 10-char slug truncation) and restore `S`, `M`, `L` variants
- [x] Update `components/admin/product-form.tsx` with unique `buildVariantSku` helper, safe per-variant update/insert/delete sync, and explicit error throwing on variant/image DB failures
- [x] Run unit assertions on `buildVariantSku`, `tsc --noEmit`, and `next build`
- [x] Complete task note and update `mind/tasks/README.md`

## Changes Made
- **Supabase (`product_variants`)**: Restored missing `S`, `M`, and `L` variants (`stock: 4`) for `BLACK BOXY DUAL ZIPUP HOODIE [UNISEX]` (`8acdc9c0-2838-4e0b-913f-d14651444a7f`) with unique SKUs `6XTN-BLACK-BOXY-DUAL-8ACDC9-S/M/L`.
- `components/admin/product-form.tsx`: Added [`buildVariantSku`](components/admin/product-form.tsx) using up to 16 slug chars + 6-char `productId` prefix so SKUs never collide across products sharing a name/slug prefix; replaced destructive delete-all/insert-all variant sync in Edit mode with ID-preserving update/delete-removed/insert-new operations; added explicit error throws on all image and variant queries.

## Review & Notes
- Root cause: `components/admin/product-form.tsx` computed SKU as `6XTN-${(slug || name).slice(0, 10)...}-${size}`. Both `black-boxy-hoodie` and `black-boxy-dual-zipper-hoodie` truncated to `BLACK-BOXY`, producing duplicate `6XTN-BLACK-BOXY-S/M/L` SKUs. When Admin edited the dual-zipper hoodie, `.delete()` wiped existing variants and `.insert()` failed on `product_variants_sku_key` without throwing because `error` wasn't checked.
