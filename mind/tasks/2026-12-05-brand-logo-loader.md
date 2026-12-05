---
title: "Replace Thunder Icon in LoaderThree with 6XTN Brand Logo"
date: 2026-12-05
status: completed
tags:
  - task
  - storefront
  - ui
---

# Task: Replace Thunder Icon in LoaderThree with 6XTN Brand Logo

> [!info] Objective
> Replace the thunder SVG icon in `components/ui/loader.tsx` (`LoaderThree`) with the attached 6XTN star+16 brand logo while keeping smooth motion animation and contrast across dark storefront and light admin surfaces.

## Context & Links
- Relates to: [[PRD]], [[architecture]], [[2026-12-05-aceternity-loader-three]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Save attached 6XTN brand logo to `public/brand-loader-logo.png`
- [x] Update `LoaderThree` in `components/ui/loader.tsx` to animate `brand-loader-logo.png` with `motion/react` pulse/glow
- [x] Invert logo in light-surface admin loading state (`components/admin/community-gallery-manager.tsx`)
- [x] Verify with `npx tsc --noEmit` and `npm run build`
- [x] Complete task note and update `mind/tasks/README.md`

## Changes Made
- `public/brand-loader-logo.png`: Added transparent-background 6XTN star+16 brand mark.
- [components/ui/loader.tsx](file:///d:/personal%20project/SXTN_Webapp/components/ui/loader.tsx): Replaced thunder SVG with animated `/brand-loader-logo.png` (`opacity`/`scale`/glow loop).
- [components/admin/community-gallery-manager.tsx](file:///d:/personal%20project/SXTN_Webapp/components/admin/community-gallery-manager.tsx): Passed `className="invert"` so the white brand mark stays visible on the light admin background.

## Review & Notes
- `npx tsc --noEmit` and `npm run build` verified cleanly.
