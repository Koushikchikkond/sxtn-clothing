import { NextRequest, NextResponse } from "next/server";
import {
  createVerifiedEmailToken,
  VERIFIED_EMAIL_COOKIE,
  VERIFIED_EMAIL_TTL_MS,
  verifyOtpChallenge,
} from "@/lib/checkout-otp";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const otp = typeof body.otp === "string" ? body.otp : "";
    const challengeToken =
      typeof body.challengeToken === "string" ? body.challengeToken : "";

    if (!email || !otp || !challengeToken) {
      return NextResponse.json(
        { error: "Please enter the 6-digit verification code." },
        { status: 400 }
      );
    }

    const result = verifyOtpChallenge({ email, otp, challengeToken });
    if (!result.valid) {
      return NextResponse.json(
        { error: result.reason || "Invalid verification code." },
        { status: 400 }
      );
    }

    const verificationToken = createVerifiedEmailToken(email, "otp");
    const res = NextResponse.json({
      verified: true,
      verificationToken,
    });

    res.cookies.set(VERIFIED_EMAIL_COOKIE, verificationToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(VERIFIED_EMAIL_TTL_MS / 1000),
    });

    return res;
  } catch (err: unknown) {
    console.error("[POST /api/checkout/email-otp/verify] Error:", err);
    return NextResponse.json(
      { error: "Could not verify code. Please try again." },
      { status: 500 }
    );
  }
}
