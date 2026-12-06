---
title: "Customer Gallery Larger Slides & Clean Product Card Typography"
date: 2026-12-06
status: completed
tags:
  - task
  - storefront
---

# Task: Customer Gallery Larger Slides & Clean Product Card Typography

> [!info] Objective
> 1. Increase both width and height of each slide image in the storefront Customer Gallery (`CommunityGallerySection`).
> 2. Match storefront product card typography (product name and price font size, weight, color contrast, and spacing below the image) to the reference screenshot (`The Trench Code Hoodie` / `RS. 14,500` clean sans style).

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Increase `cardWidth` (which scales both width and portrait 3:4 height proportionally) in `components/storefront/community-gallery-section.tsx`
- [x] Update product name & price typography in `components/storefront/product-card.tsx` and `app/(storefront)/account/wishlist/page.tsx`
- [x] Run `npx tsc --noEmit` and `npm run build`
- [x] Complete task note and update `mind/tasks/README.md`

## Changes Made
- Updated `components/storefront/community-gallery-section.tsx` to increase `CoverflowCarousel` `cardWidth` from `clamp(190px, 46vw, 300px)` to `clamp(250px, 60vw, 420px)`, scaling each slide from `190×253px–300×400px` up to `250×333px–420×560px`.
- Updated `components/storefront/product-card.tsx` so product titles use clean sans typography (`font-sans text-[13px] sm:text-sm font-medium tracking-[-0.01em] text-white leading-snug` without `uppercase`) and prices use `font-sans text-xs sm:text-[13px] font-normal text-white/60` with tighter spacing below the card image.
- Updated `app/(storefront)/account/wishlist/page.tsx` to apply the matching product card name & price typography (`font-sans text-[13px] sm:text-sm font-medium` title, `font-sans text-xs sm:text-[13px] font-normal text-white/60` price).

## Review & Notes
- Scaling `cardWidth` on `CoverflowCarousel` updates `--cf-card`, automatically increasing both card width and `aspect-[3/4]` / `calc(var(--cf-card) * 4 / 3)` container height, plus 3D depth/pitch proportionally.
