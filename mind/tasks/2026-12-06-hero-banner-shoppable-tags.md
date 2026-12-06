---
title: "Optional Shoppable '+' Product Tags on Hero Banner (Desktop & Mobile)"
date: 2026-12-06
status: completed
tags:
  - task
  - storefront
  - admin
---

# Task: Optional Shoppable '+' Product Tags on Hero Banner (Desktop & Mobile)

> [!info] Objective
> Add optional shoppable `+` hotspot tags per hero banner image (Desktop 16:9 and Mobile 9:16 separately) configurable in `/admin/hero-banner` after image upload, with a ~3s slow-blinking `+` trigger on the storefront homepage banner that reveals a compact linked product card (`image + name + link`) when clicked and redirects to the garment page.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Extend `HeroBannerSlide` & `parseHeroBannerTags` in `lib/hero-banner.ts` and `app/api/admin/hero-banner/route.ts`
- [x] Add slow ~3s blink keyframe in `app/globals.css`
- [x] Add optional tag-point placement and catalog product linking for Desktop & Mobile in `app/admin/hero-banner/page.tsx`
- [x] Render blinking `+` / open `−` hotspot pins and mini product popover card in `components/storefront/hero-banner-slider.tsx`
- [x] Run unit assertions on tag parser, `npx tsc --noEmit`, `npm run build`, and push to `origin/main`

## Changes Made
- `lib/hero-banner.ts`: Added `HeroBannerTag` type, optional `desktop_tags` / `mobile_tags` on `HeroBannerSlide`, and shared `parseHeroBannerTags` sanitizer/coordinate clamper.
- `app/api/admin/hero-banner/route.ts`: Persisted sanitized `desktop_tags` & `mobile_tags` via `parseHeroBannerTags`.
- `app/globals.css`: Added `@keyframes hero-tag-blink` and `.animate-hero-tag-blink` utility (~4.2s slow blink with ~2.3s off gap).
- `app/admin/hero-banner/page.tsx`: Added optional per-view `+ Tag Clothes` click-to-place pins, catalog product selector, tag removal, and Live Loop Simulator preview pins for both Desktop and Mobile images.
- `components/storefront/hero-banner-slider.tsx`: Added blinking `+` / steady `−` pins above vignette (`z-30`) with auto-pause and compact clickable product preview card linking to `/products/[slug]`.

## Review & Notes
- Ponytail mode active. Tags are optional and saved per viewport (`desktop_tags`, `mobile_tags`) because Desktop 16:9 and Mobile 9:16 banners have separate images/crops.
