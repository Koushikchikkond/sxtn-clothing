import dns from "dns";
import {
  checkEmailQuality,
  suggestEmailCorrection,
} from "@/lib/email-validator";

const INSTANT_VALID_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "rediffmail.com",
  "proton.me",
  "protonmail.com",
]);

function resolveMxWithTimeout(
  domain: string,
  timeoutMs = 1500
): Promise<dns.MxRecord[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("DNS_TIMEOUT"));
    }, timeoutMs);

    dns.promises
      .resolveMx(domain)
      .then((records) => {
        clearTimeout(timer);
        resolve(records);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export interface ServerEmailValidationResult {
  valid: boolean;
  reason?: string;
  suggestion: string | null;
}

/**
 * Full server-side email check: syntax + disposable/dummy blocklist + typo detection + MX DNS.
 */
export async function validateCheckoutEmailServer(
  rawEmail: string
): Promise<ServerEmailValidationResult> {
  const trimmed = String(rawEmail ?? "").trim().toLowerCase();
  const suggestion = suggestEmailCorrection(trimmed);

  const quality = checkEmailQuality(trimmed);
  if (!quality.ok) {
    return {
      valid: false,
      reason: quality.reason,
      suggestion,
    };
  }

  const domain = trimmed.split("@")[1];
  if (!domain) {
    return { valid: false, reason: "Invalid email domain", suggestion };
  }

  if (INSTANT_VALID_DOMAINS.has(domain)) {
    return { valid: true, suggestion };
  }

  try {
    const mxRecords = await resolveMxWithTimeout(domain, 1500);
    if (!mxRecords || mxRecords.length === 0) {
      return {
        valid: false,
        reason: `The domain "${domain}" cannot receive emails. Please check for typos.`,
        suggestion,
      };
    }
  } catch (dnsErr: unknown) {
    const code = (dnsErr as { code?: string })?.code;
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "SERVFAIL") {
      return {
        valid: false,
        reason: `The domain "${domain}" does not exist. Please check your spelling.`,
        suggestion,
      };
    }
    // Timeout / transient DNS issue: fail open so legitimate custom domains aren't blocked
    console.warn("[validateCheckoutEmailServer] DNS warning:", dnsErr);
  }

  return { valid: true, suggestion };
}
