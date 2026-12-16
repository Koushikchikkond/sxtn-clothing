---
title: "Interactive 3-Step Fit Note & Height/Weight Size Recommender Popup"
date: 2026-12-16
status: completed
tags:
  - task
  - storefront
  - admin
---

# Task: Interactive 3-Step Fit Note & Height/Weight Size Recommender Popup

> [!info] Objective
> Upgrade the storefront Fit Note popup into a responsive 3-step interactive Size Finder flow while making it configurable and optional per product in Admin (`Add Product` and all existing products):
> 1. **Step 1 (Fit Note Alert):** Triggers when clicking a size (or Add to Bag / View Fit), showing custom or default Boxy/Normal alert message with **Next** & **Skip**.
> 2. **Step 2 (Customer Measurements):** Compulsory **Height** (`cm` or `ft`/`in`), optional **Weight (`kg`)**, optional **Fit Preference**, with **Next**, **Back**, & **Skip**.
> 3. **Step 3 (Size Recommendation):** Runs hybrid Admin-range / default algorithm across available sizes & stock, suggests best size (`Use Size X` / `Keep Size Y`), and lets Admin disable Size Finder per product (`fit:no-finder`) or customize alert text & height/weight bounds per size.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add `isSizeFinderEnabled` / `applySizeFinderTag` to `lib/product-status.ts`, custom fit note storage in `lib/fit-notes.ts`, height/weight schema fields in `types/database.types.ts`, and `lib/size-recommender.ts`
- [x] Persist optional custom fit note config in `app/api/admin/products/[id]/catalog-status/route.ts` and load in product edit & detail pages
- [x] Add optional Size Finder toggle, editable Fit Note Title/Message, and optional per-size Height/Weight range fields in `components/admin/product-form.tsx`
- [x] Upgrade `components/storefront/fit-guide-modal.tsx` and `components/storefront/product-details.tsx` to responsive 3-step wizard with cm/inch toggle, skip flow, and size recommendation
- [x] Run unit assertions on size recommender & tags, `tsc --noEmit`, and `next build`, then push to `origin/main`

## Changes Made
- `types/database.types.ts` — Added optional `min_height_cm`, `max_height_cm`, `min_weight_kg`, `max_weight_kg` fields to `SizeGuideEntry`.
- `lib/product-status.ts` — Added `NO_SIZE_FINDER_TAG`, `isSizeFinderEnabled`, and `applySizeFinderTag` helpers (default enabled unless opted out).
- `lib/size-recommender.ts` — Added `DEFAULT_SIZE_BANDS`, `getDefaultSizeBand`, `heightToCm` (`cm` & `ft`/`in`), and hybrid `recommendProductSize` supporting Admin custom ranges, cut/weight/fit-preference adjustments, and in-stock fallback.
- `lib/fit-notes.ts` — Added `getAllProductFitNotes`, `getProductFitNoteContent`, and `saveProductFitNoteContent` backed by `site_settings` (`product_fit_notes`).
- `app/api/admin/products/[id]/catalog-status/route.ts` — Persisted optional `fitNote` payload alongside product catalog status updates and revalidated product pages.
- `app/admin/products/[id]/page.tsx` — Loaded saved `fitNoteContent` for existing products and passed `fit_note_title` / `fit_note_message` to `ProductForm`.
- `app/(storefront)/products/[slug]/page.tsx` — Loaded `fitNoteContent` and passed it to `ProductDetails`.
- `components/admin/product-form.tsx` — Added `sizeFinderEnabled` toggle (`Enabled (Default)` vs `Disabled (Fit Note Only)`), editable Fit Note Alert Title & Message, and optional per-size Height/Weight bounds with `Fill Default Ranges` helper.
- `components/storefront/fit-guide-modal.tsx` — Built responsive 3-step wizard (`Step 1` Fit Note Alert + `Next`/`Skip` -> `Step 2` compulsory Height in `cm` or `inch`/`ft`, optional Weight `kg` & Fit Preference + `Back`/`Skip`/`Next` -> `Step 3` recommended size with stock awareness, size chart specs, `Select`/`Use & Add to Bag`, `Keep`, `Change Height`, & `Skip`) with graceful 1-step fallback when disabled.
- `components/storefront/product-details.tsx` — Triggered 3-step Size Finder popup on first size click when enabled, passed live `availableVariants`, `sizeChart`, and `fitNoteContent`, and wired `overrideSize` and `onSkip` cleanly.

## Review & Notes
- Zero SQL schema migration needed: `fit:no-finder` lives in `products.tags`, optional per-size height/weight bounds live in `products.size_chart`, and optional per-product alert title/message overrides live in `site_settings` (`product_fit_notes`).
- Verified with `tsc --noEmit`, Node unit assertions for tags, unit conversion, algorithm + custom Admin bounds + out-of-stock fallback, and full `next build` (47/47 static pages + app routes).
