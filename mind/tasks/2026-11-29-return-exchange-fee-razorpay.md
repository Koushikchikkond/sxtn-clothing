---
title: "Add ₹59 Return & Exchange Handling Fee via Razorpay"
date: 2026-11-29
status: completed
tags:
  - task
  - storefront
  - payment
  - returns
---

# Task: Add ₹59 Return & Exchange Handling Fee via Razorpay

> [!info] Objective
> Charge a ₹59 fee whenever a customer requests a return or exchange on a delivered order, using the existing Razorpay gateway with full server-side payment signature, amount, currency, and replay/idempotency validation.

## Context & Links
- Relates to: [[PRD]], [[architecture]], [[security]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add `RETURN_EXCHANGE_FEE = 59` in `lib/pricing.ts`
- [x] Extract shared `validateReturnEligibility` in `lib/returns.ts`
- [x] Add `verifyReturnFeePayment` in `lib/razorpay.ts` (HMAC signature + Razorpay `/payments` & `/orders` API verification + amount/currency/notes binding + authorized auto-capture)
- [x] Create `POST /api/orders/[id]/returns/create-payment` validating eligibility before creating a ₹59 Razorpay order
- [x] Update `POST /api/orders/[id]/returns` with replay/idempotency guard, full payment verification, and audit note recording
- [x] Update `components/account/customer-order-actions.tsx`, `app/(storefront)/account/orders/[id]/page.tsx`, and `components/admin/returns-table-manager.tsx`
- [x] Run assert self-check and `npx tsc --noEmit` + `npm run build`
- [x] Update `mind/tasks/README.md`

## Changes Made
- [lib/pricing.ts](file:///d:/personal%20project/SXTN_Webapp/lib/pricing.ts): Added `RETURN_EXCHANGE_FEE = 59`.
- [lib/returns.ts](file:///d:/personal%20project/SXTN_Webapp/lib/returns.ts): Extracted shared `validateReturnEligibility` check.
- [lib/razorpay.ts](file:///d:/personal%20project/SXTN_Webapp/lib/razorpay.ts): Added `verifyReturnFeePayment` for full signature, amount, metadata, and capture verification.
- [app/api/orders/[id]/returns/create-payment/route.ts](file:///d:/personal%20project/SXTN_Webapp/app/api/orders/%5Bid%5D/returns/create-payment/route.ts): Added Razorpay order creation for the ₹59 return/exchange fee.
- [app/api/orders/[id]/returns/route.ts](file:///d:/personal%20project/SXTN_Webapp/app/api/orders/%5Bid%5D/returns/route.ts): Required and verified ₹59 Razorpay payment before creating return/exchange record, with replay/idempotency check.
- [components/account/customer-order-actions.tsx](file:///d:/personal%20project/SXTN_Webapp/components/account/customer-order-actions.tsx): Added ₹59 fee breakdown, Razorpay checkout modal flow, retry logic, and payment failure/dismiss handling.
- [app/(storefront)/account/orders/[id]/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/(storefront)/account/orders/%5Bid%5D/page.tsx): Passed customer prefill props to `CustomerOrderActions`.
- [components/admin/returns-table-manager.tsx](file:///d:/personal%20project/SXTN_Webapp/components/admin/returns-table-manager.tsx): Rendered `admin_notes` (fee payment proof) in Admin Returns table.

## Review & Notes
- Self-check assertions, `npx tsc --noEmit`, and `npm run build` verified.
