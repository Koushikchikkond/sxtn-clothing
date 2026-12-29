---
title: "Checkout Email Verification: Disposable/Dummy Blocklist + Resend Email OTP"
date: 2026-12-29
status: completed
tags:
  - task
  - storefront
  - checkout
  - auth
  - security
---

# Task: Checkout Email Verification (Disposable Blocklist + Resend OTP)

> [!info] Objective
> Prevent fake, throwaway, and dummy email addresses at checkout by combining a built-in disposable/dummy email blocklist with Resend 6-digit email OTP verification (skipping logged-in users and 30-day verified guest emails, enforcing a 45s resend cooldown, and keeping safe fail-open handling if Resend hits a daily quota `429`).

## Context & Links
- Relates to: [[PRD]], [[architecture]], [[security]]
- Relevant rules: [[rules]]

## Implementation Plan
- [x] Initialize Obsidian task note
- [x] Add disposable domain & dummy pattern checks (`checkEmailQuality`) in `lib/email-validator.ts` and shared server MX check in `lib/email-server.ts`
- [x] Implement stateless HMAC OTP challenge, attempt-safe verification, and verified-email token/cookie in `lib/checkout-otp.ts`
- [x] Add `sendCheckoutOtpEmail` in `lib/email/resend.ts` with explicit Resend 429 quota detection
- [x] Create `/api/checkout/email-otp/status`, `/api/checkout/email-otp/send`, and `/api/checkout/email-otp/verify` endpoints, and enforce verified email in `/api/create-order` & `/api/checkout/validate-email`
- [x] Wire 6-digit OTP & 45s resend cooldown UI into `app/(storefront)/checkout/page.tsx` pre-payment confirmation modal
- [x] Run unit assertions on email quality & OTP crypto, `tsc --noEmit`, and `next build`, update task notes

## Changes Made
- `lib/email-validator.ts` — Added `DISPOSABLE_EMAIL_DOMAINS`, `isDisposableEmailDomain`, and `checkEmailQuality` to reject temp-mail domains (including subdomains) and dummy placeholders (`test@`, `fake@`, `asdf@`, etc.).
- `lib/email-server.ts` — Added `validateCheckoutEmailServer` combining quality checks, typo detection, and MX DNS lookup with timeout fail-open.
- `lib/checkout-otp.ts` — Added HMAC-SHA256 OTP challenge creation/verification, 45s per-email resend cooldown (`previousChallengeToken` + optional Redis), and 30-day verified-email cookie/token (`sxtn_verified_email`).
- `lib/email/resend.ts` — Added `sendCheckoutOtpEmail` with explicit Resend rate-limit (`429`/quota) detection.
- `app/api/checkout/validate-email/route.ts` — Updated to run `validateCheckoutEmailServer`.
- `app/api/checkout/email-otp/status/route.ts`, `send/route.ts`, `verify/route.ts` — Added checkout email OTP check, send (with quota fail-safe fallback), and verify endpoints.
- `app/api/create-order/route.ts` — Enforced email quality + verified session/cookie/token check before opening Razorpay orders.
- `app/(storefront)/checkout/page.tsx` — Integrated OTP verification into the pre-payment email confirmation modal (logged-in & 30-day verified guests pass straight to payment; unverified guests verify a 6-digit code with a 45s resend countdown).

## Review & Notes
- Uses zero new SQL tables: challenge & 30-day guest verification tokens are HMAC-SHA256 signed (`httpOnly` cookie + token), with optional Upstash Redis cooldown when configured.
