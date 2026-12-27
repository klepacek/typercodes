"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Swords, X } from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import { safeJson } from "@/lib/http";
import type { ReplayDataDTO } from "@/lib/replay";
import { LanguageIcon } from "./LanguageIcon";
import { ReplayPlayer } from "./ReplayPlayer";

export function ReplayModal({
  resultId,
  onClose,
}: {
  resultId: string | null;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replay, setReplay] = useState<ReplayDataDTO | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!resultId) {
      setReplay(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/replays/${encodeURIComponent(resultId)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const data = await safeJson<{ error?: string }>(res, {});
          if (!cancelled) {
            setError(data.error || "Replay unavailable.");
            setReplay(null);
          }
          return;
        }
        const data = await safeJson<{ replay?: ReplayDataDTO }>(res, {});
        if (!cancelled) {
          if (data.replay) {
            setReplay(data.replay);
          } else {
            setError("Replay unavailable.");
          }
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load replay.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resultId]);

  useEffect(() => {
    if (!resultId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [resultId, onClose]);

  if (!mounted || !resultId) return null;

  const langName = replay ? LANGUAGE_MAP[replay.language]?.name || replay.language : "";

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6 bg-black/65 tc-modal-backdrop"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keystroke replay"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] p-5 sm:p-6 flex flex-col gap-4 tc-modal-panel"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex flex-col gap-0.5">
            {replay ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link
                    href={`/u/${encodeURIComponent(replay.username)}`}
                    onClick={onClose}
                    className="font-medium text-[var(--text)] hover:text-[var(--main)] transition-colors"
                  >
                    {replay.username}
                  </Link>
                  <span className="text-[var(--main)] font-medium tabular-nums">
                    {Math.round(replay.wpm)} wpm
                  </span>
                  <span className="text-xs text-[var(--sub)] tabular-nums">
                    {replay.accuracy.toFixed(1)}% acc
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--sub)]">
                  <LanguageIcon language={replay.language} size={12} />
                  <span>
                    {langName} {replay.mode} {replay.subMode}
                  </span>
                </div>
              </>
            ) : (
              <span className="text-sm font-medium text-[var(--text)]">keystroke replay</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {replay && !replay.isFlagged && (
              <Link
                href={`/race/ghost/${encodeURIComponent(replay.resultId)}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--main)] text-[var(--bg)] text-xs font-medium hover:bg-[var(--text)] transition-colors"
              >
                <Swords size={13} />
                <span>race this ghost</span>
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close replay"
              className="p-1.5 rounded-md bg-[var(--bg)] text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-14 text-center text-xs text-[var(--sub)]">loading replay...</div>
        ) : error || !replay ? (
          <div className="py-14 text-center text-xs text-[var(--error)]">
            {error || "Replay unavailable."}
          </div>
        ) : (
          <ReplayPlayer
            targetCode={replay.targetCode}
            language={replay.language}
            frames={replay.frames}
            finalWpm={replay.wpm}
            finalAccuracy={replay.accuracy}
            autoPlay
          />
        )}
      </div>
    </div>,
    document.body
  );
}
