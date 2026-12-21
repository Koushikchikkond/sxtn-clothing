"use client";

import React, { useState } from "react";
import Image from "next/image";

interface ImageUploadProps {
  value: string[];
  onChange: (urls: string[]) => void;
  productSlug?: string;
}

export function ImageUpload({ value, onChange, productSlug }: ImageUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const optimizeImage = async (file: File): Promise<File> => {
    // If file is already under 2MB, don't re-compress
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

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setError(null);
    const newUrls: string[] = [];

    try {
      for (const file of Array.from(files)) {
        const readyFile = await optimizeImage(file);
        const formData = new FormData();
        formData.append("file", readyFile);
        if (productSlug) formData.append("productSlug", productSlug);

        const res = await fetch("/api/upload", { method: "POST", body: formData });
        const rawText = await res.text();
        let data: { url?: string; error?: string } | null = null;
        try {
          data = JSON.parse(rawText);
        } catch {
          // Response was not JSON
        }

        if (!res.ok) {
          let errorMsg = `Upload failed (${res.status})`;
          if (data && data.error) {
            errorMsg = data.error;
          } else if (rawText) {
            if (rawText.includes("A server error has occurred")) {
              errorMsg =
                "Cloudflare R2 is not configured on your live deployment. Please add your Cloudflare R2 environment variables to Vercel Project Settings → Environment Variables.";
            } else {
              errorMsg = rawText.slice(0, 300);
            }
          }
          throw new Error(errorMsg);
        }

        if (!data || !data.url) {
          throw new Error("Server did not return a valid image URL.");
        }
        newUrls.push(data.url);
      }
      onChange([...value, ...newUrls]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setError(message);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const removeImage = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  const moveImage = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= value.length ||
      toIdx >= value.length
    ) {
      return;
    }
    const next = [...value];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onChange(next);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, idx: number) => {
    if (isUploading) return;
    setDragIndex(idx);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(idx));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== idx) {
      setDragOverIndex(idx);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, dropIdx: number) => {
    e.preventDefault();
    const fallbackIdx = Number(e.dataTransfer.getData("text/plain"));
    const fromIdx =
      dragIndex !== null
        ? dragIndex
        : Number.isInteger(fallbackIdx)
        ? fallbackIdx
        : -1;
    if (fromIdx >= 0 && fromIdx !== dropIdx) {
      moveImage(fromIdx, dropIdx);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Drop Zone */}
      <label
        htmlFor="img-upload"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "180px",
          border: "2px dashed #000",
          background: isUploading ? "#f0f0f0" : "#fafafa",
          cursor: isUploading ? "not-allowed" : "pointer",
          transition: "background 0.2s",
          color: "#000",
        }}
        onMouseEnter={(e) => {
          if (!isUploading) (e.currentTarget.style.background = "#f0f0f0");
        }}
        onMouseLeave={(e) => {
          if (!isUploading) (e.currentTarget.style.background = "#fafafa");
        }}
      >
        <span style={{ fontSize: "2rem", marginBottom: "8px" }}>
          {isUploading ? "⏳" : "☁"}
        </span>
        <span style={{ fontWeight: 700, fontSize: "0.9rem", color: "#000" }}>
          {isUploading ? "Uploading…" : "Click or drag to upload images"}
        </span>
        <span style={{ fontSize: "0.75rem", color: "#666", marginTop: "4px" }}>
          JPEG, PNG, WEBP — max 10 MB
        </span>
        <input
          id="img-upload"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={onUpload}
          disabled={isUploading}
          style={{ display: "none" }}
        />
      </label>

      {error && (
        <div
          style={{
            padding: "10px 14px",
            background: "#fff0f0",
            border: "2px solid #cc0000",
            color: "#cc0000",
            fontSize: "0.85rem",
            fontWeight: 600,
          }}
        >
          ✕ {error}
        </div>
      )}

      {/* Preview Grid */}
      {value.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {value.length > 1 && (
            <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 700, color: "#555" }}>
              Drag &amp; drop images to reorder (Image 1 is the cover photo)
            </p>
          )}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              gap: "12px",
            }}
          >
            {value.map((url, i) => {
              const isDragging = dragIndex === i;
              const isDropTarget = dragOverIndex === i && dragIndex !== i;

              return (
                <div
                  key={url}
                  draggable={!isUploading}
                  onDragStart={(e) => handleDragStart(e, i)}
                  onDragOver={(e) => handleDragOver(e, i)}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    if (dragIndex !== i) setDragOverIndex(i);
                  }}
                  onDrop={(e) => handleDrop(e, i)}
                  onDragEnd={handleDragEnd}
                  title="Drag to reorder image"
                  style={{
                    position: "relative",
                    aspectRatio: "3/4",
                    border: isDropTarget ? "2px dashed #000" : "2px solid #000",
                    background: "#f0f0f0",
                    overflow: "hidden",
                    cursor: isUploading ? "default" : "grab",
                    opacity: isDragging ? 0.45 : 1,
                    transform: isDropTarget ? "scale(0.97)" : "scale(1)",
                    boxShadow: isDropTarget ? "0 0 0 2px #000 inset" : "none",
                    transition: "transform 0.12s ease, opacity 0.12s ease",
                  }}
                >
                  <Image
                    src={url}
                    alt={`Image ${i + 1}`}
                    fill
                    draggable={false}
                    style={{ objectFit: "cover", pointerEvents: "none" }}
                  />
                  {/* Position badge */}
                  <span
                    style={{
                      position: "absolute",
                      bottom: "6px",
                      left: "6px",
                      background: "#000",
                      color: "#fff",
                      fontSize: "0.68rem",
                      fontWeight: 800,
                      padding: "2px 7px",
                      letterSpacing: "0.04em",
                    }}
                  >
                    {i === 0 ? "1 · COVER" : i + 1}
                  </span>

                  {/* Quick move buttons (helpful on touch devices) */}
                  {value.length > 1 && (
                    <div
                      style={{
                        position: "absolute",
                        bottom: "6px",
                        right: "6px",
                        display: "flex",
                        gap: "4px",
                      }}
                    >
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => moveImage(i, i - 1)}
                          title="Move left"
                          aria-label={`Move image ${i + 1} left`}
                          style={{
                            background: "rgba(255,255,255,0.95)",
                            border: "1px solid #000",
                            color: "#000",
                            width: "22px",
                            height: "22px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            fontSize: "0.75rem",
                            fontWeight: 900,
                          }}
                        >
                          ←
                        </button>
                      )}
                      {i < value.length - 1 && (
                        <button
                          type="button"
                          onClick={() => moveImage(i, i + 1)}
                          title="Move right"
                          aria-label={`Move image ${i + 1} right`}
                          style={{
                            background: "rgba(255,255,255,0.95)",
                            border: "1px solid #000",
                            color: "#000",
                            width: "22px",
                            height: "22px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            fontSize: "0.75rem",
                            fontWeight: 900,
                          }}
                        >
                          →
                        </button>
                      )}
                    </div>
                  )}

                  {/* Remove button */}
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    aria-label={`Remove image ${i + 1}`}
                    style={{
                      position: "absolute",
                      top: "6px",
                      right: "6px",
                      background: "#fff",
                      border: "2px solid #000",
                      color: "#000",
                      width: "26px",
                      height: "26px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      fontSize: "0.75rem",
                      fontWeight: 900,
                    }}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
