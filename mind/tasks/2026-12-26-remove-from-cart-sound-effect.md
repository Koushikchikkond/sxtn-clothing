---
title: "Play Custom MP3 Sound Effect on Cart Item Remove & Decrement"
date: 2026-12-26
status: completed
tags:
  - task
  - storefront
  - cart
---

# Task: Play Custom MP3 Sound Effect on Cart Item Remove & Decrement

> [!info] Objective
> Wire the customer-supplied remove MP3 (`public/sounds/remove-from-cart.mp3`) into `lib/cart-sound.ts` and trigger it whenever a customer removes a product via the Trash button, Remove Unavailable button, or `-` quantity decrement button (including removing the last unit).

## Context & Links
- Relates to: [[2026-12-26-add-to-cart-sound-effect]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Copy verified remove MP3 into `public/sounds/remove-from-cart.mp3` and initialize Obsidian task note
- [x] Generalize `lib/cart-sound.ts` to support both `"add"` and `"remove"` sounds cleanly without duplicating Web Audio / fallback playback code
- [x] Wire `playCartRemoveSound` on Remove (Trash), Remove Unavailable, and `-` decrement buttons in `components/storefront/cart-drawer.tsx` and `app/(storefront)/cart/page.tsx`
- [x] Run `tsc --noEmit` and `next build`, update task notes

## Changes Made
- `public/sounds/remove-from-cart.mp3` — Added uploaded 39,405-byte MPEG audio clip.
- `lib/cart-sound.ts` — Refactored shared channel-based player (`"add" | "remove"`) with overlap prevention and exported `playCartRemoveSound` alongside `playCartAddSound` & `unlockCartSound`.
- `components/storefront/cart-drawer.tsx` — Wired `playCartRemoveSound` into Trash remove, Remove Unavailable, and `-` quantity decrement clicks.
- `app/(storefront)/cart/page.tsx` — Wired `playCartRemoveSound` into Trash remove, Remove Unavailable, and `-` quantity decrement clicks.

## Review & Notes
- Audio file verified as MPEG ID3 (`49 44 33 04`), 39,405 bytes.
- Keeps `+` increment wired to `playCartAddSound` and pairs `-` decrement & trash remove cleanly with `playCartRemoveSound`.
