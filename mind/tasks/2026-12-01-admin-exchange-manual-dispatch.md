---
title: "Add Manual Dispatch, Tracking & Email Notifications for Return/Exchange Orders"
date: 2026-12-01
status: completed
tags:
  - task
  - admin
  - returns
  - email
---

# Task: Add Manual Dispatch, Tracking & Email Notifications for Return/Exchange Orders

> [!info] Objective
> Give admins the same fulfillment tools for return and exchange requests as initial orders: Manual Dispatch modal (Courier Service Name, AWB / Tracking Number, Tracking Link URL, Note), automated Resend confirmation/dispatch/completion/decline emails, and customer tracking link display while preserving `₹59 Fee Paid` payment proof.

## Context & Links
- Relates to: [[PRD]], [[architecture]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Inspect `OrderStatusManager`, `OrderReturnManager`, `/api/admin/orders/[id]/status`, `/api/admin/returns/[id]/status`, and email templates
- [x] Add `getReturnStatusUpdateHtml` in `lib/email/templates.ts` and `sendReturnStatusEmail` in `lib/email/resend.ts`
- [x] Enhance `POST /api/admin/returns/[id]/status` to preserve `[Fee Paid: ...]` metadata, save `Tracking URL:` + courier/AWB, and send Resend notifications
- [x] Enhance `components/admin/order-return-manager.tsx` and `app/admin/orders/[id]/page.tsx` with Manual Dispatch modal, customer email display, and ₹59 fee badge
- [x] Enhance `components/account/customer-order-actions.tsx` to show clickable tracking URL and clean admin notes
- [x] Verify with `npx tsc --noEmit` and `npm run build`
- [x] Complete task note and update `mind/tasks/README.md`

## Changes Made
- [lib/email/templates.ts](file:///d:/personal%20project/SXTN_Webapp/lib/email/templates.ts): Added `getReturnStatusUpdateHtml` dark-mode template for return/exchange status & dispatch notifications.
- [lib/email/resend.ts](file:///d:/personal%20project/SXTN_Webapp/lib/email/resend.ts): Added `sendReturnStatusEmail` using `orders@`, `shipping@`, and `support@` sender routing.
- [app/api/admin/returns/[id]/status/route.ts](file:///d:/personal%20project/SXTN_Webapp/app/api/admin/returns/%5Bid%5D/status/route.ts): Preserves `[Fee Paid: ...]` tag, saves `Tracking URL:` in `admin_notes` (no DB schema migration needed), and dispatches Resend notification emails.
- [components/admin/order-return-manager.tsx](file:///d:/personal%20project/SXTN_Webapp/components/admin/order-return-manager.tsx): Added Manual Dispatch modal (Courier, AWB, Tracking URL, Customer Note → `Dispatch & Send Email`), ₹59 Fee Paid badge, customer email header, and clean action buttons.
- [app/admin/orders/[id]/page.tsx](file:///d:/personal%20project/SXTN_Webapp/app/admin/orders/%5Bid%5D/page.tsx): Passed `customerEmail` prop to `OrderReturnManager`.
- [components/account/customer-order-actions.tsx](file:///d:/personal%20project/SXTN_Webapp/components/account/customer-order-actions.tsx): Parsed `Tracking URL:` into a clickable `Track Shipment` link and hid internal fee/URL tags from raw Admin Update text.

## Review & Notes
- `npx tsc --noEmit` and `npm run build` verified cleanly.
