---
title: "Update Customer Photos Showcase from 1:1 Square to Portrait Aspect Ratio"
date: 2026-12-01
status: completed
tags:
  - task
  - storefront
  - admin
---

# Task: Update Customer Photos Showcase from 1:1 Square to Portrait Aspect Ratio

> [!info] Objective
> Change customer photos ("Worn By You" community gallery showcase) from 1:1 square to portrait (3:4) aspect ratio across the CoverflowCarousel component, storefront section, and admin preview/thumbnails.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Analyze `CoverflowCarousel`, `CommunityGallerySection`, and `CommunityGalleryManager` for 1:1 sizing
- [x] Update `CoverflowCarousel` card container & slide styling from 1:1 (`var(--cf-card)`) to 3:4 portrait (`calc(var(--cf-card) * 4 / 3)` / `aspect-[3/4]`)
- [x] Update `CommunityGallerySection` fallback Unsplash dimensions (`600x800`) and responsive `cardWidth`
- [x] Update `CommunityGalleryManager` live preview & item thumbnails to 3:4 portrait
- [x] Verify with `npx tsc --noEmit` and update `mind/tasks/README.md`

## Changes Made
- [components/ui/coverflow-carousel.tsx](file:///d:/personal%20project/SXTN_Webapp/components/ui/coverflow-carousel.tsx): Switched slide cards from `aspect-square` to `aspect-[3/4]` and container height to `calc(var(--cf-card) * 4 / 3)`.
- [components/storefront/community-gallery-section.tsx](file:///d:/personal%20project/SXTN_Webapp/components/storefront/community-gallery-section.tsx): Updated fallback images to `600x800` portrait and responsive `cardWidth="clamp(190px, 46vw, 300px)"`.
- [components/admin/community-gallery-manager.tsx](file:///d:/personal%20project/SXTN_Webapp/components/admin/community-gallery-manager.tsx): Updated admin preview carousel width (`195px`) and item thumbnail box to `aspectRatio: "3 / 4"`.

## Review & Notes
- `npx tsc --noEmit` passed cleanly.
