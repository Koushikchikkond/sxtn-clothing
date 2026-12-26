---
title: "Remove Cart Item Removal Sound Effect"
date: 2026-12-26
status: completed
tags:
  - task
  - storefront
  - cart
---

# Task: Remove Cart Item Removal Sound Effect

> [!info] Objective
> Remove the cart item removal/decrement sound effect (`remove-from-cart.mp3` and `playCartRemoveSound`) while keeping the Add-to-Cart sound effect (`add-to-cart.mp3`) intact.

## Context & Links
- Relates to: [[2026-12-26-remove-from-cart-sound-effect]], [[2026-12-26-add-to-cart-sound-effect]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Remove `playCartRemoveSound` calls from `components/storefront/cart-drawer.tsx` and `app/(storefront)/cart/page.tsx`
- [x] Simplify `lib/cart-sound.ts` to only the Add-to-Cart channel and delete `public/sounds/remove-from-cart.mp3`
- [x] Run `tsc --noEmit` and `next build`, update task notes

## Changes Made
- Deleted `public/sounds/remove-from-cart.mp3`.
- `lib/cart-sound.ts` — Simplified back to the single Add-to-Cart channel (`add-to-cart.mp3`).
- `components/storefront/cart-drawer.tsx` — Removed `playCartRemoveSound` calls from Trash delete, Remove Unavailable, and `-` decrement buttons (`+` increment retains `playCartAddSound`).
- `app/(storefront)/cart/page.tsx` — Removed `playCartRemoveSound` calls from Trash delete, Remove Unavailable, and `-` decrement buttons (`+` increment retains `playCartAddSound`).

## Review & Notes
- Keeps Add-to-Cart (`Add to Bag` on impact + `+` quantity increments) active.
