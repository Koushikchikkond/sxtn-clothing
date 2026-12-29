import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  VERIFIED_EMAIL_COOKIE,
  verifyEmailToken,
} from "@/lib/checkout-otp";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const email = (req.nextUrl.searchParams.get("email") || "")
      .trim()
      .toLowerCase();

    if (!email) {
      return NextResponse.json({ verified: false });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user?.email && user.email.trim().toLowerCase() === email) {
      return NextResponse.json({ verified: true, reason: "logged_in" });
    }

    const cookieToken = req.cookies.get(VERIFIED_EMAIL_COOKIE)?.value;
    if (verifyEmailToken(cookieToken, email)) {
      return NextResponse.json({ verified: true, reason: "cookie" });
    }

    return NextResponse.json({ verified: false });
  } catch {
    return NextResponse.json({ verified: false });
  }
}
