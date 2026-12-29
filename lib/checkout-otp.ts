import crypto from "crypto";
import { Redis } from "@upstash/redis";

export const VERIFIED_EMAIL_COOKIE = "sxtn_verified_email";
export const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
export const VERIFIED_EMAIL_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const FALLBACK_VERIFIED_TTL_MS = 60 * 60 * 1000; // 1 hour (Resend quota/outage fail-safe)

function getSigningSecret(): string {
  const secret =
    process.env.CHECKOUT_OTP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.RESEND_API_KEY;

  if (secret && secret.trim()) return secret.trim();
  return "dev-insecure-checkout-otp-secret";
}

function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/^["']|["']$/g, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim().replace(/^["']|["']$/g, "");
  if (!url || !token) return null;
  try {
    return new Redis({ url, token });
  } catch {
    return null;
  }
}

function hmacHex(input: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(input)
    .digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

function signPayload(payloadObj: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payloadObj), "utf8").toString(
    "base64url"
  );
  const sig = hmacHex(encoded);
  return `${encoded}.${sig}`;
}

function verifyAndParseToken<T extends Record<string, unknown>>(
  token: string | null | undefined
): T | null {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = hmacHex(encoded);
  if (!safeEqualHex(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

interface OtpChallengePayload extends Record<string, unknown> {
  e: string;
  h: string;
  exp: number;
  iat: number;
  n: string;
}

export function createOtpChallenge(email: string): {
  otp: string;
  challengeToken: string;
  expiresAt: number;
  resendAvailableAt: number;
} {
  const normalizedEmail = email.trim().toLowerCase();
  const otp = String(crypto.randomInt(100000, 1000000));
  const iat = Date.now();
  const expiresAt = iat + OTP_EXPIRY_MS;
  const nonce = crypto.randomBytes(8).toString("hex");
  const otpHash = hmacHex(`${normalizedEmail}:${otp}:${expiresAt}:${nonce}`);

  const challengeToken = signPayload({
    e: normalizedEmail,
    h: otpHash,
    exp: expiresAt,
    iat,
    n: nonce,
  } satisfies OtpChallengePayload);

  return {
    otp,
    challengeToken,
    expiresAt,
    resendAvailableAt: iat + OTP_RESEND_COOLDOWN_MS,
  };
}

export function verifyOtpChallenge(params: {
  email: string;
  otp: string;
  challengeToken: string;
}): { valid: boolean; reason?: string } {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanOtp = params.otp.trim().replace(/\s+/g, "");

  if (!/^\d{6}$/.test(cleanOtp)) {
    return { valid: false, reason: "Please enter the 6-digit verification code." };
  }

  const parsed = verifyAndParseToken<OtpChallengePayload>(params.challengeToken);
  if (!parsed) {
    return {
      valid: false,
      reason: "Verification session expired. Please request a new code.",
    };
  }

  if (parsed.e !== normalizedEmail) {
    return {
      valid: false,
      reason: "Email was changed. Please request a new verification code.",
    };
  }

  if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
    return {
      valid: false,
      reason: "This code has expired. Please tap Resend Code.",
    };
  }

  const candidateHash = hmacHex(
    `${normalizedEmail}:${cleanOtp}:${parsed.exp}:${parsed.n}`
  );
  if (!safeEqualHex(candidateHash, String(parsed.h || ""))) {
    return {
      valid: false,
      reason: "Incorrect code. Please check your inbox and try again.",
    };
  }

  return { valid: true };
}

/**
 * Enforces a 45-second cooldown per email using Redis (when configured) and/or the previous signed token.
 */
export async function checkOtpResendCooldown(params: {
  email: string;
  previousChallengeToken?: string | null;
}): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const normalizedEmail = params.email.trim().toLowerCase();

  // 1. Check previous signed challenge timestamp (works even without Redis)
  if (params.previousChallengeToken) {
    const prev = verifyAndParseToken<OtpChallengePayload>(
      params.previousChallengeToken
    );
    if (prev && prev.e === normalizedEmail && typeof prev.iat === "number") {
      const elapsed = Date.now() - prev.iat;
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000)
          ),
        };
      }
    }
  }

  // 2. Check distributed Redis cooldown if available
  const redis = getRedisClient();
  if (redis) {
    try {
      const key = `checkout-otp:cd:${hmacHex(normalizedEmail).slice(0, 24)}`;
      const existing = await redis.ttl(key);
      if (existing > 0) {
        return { allowed: false, retryAfterSeconds: existing };
      }
      await redis.set(key, "1", { px: OTP_RESEND_COOLDOWN_MS });
    } catch {
      // Fail open on Redis error
    }
  }

  return { allowed: true };
}

interface VerifiedEmailPayload extends Record<string, unknown> {
  e: string;
  exp: number;
  m: "otp" | "fallback";
}

export function createVerifiedEmailToken(
  email: string,
  mode: "otp" | "fallback" = "otp"
): string {
  const normalizedEmail = email.trim().toLowerCase();
  const ttl = mode === "fallback" ? FALLBACK_VERIFIED_TTL_MS : VERIFIED_EMAIL_TTL_MS;
  return signPayload({
    e: normalizedEmail,
    exp: Date.now() + ttl,
    m: mode,
  } satisfies VerifiedEmailPayload);
}

export function verifyEmailToken(
  token: string | null | undefined,
  expectedEmail: string
): boolean {
  const parsed = verifyAndParseToken<VerifiedEmailPayload>(token);
  if (!parsed) return false;
  if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return false;
  return parsed.e === expectedEmail.trim().toLowerCase();
}
