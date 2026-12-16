import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { sendCustomAdminEmail, type EmailSenderType } from "@/lib/email/resend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_SENDERS = new Set<EmailSenderType>([
  "care",
  "support",
  "orders",
  "shipping",
  "hello",
  "updates",
  "billing",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSafeAttachmentUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host === "::1"
    ) {
      return false;
    }
    const r2Base = process.env.R2_PUBLIC_URL?.trim();
    if (r2Base) {
      const r2Host = new URL(r2Base).hostname.toLowerCase();
      if (host !== r2Host && !host.endsWith(".r2.dev")) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (!auth.isAdmin) {
      return auth.errorResponse!;
    }

    const body = await req.json().catch(() => ({}));
    const rawRecipients: unknown[] = Array.isArray(body.recipients) ? body.recipients : [];
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const senderType: EmailSenderType =
      typeof body.senderType === "string" && VALID_SENDERS.has(body.senderType as EmailSenderType)
        ? (body.senderType as EmailSenderType)
        : "care";

    const recipients = Array.from(
      new Set(
        rawRecipients
          .map((r) => (typeof r === "string" ? r.trim().toLowerCase() : ""))
          .filter((r) => EMAIL_REGEX.test(r))
      )
    );

    if (recipients.length === 0) {
      return NextResponse.json(
        { error: "Please select or enter at least one valid customer email address." },
        { status: 400 }
      );
    }

    if (recipients.length > 100) {
      return NextResponse.json(
        { error: "Maximum 100 recipients allowed per send." },
        { status: 400 }
      );
    }

    if (!subject || subject.length > 200) {
      return NextResponse.json(
        { error: "Subject is required and must be 200 characters or fewer." },
        { status: 400 }
      );
    }

    if (!message || message.length > 10000) {
      return NextResponse.json(
        { error: "Message text is required and must be 10,000 characters or fewer." },
        { status: 400 }
      );
    }

    const rawAttachments: unknown[] = Array.isArray(body.attachments) ? body.attachments : [];
    if (rawAttachments.length > 5) {
      return NextResponse.json(
        { error: "Maximum 5 image attachments allowed per email." },
        { status: 400 }
      );
    }

    const attachments: Array<{ url: string; filename?: string }> = [];
    for (let i = 0; i < rawAttachments.length; i++) {
      const item = rawAttachments[i] as Record<string, unknown> | null;
      const url = typeof item?.url === "string" ? item.url.trim() : "";
      if (!url || !isSafeAttachmentUrl(url)) {
        return NextResponse.json(
          { error: `Invalid attachment URL at position ${i + 1}.` },
          { status: 400 }
        );
      }
      const filename =
        typeof item?.filename === "string" && item.filename.trim()
          ? item.filename.trim().slice(0, 120)
          : `screenshot-${i + 1}.png`;
      attachments.push({ url, filename });
    }

    let sent = 0;
    let failed = 0;
    const failures: Array<{ email: string; error: string }> = [];

    for (let i = 0; i < recipients.length; i++) {
      const to = recipients[i];
      const res = await sendCustomAdminEmail({
        to,
        subject,
        message,
        senderType,
        attachments,
      });

      if (res.success) {
        sent++;
      } else {
        failed++;
        failures.push({ email: to, error: res.error || "Send failed" });
      }

      // Space multi-recipient sends gently under Resend's 2 req/sec limit
      if (i < recipients.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }

    if (sent === 0 && failed > 0) {
      return NextResponse.json(
        {
          error: failures[0]?.error || "Failed to send email.",
          sent,
          failed,
          total: recipients.length,
          failures,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      sent,
      failed,
      total: recipients.length,
      failures,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("[POST /api/admin/mail] Error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
