"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Swords, X } from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import { safeJson } from "@/lib/http";
import { useAnimatedPresence } from "@/lib/useAnimatedPresence";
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
  const [domReady, setDomReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replay, setReplay] = useState<ReplayDataDTO | null>(null);
  const { mounted, closing } = useAnimatedPresence(Boolean(resultId), 130);
  const lastReplayRef = useRef<ReplayDataDTO | null>(null);
  if (replay) lastReplayRef.current = replay;
  const activeReplay = replay ?? (closing ? lastReplayRef.current : null);

  useEffect(() => {
    setDomReady(true);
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

  if (!domReady || !mounted) return null;

  const langName = activeReplay ? LANGUAGE_MAP[activeReplay.language]?.name || activeReplay.language : "";

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center px-4 py-6 bg-black/65 ${
        closing ? "tc-modal-backdrop-out pointer-events-none" : "tc-modal-backdrop"
      }`}
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keystroke replay"
        onMouseDown={(e) => e.stopPropagation()}
        className={`w-full max-w-[780px] rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] p-5 sm:p-6 flex flex-col gap-4 ${
          closing ? "tc-modal-panel-out" : "tc-modal-panel"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex flex-col gap-0.5">
            {activeReplay ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link
                    href={`/u/${encodeURIComponent(activeReplay.username)}`}
                    onClick={onClose}
                    className="font-medium text-[var(--text)] hover:text-[var(--main)] transition-colors"
                  >
                    {activeReplay.username}
                  </Link>
                  <span className="text-[var(--main)] font-medium tabular-nums">
                    {Math.round(activeReplay.wpm)} wpm
                  </span>
                  <span className="text-xs text-[var(--sub)] tabular-nums">
                    {activeReplay.accuracy.toFixed(1)}% acc
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--sub)]">
                  <LanguageIcon language={activeReplay.language} size={12} />
                  <span>
                    {langName} {activeReplay.mode} {activeReplay.subMode}
                  </span>
                </div>
              </>
            ) : (
              <span className="text-sm font-medium text-[var(--text)]">keystroke replay</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeReplay && !activeReplay.isFlagged && (
              <Link
                href={`/race/ghost/${encodeURIComponent(activeReplay.resultId)}`}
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
        ) : error || !activeReplay ? (
          <div className="py-14 text-center text-xs text-[var(--error)]">
            {error || "Replay unavailable."}
          </div>
        ) : (
          <ReplayPlayer
            targetCode={activeReplay.targetCode}
            language={activeReplay.language}
            frames={activeReplay.frames}
            finalWpm={activeReplay.wpm}
            finalAccuracy={activeReplay.accuracy}
            autoPlay
          />
        )}
      </div>
    </div>,
    document.body
  );
}
