---
title: "Admin Mail Center (Customer Dropdown, Manual Email, Message & Screenshot Attachments via Resend)"
date: 2026-12-16
status: completed
tags:
  - task
  - admin
  - storefront
---

# Task: Admin Mail Center via Resend

> [!info] Objective
> Add a **Mail** section (`/admin/mail`) in the Admin Panel sidebar allowing admins to send emails to customers via Resend (`6XTN Care <care@6xtn.in>` and existing `@6xtn.in` aliases) with:
> - Customer email dropdown populated from Supabase (`auth.users`, `orders`, `product_notifications`) + quick "Add All Customers" option
> - Manual email entry (`+ Add` / multi-recipient chips)
> - Blank text message composer
> - Responsive image/screenshot attachment upload (reusing `/api/upload` Cloudflare R2, supporting multi-file & screenshot clipboard paste) attached and rendered in the email
> - Fully responsive mobile & desktop UI matching the existing brutalist Admin theme

## Context & Links
- Relates to: [[PRD]], [[architecture]], [[security]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add `care` sender alias, `escapeHtml`, `getCustomAdminMailHtml`, and `sendCustomAdminEmail` in `lib/email/templates.ts` and `lib/email/resend.ts`
- [x] Create admin-guarded `POST /api/admin/mail` API route in `app/api/admin/mail/route.ts`
- [x] Create responsive `components/admin/admin-mail-composer.tsx` and `app/admin/mail/page.tsx`, and add **Mail** nav link to `components/admin/admin-sidebar.tsx`
- [x] Run unit assertions on HTML escaping/recipient parsing, `tsc --noEmit`, and `next build`
- [x] Complete task note and update `mind/tasks/README.md`

## Changes Made
- `lib/email/templates.ts`: Added `escapeHtml` and `getCustomAdminMailHtml` for safe, responsive HTML formatting with inline screenshot previews.
- `lib/email/resend.ts`: Added `care` Resend sender (`6XTN Care <care@6xtn.in>`) to `EmailSenderType`, `getSenderEmail`, and `AVAILABLE_SENDERS`, plus `sendCustomAdminEmail` with Resend file attachments (`path: url`) and `replyTo: 6xtn.in@gmail.com`.
- `app/api/admin/mail/route.ts`: Added admin-only `POST /api/admin/mail` validating recipients (1–100), subject, message, sender type, and HTTPS attachment URLs before rate-spaced Resend delivery.
- `components/admin/admin-mail-composer.tsx`: Built responsive Mobile + Desktop composer with From selector, Supabase customer dropdown (+ Add All Customers), manual email input with chips, blank message textarea, and multi-image/Ctrl+V screenshot upload via `/api/upload`.
- `app/admin/mail/page.tsx` & `components/admin/admin-sidebar.tsx`: Created `/admin/mail` page populated with deduplicated customer emails and added **Mail** link to desktop sidebar & mobile bottom nav.

## Review & Notes
- Protects endpoint with `requireAdmin()`, escapes HTML inside custom admin messages to prevent malformed markup, validates HTTPS attachment URLs, and spaces multi-recipient Resend sends (~600ms) to avoid rate limits and preserve recipient privacy.
