"use client";

import { useMemo, useState } from "react";
import { Download, Image as ImageIcon } from "lucide-react";
import type { BigramDnaEntry, CodeSource, LanguageId, SyntaxDnaEntry, TestMode } from "@/lib/types";
import { getWeakBigrams, getWeakSymbols } from "@/lib/scoring";
import { LANGUAGE_MAP } from "@/lib/languages";

export interface CompletedTestStats {
  language: LanguageId;
  mode: TestMode;
  subMode: string;
  source: CodeSource;
  sourceRepo?: string;
  wpm: number;
  rawWpm: number;
  cpm: number;
  accuracy: number;
  consistency: number;
  charsCorrect: number;
  charsIncorrect: number;
  charsExtra: number;
  charsMissed: number;
  durationSec: number;
  timeline: Array<{ sec: number; wpm: number; raw: number; errors: number }>;
  syntaxDna: SyntaxDnaEntry[];
  bigrams?: BigramDnaEntry[];
  saved?: boolean;
  isFlagged?: boolean;
  flagReason?: string | null;
}

export function ResultsView({
  stats,
  onNext,
  onRepeat,
  onDrillWeak,
  isGuest,
}: {
  stats: CompletedTestStats;
  onNext: () => void;
  onRepeat: () => void;
  onDrillWeak: (symbols: string[]) => void;
  isGuest: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [cardCopied, setCardCopied] = useState(false);

  const weakSymbols = useMemo(() => getWeakSymbols(stats.syntaxDna, 6), [stats.syntaxDna]);
  const weakBigrams = useMemo(() => getWeakBigrams(stats.bigrams ?? [], 6), [stats.bigrams]);
  const weakKeysWithErrors = useMemo(
    () => weakSymbols.filter((w) => w.errors > 0 || w.accuracy < 96),
    [weakSymbols]
  );

  // Build interactive SVG chart coordinates
  const chart = useMemo(() => {
    const W = 720;
    const H = 190;
    const padL = 38;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const pts =
      stats.timeline.length >= 2
        ? stats.timeline
        : [
            { sec: 1, wpm: stats.wpm, raw: stats.rawWpm, errors: stats.charsIncorrect },
            { sec: Math.max(2, Math.round(stats.durationSec)), wpm: stats.wpm, raw: stats.rawWpm, errors: 0 },
          ];

    const maxVal = Math.max(
      40,
      Math.ceil(Math.max(...pts.map((p) => Math.max(p.wpm, p.raw))) / 20) * 20
    );

    const x = (i: number) => padL + (i / Math.max(1, pts.length - 1)) * innerW;
    const y = (val: number) => padT + innerH - (val / maxVal) * innerH;

    const wpmLine = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.wpm).toFixed(1)}`).join(" ");
    const rawLine = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.raw).toFixed(1)}`).join(" ");
    const areaPath = `${wpmLine} L${x(pts.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${padL},${(padT + innerH).toFixed(1)} Z`;

    const yTicks = [0, Math.round(maxVal / 2), maxVal];
    return { W, H, padL, padR, padT, padB, innerW, innerH, pts, maxVal, x, y, wpmLine, rawLine, areaPath, yTicks };
  }, [stats]);

  const handleCopy = async () => {
    const langName = LANGUAGE_MAP[stats.language]?.name || stats.language;
    const text = `typer.codes | ${langName} (${stats.mode} ${stats.subMode}) — ${Math.round(stats.wpm)} wpm · ${Math.round(stats.accuracy)}% acc · ${Math.round(stats.consistency)}% cons`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const renderResultCanvas = (): HTMLCanvasElement => {
    const W = 1200;
    const H = 630;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue("--bg").trim() || "#323437";
    const bgAlt = cs.getPropertyValue("--bg-alt").trim() || "#2c2e31";
    const main = cs.getPropertyValue("--main").trim() || "#e2b714";
    const text = cs.getPropertyValue("--text").trim() || "#d1d0c5";
    const sub = cs.getPropertyValue("--sub").trim() || "#646669";
    const err = cs.getPropertyValue("--error").trim() || "#ca4754";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = bgAlt;
    ctx.beginPath();
    ctx.roundRect(48, 48, W - 96, H - 96, 24);
    ctx.fill();

    // Brand
    ctx.fillStyle = text;
    ctx.font = '600 32px "JetBrains Mono", monospace';
    ctx.fillText("typer.codes", 96, 118);
    ctx.fillStyle = sub;
    ctx.font = '400 22px "JetBrains Mono", monospace';
    ctx.fillText(`${langLabel} · ${stats.mode} ${stats.subMode}`, 96, 156);

    // Big WPM & ACC
    ctx.fillStyle = sub;
    ctx.font = '400 24px "JetBrains Mono", monospace';
    ctx.fillText("wpm", 96, 250);
    ctx.fillStyle = main;
    ctx.font = '600 96px "JetBrains Mono", monospace';
    ctx.fillText(String(Math.round(stats.wpm)), 96, 336);

    ctx.fillStyle = sub;
    ctx.font = '400 24px "JetBrains Mono", monospace';
    ctx.fillText("acc", 96, 410);
    ctx.fillStyle = main;
    ctx.font = '600 72px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.round(stats.accuracy)}%`, 96, 476);

    // Mini WPM chart on right
    const gx = 390;
    const gy = 210;
    const gw = 710;
    const gh = 220;
    const pts = chart.pts;
    const maxV = Math.max(40, ...pts.map((p) => Math.max(p.wpm, p.raw)));
    const px = (i: number) => gx + (i / Math.max(1, pts.length - 1)) * gw;
    const py = (v: number) => gy + gh - (v / maxV) * gh;

    ctx.strokeStyle = sub;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gx, gy + gh);
    ctx.lineTo(gx + gw, gy + gh);
    ctx.moveTo(gx, gy + gh / 2);
    ctx.lineTo(gx + gw, gy + gh / 2);
    ctx.stroke();

    ctx.globalAlpha = 0.85;
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(px(i), py(p.raw)) : ctx.lineTo(px(i), py(p.raw))));
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = main;
    ctx.lineWidth = 4;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(px(i), py(p.wpm)) : ctx.lineTo(px(i), py(p.wpm))));
    ctx.stroke();

    // Error dots
    ctx.fillStyle = err;
    pts.forEach((p, i) => {
      if (p.errors > 0) {
        ctx.beginPath();
        ctx.arc(px(i), py(p.wpm), 5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Bottom metrics strip
    const items = [
      ["raw", String(Math.round(stats.rawWpm))],
      ["cpm", String(stats.cpm)],
      ["consistency", `${Math.round(stats.consistency)}%`],
      ["time", `${stats.durationSec.toFixed(1)}s`],
      ["chars", `${stats.charsCorrect}/${stats.charsIncorrect}/${stats.charsExtra}/${stats.charsMissed}`],
    ];
    items.forEach(([k, v], idx) => {
      const ix = 390 + idx * 145;
      ctx.fillStyle = sub;
      ctx.font = '400 18px "JetBrains Mono", monospace';
      ctx.fillText(k!, ix, 476);
      ctx.fillStyle = text;
      ctx.font = '500 26px "JetBrains Mono", monospace';
      ctx.fillText(v!, ix, 512);
    });

    return canvas;
  };

  const handleDownloadPng = () => {
    const canvas = renderResultCanvas();
    const link = document.createElement("a");
    link.download = `typercodes-${stats.language}-${Math.round(stats.wpm)}wpm.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyCard = async () => {
    try {
      const canvas = renderResultCanvas();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob && "ClipboardItem" in window) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCardCopied(true);
        setTimeout(() => setCardCopied(false), 1800);
        return;
      }
    } catch {
      // fall back to download
    }
    handleDownloadPng();
  };

  const langLabel = LANGUAGE_MAP[stats.language]?.name || stats.language;
  const activePoint = hoverIdx !== null ? chart.pts[hoverIdx] : null;

  return (
    <div className="tc-page-enter w-full max-w-[980px] mx-auto py-4 flex flex-col gap-8">
      {/* Top row: Hero WPM/ACC + Chart */}
      <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-8 items-center">
        <div className="flex flex-row md:flex-col gap-8 md:gap-4 justify-center md:justify-start">
          <div>
            <div className="text-[1.15rem] text-[var(--sub)] leading-none mb-1">wpm</div>
            <div className="text-[3.6rem] sm:text-[4rem] font-medium text-[var(--main)] leading-none tracking-tight">
              {Math.round(stats.wpm)}
            </div>
          </div>
          <div>
            <div className="text-[1.15rem] text-[var(--sub)] leading-none mb-1">acc</div>
            <div className="text-[3.6rem] sm:text-[4rem] font-medium text-[var(--main)] leading-none tracking-tight">
              {Math.round(stats.accuracy)}%
            </div>
          </div>
        </div>

        <div className="relative w-full h-[200px]">
          <svg
            viewBox={`0 0 ${chart.W} ${chart.H}`}
            className="w-full h-full overflow-visible"
            onMouseLeave={() => setHoverIdx(null)}
          >
            {/* Horizontal grid lines */}
            {chart.yTicks.map((tick) => (
              <g key={tick}>
                <line
                  x1={chart.padL}
                  y1={chart.y(tick)}
                  x2={chart.W - chart.padR}
                  y2={chart.y(tick)}
                  stroke="var(--sub-alt)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <text
                  x={chart.padL - 8}
                  y={chart.y(tick) + 4}
                  textAnchor="end"
                  fill="var(--sub)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {tick}
                </text>
              </g>
            ))}

            {/* Soft fill under WPM line */}
            <path d={chart.areaPath} fill="var(--main)" opacity="0.08" />

            {/* Raw WPM dashed line */}
            <path
              d={chart.rawLine}
              fill="none"
              stroke="var(--sub)"
              strokeWidth="2"
              strokeDasharray="4 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Main WPM line (smooth draw-in animation) */}
            <path
              d={chart.wpmLine}
              pathLength={1}
              fill="none"
              stroke="var(--main)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              className="tc-chart-draw"
            />

            {/* Error crosses */}
            {chart.pts.map((p, i) =>
              p.errors > 0 ? (
                <g
                  key={`err-${i}`}
                  transform={`translate(${chart.x(i)}, ${chart.y(Math.max(0, p.wpm))})`}
                >
                  <line x1="-4" y1="-4" x2="4" y2="4" stroke="var(--error)" strokeWidth="2" />
                  <line x1="4" y1="-4" x2="-4" y2="4" stroke="var(--error)" strokeWidth="2" />
                </g>
              ) : null
            )}

            {/* Hover crosshair */}
            {hoverIdx !== null && (
              <line
                x1={chart.x(hoverIdx)}
                y1={chart.padT}
                x2={chart.x(hoverIdx)}
                y2={chart.padT + chart.innerH}
                stroke="var(--sub)"
                strokeWidth="1"
                opacity="0.6"
              />
            )}

            {/* X-axis tick labels */}
            {chart.pts.map((p, i) => {
              const step = Math.max(1, Math.ceil(chart.pts.length / 10));
              if (i % step !== 0 && i !== chart.pts.length - 1) return null;
              return (
                <text
                  key={`x-${i}`}
                  x={chart.x(i)}
                  y={chart.H - 4}
                  textAnchor="middle"
                  fill="var(--sub)"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {p.sec}s
                </text>
              );
            })}

            {/* Interactive hover targets */}
            {chart.pts.map((_, i) => {
              const w = chart.innerW / Math.max(1, chart.pts.length);
              return (
                <rect
                  key={`hit-${i}`}
                  x={chart.x(i) - w / 2}
                  y={chart.padT}
                  width={Math.max(12, w)}
                  height={chart.innerH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              );
            })}
          </svg>

          {activePoint && hoverIdx !== null && (
            <div
              className="pointer-events-none absolute top-2 px-2.5 py-1.5 rounded bg-[var(--bg-alt)] border border-[var(--sub-alt)] text-[0.72rem] text-[var(--text)] shadow-lg"
              style={{
                left: `min(calc(100% - 130px), max(40px, ${(chart.x(hoverIdx) / chart.W) * 100}%))`,
              }}
            >
              <div className="text-[var(--sub)]">{activePoint.sec}s</div>
              <div className="text-[var(--main)]">wpm: {activePoint.wpm}</div>
              <div className="text-[var(--sub)]">raw: {activePoint.raw}</div>
              {activePoint.errors > 0 && (
                <div className="text-[var(--error)]">errors: {activePoint.errors}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-5 text-sm">
        <div>
          <div className="text-xs text-[var(--sub)] mb-1">test type</div>
          <div className="text-[var(--main)] text-xs leading-snug">
            <div>
              {stats.mode} {stats.subMode}
            </div>
            <div>{langLabel}</div>
            <div className="text-[var(--sub)]">
              {stats.sourceRepo ? stats.sourceRepo : stats.source}
            </div>
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1">raw</div>
          <div className="text-[1.65rem] text-[var(--main)] leading-none">
            {Math.round(stats.rawWpm)}
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1">cpm</div>
          <div className="text-[1.65rem] text-[var(--main)] leading-none">{stats.cpm}</div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1">characters</div>
          <div className="text-[1.45rem] text-[var(--main)] leading-none" title="correct / incorrect / extra / missed">
            {stats.charsCorrect}/{stats.charsIncorrect}/{stats.charsExtra}/{stats.charsMissed}
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1">consistency</div>
          <div className="text-[1.65rem] text-[var(--main)] leading-none">
            {Math.round(stats.consistency)}%
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1">time</div>
          <div className="text-[1.65rem] text-[var(--main)] leading-none">
            {stats.durationSec.toFixed(1)}s
          </div>
        </div>
      </div>

      {/* Syntax DNA + Bigrams bar */}
      {(weakSymbols.length > 0 || weakBigrams.length > 0) && (
        <div className="rounded-lg bg-[var(--bg-alt)] px-5 py-4 flex flex-col gap-3">
          {weakSymbols.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="text-xs text-[var(--sub)]">symbol accuracy</div>
                <div className="flex flex-wrap items-center gap-2">
                  {weakSymbols.map((entry) => {
                    const isWeak = entry.errors > 0 || entry.accuracy < 92;
                    return (
                      <div
                        key={entry.symbol}
                        className={`px-2.5 py-1 rounded text-xs flex items-center gap-2 ${
                          isWeak
                            ? "bg-[var(--error-extra)]/40 text-[var(--text)] border border-[var(--error)]/40"
                            : "bg-[var(--bg)] text-[var(--text)]"
                        }`}
                      >
                        <span className="font-semibold text-[var(--main)]">{entry.symbol}</span>
                        <span className={isWeak ? "text-[var(--error)]" : "text-[var(--sub)]"}>
                          {Math.round(entry.accuracy)}%
                        </span>
                        <span className="text-[var(--sub)] text-[0.68rem]">{entry.avgLatencyMs}ms</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(weakKeysWithErrors.length > 0 || weakBigrams.some((b) => b.errors > 0)) && (
                <button
                  type="button"
                  onClick={() => {
                    const syms = Array.from(
                      new Set([
                        ...weakKeysWithErrors.map((w) => w.symbol),
                        ...weakBigrams.filter((b) => b.errors > 0).flatMap((b) => b.bigram.split("")),
                      ])
                    ).slice(0, 6);
                    onDrillWeak(syms);
                  }}
                  className="tc-btn-primary text-xs shrink-0 py-2 px-3.5"
                >
                  drill weak symbols
                </button>
              )}
            </div>
          )}

          {weakBigrams.length > 0 && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="text-xs text-[var(--sub)]">slow transitions (bigrams)</div>
              <div className="flex flex-wrap items-center gap-2">
                {weakBigrams.map((bg) => (
                  <div
                    key={bg.bigram}
                    className="px-2.5 py-1 rounded bg-[var(--bg)] text-xs flex items-center gap-2"
                  >
                    <span className="font-semibold text-[var(--text)]">{bg.bigram}</span>
                    <span className={bg.accuracy < 92 ? "text-[var(--error)]" : "text-[var(--sub)]"}>
                      {Math.round(bg.accuracy)}%
                    </span>
                    <span className="text-[var(--sub)] text-[0.68rem]">{bg.avgLatencyMs}ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Save status hint */}
      {stats.isFlagged && (
        <div className="text-xs text-[var(--error)] text-center">
          flagged by anti-cheat ({stats.flagReason}) — excluded from public leaderboards.
        </div>
      )}
      {isGuest && (
        <div className="text-xs text-[var(--sub)] text-center">
          sign in to save your results, syntax dna history, and leaderboard rankings.
        </div>
      )}

      {/* Action strip with clear text buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={onNext}
          className="tc-btn-primary text-xs px-5 py-2.5"
        >
          next test
        </button>
        <button
          type="button"
          onClick={onRepeat}
          className="tc-btn-subtle text-xs px-4 py-2.5"
        >
          repeat
        </button>
        {weakSymbols.length > 0 && (
          <button
            type="button"
            onClick={() => onDrillWeak(weakSymbols.slice(0, 4).map((w) => w.symbol))}
            className="tc-btn-subtle text-xs px-4 py-2.5 hover:text-[var(--main)]"
          >
            drill weak symbols
          </button>
        )}
        <button
          type="button"
          onClick={handleCopy}
          className="tc-btn-subtle text-xs px-4 py-2.5"
        >
          {copied ? "copied" : "copy result"}
        </button>
        <button
          type="button"
          onClick={handleCopyCard}
          className="tc-btn-subtle text-xs px-4 py-2.5"
        >
          <ImageIcon size={14} />
          {cardCopied ? "card copied" : "copy card"}
        </button>
        <button
          type="button"
          onClick={handleDownloadPng}
          className="tc-btn-subtle text-xs px-4 py-2.5"
        >
          <Download size={14} />
          save png
        </button>
      </div>
    </div>
  );
}
