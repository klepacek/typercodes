"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw, RotateCw, Trash2, Upload, X, ZoomIn, ZoomOut } from "lucide-react";
import { CustomSlider } from "./ui/CustomSlider";
import { useApp } from "./AppContext";
import type { PublicUser } from "@/lib/types";

const VIEWPORT = 240;
const EXPORT_SIZE = 192;

export function AvatarCropperModal({
  open,
  currentAvatarUrl,
  title = "profile picture",
  onClose,
  onSaved,
  onPersist,
}: {
  open: boolean;
  currentAvatarUrl: string;
  title?: string;
  onClose: () => void;
  onSaved: (nextAvatarUrl: string) => void;
  onPersist?: (dataUrl: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const { setUser } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [imgLoaded, setImgLoaded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setImgLoaded(false);
    imgRef.current = null;
  }, [open]);

  // Draw live preview onto canvas whenever image/zoom/rotation/offset changes
  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    const img = imgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, VIEWPORT, VIEWPORT);
    ctx.fillStyle = "#1f2022";
    ctx.fillRect(0, 0, VIEWPORT, VIEWPORT);

    if (!img || !imgLoaded) return;

    // Fit shortest edge of image to viewport at zoom = 1
    const baseScale = Math.max(VIEWPORT / img.naturalWidth, VIEWPORT / img.naturalHeight);
    const scale = baseScale * zoom;

    ctx.save();
    ctx.translate(VIEWPORT / 2 + offset.x, VIEWPORT / 2 + offset.y);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();
  }, [open, imgLoaded, zoom, rotation, offset]);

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
        setRotation(0);
        setOffset({ x: 0, y: 0 });
      };
      img.onerror = () => setError("Could not read that image file.");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    const img = imgRef.current;
    if (!img || !imgLoaded) {
      setError("Choose an image first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const outCanvas = document.createElement("canvas");
      outCanvas.width = EXPORT_SIZE;
      outCanvas.height = EXPORT_SIZE;
      const ctx = outCanvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      const ratio = EXPORT_SIZE / VIEWPORT;
      const baseScale = Math.max(VIEWPORT / img.naturalWidth, VIEWPORT / img.naturalHeight);
      const scale = baseScale * zoom * ratio;

      ctx.fillStyle = "#1f2022";
      ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
      ctx.save();
      ctx.translate(EXPORT_SIZE / 2 + offset.x * ratio, EXPORT_SIZE / 2 + offset.y * ratio);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(scale, scale);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();

      let dataUrl = outCanvas.toDataURL("image/webp", 0.86);
      if (dataUrl.length > 110_000) {
        dataUrl = outCanvas.toDataURL("image/jpeg", 0.78);
      }
      if (dataUrl.length > 118_000) {
        dataUrl = outCanvas.toDataURL("image/jpeg", 0.58);
      }

      if (onPersist) {
        const result = await onPersist(dataUrl);
        if (!result.ok) {
          setError(result.error || "Could not save avatar");
          return;
        }
        onSaved(dataUrl);
        onClose();
        return;
      }

      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || "Could not save avatar");
        return;
      }
      setUser(data.user);
      onSaved(data.user.avatarUrl);
      onClose();
    } catch {
      setError("Failed to upload avatar.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    setError(null);
    try {
      if (onPersist) {
        const result = await onPersist("");
        if (!result.ok) {
          setError(result.error || "Could not remove avatar");
          return;
        }
        onSaved("");
        onClose();
        return;
      }

      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: "" }),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || "Could not remove avatar");
        return;
      }
      setUser(data.user);
      onSaved("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const modalContent = (
    <div
      className="tc-modal-backdrop fixed inset-0 z-[60] flex items-center justify-center px-4 bg-black/70"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="tc-modal-panel w-full max-w-md rounded-xl bg-[var(--bg)] border border-[var(--sub-alt)] p-6 flex flex-col gap-5"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium text-[var(--text)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-[var(--sub)] hover:text-[var(--text)] cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Circular Crop Viewport */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) loadFile(f);
          }}
          className="flex flex-col items-center gap-3"
        >
          <div
            className={`relative rounded-full overflow-hidden border border-[var(--sub-alt)] select-none touch-none ${
              imgLoaded ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
            }`}
            style={{ width: VIEWPORT, height: VIEWPORT }}
            onClick={() => {
              if (!imgLoaded) fileInputRef.current?.click();
            }}
            onWheel={(e) => {
              if (!imgLoaded) return;
              e.preventDefault();
              setZoom((z) => Math.max(1, Math.min(3.5, z + (e.deltaY < 0 ? 0.12 : -0.12))));
            }}
            onPointerDown={(e) => {
              if (!imgLoaded) return;
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: offset.x,
                origY: offset.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              setOffset({
                x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
                y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
              });
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
          >
            <canvas ref={previewCanvasRef} width={VIEWPORT} height={VIEWPORT} className="block" />
            {!imgLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-4 bg-[var(--bg-alt)]/90 text-[var(--sub)]">
                <Upload size={24} className="text-[var(--main)]" />
                <span className="text-xs text-[var(--text)]">click or drop image</span>
                <span className="text-[0.68rem]">drag to pan · scroll to zoom</span>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-xs text-[var(--main)] hover:underline cursor-pointer"
          >
            {imgLoaded ? "choose a different image" : "browse image file"}
          </button>
        </div>

        {/* Zoom & Rotate controls */}
        {imgLoaded && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <ZoomOut size={14} className="text-[var(--sub)] shrink-0" />
              <CustomSlider
                min={1}
                max={3.5}
                step={0.05}
                value={zoom}
                ariaLabel="Zoom avatar"
                onChange={(nextZoom) => setZoom(nextZoom)}
                className="flex-1"
              />
              <ZoomIn size={14} className="text-[var(--sub)] shrink-0" />
              <span className="text-xs text-[var(--sub)] tabular-nums w-9 text-right">
                {zoom.toFixed(1)}x
              </span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                className="tc-mt-btn py-1.5 px-3 text-xs"
              >
                <RotateCcw size={13} />
                <span>-90°</span>
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="tc-mt-btn py-1.5 px-3 text-xs"
              >
                <RotateCw size={13} />
                <span>+90°</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setRotation(0);
                  setOffset({ x: 0, y: 0 });
                }}
                className="tc-mt-btn py-1.5 px-3 text-xs"
              >
                reset
              </button>
            </div>
          </div>
        )}

        {error && <p className="text-xs text-[var(--error)]">{error}</p>}

        <div className="flex items-center justify-between gap-2 pt-1">
          {currentAvatarUrl ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleRemove}
              className="tc-mt-btn py-2 px-3 text-xs text-[var(--error)] hover:bg-[var(--error)] hover:text-white"
            >
              <Trash2 size={13} />
              <span>remove</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="tc-mt-btn py-2 px-4 text-xs">
              cancel
            </button>
            <button
              type="button"
              disabled={saving || !imgLoaded}
              onClick={handleSave}
              className="tc-btn-primary py-2 px-4 text-xs"
            >
              {saving ? "saving..." : "save avatar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
}
