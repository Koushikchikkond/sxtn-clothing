---
title: "Send Brand Owner New Order Alert Email to prajwalkagiyavar@gmail.com"
date: 2026-12-30
status: completed
tags:
  - task
  - payment
  - docs
---

# Task: Brand Owner New Order Notification Email

> [!info] Objective
> Automatically email the brand owner (`prajwalkagiyavar@gmail.com`) whenever any order is confirmed (`verify-payment` or `webhooks/razorpay`), starting with "Boss, you have a new order!" and listing customer name, phone number, email, shipping address, and ordered products. Also backfill-send the alert for the just-placed confirmed order by `koushikchikkond2002@gmail.com`.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note and locate the `koushikchikkond2002@gmail.com` order (`07d857d2-dfab-4986-8965-e63b4baee480`)
- [x] Add `getOwnerNewOrderHtml` template in `lib/email/templates.ts`
- [x] Add `sendOwnerNewOrderEmail` and shared `notifyOrderConfirmed` helper in `lib/email/resend.ts`
- [x] Wire `notifyOrderConfirmed` into `app/api/verify-payment/route.ts` and `app/api/webhooks/razorpay/route.ts`
- [x] Send the Boss New Order alert email for `07d857d2-dfab-4986-8965-e63b4baee480` via Resend and verify delivery ID
- [x] Run `tsc --noEmit` and `next build`, update task notes

## Changes Made
- `lib/email/templates.ts` — Added `getOwnerNewOrderHtml` starting with "Boss, you have a new order!" and displaying customer name, phone/alt phone, email, address, ordered items, totals, and admin order link.
- `lib/email/resend.ts` — Added `OWNER_ORDER_ALERT_EMAIL` (default `prajwalkagiyavar@gmail.com`), `sendOwnerNewOrderEmail`, and `notifyOrderConfirmed`.
- `app/api/verify-payment/route.ts` — Replaced standalone customer email calls in both pending-upgrade and new-order branches with `notifyOrderConfirmed`.
- `app/api/webhooks/razorpay/route.ts` — Replaced standalone customer email call on `order.paid` / `payment.captured` with `notifyOrderConfirmed`.
- Sent immediate Boss New Order email for `#07D857D2` (`koushikchikkond2002@gmail.com`) to `prajwalkagiyavar@gmail.com` (Resend ID `01a2c379-1afe-7cfe-9f28-bc9ac1e776d2`).

## Review & Notes
- Order `07d857d2-dfab-4986-8965-e63b4baee480` (`MAROON & OFFWHITE RAGLAN`, Size `M`, ₹998) found with `shipping_address.email = koushikchikkond2002@gmail.com`.
