---
title: "Integrate Aceternity UI LoaderThree Across Website Loading & Redirect States"
date: 2026-12-05
status: completed
tags:
  - task
  - storefront
  - ui
---

# Task: Integrate Aceternity UI LoaderThree Across Website Loading & Redirect States

> [!info] Objective
> Add Aceternity UI `LoaderThree` (`components/ui/loader.tsx` & `components/loader-three-demo.tsx`) and integrate it across global route redirects, Next.js `loading.tsx` boundaries, and page-level loading states.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Check `components.json` and install/verify official `@aceternity/loader` (`LoaderThree`) in `components/ui/loader.tsx`
- [x] Add `components/loader-three-demo.tsx`
- [x] Add global `app/loading.tsx` and instant click/redirect overlay `components/navigation-loader.tsx` mounted in `app/layout.tsx`
- [x] Replace spinner/loading placeholders in `app/(storefront)/products/[slug]/loading.tsx`, `app/(storefront)/account/addresses/page.tsx`, and `components/admin/community-gallery-manager.tsx`
- [x] Run `npx tsc --noEmit` and `npm run build`
- [x] Update `mind/tasks/README.md`

## Changes Made
- [components/ui/loader.tsx](file:///d:/personal%20project/SXTN_Webapp/components/ui/loader.tsx): Official Aceternity UI `LoaderThree` component using `motion/react` and Tailwind v4 utilities.
- [components/loader-three-demo.tsx](file:///d:/personal%20project/SXTN_Webapp/components/loader-three-demo.tsx): Demo wrapper matching reference source.
- [components/navigation-loader.tsx](file:///d:/personal%20project/SXTN_Webapp/components/navigation-loader.tsx): Client route-transition overlay triggered on internal link clicks and cleared on `pathname`/`searchParams` change.
- [app/layout.tsx](file:///d:/personal%20project/SXTN_Webapp/app/layout.tsx): Mounted `<NavigationLoader />` inside `<Suspense>`.
- [app/loading.tsx](file:///d:/personal%20project/SXTN_Webapp/app/loading.tsx): Global App Router Suspense fallback rendering `LoaderThree`.
- [app/(storefront)/products/[slug]/loading.tsx](file:///d:/personal%20project/SXTN_Webapp/app/(storefront)/products/%5Bslug%5D/loading.tsx): Replaced CSS spinner in product skeleton with `LoaderThree`.
- [app/(storefront)/account/addresses/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/(storefront)/account/addresses/page.tsx): Added `LoaderThree` to address list loading state.
- [components/admin/community-gallery-manager.tsx](file:///d:/personal%20project/SXTN_Webapp/components/admin/community-gallery-manager.tsx): Added `LoaderThree` to admin gallery loading state.

## Review & Notes
- `components.json` was not present, so `@aceternity/loader` source was pulled cleanly into `components/ui/loader.tsx`.
- `npx tsc --noEmit` and `npm run build` verified cleanly.
