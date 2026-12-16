---
title: "Fix Popup Next Button Alignment in FitGuideModal"
date: 2026-12-16
status: completed
tags:
  - task
  - storefront
---

# Task: Fix Popup Next Button Alignment in FitGuideModal

> [!info] Objective
> Fix the vertical height and alignment of the primary `Next` (and sibling action) buttons inside the Fit Note / Size Finder popup across mobile and desktop viewports, verify the fix cleanly, and push to `origin/main`.

## Context & Links
- Relates to: [[2026-12-16-size-finder-fit-note-wizard]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Fix `flex-1` inside `flex-col-reverse` collapsing vertical height on mobile and unify button baseline alignment across all modal steps in `components/storefront/fit-guide-modal.tsx`
- [x] Run `tsc --noEmit` and `next build`, update Obsidian task note, and push to `origin/main`

## Changes Made
- `components/storefront/fit-guide-modal.tsx` — Replaced `flex-1` with `w-full sm:w-auto sm:flex-1` on primary CTA buttons (`Next`, `Understood`, `Select Size`) inside `flex-col-reverse sm:flex-row` footers, and normalized all footer action buttons to `inline-flex items-center justify-center leading-none` with `shrink-0` on secondary controls and icons so heights (`h-11 sm:h-12`) and vertical centering align identically on mobile and desktop.

## Review & Notes
- Root cause: `flex-1` sets `flex: 1 1 0%`, whose `0%` flex-basis overrides `h-11` along the vertical main axis in `flex-col-reverse` on `< sm` viewports. Switching to `w-full sm:w-auto sm:flex-1 h-11 sm:h-12` and explicit `inline-flex items-center justify-center leading-none` fixes both vertical height and text/icon centering across every breakpoint.
