---
title: "Hide Verified Reviews Count Badge in Customer Reviews Section"
date: 2026-12-14
status: completed
tags:
  - task
  - storefront
---

# Task: Hide Verified Reviews Count Badge in Customer Reviews Section

> [!info] Objective
> Remove the `(N verified reviews)` count display from the storefront Customer Reviews section (`components/storefront/customer-reviews-marquee.tsx`) while keeping the community rating hearts and `avgRating / 5` summary intact, then build and push to `origin/main`.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Remove the `({activeReviews.length} verified review(s))` span from `components/storefront/customer-reviews-marquee.tsx`
- [x] Run `tsc --noEmit` and `next build`
- [x] Complete task note, update `mind/tasks/README.md`, and push to `origin/main`

## Changes Made
- `components/storefront/customer-reviews-marquee.tsx`: Removed `· ({activeReviews.length} verified review(s))` span from the Customer Reviews rating summary header while preserving the hearts and `{avgRating} / 5`.

## Review & Notes
- Keeps individual review cards and average rating intact; removes only the total review count string (`13 verified reviews`).
