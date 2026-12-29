/**
 * 6XTN Branded Transactional Email Templates
 * Premium dark-mode minimalist aesthetic.
 */

export interface EmailOrderItem {
  name: string;
  size?: string | null;
  color?: string | null;
  quantity: number;
  price: number;
}

export interface EmailAddress {
  fullName?: string;
  full_name?: string;
  phone?: string;
  secondaryPhone?: string | null;
  secondary_phone?: string | null;
  line1?: string;
  line2?: string | null;
  city?: string;
  state?: string;
  pincode?: string;
}

const BRAND_NAME = "6XTN";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://6xtn.in";

const baseEmailWrapper = (title: string, content: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #050505;
      color: #e5e5e5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      padding: 32px 20px;
    }
    .card {
      background-color: #0e0e0e;
      border: 1px solid #222222;
      border-radius: 4px;
      padding: 32px;
    }
    .header {
      border-bottom: 1px solid #1f1f1f;
      padding-bottom: 24px;
      margin-bottom: 28px;
      text-align: center;
    }
    .brand {
      font-size: 26px;
      font-weight: 900;
      letter-spacing: 0.2em;
      color: #ffffff;
      text-transform: uppercase;
      margin: 0;
    }
    .subbrand {
      font-size: 11px;
      letter-spacing: 0.15em;
      color: #666666;
      text-transform: uppercase;
      margin-top: 6px;
    }
    .heading {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: #ffffff;
      text-transform: uppercase;
      margin: 0 0 12px 0;
    }
    .lead {
      font-size: 14px;
      line-height: 1.6;
      color: #999999;
      margin: 0 0 24px 0;
    }
    .order-box {
      background: #141414;
      border: 1px solid #222222;
      padding: 16px 20px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
    }
    .label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #666666;
      margin-bottom: 4px;
    }
    .value {
      font-size: 14px;
      font-weight: 700;
      color: #ffffff;
      font-family: monospace;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
    }
    .items-table th {
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #666666;
      border-bottom: 1px solid #1f1f1f;
      padding: 8px 0;
    }
    .items-table td {
      padding: 12px 0;
      border-bottom: 1px solid #181818;
      font-size: 13px;
      color: #cccccc;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      font-size: 13px;
      color: #888888;
    }
    .grand-total {
      display: flex;
      justify-content: space-between;
      padding: 12px 0 0 0;
      border-top: 1px solid #222222;
      margin-top: 8px;
      font-size: 16px;
      font-weight: 800;
      color: #ffffff;
    }
    .btn {
      display: inline-block;
      background-color: #ffffff;
      color: #000000 !important;
      text-decoration: none;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      padding: 14px 28px;
      border-radius: 2px;
      margin-top: 24px;
      text-align: center;
    }
    .footer {
      text-align: center;
      padding-top: 32px;
      font-size: 11px;
      color: #555555;
      letter-spacing: 0.05em;
      line-height: 1.6;
    }
    .footer a {
      color: #777777;
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="header">
        <h1 class="brand">${BRAND_NAME}</h1>
        <div class="subbrand">Official Store</div>
      </div>
      ${content}
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} ${BRAND_NAME}. All rights reserved.</p>
      <p>Questions? Reach out to support at <a href="mailto:6xtn.in@gmail.com">6xtn.in@gmail.com</a></p>
    </div>
  </div>
</body>
</html>
`;

/**
 * 1. Order Confirmation & Payment Successful Template
 */
export function getOrderConfirmationHtml(params: {
  orderId: string;
  total: number;
  subtotal: number;
  shippingFee: number;
  packagingFee?: number;
  items: EmailOrderItem[];
  address: EmailAddress;
  paymentId?: string;
}): string {
  const { orderId, total, subtotal, shippingFee, packagingFee, items, address, paymentId } = params;
  const effectivePackaging = packagingFee ?? Math.max(0, total - subtotal - shippingFee);
  const shortId = orderId.slice(0, 8).toUpperCase();
  const recipient = address.fullName || address.full_name || "Customer";

  const itemsHtml = items
    .map(
      (item) => `
      <tr>
        <td style="font-weight: 600; color: #ffffff;">
          ${item.name}
          ${item.size ? `<span style="font-size: 11px; color: #777; display: block;">Size: ${item.size}</span>` : ""}
        </td>
        <td style="text-align: center; color: #888;">${item.quantity}</td>
        <td style="text-align: right; font-weight: 600; color: #ffffff;">
          ₹${(item.price * item.quantity).toLocaleString("en-IN")}
        </td>
      </tr>
    `
    )
    .join("");

  const content = `
    <h2 class="heading">Payment Successful</h2>
    <p class="lead">
      Thank you for your order, <strong>${recipient}</strong>. Your payment has been received and verified. We are now preparing your pieces for shipment.
    </p>

    <div style="background: #141414; border: 1px solid #222222; padding: 14px 18px; margin-bottom: 24px;">
      <table style="width: 100%;">
        <tr>
          <td>
            <div class="label">Order Reference</div>
            <div class="value">#${shortId}</div>
          </td>
          ${
            paymentId
              ? `
          <td style="text-align: right;">
            <div class="label">Razorpay Payment ID</div>
            <div class="value" style="font-size: 11px;">${paymentId}</div>
          </td>
          `
              : ""
          }
        </tr>
      </table>
    </div>

    <h3 style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em; color: #fff; margin-bottom: 12px;">
      Items Ordered
    </h3>
    <table class="items-table">
      <thead>
        <tr>
          <th>Item</th>
          <th style="text-align: center;">Qty</th>
          <th style="text-align: right;">Price</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <!-- Order Totals -->
    <div style="border-top: 1px solid #1f1f1f; padding-top: 12px; margin-bottom: 24px;">
      <table style="width: 100%;">
        <tr>
          <td style="font-size: 13px; color: #777; padding: 3px 0;">Subtotal</td>
          <td style="font-size: 13px; color: #ccc; text-align: right;">₹${subtotal.toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td style="font-size: 13px; color: #777; padding: 3px 0;">Shipping</td>
          <td style="font-size: 13px; color: ${shippingFee === 0 ? "#4ade80" : "#ccc"}; text-align: right;">
            ${shippingFee === 0 ? "FREE" : `₹${shippingFee.toLocaleString("en-IN")}`}
          </td>
        </tr>
        ${effectivePackaging > 0 ? `
        <tr>
          <td style="font-size: 13px; color: #777; padding: 3px 0;">Packaging</td>
          <td style="font-size: 13px; color: #ccc; text-align: right;">₹${effectivePackaging.toLocaleString("en-IN")}</td>
        </tr>
        ` : ""}
        <tr>
          <td style="font-size: 16px; font-weight: 800; color: #fff; padding-top: 8px;">Total Paid</td>
          <td style="font-size: 16px; font-weight: 800; color: #fff; text-align: right; padding-top: 8px;">
            ₹${total.toLocaleString("en-IN")}
          </td>
        </tr>
      </table>
    </div>

    <!-- Shipping Address -->
    <div style="background: #121212; border: 1px solid #1f1f1f; padding: 16px; margin-bottom: 24px;">
      <div class="label">Delivering To</div>
      <div style="font-size: 13px; color: #fff; font-weight: 600; margin-bottom: 4px;">${recipient}</div>
      <div style="font-size: 12px; color: #888; line-height: 1.5;">
        ${address.line1 || ""}${address.line2 ? `, ${address.line2}` : ""}<br>
        ${address.city || ""}, ${address.state || ""} — ${address.pincode || ""}<br>
        ${address.phone ? `Primary Phone: ${address.phone}` : ""}
        ${address.secondaryPhone || address.secondary_phone ? `<br>Secondary Phone: ${address.secondaryPhone || address.secondary_phone}` : ""}
      </div>
    </div>

    <div style="text-align: center;">
      <a href="${SITE_URL}/account/orders" class="btn">View Order in Account</a>
    </div>
  `;

  return baseEmailWrapper(`Order #${shortId} Confirmed — 6XTN`, content);
}

/**
 * 2. Order Status Update Email (Confirmed, Shipped, Delivered, Cancelled)
 */
export function getOrderStatusUpdateHtml(params: {
  orderId: string;
  status: "confirmed" | "shipped" | "delivered" | "cancelled";
  recipientName: string;
  trackingNumber?: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
  reason?: string | null;
  notes?: string | null;
  total?: number;
}): string {
  const { orderId, status, recipientName, trackingNumber, courierName, trackingUrl, reason, notes, total } = params;
  const shortId = orderId.slice(0, 8).toUpperCase();

  let statusTitle = "Order Update";
  let statusMessage = "Your order status has been updated.";
  let badgeColor = "#ffffff";
  let badgeBg = "#1f1f1f";

  if (status === "confirmed") {
    statusTitle = "Order Confirmed & Preparing";
    statusMessage = "Your order has been accepted and is currently being packed with precision.";
    badgeColor = "#a78bfa";
    badgeBg = "#2e1065";
  } else if (status === "shipped") {
    statusTitle = "Your Order is On the Way";
    statusMessage = "Good news! Your order has been dispatched and is out for delivery.";
    badgeColor = "#38bdf8";
    badgeBg = "#082f49";
  } else if (status === "delivered") {
    statusTitle = "Order Delivered";
    statusMessage = "Your package has been successfully delivered. We hope you love your pieces.";
    badgeColor = "#4ade80";
    badgeBg = "#052e16";
  } else if (status === "cancelled") {
    statusTitle = "Order Cancelled";
    statusMessage = "Your order has been cancelled. If you already made a payment, your full refund will be processed back to your original payment method within 5–7 business days.";
    badgeColor = "#f87171";
    badgeBg = "#450a0a";
  }

  const content = `
    <div style="text-align: center; margin-bottom: 24px;">
      <span style="display: inline-block; background: ${badgeBg}; color: ${badgeColor}; font-size: 10px; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; padding: 4px 12px; border-radius: 999px;">
        ${status.toUpperCase()}
      </span>
    </div>

    <h2 class="heading" style="text-align: center;">${statusTitle}</h2>
    <p class="lead" style="text-align: center;">
      Hello <strong>${recipientName}</strong>, ${statusMessage}
    </p>

    <!-- Cancellation Reason Callout -->
    ${
      status === "cancelled" && (reason || notes)
        ? `
      <div style="background: #1c1010; border: 1px solid #450a0a; border-radius: 4px; padding: 16px 20px; margin-bottom: 24px;">
        <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #f87171; font-weight: 800; margin-bottom: 4px;">
          Reason for Cancellation
        </div>
        <div style="font-size: 13px; color: #ffffff; line-height: 1.5;">
          ${reason || notes}
        </div>
      </div>
    `
        : ""
    }

    <div style="background: #141414; border: 1px solid #222222; padding: 16px 20px; margin-bottom: 24px;">
      <table style="width: 100%;">
        <tr>
          <td>
            <div class="label">Order Number</div>
            <div class="value">#${shortId}</div>
          </td>
          ${
            trackingNumber
              ? `
          <td style="text-align: right;">
            <div class="label">Tracking Number (${courierName || "Courier"})</div>
            <div class="value">${trackingNumber}</div>
          </td>
          `
              : ""
          }
          ${
            total
              ? `
          <td style="text-align: right;">
            <div class="label">Total Amount</div>
            <div class="value">₹${total.toLocaleString("en-IN")}</div>
          </td>
          `
              : ""
          }
        </tr>
      </table>
    </div>

    <!-- Rating and Feedback Callout for Delivered Orders -->
    ${
      status === "delivered"
        ? `
      <div style="background: #141414; border: 1px solid #2a2a2a; border-radius: 4px; padding: 26px 20px; margin-bottom: 24px; text-align: center;">
        <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; color: #ff6d75; margin-bottom: 8px;">
          Rate Your Drop
        </div>
        <h3 style="font-size: 18px; font-weight: 800; color: #ffffff; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.05em;">
          How does your 6XTN piece feel?
        </h3>
        <p style="font-size: 13px; color: #999999; line-height: 1.6; margin: 0 auto 16px auto; max-width: 440px;">
          We obsess over every detail — from our 240 GSM heavyweight cotton to the boxy cut. Tap below to rate your order with up to 5 hearts.
        </p>
        <div style="font-size: 28px; color: #ff6d75; letter-spacing: 6px; margin-bottom: 20px;">
          ♥♥♥♥♥
        </div>
        <div>
          <a href="${SITE_URL}/account/orders/${orderId}?rate=true" class="btn" style="background: #ffffff; color: #000000; font-weight: 900; letter-spacing: 0.15em; padding: 14px 28px; display: inline-block;">
            Rate Order & Feedback →
          </a>
        </div>
        <div style="font-size: 11px; color: #666666; margin-top: 12px;">
          Takes 30 seconds · Helps us perfect upcoming drops
        </div>
      </div>
    `
        : ""
    }

    ${
      trackingUrl
        ? `
      <div style="text-align: center; margin-bottom: 24px;">
        <a href="${trackingUrl}" target="_blank" class="btn" style="background: #38bdf8; color: #000;">
          Track Shipment →
        </a>
      </div>
    `
        : status !== "delivered"
        ? `
      <div style="text-align: center; margin-bottom: 24px;">
        <a href="${SITE_URL}/account/orders" class="btn">
          View Order Details
        </a>
      </div>
    `
        : ""
    }
  `;

  return baseEmailWrapper(`Order #${shortId}: ${statusTitle} — 6XTN`, content);
}

/**
 * 3. Payment Failed Template
 */
export function getPaymentFailedHtml(params: {
  orderId?: string;
  total?: number;
  recipientName?: string;
  retryUrl?: string;
}): string {
  const { orderId, total, recipientName = "Customer", retryUrl = `${SITE_URL}/cart` } = params;

  const content = `
    <div style="text-align: center; margin-bottom: 20px;">
      <span style="display: inline-block; background: #450a0a; color: #f87171; font-size: 10px; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; padding: 4px 12px; border-radius: 999px;">
        Payment Unsuccessful
      </span>
    </div>

    <h2 class="heading" style="text-align: center;">Payment Incomplete</h2>
    <p class="lead" style="text-align: center;">
      Hello <strong>${recipientName}</strong>, your recent payment attempt was not completed or was declined by the bank. No funds were debited, and your bag items are still saved for you.
    </p>

    ${
      total
        ? `
    <div style="background: #141414; border: 1px solid #222222; padding: 14px 18px; margin-bottom: 24px; text-align: center;">
      <div class="label">Order Amount</div>
      <div class="value">₹${total.toLocaleString("en-IN")}</div>
    </div>
    `
        : ""
    }

    <div style="text-align: center; margin-top: 24px;">
      <a href="${retryUrl}" class="btn">
        Return to Checkout & Retry
      </a>
    </div>
  `;

  return baseEmailWrapper("Payment Incomplete — 6XTN", content);
}

/**
 * 4. Return & Exchange Status / Dispatch Email
 */
export function getReturnStatusUpdateHtml(params: {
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
}): string {
  const {
    orderId,
    type,
    status,
    recipientName,
    productName,
    originalSize,
    requestedSize,
    courierName,
    trackingNumber,
    trackingUrl,
    notes,
  } = params;
  const shortId = orderId.slice(0, 8).toUpperCase();
  const isExchange = type === "exchange";
  const typeLabel = isExchange ? "Size Exchange" : "Return";

  let statusTitle = `${typeLabel} Update`;
  let statusMessage = `There is an update on your ${typeLabel.toLowerCase()} request.`;
  let badgeLabel = status.toUpperCase();
  let badgeColor = "#ffffff";
  let badgeBg = "#1f1f1f";

  if (status === "approved") {
    statusTitle = `${typeLabel} Request Approved`;
    statusMessage = isExchange
      ? `Your size exchange request has been approved and is being prepared.`
      : `Your return request has been approved and pickup is being scheduled.`;
    badgeLabel = "APPROVED";
    badgeColor = "#a78bfa";
    badgeBg = "#2e1065";
  } else if (status === "picked_up") {
    statusTitle = isExchange ? "Replacement Dispatched & In Transit" : "Return Picked Up / In Transit";
    statusMessage = isExchange
      ? `Great news! Your exchange shipment has been dispatched.`
      : `Your return shipment has been picked up and is in transit.`;
    badgeLabel = isExchange ? "DISPATCHED" : "IN TRANSIT";
    badgeColor = "#38bdf8";
    badgeBg = "#082f49";
  } else if (status === "completed") {
    statusTitle = `${typeLabel} Completed`;
    statusMessage = isExchange
      ? `Your size exchange has been delivered and marked complete. Thank you for rocking 6XTN.`
      : `Your return has been completed and your refund has been initiated.`;
    badgeLabel = "COMPLETED";
    badgeColor = "#4ade80";
    badgeBg = "#052e16";
  } else if (status === "rejected") {
    statusTitle = `${typeLabel} Request Declined`;
    statusMessage = `Unfortunately, your ${typeLabel.toLowerCase()} request could not be approved.`;
    badgeLabel = "DECLINED";
    badgeColor = "#f87171";
    badgeBg = "#450a0a";
  }

  const cleanNotes = notes
    ?.replace(/\[Fee Paid:[^\]]*\]/gi, "")
    .replace(/Tracking URL:\s*\S+/gi, "")
    .trim();

  const content = `
    <div style="text-align: center; margin-bottom: 24px;">
      <span style="display: inline-block; background: ${badgeBg}; color: ${badgeColor}; font-size: 10px; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; padding: 4px 12px; border-radius: 999px;">
        ${typeLabel.toUpperCase()} · ${badgeLabel}
      </span>
    </div>

    <h2 class="heading" style="text-align: center;">${statusTitle}</h2>
    <p class="lead" style="text-align: center;">
      Hello <strong>${recipientName}</strong>, ${statusMessage}
    </p>

    <div style="background: #141414; border: 1px solid #222222; padding: 16px 20px; margin-bottom: 20px;">
      <table style="width: 100%;">
        <tr>
          <td>
            <div class="label">Order Reference</div>
            <div class="value">#${shortId}</div>
          </td>
          <td style="text-align: right;">
            <div class="label">Item</div>
            <div class="value" style="font-size: 13px;">${productName}${originalSize ? ` (${originalSize}${isExchange && requestedSize ? ` → ${requestedSize}` : ""})` : ""}</div>
          </td>
        </tr>
        ${
          trackingNumber
            ? `
        <tr>
          <td style="padding-top: 14px;">
            <div class="label">Courier Partner</div>
            <div class="value" style="font-size: 13px;">${courierName || "Courier"}</div>
          </td>
          <td style="padding-top: 14px; text-align: right;">
            <div class="label">AWB / Tracking Number</div>
            <div class="value" style="font-size: 13px;">${trackingNumber}</div>
          </td>
        </tr>
        `
            : ""
        }
      </table>
    </div>

    ${
      cleanNotes
        ? `
      <div style="background: #141414; border: 1px solid #222222; padding: 14px 18px; margin-bottom: 24px;">
        <div class="label">Note from 6XTN Team</div>
        <div style="font-size: 13px; color: #e5e5e5; line-height: 1.5; margin-top: 4px;">${cleanNotes}</div>
      </div>
    `
        : ""
    }

    <div style="text-align: center; margin-bottom: 24px;">
      ${
        trackingUrl
          ? `<a href="${trackingUrl}" target="_blank" class="btn" style="background: #38bdf8; color: #000;">Track Shipment →</a>`
          : `<a href="${SITE_URL}/account/orders/${orderId}" class="btn">View Order & Exchange Status</a>`
      }
    </div>
  `;

  return baseEmailWrapper(`Order #${shortId}: ${statusTitle} — 6XTN`, content);
}

/**
 * 5. Upcoming Drop / Restock Live Notification Email (HTML + CSS with Product T-Shirt Image)
 */
export function getProductLiveNotificationHtml(params: {
  productName: string;
  productSlug: string;
  productImageUrl?: string | null;
  price: number;
  compareAtPrice?: number | null;
  requestedSize?: string | null;
}): string {
  const {
    productName,
    productSlug,
    productImageUrl,
    price,
    compareAtPrice,
    requestedSize,
  } = params;

  const productUrl = `${SITE_URL}/products/${productSlug}`;

  const content = `
    <div style="text-align: center; margin-bottom: 20px;">
      <span style="display: inline-block; background: #ffffff; color: #000000; font-size: 10px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; padding: 5px 14px;">
        NOW LIVE IN CATALOG
      </span>
    </div>

    <h2 class="heading" style="text-align: center; text-transform: uppercase; letter-spacing: 0.04em;">
      ${productName}
    </h2>
    <p class="lead" style="text-align: center; margin-bottom: 24px;">
      You asked us to notify you when this piece arrived in the catalog. It&apos;s officially live and ready to order now.
    </p>

    <div style="background: #121212; border: 1px solid #262626; padding: 20px; margin-bottom: 24px; text-align: center;">
      ${
        productImageUrl
          ? `
        <a href="${productUrl}" target="_blank" style="display: inline-block; text-decoration: none;">
          <img
            src="${productImageUrl}"
            alt="${productName}"
            style="width: 100%; max-width: 320px; height: auto; aspect-ratio: 3 / 4; object-fit: cover; display: block; margin: 0 auto 18px auto; border: 1px solid #2a2a2a;"
          />
        </a>
      `
          : ""
      }

      <div style="font-size: 16px; font-weight: 800; color: #ffffff; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 8px;">
        ${productName}
      </div>

      <div style="margin-bottom: 10px;">
        <span style="font-size: 18px; font-weight: 800; color: #ffffff;">
          INR ${Number(price || 0).toLocaleString("en-IN")}
        </span>
        ${
          compareAtPrice && compareAtPrice > price
            ? `<span style="font-size: 13px; color: #777777; text-decoration: line-through; margin-left: 8px;">INR ${Number(compareAtPrice).toLocaleString("en-IN")}</span>`
            : ""
        }
      </div>

      ${
        requestedSize
          ? `<div style="display: inline-block; background: #1f1f1f; border: 1px solid #333333; color: #cccccc; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; padding: 4px 10px;">Requested Size: ${requestedSize}</div>`
          : ""
      }
    </div>

    <div style="text-align: center; margin-bottom: 16px;">
      <a href="${productUrl}" target="_blank" class="btn" style="background: #ffffff; color: #000000; padding: 14px 32px; font-weight: 800; letter-spacing: 0.14em;">
        Shop Now →
      </a>
    </div>

    <p style="font-size: 11px; color: #666666; text-align: center; margin: 0;">
      Limited inventory available. Once sold out, restocks are not guaranteed.
    </p>
  `;

  return baseEmailWrapper(`${productName} Is Now Live — 6XTN`, content);
}

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * 6. Direct Admin Custom Email (Clean responsive message + optional screenshots)
 */
export function getCustomAdminMailHtml(params: {
  subject: string;
  message: string;
  attachments?: Array<{ url: string; filename?: string }>;
}): string {
  const safeSubject = escapeHtml(params.subject);
  const safeParagraphs = params.message
    .trim()
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin: 0 0 14px 0;">${escapeHtml(block).replace(/\n/g, "<br />")}</p>`
    )
    .join("");

  const attachments = Array.isArray(params.attachments) ? params.attachments : [];
  const imagesHtml =
    attachments.length > 0
      ? `
    <div style="margin: 20px 0 10px 0;">
      ${attachments
        .map(
          (att, idx) => `
        <div style="margin-bottom: 14px;">
          <img
            src="${escapeHtml(att.url)}"
            alt="${escapeHtml(att.filename || `Attachment ${idx + 1}`)}"
            style="display: block; max-width: 100%; width: 460px; height: auto; border: 1px solid #e5e5e5; border-radius: 4px;"
          />
        </div>
      `
        )
        .join("")}
    </div>
  `
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeSubject}</title>
</head>
<body style="margin: 0; padding: 16px; background-color: #ffffff; color: #111111; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 15px; line-height: 1.6;">
  <div style="max-width: 580px;">
    ${safeParagraphs}
    ${imagesHtml}
    <p style="margin: 22px 0 0 0; color: #333333;">
      Thanks,<br />
      <strong>Team 6XTN</strong><br />
      <a href="${SITE_URL}" style="color: #111111; font-size: 13px;">${SITE_URL}</a>
    </p>
  </div>
</body>
</html>`;
}

/**
 * 8. Brand Owner New Confirmed Order Notification ("Boss, you have a new order!")
 */
export function getOwnerNewOrderHtml(params: {
  orderId: string;
  total: number;
  subtotal: number;
  shippingFee: number;
  items: EmailOrderItem[];
  address: EmailAddress & { email?: string | null };
  customerEmail?: string | null;
  paymentId?: string;
}): string {
  const { orderId, total, subtotal, shippingFee, items, address, customerEmail, paymentId } = params;
  const shortId = orderId.slice(0, 8).toUpperCase();
  const customerName = escapeHtml(address?.fullName || address?.full_name || "Customer");
  const phone = escapeHtml(address?.phone || "Not provided");
  const secondaryPhone = address?.secondaryPhone || address?.secondary_phone;
  const resolvedEmail = escapeHtml(address?.email || customerEmail || "Not provided");
  const line1 = escapeHtml(address?.line1 || "");
  const line2 = address?.line2 ? escapeHtml(address.line2) : "";
  const cityStatePin = escapeHtml(
    [address?.city, address?.state].filter(Boolean).join(", ") +
      (address?.pincode ? ` - ${address.pincode}` : "")
  );

  const itemsHtml = items
    .map((item) => {
      const meta = [
        item.size ? `Size: ${escapeHtml(item.size)}` : null,
        item.color ? `Color: ${escapeHtml(item.color)}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      return `
      <tr>
        <td style="font-weight: 600; color: #ffffff; padding: 10px 8px 10px 0; border-bottom: 1px solid #1a1a1a;">
          ${escapeHtml(item.name)}
          ${meta ? `<span style="font-size: 11px; color: #999999; display: block; margin-top: 2px;">${meta}</span>` : ""}
        </td>
        <td style="text-align: center; color: #cccccc; padding: 10px 8px; border-bottom: 1px solid #1a1a1a;">${item.quantity}</td>
        <td style="text-align: right; font-weight: 600; color: #ffffff; padding: 10px 0 10px 8px; border-bottom: 1px solid #1a1a1a;">
          ₹${(item.price * item.quantity).toLocaleString("en-IN")}
        </td>
      </tr>
    `;
    })
    .join("");

  const content = `
    <h2 class="heading" style="color: #4ade80;">Boss, you have a new order!</h2>
    <p class="lead">
      A new confirmed &amp; paid order has just been placed on <strong>${BRAND_NAME}</strong> by <strong>${customerName}</strong>.
    </p>

    <div style="background: #141414; border: 1px solid #222222; padding: 14px 18px; margin-bottom: 20px;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td>
            <div class="label">Order Reference</div>
            <div class="value">#${shortId}</div>
          </td>
          <td style="text-align: right;">
            <div class="label">Total Paid</div>
            <div class="value" style="color: #4ade80;">₹${total.toLocaleString("en-IN")}</div>
          </td>
        </tr>
        ${
          paymentId
            ? `
        <tr>
          <td colspan="2" style="padding-top: 10px;">
            <div class="label">Razorpay Payment ID</div>
            <div class="value" style="font-size: 11px; color: #aaaaaa;">${escapeHtml(paymentId)}</div>
          </td>
        </tr>
        `
            : ""
        }
      </table>
    </div>

    <div style="background: #141414; border: 1px solid #222222; padding: 16px 18px; margin-bottom: 22px;">
      <div class="label" style="margin-bottom: 8px; color: #999999;">Customer Details</div>
      <div style="font-size: 13px; color: #e5e5e5; line-height: 1.7;">
        <strong>Name:</strong> ${customerName}<br />
        <strong>Phone:</strong> ${phone}${secondaryPhone ? ` / Alt: ${escapeHtml(secondaryPhone)}` : ""}<br />
        <strong>Email:</strong> ${resolvedEmail}<br />
        <strong>Address:</strong> ${line1}${line2 ? `, ${line2}` : ""}${cityStatePin ? `, ${cityStatePin}` : ""}
      </div>
    </div>

    <h3 style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #ffffff; margin: 0 0 10px 0;">
      Ordered Products
    </h3>
    <table class="items-table">
      <thead>
        <tr>
          <th>Product</th>
          <th style="text-align: center;">Qty</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <div style="border-top: 1px solid #1f1f1f; padding-top: 12px; margin-bottom: 24px;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="font-size: 13px; color: #888888; padding: 3px 0;">Subtotal</td>
          <td style="font-size: 13px; color: #cccccc; text-align: right;">₹${subtotal.toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td style="font-size: 13px; color: #888888; padding: 3px 0;">Shipping</td>
          <td style="font-size: 13px; color: #cccccc; text-align: right;">${shippingFee === 0 ? "FREE" : `₹${shippingFee.toLocaleString("en-IN")}`}</td>
        </tr>
        <tr>
          <td style="font-size: 15px; font-weight: 800; color: #ffffff; padding-top: 8px; border-top: 1px solid #1f1f1f;">Total Paid</td>
          <td style="font-size: 16px; font-weight: 800; color: #4ade80; text-align: right; padding-top: 8px; border-top: 1px solid #1f1f1f;">₹${total.toLocaleString("en-IN")}</td>
        </tr>
      </table>
    </div>

    <div style="text-align: center;">
      <a href="${SITE_URL}/admin/orders/${escapeHtml(orderId)}" style="display: inline-block; background: #ffffff; color: #000000; padding: 12px 24px; text-decoration: none; font-size: 12px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase;">
        View Order in Admin
      </a>
    </div>
  `;

  return baseEmailWrapper(`Boss, new order #${shortId}`, content);
}
