---
title: "Play Custom MP3 Sound Effect on Every Cart Add"
date: 2026-12-26
status: completed
tags:
  - task
  - storefront
  - cart
---

# Task: Play Custom MP3 Sound Effect on Every Cart Add

> [!info] Objective
> Add the customer-supplied MP3 clip (`public/sounds/add-to-cart.mp3`) and play it reliably across desktop and mobile whenever a product is added to cart (`Add to Bag` on product page, and `+` quantity increments in the Cart Drawer and Cart page).

## Context & Links
- Relates to: [[architecture]], [[PRD]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Copy verified MP3 clip into `public/sounds/add-to-cart.mp3` and initialize Obsidian task note
- [x] Create `lib/cart-sound.ts` (`unlockCartSound` + `playCartAddSound`) using Web Audio API buffer + `HTMLAudioElement` fallback so deferred `onImpact` playback works on iOS Safari & Android Chrome
- [x] Wire `unlockCartSound` and `playCartAddSound` into `components/storefront/product-details.tsx` (`onImpact` on `Add to Bag`), `components/storefront/cart-drawer.tsx` (`+` increment), and `app/(storefront)/cart/page.tsx` (`+` increment)
- [x] Run `tsc --noEmit` and `next build`, update task notes

## Changes Made
- `public/sounds/add-to-cart.mp3` — Added uploaded 61,440-byte MPEG audio clip.
- `lib/cart-sound.ts` — Implemented `unlockCartSound` and `playCartAddSound` with Web Audio `AudioContext` preloading/unlocking and `HTMLAudioElement` fallback.
- `components/storefront/product-details.tsx` — Unlocked sound on tap and played `playCartAddSound` when the flying product thumbnail impacts the bag icon (`onImpact`).
- `components/storefront/cart-drawer.tsx` — Played `playCartAddSound` when incrementing item quantity (`+`) within available stock.
- `app/(storefront)/cart/page.tsx` — Played `playCartAddSound` when incrementing item quantity (`+`) on `/cart` within available stock.

## Review & Notes
- Audio file verified as MPEG (`FF FB D4 64`), 61,440 bytes.
- AudioContext/HTMLAudio is unlocked synchronously inside the tap gesture so the ~450ms delayed `flyProductToBasket` `onImpact` callback plays cleanly without browser autoplay blocks.
