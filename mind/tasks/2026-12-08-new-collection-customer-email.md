---
title: "Customer Email Blast: New Collection Drop (Black Boxy Dual Zipup Hoodie & Maroon & Offwhite Raglan)"
date: 2026-12-08
status: completed
tags:
  - task
  - storefront
---

# Task: Customer Email Blast — New Collection Drop

> [!info] Objective
> Email all customers announcing the new collection added to the catalog, showcasing **BLACK BOXY DUAL ZIPUP HOODIE [UNISEX]** and **MAROON & OFFWHITE RAGLAN** with product images, prices, links, plus a note & CTA highlighting more newly added collections in the catalog.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Verify product URLs, image URLs, and deduplicated customer recipient list (excluding dummy `@email.com` test placeholders)
- [x] Render and verify the branded dark-mode HTML email using `lib/email/templates.ts` styling
- [x] Send individual emails from `6XTN Updates <updates@6xtn.in>` via Resend (rate-limited safely)
- [x] Complete task note and update `mind/tasks/README.md`

## Changes Made
- Executed one-off campaign script (`scratch/send_collection_drop.js`) via Resend (`6XTN Updates <updates@6xtn.in>`) showcasing **BLACK BOXY DUAL ZIPUP HOODIE [UNISEX]** (`INR 1,599`) and **MAROON & OFFWHITE RAGLAN** (`INR 799`) plus a CTA pointing to `/collections/all` highlighting more newly added collections (`sent=30, failed=0`).
- Followed up with a pure **plain-text-only** (`--plain`) campaign via `6XTN <orders@6xtn.in>` (`replyTo: 6xtn.in@gmail.com`) listing only the cloth names and `https://6xtn.in` at the bottom for Primary-inbox delivery across all **30/30** deduplicated customer emails (`sent=30, failed=0`), skipping placeholder `@email.com` entries (`sid@email.com`, `dost@email.com`).

## Review & Notes
- Customer recipients sourced from Supabase `auth.users` + `orders` (`guest_email` & `shipping_address.email`), excluding placeholder `@email.com` test addresses (`sid@email.com`, `dost@email.com`).
