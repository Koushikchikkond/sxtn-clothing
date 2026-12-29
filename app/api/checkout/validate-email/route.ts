import { NextRequest, NextResponse } from "next/server";
import { validateCheckoutEmailServer } from "@/lib/email-server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { email } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { valid: false, reason: "Email is required" },
        { status: 400 }
      );
    }

    const result = await validateCheckoutEmailServer(email);
    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error("[POST /api/checkout/validate-email] Error:", err);
    return NextResponse.json({ valid: true, suggestion: null });
  }
}
