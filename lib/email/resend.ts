import { Resend } from "resend";
import {
  getOrderConfirmationHtml,
  getOrderStatusUpdateHtml,
  getPaymentFailedHtml,
  getReturnStatusUpdateHtml,
  getProductLiveNotificationHtml,
  getCustomAdminMailHtml,
  EmailOrderItem,
  EmailAddress,
} from "./templates";

export type EmailSenderType =
  | "care"
  | "orders"
  | "shipping"
  | "support"
  | "billing"
  | "updates"
  | "hello"
  | "default";

export function getSenderEmail(type: EmailSenderType = "default"): string {
  const base =
    process.env.RESEND_FROM_EMAIL?.trim().replace(/^["']|["']$/g, "") ||
    "6XTN <orders@6xtn.in>";

  // Extract domain from base, e.g. "6xtn.in"
  const domainMatch = base.match(/@([a-zA-Z0-9.-]+)/);
  const domain = domainMatch ? domainMatch[1] : "6xtn.in";

  if (type === "care") {
    const custom = process.env.RESEND_FROM_CARE?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Care <care@${domain}>`;
  }

  if (type === "orders") {
    const custom = process.env.RESEND_FROM_ORDERS?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Orders <orders@${domain}>`;
  }

  if (type === "shipping") {
    const custom = process.env.RESEND_FROM_SHIPPING?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Shipping <shipping@${domain}>`;
  }

  if (type === "support") {
    const custom = process.env.RESEND_FROM_SUPPORT?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Support <support@${domain}>`;
  }

  if (type === "billing") {
    const custom = process.env.RESEND_FROM_BILLING?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Billing <billing@${domain}>`;
  }

  if (type === "updates") {
    const custom = process.env.RESEND_FROM_UPDATES?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN Updates <updates@${domain}>`;
  }

  if (type === "hello") {
    const custom = process.env.RESEND_FROM_HELLO?.trim().replace(/^["']|["']$/g, "");
    if (custom) return custom;
    return `6XTN <hello@${domain}>`;
  }

  return base;
}

export function getFromEmail(): string {
  return getSenderEmail("default");
}

export const DEFAULT_FROM_EMAIL = getFromEmail();

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      "[Resend] RESEND_API_KEY is not defined in environment variables. Email will be skipped."
    );
    return null;
  }
  return new Resend(apiKey);
}

/**
 * Send Order Confirmation & Payment Receipt Email
 */
export async function sendOrderConfirmationEmail(params: {
  to: string;
  orderId: string;
  total: number;
  subtotal: number;
  shippingFee: number;
  packagingFee?: number;
  items: EmailOrderItem[];
  address: EmailAddress;
  paymentId?: string;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getOrderConfirmationHtml(params);
    const shortId = params.orderId.slice(0, 8).toUpperCase();
    const sender = getSenderEmail("orders");

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: `Order #${shortId} Confirmed — 6XTN`,
      html,
    });

    if (error) {
      console.error("[Resend] Failed to send order confirmation email:", error);
      return { success: false, error: error.message };
    }

    console.log(`[Resend] Order confirmation email sent to ${params.to} from ${sender} (ID: ${data?.id})`);
    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending confirmation email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}

/**
 * Send Order Status Update Email (Confirmed, Shipped, Delivered, Cancelled)
 */
export async function sendOrderStatusEmail(params: {
  to: string;
  orderId: string;
  status: "confirmed" | "shipped" | "delivered" | "cancelled";
  recipientName: string;
  trackingNumber?: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
  reason?: string | null;
  notes?: string | null;
  total?: number;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getOrderStatusUpdateHtml(params);
    const shortId = params.orderId.slice(0, 8).toUpperCase();

    const subjects: Record<string, string> = {
      confirmed: `Order #${shortId} Confirmed & Preparing — 6XTN`,
      shipped: `Order #${shortId} Dispatched & Out for Delivery — 6XTN`,
      delivered: `Order #${shortId} Delivered Successfully — 6XTN`,
      cancelled: `Order #${shortId} Cancelled — 6XTN`,
    };

    const subject = subjects[params.status] || `Order #${shortId} Status Update — 6XTN`;

    const senderType =
      params.status === "cancelled"
        ? "support"
        : params.status === "shipped" || params.status === "delivered"
        ? "shipping"
        : "orders";

    const sender = getSenderEmail(senderType);

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject,
      html,
    });

    if (error) {
      console.error(`[Resend] Failed to send ${params.status} email:`, error);
      return { success: false, error: error.message };
    }

    console.log(`[Resend] Status email (${params.status}) sent to ${params.to} from ${sender} (ID: ${data?.id})`);
    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending status email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send status email",
    };
  }
}

/**
 * Send Payment Failed Email
 */
export async function sendPaymentFailedEmail(params: {
  to: string;
  orderId?: string;
  total?: number;
  recipientName?: string;
  retryUrl?: string;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getPaymentFailedHtml(params);
    const sender = getSenderEmail("support");

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: `Payment Incomplete — 6XTN Order`,
      html,
    });

    if (error) {
      console.error("[Resend] Failed to send payment failed email:", error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending payment failed email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send payment failed email",
    };
  }
}

/**
 * Send Return / Exchange Status & Dispatch Email
 */
export async function sendReturnStatusEmail(params: {
  to: string;
  orderId: string;
  type: "return" | "exchange";
  status: "approved" | "picked_up" | "completed" | "rejected";
  recipientName: string;
  productName: string;
  originalSize?: string | null;
  requestedSize?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  notes?: string | null;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getReturnStatusUpdateHtml(params);
    const shortId = params.orderId.slice(0, 8).toUpperCase();
    const label = params.type === "exchange" ? "Exchange" : "Return";

    const subjects: Record<string, string> = {
      approved: `Order #${shortId} ${label} Approved — 6XTN`,
      picked_up: `Order #${shortId} ${params.type === "exchange" ? "Exchange Dispatched" : "Return In Transit"} — 6XTN`,
      completed: `Order #${shortId} ${label} Completed — 6XTN`,
      rejected: `Order #${shortId} ${label} Update — 6XTN`,
    };

    const senderType =
      params.status === "rejected"
        ? "support"
        : params.status === "picked_up" || params.status === "completed"
        ? "shipping"
        : "orders";

    const sender = getSenderEmail(senderType);

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: subjects[params.status] || `Order #${shortId} ${label} Update — 6XTN`,
      html,
    });

    if (error) {
      console.error(`[Resend] Failed to send return status (${params.status}) email:`, error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending return status email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send return status email",
    };
  }
}

/**
 * Send Product Live / Back-in-Catalog Notification Email (with T-shirt image)
 */
export async function sendProductLiveNotificationEmail(params: {
  to: string;
  productName: string;
  productSlug: string;
  productImageUrl?: string | null;
  price: number;
  compareAtPrice?: number | null;
  requestedSize?: string | null;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const html = getProductLiveNotificationHtml(params);
    const sender = getSenderEmail("updates");

    const { data, error } = await resend.emails.send({
      from: sender,
      to: [params.to],
      subject: `${params.productName} Is Now Live — 6XTN`,
      html,
    });

    if (error) {
      console.error("[Resend] Failed to send product live notification email:", error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending product live email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send product live email",
    };
  }
}

export async function sendCustomAdminEmail(params: {
  to: string;
  subject: string;
  message: string;
  senderType?: EmailSenderType;
  attachments?: Array<{ url: string; filename?: string }>;
}) {
  const resend = getResendClient();
  if (!resend) return { success: false, skipped: true, error: "RESEND_API_KEY missing" };

  try {
    const attachments = Array.isArray(params.attachments) ? params.attachments : [];
    const html = getCustomAdminMailHtml({
      subject: params.subject,
      message: params.message,
      attachments,
    });
    const text =
      attachments.length > 0
        ? `${params.message.trim()}\n\nAttachments:\n${attachments
            .map((a, i) => `- ${a.filename || `Image ${i + 1}`}: ${a.url}`)
            .join("\n")}\n\nTeam 6XTN`
        : `${params.message.trim()}\n\nTeam 6XTN`;

    const sender = getSenderEmail(params.senderType || "care");

    const { data, error } = await resend.emails.send({
      from: sender,
      replyTo: "6xtn.in@gmail.com",
      to: [params.to],
      subject: params.subject,
      html,
      text,
      ...(attachments.length > 0
        ? {
            attachments: attachments.map((a, i) => ({
              path: a.url,
              filename: a.filename || `attachment-${i + 1}.png`,
            })),
          }
        : {}),
    });

    if (error) {
      console.error("[Resend] Failed to send custom admin email:", error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (err: unknown) {
    console.error("[Resend] Unexpected error sending custom admin email:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}

export const AVAILABLE_SENDERS = [
  { id: "care", email: "care@6xtn.in", label: "6XTN Care", desc: "Direct admin customer emails & screenshots" },
  { id: "orders", email: "orders@6xtn.in", label: "6XTN Orders", desc: "Order confirmation, payment receipts, order received" },
  { id: "shipping", email: "shipping@6xtn.in", label: "6XTN Shipping", desc: "Out for delivery, dispatched, tracking numbers, delivered" },
  { id: "support", email: "support@6xtn.in", label: "6XTN Support", desc: "Order cancellation with reasons, refund updates, failed payments" },
  { id: "billing", email: "billing@6xtn.in", label: "6XTN Billing", desc: "Invoices, payment reconciliation, tax queries" },
  { id: "updates", email: "updates@6xtn.in", label: "6XTN Updates", desc: "Product drops, restocks, brand notifications" },
  { id: "hello", email: "hello@6xtn.in", label: "6XTN Concierge", desc: "General brand touchpoint & customer queries" },
] as const;

