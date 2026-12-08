---
title: "Side Cart Courier/Packaging Notice & Sidebar Duplicate Tees Fix"
date: 2026-12-08
status: completed
tags:
  - task
  - storefront
---

# Task: Side Cart Courier/Packaging Notice & Sidebar Duplicate Tees Fix

> [!info] Objective
> 1. Display a continuous, highlighted customer notice banner inside the side cart drawer (`CartDrawer`) informing shoppers about temporary courier issues and branded cover out-of-stock (normal protective cover provided instead).
> 2. Fix duplicate `"Tees"` collection links in the sidebar navigation (`Header` + `CurvedNavbar`) when custom tee collections like `"Baby Tees"` / `"Babby Tees"` exist.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add highlighted permanent notice banner inside `components/storefront/cart-drawer.tsx`
- [x] Fix `teesCat` / `hoodieCat` matching in `components/storefront/header.tsx` and render dynamic `collections` without hardcoded duplicate Tees/Hoodies in `components/ui/curved-menu.tsx`
- [x] Run assertions, `npx tsc --noEmit`, `next build`, update docs, and push to `origin/main`

## Changes Made
- `components/storefront/cart-drawer.tsx`: Added continuous non-dismissible amber-highlighted courier delay & normal protective cover notice banner below the Bag header.
- `components/storefront/header.tsx`: Added `buildSidebarCollections` using exact tee/hoodie slug/name matching instead of `.includes("tee")` so custom collections like `Babby Tees` keep their real name and slug.
- `components/ui/curved-menu.tsx`: Rendered dynamic `collections` directly inside `CurvedNavbar` without hardcoded duplicate `Tees`/`Hoodies` links.

## Review & Notes
- Root cause of duplicate Tees in sidebar: `header.tsx` used `.includes("tee")` which matched `"Babby Tees"` (alphabetically before `"Tees"`) and relabeled it `{ name: "Tees", slug: "babby-tees" }`, while `curved-menu.tsx` only filtered out `"tees"`/`"t-shirts"` slugs from dynamic items alongside its hardcoded `/collections/tees` link.
