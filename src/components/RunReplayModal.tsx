"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { safeJson } from "@/lib/http";
import {
  buildEventTimestamps,
  formatActionLabel,
  reconstructRecording,
  type RecordingEvent,
} from "@/lib/recording";
import { calcWpm } from "@/lib/scoring";

interface RecordingPayload {
  resultId: string;
  username: string;
  isGuest: boolean;
  language: string;
  mode: string;
  subMode: string;
  source: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  isFlagged: boolean;
  flagReason: string | null;
  keystrokeCount: number;
  byteSize: number;
  targetCode: string;
  events: RecordingEvent[];
  createdAt: string;
}

function fmtTimeMs(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec - mins * 60;
  return `${String(mins).padStart(2, "0")}:${secs < 10 ? "0" : ""}${secs.toFixed(1)}`;
}

function findEventCountAtTime(timestamps: number[], timeMs: number): number {
  let lo = 0;
  let hi = timestamps.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (timestamps[mid]! <= timeMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function RunReplayModal({
  resultId,
  onClose,
  onDeleted,
}: {
  resultId: string | null;
  onClose: () => void;
  onDeleted?: (deletedId: string) => void;
}) {
  const [data, setData] = useState<RecordingPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2 | 4>(1);
  const [playTimeMs, setPlayTimeMs] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const lastRafRef = useRef<number | null>(null);
  const caretRef = useRef<HTMLSpanElement | null>(null);
  const codeBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!resultId) {
      setData(null);
      setError(null);
      setPlaying(false);
      setPlayTimeMs(0);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPlaying(false);
    setPlayTimeMs(0);

    fetch(`/api/admin/recordings/${encodeURIComponent(resultId)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const j = await safeJson<{ error?: string }>(res, {});
          throw new Error(j.error || "Recording not found.");
        }
        return safeJson<RecordingPayload | null>(res, null);
      })
      .then((payload) => {
        if (cancelled) return;
        if (!payload) {
          setError("Empty recording payload.");
        } else {
          setData(payload);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load recording.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resultId]);

  const timestamps = useMemo(() => {
    if (!data) return [];
    return buildEventTimestamps(data.events);
  }, [data]);

  const totalDurationMs = useMemo(() => {
    if (timestamps.length === 0) return 0;
    return timestamps[timestamps.length - 1] ?? 0;
  }, [timestamps]);

  // Identify mistyped event indices for scrubber error markers
  const errorTicks = useMemo(() => {
    if (!data || totalDurationMs <= 0) return [];
    const target = data.targetCode;
    const ticks: number[] = [];
    let typedLen = 0;
    let acc = 0;
    for (let i = 0; i < data.events.length; i++) {
      const [dt, action] = data.events[i]!;
      acc += Math.max(0, dt);
      if (typeof action === "number") {
        typedLen = Math.max(0, typedLen + action);
      } else {
        const expected = target.slice(typedLen, typedLen + action.length);
        if (expected !== action) {
          ticks.push((acc / totalDurationMs) * 100);
        }
        typedLen += action.length;
      }
    }
    return ticks.slice(0, 60);
  }, [data, totalDurationMs]);

  useEffect(() => {
    if (!playing || !data || totalDurationMs <= 0) {
      lastRafRef.current = null;
      return;
    }
    let rafId = 0;
    const step = (now: number) => {
      if (lastRafRef.current !== null) {
        const delta = now - lastRafRef.current;
        setPlayTimeMs((prev) => {
          const next = prev + delta * speed;
          if (next >= totalDurationMs) {
            setPlaying(false);
            return totalDurationMs;
          }
          return next;
        });
      }
      lastRafRef.current = now;
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      lastRafRef.current = null;
    };
  }, [data, playing, speed, totalDurationMs]);

  const eventCount = useMemo(() => {
    if (!data) return 0;
    return findEventCountAtTime(timestamps, playTimeMs);
  }, [data, playTimeMs, timestamps]);

  const state = useMemo(() => {
    if (!data) return { typed: "", elapsedMs: 0, lastDtMs: 0, lastAction: "" };
    return reconstructRecording(data.events, eventCount);
  }, [data, eventCount]);

  // Live WPM & accuracy at current playback frame
  const liveMetrics = useMemo(() => {
    if (!data) return { wpm: 0, acc: 100, ultraFastCount: 0 };
    let correct = 0;
    let err = 0;
    const len = Math.min(state.typed.length, data.targetCode.length);
    for (let i = 0; i < len; i++) {
      if (state.typed[i] === data.targetCode[i]) correct++;
      else err++;
    }
    err += Math.max(0, state.typed.length - data.targetCode.length);
    const total = correct + err;
    const elapsedSec = Math.max(0.5, playTimeMs / 1000);
    const wpm = playTimeMs > 250 ? calcWpm(correct, elapsedSec) : 0;
    const acc = total > 0 ? Math.round((correct / total) * 100) : 100;
    const ultraFastCount = data.events.slice(1).filter(([dt]) => dt < 25).length;
    return { wpm: Math.round(wpm), acc, ultraFastCount };
  }, [data, playTimeMs, state.typed]);

  // Keep caret scrolled comfortably in view
  useEffect(() => {
    if (!caretRef.current || !codeBoxRef.current) return;
    const caret = caretRef.current;
    const box = codeBoxRef.current;
    const cTop = caret.offsetTop;
    const boxTop = box.scrollTop;
    const boxH = box.clientHeight;
    if (cTop < boxTop + 32 || cTop > boxTop + boxH - 48) {
      box.scrollTop = Math.max(0, cTop - boxH / 2);
    }
  }, [state.typed.length]);

  // Keyboard shortcuts inside replay modal
  useEffect(() => {
    if (!resultId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (!data) return;
      if (e.key === " ") {
        e.preventDefault();
        if (playTimeMs >= totalDurationMs) setPlayTimeMs(0);
        setPlaying((p) => !p);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setPlaying(false);
        const prevIdx = Math.max(0, eventCount - 1);
        setPlayTimeMs(prevIdx > 0 ? timestamps[prevIdx - 1] ?? 0 : 0);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setPlaying(false);
        const nextIdx = Math.min(data.events.length, eventCount + 1);
        setPlayTimeMs(nextIdx > 0 ? timestamps[nextIdx - 1] ?? 0 : 0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, eventCount, onClose, playTimeMs, resultId, timestamps, totalDurationMs]);

  if (!resultId || typeof document === "undefined") return null;

  const handleDelete = async () => {
    if (!data || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/recordings/${encodeURIComponent(data.resultId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        onDeleted?.(data.resultId);
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  };

  const stepToEvent = (nextCount: number) => {
    if (!data) return;
    setPlaying(false);
    const clamped = Math.max(0, Math.min(data.events.length, nextCount));
    setPlayTimeMs(clamped > 0 ? timestamps[clamped - 1] ?? 0 : 0);
  };

  // Sample up to 120 keystroke delays for rhythm sparkline
  const sparkBars = (() => {
    if (!data || data.events.length <= 1) return [];
    const raw = data.events.slice(1);
    const stride = Math.max(1, Math.ceil(raw.length / 120));
    const bars: Array<{ dt: number; fast: boolean; idx: number }> = [];
    for (let i = 0; i < raw.length; i += stride) {
      const dt = Math.max(0, raw[i]![0]);
      bars.push({ dt, fast: dt < 25, idx: i + 1 });
    }
    return bars;
  })();

  return createPortal(
    <div
      className="tc-modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-3 sm:px-6 bg-black/70"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Run replay"
        className="tc-modal-panel w-full max-w-[900px] max-h-[88vh] flex flex-col rounded-2xl bg-[var(--bg)] border-[3px] border-[var(--bg-alt)] shadow-[0_24px_70px_rgba(0,0,0,0.6)] overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--bg-alt)] shrink-0">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="text-sm font-medium text-[var(--text)]">
              {data ? data.username : "run replay"}
            </span>
            {data?.isGuest && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-alt)] text-[0.65rem] text-[var(--sub)]">
                guest
              </span>
            )}
            {data && (
              <>
                <span className="text-[var(--sub)]">
                  {data.language} · {data.mode} {data.subMode !== data.mode ? data.subMode : ""} ·{" "}
                  {data.source}
                </span>
                <span className="text-[var(--main)] tabular-nums">
                  {Math.round(data.wpm)} wpm · {Math.round(data.accuracy)}%
                </span>
                {data.isFlagged && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--error)]/15 text-[var(--error)] text-[0.65rem]">
                    flagged{data.flagReason ? `: ${data.flagReason}` : ""}
                  </span>
                )}
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close replay"
            className="p-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 sm:px-6 py-5 flex flex-col gap-4">
          {loading && (
            <div className="py-16 text-center text-xs text-[var(--sub)]">loading recording...</div>
          )}
          {error && (
            <div className="py-16 text-center text-xs text-[var(--error)]">{error}</div>
          )}

          {data && !loading && (
            <>
              {/* Live telemetry strip */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                <div className="rounded-lg bg-[var(--bg-alt)] px-3 py-2">
                  <div className="text-[0.64rem] text-[var(--sub)]">time</div>
                  <div className="text-[var(--text)] tabular-nums">
                    {fmtTimeMs(playTimeMs)} / {fmtTimeMs(totalDurationMs)}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-alt)] px-3 py-2">
                  <div className="text-[0.64rem] text-[var(--sub)]">live wpm</div>
                  <div className="text-[var(--main)] tabular-nums">{liveMetrics.wpm}</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-alt)] px-3 py-2">
                  <div className="text-[0.64rem] text-[var(--sub)]">live acc</div>
                  <div className="text-[var(--text)] tabular-nums">{liveMetrics.acc}%</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-alt)] px-3 py-2">
                  <div className="text-[0.64rem] text-[var(--sub)]">keystroke</div>
                  <div className="text-[var(--text)] tabular-nums">
                    {eventCount} / {data.events.length}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-alt)] px-3 py-2">
                  <div className="text-[0.64rem] text-[var(--sub)]">last key</div>
                  <div className="text-[var(--text)] font-mono-code truncate">
                    {formatActionLabel(state.lastAction)}
                  </div>
                </div>
                <div className="rounded-lg bg-[var(--bg-alt)] px-3 py-2">
                  <div className="text-[0.64rem] text-[var(--sub)]">delay</div>
                  <div
                    className={`tabular-nums ${
                      eventCount > 1 && state.lastDtMs < 25
                        ? "text-[var(--error)]"
                        : "text-[var(--text)]"
                    }`}
                  >
                    {eventCount > 1 ? `${state.lastDtMs}ms` : "—"}
                  </div>
                </div>
              </div>

              {/* Code replay viewport */}
              <div
                ref={codeBoxRef}
                className="relative rounded-xl bg-[var(--bg-alt)] p-4 sm:p-5 max-h-[300px] overflow-auto font-mono-code text-[0.9rem] sm:text-[1rem] leading-[1.65] whitespace-pre select-text"
              >
                {data.targetCode.split("").map((ch, idx) => {
                  const isTyped = idx < state.typed.length;
                  const isOk = isTyped && state.typed[idx] === ch;
                  const isErr = isTyped && state.typed[idx] !== ch;
                  const isCaret = idx === state.typed.length;
                  const display = ch === "\n" ? (isErr ? "↵\n" : "\n") : isErr && ch === " " ? "·" : ch;
                  return (
                    <span
                      key={idx}
                      ref={isCaret ? caretRef : undefined}
                      className={isCaret ? "border-l-2 border-[var(--main)] -ml-[1px]" : undefined}
                      style={{
                        color: isErr ? "var(--error)" : isOk ? "var(--text)" : "var(--sub)",
                        backgroundColor: isErr ? "var(--error-extra)" : undefined,
                      }}
                    >
                      {display}
                    </span>
                  );
                })}
                {state.typed.length >= data.targetCode.length && (
                  <span
                    ref={caretRef}
                    className="inline-block w-[2px] h-[1em] align-middle bg-[var(--main)]"
                  />
                )}
              </div>

              {/* Timeline scrubber with error ticks */}
              <div className="flex flex-col gap-1.5">
                <div className="relative h-6 flex items-center">
                  <div className="absolute left-0 right-0 h-1.5 rounded-full bg-[var(--bg-alt)] pointer-events-none">
                    <div
                      className="h-full rounded-full bg-[var(--main)]"
                      style={{
                        width: `${
                          totalDurationMs > 0
                            ? Math.min(100, (playTimeMs / totalDurationMs) * 100)
                            : 0
                        }%`,
                      }}
                    />
                    {errorTicks.map((pct, i) => (
                      <span
                        key={i}
                        className="absolute top-0 bottom-0 w-[2px] bg-[var(--error)]"
                        style={{ left: `${pct}%` }}
                      />
                    ))}
                  </div>
                  <input
                    type="range"
                    aria-label="Replay timeline"
                    min={0}
                    max={Math.max(1, totalDurationMs)}
                    step={10}
                    value={Math.min(playTimeMs, Math.max(1, totalDurationMs))}
                    onChange={(e) => {
                      setPlaying(false);
                      setPlayTimeMs(Number(e.target.value));
                    }}
                    className="relative z-10 w-full opacity-0 cursor-pointer h-6"
                  />
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (playTimeMs >= totalDurationMs) setPlayTimeMs(0);
                        setPlaying((p) => !p);
                      }}
                      className="tc-btn-primary text-xs py-1.5 px-3"
                    >
                      {playing ? <Pause size={13} /> : <Play size={13} />}
                      <span>{playing ? "pause" : "play"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setPlayTimeMs(0);
                      }}
                      aria-label="Restart replay"
                      className="tc-btn-subtle text-xs py-1.5 px-2.5"
                    >
                      <RotateCcw size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepToEvent(eventCount - 1)}
                      aria-label="Previous keystroke"
                      className="tc-btn-subtle text-xs py-1.5 px-2"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepToEvent(eventCount + 1)}
                      aria-label="Next keystroke"
                      className="tc-btn-subtle text-xs py-1.5 px-2"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 bg-[var(--bg-alt)] p-1 rounded-lg">
                    {([0.5, 1, 2, 4] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSpeed(s)}
                        className={`px-2 py-0.5 rounded text-[0.7rem] tabular-nums cursor-pointer transition-colors ${
                          speed === s
                            ? "bg-[var(--bg)] text-[var(--main)] font-medium"
                            : "text-[var(--sub)] hover:text-[var(--text)]"
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Inter-key rhythm sparkline */}
              {sparkBars.length > 0 && (
                <div className="rounded-xl bg-[var(--bg-alt)] p-3.5 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[0.68rem] text-[var(--sub)]">
                    <span>keystroke rhythm (capped at 500ms · red &lt; 25ms)</span>
                    <span className="tabular-nums">
                      {liveMetrics.ultraFastCount > 0 ? (
                        <span className="text-[var(--error)]">
                          {liveMetrics.ultraFastCount} ultra-fast (&lt;25ms)
                        </span>
                      ) : (
                        "normal cadence"
                      )}
                      {" · "}
                      {(data.byteSize / 1024).toFixed(1)} KB
                    </span>
                  </div>
                  <div className="flex items-end gap-[1px] h-10">
                    {sparkBars.map((b, i) => {
                      const pct = Math.max(8, Math.min(100, Math.round((Math.min(500, b.dt) / 500) * 100)));
                      const active = b.idx <= eventCount;
                      return (
                        <div
                          key={i}
                          title={`${b.dt}ms`}
                          className="flex-1 min-w-[2px] rounded-t-[1px]"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: b.fast
                              ? "var(--error)"
                              : active
                              ? "var(--main)"
                              : "var(--bg)",
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-[var(--bg-alt)] shrink-0 text-xs">
          {data ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 text-[var(--sub)] hover:text-[var(--error)] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={13} />
              <span>{deleting ? "deleting..." : "delete recording"}</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-[0.68rem] text-[var(--sub)]">
              space play/pause · ←/→ step
            </span>
            <button type="button" onClick={onClose} className="tc-btn-subtle text-xs py-1.5 px-3">
              close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
