/**
 * Email validation utilities for storefront checkout.
 * Provides instant typo correction, format validation, and disposable/fake-pattern blocking.
 */

// Common domain typos mapped to their genuine counterparts
const DOMAIN_TYPO_MAP: Record<string, string> = {
  // Gmail typos
  "gamil.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmaik.com": "gmail.com",
  "gamil.co": "gmail.com",
  "gmaul.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gemail.com": "gmail.com",
  "gmeil.com": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cpm": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmaili.com": "gmail.com",
  "gmali.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmajl.com": "gmail.com",
  "gmaol.com": "gmail.com",
  "gmail.comm": "gmail.com",

  // Yahoo typos
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yhaoo.com": "yahoo.com",
  "yaho.co.in": "yahoo.co.in",
  "yahoo.co": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yaho.in": "yahoo.in",
  "yahoo.in": "yahoo.com",

  // Hotmail / Outlook typos
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotamail.com": "hotmail.com",
  "hotmali.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "outlok.com": "outlook.com",
  "outloo.com": "outlook.com",
  "outlock.com": "outlook.com",
  "outlook.co": "outlook.com",
  "outlook.con": "outlook.com",

  // iCloud typos
  "iclud.com": "icloud.com",
  "iclou.com": "icloud.com",
  "icloud.co": "icloud.com",
  "icloud.con": "icloud.com",

  // Rediffmail typos
  "redifmail.com": "rediffmail.com",
  "rediff.com": "rediffmail.com",
  "redif.com": "rediffmail.com",
};

// Common TLD typos
const TLD_TYPO_MAP: Record<string, string> = {
  ".con": ".com",
  ".cpm": ".com",
  ".cmo": ".com",
  ".comm": ".com",
  ".coom": ".com",
  ".in": ".in",
  ".co.in": ".co.in",
};

// Popular disposable / 10-minute / throwaway inbox domains
export const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  "10minutemail.com",
  "10minutemail.net",
  "10minmail.com",
  "1mail.ml",
  "20minutemail.com",
  "33mail.com",
  "anonbox.net",
  "burnermail.io",
  "burner.kiwi",
  "byom.de",
  "crazymailing.com",
  "deadaddress.com",
  "dispostable.com",
  "discard.email",
  "dodgeit.com",
  "dropmail.me",
  "dumpmail.de",
  "emailondeck.com",
  "emailtemporario.com.br",
  "fakeinbox.com",
  "fakemail.net",
  "filzmail.com",
  "getairmail.com",
  "getnada.com",
  "grr.la",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "harakirimail.com",
  "inboxalias.com",
  "inboxbear.com",
  "inboxkitten.com",
  "incognitomail.com",
  "incognitomail.org",
  "jetable.org",
  "junk1e.com",
  "kasmail.com",
  "koszmail.pl",
  "kurzepost.de",
  "mailcatch.com",
  "maildrop.cc",
  "mailexpire.com",
  "mailforspam.com",
  "mailhazard.com",
  "mailinator.com",
  "mailinator.net",
  "mailinator2.com",
  "mailismagic.com",
  "mailnesia.com",
  "mailnull.com",
  "mailsac.com",
  "mailscrap.com",
  "mailtemporaire.fr",
  "meltmail.com",
  "mintemail.com",
  "moakt.com",
  "mohmal.com",
  "mytemp.email",
  "mytrashmail.com",
  "nada.email",
  "nowmymail.com",
  "oneoffemail.com",
  "opayq.com",
  "ownmail.net",
  "pokemail.net",
  "proxymail.eu",
  "rcpt.at",
  "receiveee.com",
  "sharklasers.com",
  "shitmail.me",
  "snapmail.cc",
  "spam4.me",
  "spambox.us",
  "spamfree24.org",
  "spamgourmet.com",
  "spamherelots.com",
  "spamhole.com",
  "spaml.de",
  "spamobox.com",
  "temp-mail.io",
  "temp-mail.org",
  "temp-mail.ru",
  "tempail.com",
  "tempemail.co",
  "tempemail.net",
  "tempinbox.com",
  "tempmail.com",
  "tempmail.de",
  "tempmail.net",
  "tempmail.org",
  "tempmail.plus",
  "tempmailaddress.com",
  "temporary-mail.net",
  "thankyou2010.com",
  "throwawayemailaddress.com",
  "throwawaymail.com",
  "tmail.ws",
  "tmpmail.net",
  "tmpmail.org",
  "trash-mail.com",
  "trash2009.com",
  "trashmail.at",
  "trashmail.com",
  "trashmail.de",
  "trashmail.me",
  "trashmail.net",
  "trashmail.org",
  "wegwerfemail.de",
  "wegwerfmail.de",
  "wegwerfmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

const RESERVED_FAKE_DOMAINS = new Set<string>([
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "fake.com",
  "invalid.com",
  "none.com",
  "null.com",
  "localhost",
  "localhost.localdomain",
]);

const PUBLIC_WEBMAIL_DOMAINS = new Set<string>([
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

const OBVIOUS_DUMMY_LOCAL_PARTS = new Set<string>([
  "test",
  "testing",
  "fake",
  "fakeemail",
  "fakemail",
  "dummy",
  "asdf",
  "asdfgh",
  "qwerty",
  "qwert",
  "abc",
  "abcd",
  "xyz",
  "1234",
  "12345",
  "123456",
  "12345678",
  "noemail",
  "none",
  "null",
  "na",
  "noreply",
  "no-reply",
  "aaa",
  "aaaa",
  "demo",
  "sample",
]);

/**
 * Validates the syntactic structure of an email address.
 */
export function isValidEmailFormat(email: string): boolean {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;

  // RFC 5322 compliant regex for practical email validation
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  return emailRegex.test(trimmed);
}

/**
 * Checks if a domain matches a known disposable or reserved/fake domain (including subdomains).
 */
export function isDisposableEmailDomain(domain: string): boolean {
  const clean = domain.trim().toLowerCase();
  if (!clean) return false;

  const checkSet = (set: Set<string>) => {
    if (set.has(clean)) return true;
    const parts = clean.split(".");
    for (let i = 1; i < parts.length - 1; i++) {
      if (set.has(parts.slice(i).join("."))) return true;
    }
    return false;
  };

  return checkSet(DISPOSABLE_EMAIL_DOMAINS) || checkSet(RESERVED_FAKE_DOMAINS);
}

export interface EmailQualityResult {
  ok: boolean;
  isDisposable?: boolean;
  reason?: string;
}

/**
 * Checks email syntax, disposable/reserved domains, and obvious fake/dummy local parts.
 */
export function checkEmailQuality(email: string): EmailQualityResult {
  const trimmed = String(email ?? "").trim().toLowerCase();
  if (!isValidEmailFormat(trimmed)) {
    return {
      ok: false,
      reason: "Please enter a valid email address (e.g. name@gmail.com).",
    };
  }

  const [localPart, domain] = trimmed.split("@");
  if (!localPart || !domain) {
    return { ok: false, reason: "Invalid email format." };
  }

  if (isDisposableEmailDomain(domain)) {
    return {
      ok: false,
      isDisposable: true,
      reason: "Temporary or disposable email addresses are not accepted. Please enter your real email.",
    };
  }

  // Strip +tag or dots when checking dummy placeholders on free webmail providers
  const cleanLocal = localPart.split("+")[0].replace(/\./g, "");
  if (
    PUBLIC_WEBMAIL_DOMAINS.has(domain) &&
    (OBVIOUS_DUMMY_LOCAL_PARTS.has(cleanLocal) || /^(.)\1{4,}$/.test(cleanLocal))
  ) {
    return {
      ok: false,
      reason: "Please enter your real email address so you can verify it and receive order updates.",
    };
  }

  return { ok: true };
}

/**
 * Checks an email for common typos and suggests the corrected version if found.
 * e.g. "sushma@gamil.com" -> "sushma@gmail.com"
 * Returns null if no typo detected.
 */
export function suggestEmailCorrection(email: string): string | null {
  if (!email || typeof email !== "string") return null;
  const trimmed = email.trim().toLowerCase();
  const parts = trimmed.split("@");
  if (parts.length !== 2) return null;

  const [username, domain] = parts;
  if (!username || !domain) return null;

  // 1. Direct domain typo match
  if (DOMAIN_TYPO_MAP[domain]) {
    return `${username}@${DOMAIN_TYPO_MAP[domain]}`;
  }

  // 2. Common TLD typo match (e.g. user@anything.con -> user@anything.com)
  for (const [badTld, goodTld] of Object.entries(TLD_TYPO_MAP)) {
    if (domain.endsWith(badTld) && !domain.endsWith(goodTld)) {
      const correctedDomain = domain.slice(0, -badTld.length) + goodTld;
      return `${username}@${correctedDomain}`;
    }
  }

  return null;
}
