"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2, Upload, X, ZoomIn, ZoomOut } from "lucide-react";

const VIEWPORT_W = 1000;
const VIEWPORT_H = 200;
const EXPORT_W = 1500;
const EXPORT_H = 300;
const MAX_DATA_URL_LEN = 300_000;

function clampOffset(
  x: number,
  y: number,
  zoomVal: number,
  img: HTMLImageElement | null
): { x: number; y: number } {
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return { x: 0, y: 0 };
  }
  const baseScale = Math.max(VIEWPORT_W / img.naturalWidth, VIEWPORT_H / img.naturalHeight);
  const drawnW = img.naturalWidth * baseScale * zoomVal;
  const drawnH = img.naturalHeight * baseScale * zoomVal;
  const maxX = Math.max(0, (drawnW - VIEWPORT_W) / 2);
  const maxY = Math.max(0, (drawnH - VIEWPORT_H) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

export function BannerCropperModal({
  open,
  currentBannerUrl,
  onClose,
  onSaved,
}: {
  open: boolean;
  currentBannerUrl: string;
  onClose: () => void;
  onSaved: (nextBannerUrl: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  const [imgLoaded, setImgLoaded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setImgLoaded(false);
    imgRef.current = null;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    const img = imgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, VIEWPORT_W, VIEWPORT_H);
    ctx.fillStyle = "#1f2022";
    ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

    if (!img || !imgLoaded) return;

    const clamped = clampOffset(offset.x, offset.y, zoom, img);
    const baseScale = Math.max(VIEWPORT_W / img.naturalWidth, VIEWPORT_H / img.naturalHeight);
    const scale = baseScale * zoom;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.save();
    ctx.translate(VIEWPORT_W / 2 + clamped.x, VIEWPORT_H / 2 + clamped.y);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();
  }, [open, imgLoaded, zoom, offset]);

  if (!open) return null;

  const loadFile = (file: File) => {
    setError(null);
    if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
      setError("Please choose a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be under 10 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setImgLoaded(true);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };
      img.onerror = () => setError("Could not read that image file.");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const exportCompressedBanner = (): string | null => {
    const img = imgRef.current;
    if (!img) return null;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = EXPORT_W;
    outCanvas.height = EXPORT_H;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return null;

    const clamped = clampOffset(offset.x, offset.y, zoom, img);
    const ratio = EXPORT_W / VIEWPORT_W;
    const baseScale = Math.max(VIEWPORT_W / img.naturalWidth, VIEWPORT_H / img.naturalHeight);
    const scale = baseScale * zoom * ratio;

    ctx.fillStyle = "#1f2022";
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.save();
    ctx.translate(EXPORT_W / 2 + clamped.x * ratio, EXPORT_H / 2 + clamped.y * ratio);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();

    const webpQualities = [0.92, 0.86, 0.8, 0.72, 0.62];
    for (const q of webpQualities) {
      const url = outCanvas.toDataURL("image/webp", q);
      if (url.startsWith("data:image/webp;") && url.length <= MAX_DATA_URL_LEN) {
        return url;
      }
    }
    const jpegQualities = [0.9, 0.82, 0.74, 0.64];
    for (const q of jpegQualities) {
      const url = outCanvas.toDataURL("image/jpeg", q);
      if (url.length <= MAX_DATA_URL_LEN) {
        return url;
      }
    }
    return null;
  };

  const persistBanner = async (dataUrl: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bannerUrl: dataUrl }),
      });
      const json = (await res.json().catch(() => ({}))) as { bannerUrl?: string; error?: string };
      if (!res.ok) {
        setError(json.error || "Could not save banner.");
        return;
      }
      onSaved(json.bannerUrl ?? dataUrl);
      onClose();
    } catch {
      setError("Network error while saving banner.");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => {
    if (!imgLoaded) {
      setError("Choose an image first.");
      return;
    }
    const url = exportCompressedBanner();
    if (!url) {
      setError("Could not compress this image small enough. Try a simpler image.");
      return;
    }
    void persistBanner(url);
  };

  const modal = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px] tc-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-[660px] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/70 p-6 flex flex-col gap-5 tc-modal-panel">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-[var(--text)]">Custom banner</h2>
            <p className="text-xs text-[var(--sub)] mt-0.5">
              Cropped to 1500×300 (5:1) · exact preview · high-quality WebP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close banner uploader"
            className="p-1.5 rounded-md text-[var(--sub)] hover:text-[var(--text)] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadFile(f);
            e.target.value = "";
          }}
        />

        {/* Preview viewport (exact 5:1 match with profile header) */}
        <div
          className={`relative w-full aspect-[5/1] rounded-lg overflow-hidden bg-[var(--bg)] border border-[var(--sub-alt)]/70 ${
            imgLoaded ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
          }`}
          onClick={() => {
            if (!imgLoaded) fileInputRef.current?.click();
          }}
          onWheel={(e) => {
            if (!imgLoaded) return;
            e.preventDefault();
            const delta = -e.deltaY * 0.002;
            setZoom((prevZoom) => {
              const nextZoom = Math.max(1, Math.min(3, Number((prevZoom + delta).toFixed(3))));
              setOffset((prevOff) => clampOffset(prevOff.x, prevOff.y, nextZoom, imgRef.current));
              return nextZoom;
            });
          }}
          onPointerDown={(e) => {
            if (!imgLoaded) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origX: offset.x,
              origY: offset.y,
            };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const scaleX = VIEWPORT_W / Math.max(1, rect.width);
            const rawX = dragRef.current.origX + (e.clientX - dragRef.current.startX) * scaleX;
            const rawY = dragRef.current.origY + (e.clientY - dragRef.current.startY) * scaleX;
            setOffset(clampOffset(rawX, rawY, zoom, imgRef.current));
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        >
          <canvas
            ref={previewCanvasRef}
            width={VIEWPORT_W}
            height={VIEWPORT_H}
            className="w-full h-full block"
          />
          {!imgLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-xs text-[var(--sub)] pointer-events-none">
              <Upload size={18} strokeWidth={1.6} />
              <span>Click to choose a banner image (PNG, JPEG, WebP, GIF)</span>
            </div>
          )}
        </div>

        {/* Zoom & choose button */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
          >
            <Upload size={13} />
            <span>{imgLoaded ? "Choose another" : "Choose image"}</span>
          </button>

          <div className="flex items-center gap-2 text-[var(--sub)]">
            <ZoomOut size={13} />
            <input
              type="range"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              disabled={!imgLoaded}
              onChange={(e) => {
                const nextZoom = Number(e.target.value);
                setZoom(nextZoom);
                setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom, imgRef.current));
              }}
              className="w-28 accent-[var(--main)] cursor-pointer"
              aria-label="Zoom banner"
            />
            <ZoomIn size={13} />
          </div>
        </div>

        {error && <div className="text-xs text-[var(--error)]">{error}</div>}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--bg)]">
          <div>
            {currentBannerUrl && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void persistBanner("")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[var(--error)] bg-[var(--bg)] border border-[var(--error)]/30 hover:bg-[var(--error)] hover:text-white transition-colors cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Remove banner</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 px-4"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || !imgLoaded}
              onClick={handleSave}
              className="tc-btn-primary text-xs py-2 px-5"
            >
              {saving ? "Saving..." : "Save banner"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : null;
}
