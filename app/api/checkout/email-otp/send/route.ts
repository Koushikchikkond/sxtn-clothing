import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validateCheckoutEmailServer } from "@/lib/email-server";
import {
  checkOtpResendCooldown,
  createOtpChallenge,
  createVerifiedEmailToken,
  FALLBACK_VERIFIED_TTL_MS,
  VERIFIED_EMAIL_COOKIE,
  verifyEmailToken,
} from "@/lib/checkout-otp";
import { sendCheckoutOtpEmail } from "@/lib/email/resend";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawEmail = typeof body.email === "string" ? body.email : "";
    const previousChallengeToken =
      typeof body.previousChallengeToken === "string"
        ? body.previousChallengeToken
        : null;

    const email = rawEmail.trim().toLowerCase();
    if (!email) {
      return NextResponse.json(
        { error: "Email address is required." },
        { status: 400 }
      );
    }

    // 1. Validate format, disposable/fake patterns, typo suggestion, and domain MX
    const validation = await validateCheckoutEmailServer(email);
    if (!validation.valid) {
      return NextResponse.json(
        {
          error: validation.reason || "Please enter a valid email address.",
          suggestion: validation.suggestion,
        },
        { status: 400 }
      );
    }

    // 2. Skip OTP if logged-in user matches or guest already verified via cookie
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user?.email && user.email.trim().toLowerCase() === email) {
      return NextResponse.json({ alreadyVerified: true });
    }

    const cookieToken = req.cookies.get(VERIFIED_EMAIL_COOKIE)?.value;
    if (verifyEmailToken(cookieToken, email)) {
      return NextResponse.json({ alreadyVerified: true });
    }

    // 3. Enforce 45s per-email cooldown so spam clicks cannot exhaust Resend quota
    const cooldown = await checkOtpResendCooldown({
      email,
      previousChallengeToken,
    });
    if (!cooldown.allowed) {
      return NextResponse.json(
        {
          error: `Please wait ${cooldown.retryAfterSeconds}s before requesting another code.`,
          retryAfterSeconds: cooldown.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    // 4. Generate OTP challenge and send via Resend
    const { otp, challengeToken, expiresAt, resendAvailableAt } =
      createOtpChallenge(email);

    const sendRes = await sendCheckoutOtpEmail({ to: email, otp });

    if (!sendRes.success) {
      // Fail-open ONLY if Resend itself hit daily quota or is unconfigured — never block real shoppers
      if (sendRes.rateLimited || sendRes.skipped) {
        console.warn(
          "[checkout/email-otp/send] Resend limit/skip fallback active:",
          sendRes.error
        );
        const fallbackToken = createVerifiedEmailToken(email, "fallback");
        const res = NextResponse.json({
          bypassed: true,
          verificationToken: fallbackToken,
          message:
            "Email verified automatically. Proceeding to payment.",
        });
        res.cookies.set(VERIFIED_EMAIL_COOKIE, fallbackToken, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: Math.floor(FALLBACK_VERIFIED_TTL_MS / 1000),
        });
        return res;
      }

      return NextResponse.json(
        {
          error:
            sendRes.error ||
            "Could not send verification email right now. Please try again.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      sent: true,
      challengeToken,
      expiresAt,
      resendAvailableAt,
    });
  } catch (err: unknown) {
    console.error("[POST /api/checkout/email-otp/send] Error:", err);
    return NextResponse.json(
      { error: "Failed to send verification code. Please try again." },
      { status: 500 }
    );
  }
}
