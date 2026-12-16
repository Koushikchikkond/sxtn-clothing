"use client";

import React, { useState } from "react";
import Image from "next/image";

export interface CustomerEmailOption {
  email: string;
  name?: string;
}

interface AttachedImage {
  url: string;
  filename: string;
}

interface AdminMailComposerProps {
  customers: CustomerEmailOption[];
}

const SENDER_OPTIONS = [
  { id: "care", label: "6XTN Care <care@6xtn.in> (Recommended)" },
  { id: "support", label: "6XTN Support <support@6xtn.in>" },
  { id: "orders", label: "6XTN Orders <orders@6xtn.in>" },
  { id: "hello", label: "6XTN <hello@6xtn.in>" },
  { id: "shipping", label: "6XTN Shipping <shipping@6xtn.in>" },
  { id: "updates", label: "6XTN Updates <updates@6xtn.in>" },
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminMailComposer({ customers }: AdminMailComposerProps) {
  const [senderType, setSenderType] = useState<string>("care");
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [dropdownEmail, setDropdownEmail] = useState<string>("");
  const [manualEmail, setManualEmail] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [attachments, setAttachments] = useState<AttachedImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const customerNameMap = new Map(
    customers.map((c) => [c.email.toLowerCase(), c.name || ""])
  );

  const addRecipient = (raw: string): boolean => {
    const email = raw.trim().toLowerCase();
    if (!email) return false;
    if (!EMAIL_REGEX.test(email)) {
      setFeedback({ type: "error", text: `Invalid email address: "${raw.trim()}"` });
      return false;
    }
    setFeedback(null);
    setSelectedEmails((prev) => (prev.includes(email) ? prev : [...prev, email]));
    return true;
  };

  const handleDropdownChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setDropdownEmail("");
    if (!val) return;
    if (val === "__ALL__") {
      setFeedback(null);
      setSelectedEmails((prev) => {
        const set = new Set(prev);
        customers.forEach((c) => set.add(c.email.toLowerCase()));
        return Array.from(set);
      });
      return;
    }
    addRecipient(val);
  };

  const handleManualAdd = () => {
    if (!manualEmail.trim()) return;
    const parts = manualEmail
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      if (!addRecipient(part)) return;
    }
    setManualEmail("");
  };

  const handleManualKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleManualAdd();
    }
  };

  const removeRecipient = (email: string) => {
    setSelectedEmails((prev) => prev.filter((item) => item !== email));
  };

  const optimizeImage = async (file: File): Promise<File> => {
    if (file.size <= 2 * 1024 * 1024) return file;

    return new Promise((resolve) => {
      const img = document.createElement("img");
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const maxDimension = 2000;
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(file);
            const safeName = file.name.replace(/\.[^/.]+$/, "") + ".webp";
            resolve(new File([blob], safeName, { type: "image/webp" }));
          },
          "image/webp",
          0.88
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };

      img.src = objectUrl;
    });
  };

  const uploadFiles = async (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;

    const remainingSlots = 5 - attachments.length;
    if (remainingSlots <= 0) {
      setFeedback({ type: "error", text: "Maximum 5 images can be attached per email." });
      return;
    }

    const filesToUpload = imageFiles.slice(0, remainingSlots);
    setUploading(true);
    setFeedback(null);

    try {
      const uploaded: AttachedImage[] = [];
      for (const file of filesToUpload) {
        const readyFile = await optimizeImage(file);
        const formData = new FormData();
        formData.append("file", readyFile);
        formData.append("productSlug", "mail-attachments");

        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.url) {
          throw new Error(data?.error || `Failed to upload ${file.name}`);
        }
        uploaded.push({
          url: data.url,
          filename: readyFile.name || `screenshot-${Date.now()}.png`,
        });
      }
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Image upload failed.",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (list.length > 0) await uploadFiles(list);
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = items
      .filter((item) => item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));
    if (imageFiles.length > 0) {
      e.preventDefault();
      await uploadFiles(imageFiles);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    // Include valid manual email typed directly without clicking "+ Add"
    let finalRecipients = [...selectedEmails];
    if (manualEmail.trim()) {
      const parts = manualEmail
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      for (const part of parts) {
        if (!EMAIL_REGEX.test(part)) {
          setFeedback({ type: "error", text: `Invalid manual email address: "${part}"` });
          return;
        }
        if (!finalRecipients.includes(part)) {
          finalRecipients.push(part);
        }
      }
      setSelectedEmails(finalRecipients);
      setManualEmail("");
    }

    if (finalRecipients.length === 0) {
      setFeedback({
        type: "error",
        text: "Please select a customer from the dropdown or enter an email address.",
      });
      return;
    }
    if (!subject.trim()) {
      setFeedback({ type: "error", text: "Please enter an email subject." });
      return;
    }
    if (!message.trim()) {
      setFeedback({ type: "error", text: "Please enter a text message." });
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/admin/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderType,
          recipients: finalRecipients,
          subject: subject.trim(),
          message: message.trim(),
          attachments,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Failed to send email.");
      }

      const failNote =
        data.failed > 0 ? ` (${data.failed} failed)` : "";
      setFeedback({
        type: "success",
        text: `✓ Email sent successfully to ${data.sent}/${data.total} recipient${data.total === 1 ? "" : "s"}${failNote}.`,
      });
      setSubject("");
      setMessage("");
      setAttachments([]);
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send email.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={handleSend}
      onPaste={handlePaste}
      className="w-full max-w-4xl space-y-5 pb-20 md:pb-6"
    >
      {feedback && (
        <div
          className={`p-3.5 border-2 text-sm font-semibold flex items-start justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-green-50 border-green-600 text-green-800"
              : "bg-red-50 border-red-600 text-red-700"
          }`}
        >
          <span className="break-words min-w-0">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-base font-bold leading-none shrink-0 cursor-pointer"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Sender & Recipients Card ─────────────────────────── */}
      <div className="bg-white border-2 border-black p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-neutral-200 pb-3">
          <h2 className="text-xs font-extrabold uppercase tracking-widest text-black m-0">
            1. Sender &amp; Recipients
          </h2>
          <span className="text-xs text-neutral-500">
            {customers.length} customer email{customers.length === 1 ? "" : "s"} in catalog
          </span>
        </div>

        {/* Sender Selector */}
        <div>
          <label
            htmlFor="mail-sender"
            className="block text-[11px] font-bold uppercase tracking-wider text-black mb-1.5"
          >
            From (Resend Verified Address)
          </label>
          <select
            id="mail-sender"
            value={senderType}
            onChange={(e) => setSenderType(e.target.value)}
            className="w-full border-2 border-black bg-white text-black px-3 py-2.5 text-sm font-medium outline-none"
          >
            {SENDER_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Customer Dropdown + Manual Add Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Customer Dropdown */}
          <div className="min-w-0">
            <label
              htmlFor="customer-email-select"
              className="block text-[11px] font-bold uppercase tracking-wider text-black mb-1.5"
            >
              Select Customer Email
            </label>
            <select
              id="customer-email-select"
              value={dropdownEmail}
              onChange={handleDropdownChange}
              className="w-full border-2 border-black bg-white text-black px-3 py-2.5 text-sm outline-none"
            >
              <option value="">— Choose a customer —</option>
              {customers.length > 0 && (
                <option value="__ALL__">
                  + Add All Customers ({customers.length})
                </option>
              )}
              {customers.map((c) => (
                <option key={c.email} value={c.email}>
                  {c.name ? `${c.name} (${c.email})` : c.email}
                </option>
              ))}
            </select>
          </div>

          {/* Manual Email Input */}
          <div className="min-w-0">
            <label
              htmlFor="manual-email-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-black mb-1.5"
            >
              Or Add Any Email Manually
            </label>
            <div className="flex gap-2">
              <input
                id="manual-email-input"
                type="text"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                onKeyDown={handleManualKeyDown}
                placeholder="customer@example.com"
                className="flex-1 min-w-0 border-2 border-black bg-white text-black px-3 py-2.5 text-sm outline-none"
              />
              <button
                type="button"
                onClick={handleManualAdd}
                className="px-4 py-2.5 bg-black text-white text-xs font-extrabold uppercase tracking-wider shrink-0 cursor-pointer hover:bg-neutral-800 transition-colors"
              >
                + Add
              </button>
            </div>
          </div>
        </div>

        {/* Selected Recipient Chips */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
              Selected Recipients ({selectedEmails.length})
            </span>
            {selectedEmails.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedEmails([])}
                className="text-[11px] font-bold uppercase tracking-wider text-red-600 hover:underline cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          {selectedEmails.length === 0 ? (
            <p className="text-xs text-neutral-400 border border-dashed border-neutral-300 px-3 py-2.5">
              No recipients selected yet. Pick from the dropdown or add any email manually.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2.5 border border-neutral-200 bg-neutral-50">
              {selectedEmails.map((email) => {
                const name = customerNameMap.get(email);
                return (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1.5 bg-black text-white text-xs font-semibold px-2.5 py-1 max-w-full"
                  >
                    <span className="truncate">
                      {name ? `${name} · ${email}` : email}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeRecipient(email)}
                      aria-label={`Remove ${email}`}
                      className="text-white/70 hover:text-white font-bold cursor-pointer shrink-0"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Subject & Blank Text Message Card ────────────────── */}
      <div className="bg-white border-2 border-black p-4 sm:p-6 space-y-4">
        <h2 className="text-xs font-extrabold uppercase tracking-widest text-black border-b border-neutral-200 pb-3 m-0">
          2. Subject &amp; Message
        </h2>

        <div>
          <label
            htmlFor="mail-subject"
            className="block text-[11px] font-bold uppercase tracking-wider text-black mb-1.5"
          >
            Subject *
          </label>
          <input
            id="mail-subject"
            type="text"
            required
            maxLength={200}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Quick update about your 6XTN order"
            className="w-full border-2 border-black bg-white text-black px-3 py-2.5 text-sm font-medium outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="mail-message"
            className="block text-[11px] font-bold uppercase tracking-wider text-black mb-1.5"
          >
            Message *
          </label>
          <textarea
            id="mail-message"
            required
            rows={7}
            maxLength={10000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type your message to the customer here..."
            className="w-full border-2 border-black bg-white text-black px-3 py-2.5 text-sm leading-relaxed outline-none resize-y"
          />
        </div>
      </div>

      {/* ── Image / Screenshot Attachment Card ───────────────── */}
      <div className="bg-white border-2 border-black p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-neutral-200 pb-3">
          <h2 className="text-xs font-extrabold uppercase tracking-widest text-black m-0">
            3. Attach Image or Screenshot (Optional)
          </h2>
          <span className="text-xs text-neutral-500">
            Max 5 images · Click to upload or press Ctrl+V to paste screenshot
          </span>
        </div>

        <label
          htmlFor="mail-image-upload"
          className={`flex flex-col items-center justify-center w-full py-6 px-4 border-2 border-dashed border-black text-center transition-colors ${
            uploading ? "bg-neutral-100 cursor-not-allowed" : "bg-neutral-50 hover:bg-neutral-100 cursor-pointer"
          }`}
        >
          <span className="text-sm font-extrabold uppercase tracking-wider text-black">
            {uploading ? "Uploading Screenshot…" : "+ Choose Image / Screenshot"}
          </span>
          <span className="text-xs text-neutral-500 mt-1">
            JPEG, PNG, WEBP, AVIF (auto-attached &amp; shown inside the email)
          </span>
          <input
            id="mail-image-upload"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {attachments.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {attachments.map((att, idx) => (
              <div
                key={`${att.url}-${idx}`}
                className="relative border-2 border-black bg-neutral-100 overflow-hidden"
              >
                <div className="relative aspect-square w-full">
                  <Image
                    src={att.url}
                    alt={att.filename}
                    fill
                    sizes="180px"
                    className="object-cover"
                  />
                </div>
                <div className="px-2 py-1 bg-white border-t border-black text-[11px] font-medium text-black truncate">
                  {att.filename}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label={`Remove ${att.filename}`}
                  className="absolute top-1.5 right-1.5 w-6 h-6 bg-white border-2 border-black text-black text-xs font-black flex items-center justify-center cursor-pointer hover:bg-red-600 hover:text-white hover:border-red-600"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Send Action Bar ──────────────────────────────────── */}
      <div className="bg-white border-2 border-black p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-neutral-600 min-w-0">
          <p className="font-bold text-black uppercase tracking-wider m-0">
            Ready to send via Resend
          </p>
          <p className="m-0 mt-0.5 truncate">
            {selectedEmails.length} recipient{selectedEmails.length === 1 ? "" : "s"} ·{" "}
            {attachments.length} attachment{attachments.length === 1 ? "" : "s"}
          </p>
        </div>

        <button
          type="submit"
          disabled={sending || uploading}
          className="w-full sm:w-auto px-8 py-3.5 bg-black text-white text-xs sm:text-sm font-black uppercase tracking-widest cursor-pointer hover:bg-neutral-800 disabled:bg-neutral-400 disabled:cursor-not-allowed transition-colors"
        >
          {sending ? "SENDING MAIL…" : "SEND MAIL"}
        </button>
      </div>
    </form>
  );
}
