"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertTriangle,
  AlignJustify,
  ArrowRight,
  Atom,
  Award,
  Check,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  Cpu,
  Crown,
  Download,
  Flame,
  Gem,
  GitBranch,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  Link2,
  Orbit,
  Play,
  Rocket,
  RotateCw,
  Sparkles,
  Sprout,
  Star,
  Swords,
  Target,
  Terminal,
  Trophy,
  Wrench,
  Zap,
} from "lucide-react";
import type { CodeSource, LanguageId, SyntaxDnaEntry, TestMode, XpGainPayload } from "@/lib/types";
import { formatClockDuration, formatOrdinalRank } from "@/lib/xp";
import type {
  AchievementIconKind,
  AchievementRarity,
  TypingTierIconKind,
} from "@/lib/gamification";
import {
  formatMetric,
  formatSpeed,
  getSlowestSequences,
  getSymbolCategoryStats,
  getWeakSymbols,
  parseFlagReason,
} from "@/lib/scoring";
import { LANGUAGE_MAP } from "@/lib/languages";
import { useApp } from "./AppContext";
import { findThemeById } from "@/lib/themes";
import { resolveEffectiveSeason, SEASON_MAP } from "@/lib/seasons";
import { CustomTooltip } from "./ui/CustomTooltip";
import { ReplayModal } from "./ReplayModal";
import { getDailyNumber } from "./typing/DailyStatusBar";
import { playMilestoneChime } from "@/lib/sound";

export interface UnlockedAchievementItem {
  id: string;
  title: string;
  description: string;
  icon: AchievementIconKind;
  rarity: AchievementRarity;
}

export interface RankUpAnnouncement {
  from: string;
  to: string;
  icon: TypingTierIconKind;
}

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
  bigrams?: Array<{ bigram: string; attempts: number; errors: number; totalLatencyMs: number }>;
  targetCode?: string;
  typedCode?: string;
  resultId?: string;
  snippetSeed?: number;
  targetLines?: number;
  includeComments?: boolean;
  includeTypes?: boolean;
  symbolBoost?: boolean;
  saved?: boolean;
  isNewPb?: boolean;
  prevPbWpm?: number | null;
  hasReplay?: boolean;
  discardReason?: string | null;
  isFlagged?: boolean;
  flagReason?: string | null;
  unlockedAchievements?: UnlockedAchievementItem[];
  rankUp?: RankUpAnnouncement | null;
  streakMilestone?: number | null;
  todayTimeSec?: number;
  dailyRank?: number | null;
  xpGain?: XpGainPayload | null;
}

function renderMilestoneIcon(icon: AchievementIconKind | TypingTierIconKind) {
  const props = { size: 15, strokeWidth: 2 };
  switch (icon) {
    case "zap":
      return <Zap {...props} />;
    case "target":
      return <Target {...props} />;
    case "trophy":
      return <Trophy {...props} />;
    case "flame":
      return <Flame {...props} />;
    case "code":
      return <Code2 {...props} />;
    case "git":
      return <GitBranch {...props} />;
    case "clock":
      return <Clock {...props} />;
    case "crown":
      return <Crown {...props} />;
    case "award":
      return <Award {...props} />;
    case "terminal":
      return <Terminal {...props} />;
    case "sprout":
      return <Sprout {...props} />;
    case "wrench":
      return <Wrench {...props} />;
    case "cpu":
      return <Cpu {...props} />;
    case "star":
      return <Star {...props} />;
    case "rocket":
      return <Rocket {...props} />;
    case "gem":
      return <Gem {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "orbit":
      return <Orbit {...props} />;
    case "atom":
      return <Atom {...props} />;
    case "infinity":
      return <InfinityIcon {...props} />;
    case "trophy":
      return <Trophy {...props} />;
    case "swords":
      return <Swords {...props} />;
  }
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
  const { prefs, siteSettings, partnerThemeDefs } = useApp();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [challengeState, setChallengeState] = useState<"idle" | "creating" | "copied" | "err">("idle");
  const [showReview, setShowReview] = useState(false);
  const [dnaExpanded, setDnaExpanded] = useState(false);
  const [showOwnReplay, setShowOwnReplay] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [displayWpm, setDisplayWpm] = useState(stats.wpm);
  const [displayAcc, setDisplayAcc] = useState(stats.accuracy);
  const shareBtnRef = useRef<HTMLButtonElement | null>(null);
  const shareMenuRef = useRef<HTMLDivElement | null>(null);
  const [sharePos, setSharePos] = useState<{ left: number; bottom: number; width: number } | null>(null);
  const milestoneBurstFiredRef = useRef(false);
  const chimeFiredRef = useRef<"none" | "unlock" | "pb">("none");
  const leaveTimerRef = useRef<number | null>(null);

  const triggerTransition = useCallback((fn: () => void) => {
    if (leaveTimerRef.current !== null) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      fn();
      return;
    }
    setLeaving(true);
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null;
      fn();
    }, 110);
  }, []);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  // Smooth ease-out count-up for hero WPM & Accuracy
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplayWpm(stats.wpm);
      setDisplayAcc(stats.accuracy);
      return;
    }
    const start = performance.now();
    const duration = 320;
    const fromWpm = 0;
    const fromAcc = Math.max(0, stats.accuracy - 18);
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayWpm(fromWpm + (stats.wpm - fromWpm) * eased);
      setDisplayAcc(fromAcc + (stats.accuracy - fromAcc) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplayWpm(stats.wpm);
        setDisplayAcc(stats.accuracy);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stats.wpm, stats.accuracy]);

  useEffect(() => {
    if (!shareOpen) {
      setSharePos(null);
      return;
    }
    const updatePos = () => {
      const el = shareBtnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setSharePos(null);
        return;
      }
      const width = 216;
      const bottom = Math.round(window.innerHeight - rect.top + 8);
      const left = Math.max(
        12,
        Math.min(
          window.innerWidth - width - 12,
          Math.round(rect.left + rect.width / 2 - width / 2)
        )
      );
      setSharePos({ left, bottom, width });
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (shareBtnRef.current?.contains(target)) return;
      if (shareMenuRef.current?.contains(target)) return;
      setShareOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShareOpen(false);
      }
    };
    updatePos();
    window.addEventListener("resize", updatePos, { passive: true });
    window.addEventListener("scroll", updatePos, { passive: true });
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [shareOpen]);
  const mountedAtRef = useRef<number>(Date.now());
  const confettiFiredRef = useRef(false);
  const confettiCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      confettiCleanupRef.current?.();
      confettiCleanupRef.current = null;
    };
  }, []);

  const canChallenge =
    stats.mode !== "zen" &&
    (typeof stats.snippetSeed === "number" || (stats.targetCode && stats.targetCode.length > 10));

  const handleChallengeFriend = async () => {
    if (!canChallenge || challengeState === "creating") return;
    setChallengeState("creating");
    try {
      const res = await fetch("/api/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: stats.language,
          mode: stats.mode,
          subMode: stats.subMode,
          targetLines: stats.targetLines ?? 12,
          seed: typeof stats.snippetSeed === "number" ? stats.snippetSeed : null,
          includeComments: stats.includeComments ?? true,
          includeTypes: stats.includeTypes ?? true,
          symbolBoost: stats.symbolBoost ?? false,
          customCode: typeof stats.snippetSeed === "number" ? null : stats.targetCode,
          wpm: stats.wpm,
          rawWpm: stats.rawWpm,
          accuracy: stats.accuracy,
          consistency: stats.consistency,
          durationSec: stats.durationSec,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string };
      if (!res.ok || !data.url) {
        setChallengeState("err");
        setTimeout(() => setChallengeState("idle"), 2000);
        return;
      }
      const fullUrl = `${window.location.origin}${data.url}`;
      try {
        await navigator.clipboard.writeText(fullUrl);
      } catch {
        // ignore clipboard denial
      }
      setChallengeState("copied");
      setTimeout(() => setChallengeState("idle"), 2500);
    } catch {
      setChallengeState("err");
      setTimeout(() => setChallengeState("idle"), 2000);
    }
  };

  const handleShareResult = useCallback(async () => {
    if (!stats.resultId) return;
    const url = `${window.location.origin}/r/${encodeURIComponent(stats.resultId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1800);
    } catch {
      // ignore
    }
  }, [stats.resultId]);

  const weakSymbols = useMemo(() => getWeakSymbols(stats.syntaxDna, 10), [stats.syntaxDna]);
  const weakKeysWithErrors = useMemo(
    () => weakSymbols.filter((w) => w.errors > 0 || w.accuracy < 96),
    [weakSymbols]
  );
  const categoryStats = useMemo(
    () => getSymbolCategoryStats(stats.syntaxDna, stats.bigrams ?? []),
    [stats.syntaxDna, stats.bigrams]
  );
  const slowestSequences = useMemo(
    () => getSlowestSequences(stats.bigrams ?? [], 10),
    [stats.bigrams]
  );
  const maxSequenceLatency = useMemo(
    () => Math.max(1, ...slowestSequences.map((s) => s.avgLatencyMs)),
    [slowestSequences]
  );

  const chart = useMemo(() => {
    const W = 780;
    const H = 210;
    const padL = 48;
    const padR = 26;
    const padT = 16;
    const padB = 28;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const pts =
      stats.timeline.length >= 2
        ? stats.timeline
        : [
            { sec: 1, wpm: stats.wpm, raw: stats.rawWpm, errors: stats.charsIncorrect },
            { sec: Math.max(2, Math.round(stats.durationSec)), wpm: stats.wpm, raw: stats.rawWpm, errors: 0 },
          ];

    const prevPb =
      typeof stats.prevPbWpm === "number" && stats.prevPbWpm > 0 ? stats.prevPbWpm : null;
    const minVal = prefs.startGraphsAtZero
      ? 0
      : Math.max(0, Math.floor(Math.min(...pts.map((p) => Math.min(p.wpm, p.raw))) / 10) * 10 - 10);
    const rawMax = Math.max(
      minVal + 20,
      Math.ceil(
        Math.max(
          ...pts.map((p) => Math.max(p.wpm, p.raw)),
          prevPb ?? 0
        ) / 20
      ) * 20
    );
    const maxVal = Math.max(minVal + 20, rawMax);
    const span = Math.max(1, maxVal - minVal);

    const x = (i: number) => padL + (i / Math.max(1, pts.length - 1)) * innerW;
    const y = (val: number) => padT + innerH - ((val - minVal) / span) * innerH;

    const wpmLine = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.wpm).toFixed(1)}`).join(" ");
    const rawLine = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.raw).toFixed(1)}`).join(" ");
    const areaPath = `${wpmLine} L${x(pts.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${padL},${(padT + innerH).toFixed(1)} Z`;

    const yTicks = [minVal, Math.round(minVal + span / 2), maxVal];
    const pbY = prevPb !== null && prevPb >= minVal && prevPb <= maxVal ? y(prevPb) : null;
    return { W, H, padL, padR, padT, padB, innerW, innerH, pts, maxVal, x, y, wpmLine, rawLine, areaPath, yTicks, prevPb, pbY };
  }, [stats, prefs.startGraphsAtZero]);

  // Subtle palette-matched PB confetti burst
  useEffect(() => {
    if (confettiFiredRef.current) return;
    if (!stats.isNewPb || stats.discardReason || !prefs.pbConfetti || stats.mode === "custom" || stats.mode === "zen") return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    confettiFiredRef.current = true;

    const theme = findThemeById(prefs.theme, partnerThemeDefs) ?? findThemeById("typer-dark")!;
    const canvas = document.createElement("canvas");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:80;";
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      return;
    }

    const activeSeason = resolveEffectiveSeason(siteSettings.seasonal);
    const palette =
      activeSeason !== "none" && siteSettings.seasonal?.festiveConfetti
        ? [...SEASON_MAP[activeSeason].confettiColors]
        : [theme.main, theme.text, theme.synFn, theme.synType];
    const originX = canvas.width * 0.5;
    const originY = Math.min(260, canvas.height * 0.34);
    const pieces = Array.from({ length: 42 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = 5 + Math.random() * 8;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        w: 5 + Math.random() * 5,
        h: 3 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        color: palette[Math.floor(Math.random() * palette.length)]!,
      };
    });

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fade = Math.max(0, 1 - elapsed / 1700);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24;
        p.rot += p.vrot;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (elapsed < 1700) {
        raf = requestAnimationFrame(tick);
      } else {
        canvas.remove();
        confettiCleanupRef.current = null;
      }
    };
    raf = requestAnimationFrame(tick);
    confettiCleanupRef.current = () => {
      cancelAnimationFrame(raf);
      canvas.remove();
      confettiCleanupRef.current = null;
    };
  }, [stats.isNewPb, stats.discardReason, stats.mode, prefs.pbConfetti, prefs.theme, siteSettings.seasonal]);

  const langLabel = LANGUAGE_MAP[stats.language]?.name || stats.language;

  const handleCopyDaily = useCallback(async () => {
    if (stats.mode !== "daily") return;
    const dailyNum = getDailyNumber();
    const tl = stats.timeline;
    const blocks: string[] = [];
    for (let i = 0; i < 5; i++) {
      if (tl.length >= 2) {
        const start = Math.floor((i * tl.length) / 5);
        const end = Math.max(start + 1, Math.floor(((i + 1) * tl.length) / 5));
        const errs = tl.slice(start, end).reduce((sum, pt) => sum + (pt.errors || 0), 0);
        blocks.push(errs === 0 ? "🟩" : errs === 1 ? "🟨" : "🟥");
      } else {
        const threshold = 98 - i * 4;
        blocks.push(stats.accuracy >= threshold ? "🟩" : stats.accuracy >= threshold - 8 ? "🟨" : "🟥");
      }
    }
    const shareUrl =
      stats.resultId && !stats.isFlagged
        ? `https://typer.codes/r/${stats.resultId}`
        : "https://typer.codes";
    const text = [
      `typer.codes daily #${dailyNum} (${langLabel.toLowerCase()})`,
      `${Math.round(stats.wpm)} wpm | ${Math.round(stats.accuracy)}% acc | ${Math.round(stats.consistency)}% cons`,
      blocks.join(""),
      shareUrl,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }, [
    langLabel,
    stats.accuracy,
    stats.consistency,
    stats.isFlagged,
    stats.mode,
    stats.resultId,
    stats.timeline,
    stats.wpm,
  ]);

  // Quick keyboard shortcuts on results screen (ignore held repeat & finish keystroke)
  useEffect(() => {
    mountedAtRef.current = Date.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || Date.now() - mountedAtRef.current < 350) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        triggerTransition(onRepeat);
        return;
      }
      if (e.key === "Enter" && tag !== "button" && tag !== "a") {
        e.preventDefault();
        triggerTransition(onNext);
        return;
      }
      if (e.key.toLowerCase() === "c" && tag !== "button" && tag !== "a") {
        if (stats.mode === "daily") {
          e.preventDefault();
          void handleCopyDaily();
        } else if (stats.resultId && !stats.isFlagged) {
          e.preventDefault();
          void handleShareResult();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleCopyDaily, handleShareResult, onNext, onRepeat, stats.isFlagged, stats.mode, stats.resultId, triggerTransition]);

  const handleDownloadPng = () => {
    const theme = findThemeById(prefs.theme, partnerThemeDefs) ?? findThemeById("typer-dark")!;
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const hexToRgba = (hex: string, alpha: number) => {
      const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
      if (!m) return `rgba(226, 183, 20, ${alpha})`;
      const n = parseInt(m[1]!, 16);
      return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
    };

    const cardX = 48;
    const cardY = 48;
    const cardW = 1104;
    const cardH = 534;
    const cardR = 24;
    const headerH = 92;

    // Outer dark canvas backdrop
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, 1200, 630);

    // Subtle ambient corner glow behind card
    const bgGlow = ctx.createRadialGradient(260, 80, 20, 260, 80, 560);
    bgGlow.addColorStop(0, hexToRgba(theme.main, 0.08));
    bgGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, 1200, 630);

    // Main card clipped region for top glow banner
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, cardR);
    ctx.fillStyle = theme.bgAlt;
    ctx.fill();
    ctx.clip();

    // Header banner glow
    const bannerGlow = ctx.createRadialGradient(cardX + 180, cardY + headerH * 0.5, 10, cardX + 260, cardY + headerH * 0.5, 580);
    bannerGlow.addColorStop(0, hexToRgba(theme.main, 0.16));
    bannerGlow.addColorStop(0.55, hexToRgba(theme.main, 0.05));
    bannerGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bannerGlow;
    ctx.fillRect(cardX, cardY, cardW, headerH + 6);

    // Top 3px accent bar
    const topBar = ctx.createLinearGradient(cardX, 0, cardX + cardW, 0);
    topBar.addColorStop(0, hexToRgba(theme.main, 0.9));
    topBar.addColorStop(0.5, hexToRgba(theme.main, 0.45));
    topBar.addColorStop(1, hexToRgba(theme.main, 0.1));
    ctx.fillStyle = topBar;
    ctx.fillRect(cardX, cardY, cardW, 3);

    // Header bottom hairline
    ctx.fillStyle = hexToRgba(theme.subAlt, 0.85);
    ctx.fillRect(cardX, cardY + headerH, cardW, 1);
    ctx.restore();

    // Card outer hairline border
    ctx.strokeStyle = hexToRgba(theme.subAlt, 0.9);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, cardR);
    ctx.stroke();

    // Exact vector {t.c} brand mark matching BrandLogo.tsx
    const logoScale = 1.05;
    const logoW = 64 * logoScale;
    const logoH = 42 * logoScale;
    const logoX = cardX + 48;
    const logoY = cardY + (headerH - logoH) / 2 + 1;
    ctx.save();
    ctx.translate(logoX, logoY);
    ctx.scale(logoScale, logoScale);
    ctx.strokeStyle = theme.main;
    ctx.fillStyle = theme.main;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(2.5, 2.5, 59, 37, 10);
    ctx.stroke();
    // {
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(15.8, 9.2);
    ctx.lineTo(14.5, 9.2);
    ctx.quadraticCurveTo(12.2, 9.2, 12.2, 11.6);
    ctx.lineTo(12.2, 15.4);
    ctx.quadraticCurveTo(12.2, 17.5, 10.2, 17.8);
    ctx.quadraticCurveTo(12.2, 18.1, 12.2, 20.2);
    ctx.lineTo(12.2, 24.0);
    ctx.quadraticCurveTo(12.2, 26.4, 14.5, 26.4);
    ctx.lineTo(15.8, 26.4);
    ctx.stroke();
    // t
    ctx.lineWidth = 3.3;
    ctx.beginPath();
    ctx.moveTo(22.2, 10.4);
    ctx.lineTo(22.2, 22.4);
    ctx.quadraticCurveTo(22.2, 25.0, 24.8, 25.0);
    ctx.lineTo(25.8, 25.0);
    ctx.stroke();
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(19.0, 14.8);
    ctx.lineTo(25.6, 14.8);
    ctx.stroke();
    // .
    ctx.beginPath();
    ctx.arc(30.8, 23.6, 1.9, 0, Math.PI * 2);
    ctx.fill();
    // c
    ctx.lineWidth = 3.3;
    ctx.beginPath();
    ctx.arc(40.1, 19.7, 5.1, 0.71, -0.71, false);
    ctx.stroke();
    // }
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(48.2, 9.2);
    ctx.lineTo(49.5, 9.2);
    ctx.quadraticCurveTo(51.8, 9.2, 51.8, 11.6);
    ctx.lineTo(51.8, 15.4);
    ctx.quadraticCurveTo(51.8, 17.5, 53.8, 17.8);
    ctx.quadraticCurveTo(51.8, 18.1, 51.8, 20.2);
    ctx.lineTo(51.8, 24.0);
    ctx.quadraticCurveTo(51.8, 26.4, 49.5, 26.4);
    ctx.lineTo(48.2, 26.4);
    ctx.stroke();
    // Bottom keyboard row
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(10.4, 32.2);
    ctx.lineTo(14.0, 32.2);
    ctx.moveTo(19.0, 32.2);
    ctx.lineTo(29.4, 32.2);
    ctx.moveTo(34.6, 32.2);
    ctx.lineTo(45.0, 32.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(51.8, 32.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const monoFont = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

    // Wordmark vertically centered with logo
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.text;
    ctx.font = `600 30px ${monoFont}`;
    ctx.fillText("typer.codes", logoX + logoW + 18, cardY + headerH / 2 + 1);

    // Right-aligned status pills
    const pills: Array<{ label: string; filled: boolean }> = [];
    if (stats.isNewPb) pills.push({ label: "NEW PB", filled: true });
    if (stats.mode === "daily") pills.push({ label: "DAILY", filled: false });
    let pillRight = cardX + cardW - 48;
    ctx.font = `600 14px ${monoFont}`;
    for (let i = pills.length - 1; i >= 0; i--) {
      const p = pills[i]!;
      const pw = Math.ceil(ctx.measureText(p.label).width) + 28;
      const ph = 32;
      const px = pillRight - pw;
      const py = cardY + (headerH - ph) / 2;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 8);
      if (p.filled) {
        ctx.fillStyle = theme.main;
        ctx.fill();
        ctx.fillStyle = theme.bg;
      } else {
        ctx.fillStyle = theme.bg;
        ctx.fill();
        ctx.strokeStyle = hexToRgba(theme.main, 0.7);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = theme.main;
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.label, px + pw / 2, py + ph / 2 + 0.5);
      pillRight = px - 10;
    }

    // Mode metadata
    const contentX = cardX + 48;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = theme.sub;
    ctx.font = `400 20px ${monoFont}`;
    ctx.fillText(`${langLabel}   ${stats.mode} ${stats.subMode}`, contentX, cardY + headerH + 46);

    // Left hero figures: WPM + ACC
    ctx.fillStyle = theme.sub;
    ctx.font = `500 18px ${monoFont}`;
    ctx.fillText("WPM", contentX, cardY + headerH + 104);
    ctx.fillStyle = theme.main;
    ctx.font = `700 108px ${monoFont}`;
    ctx.fillText(`${Math.round(stats.wpm)}`, contentX - 2, cardY + headerH + 196);

    ctx.fillStyle = theme.sub;
    ctx.font = `500 18px ${monoFont}`;
    ctx.fillText("ACCURACY", contentX, cardY + headerH + 252);
    ctx.fillStyle = theme.text;
    ctx.font = `700 68px ${monoFont}`;
    ctx.fillText(`${Math.round(stats.accuracy)}%`, contentX - 1, cardY + headerH + 314);

    // Right column: Smooth WPM + Raw area chart
    const gx = 452;
    const gy = cardY + headerH + 78;
    const gw = cardX + cardW - 48 - gx;
    const gh = 224;
    const pts = chart.pts;

    // Subtle chart backdrop
    ctx.fillStyle = hexToRgba(theme.bg, 0.55);
    ctx.beginPath();
    ctx.roundRect(gx - 20, gy - 18, gw + 40, gh + 38, 14);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(theme.subAlt, 0.45);
    ctx.lineWidth = 1;
    ctx.stroke();

    // Horizontal guide lines
    for (let g = 0; g <= 3; g++) {
      const ly = gy + (gh / 3) * g;
      ctx.strokeStyle = hexToRgba(theme.subAlt, g === 3 ? 0.8 : 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, ly);
      ctx.lineTo(gx + gw, ly);
      ctx.stroke();
    }

    if (pts.length >= 2) {
      const toX = (i: number) => gx + (i / (pts.length - 1)) * gw;
      const toY = (v: number) => gy + gh - (Math.max(0, v) / Math.max(1, chart.maxVal)) * gh;

      // Dashed raw WPM curve
      ctx.save();
      ctx.strokeStyle = hexToRgba(theme.sub, 0.65);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.lineJoin = "round";
      ctx.beginPath();
      pts.forEach((p, i) => {
        const px = toX(i);
        const py = toY(p.raw);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();

      // Gradient area under net WPM curve
      const areaGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
      areaGrad.addColorStop(0, hexToRgba(theme.main, 0.28));
      areaGrad.addColorStop(1, hexToRgba(theme.main, 0.01));
      ctx.beginPath();
      pts.forEach((p, i) => {
        const px = toX(i);
        const py = toY(p.wpm);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.lineTo(toX(pts.length - 1), gy + gh);
      ctx.lineTo(toX(0), gy + gh);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Net WPM line
      ctx.strokeStyle = theme.main;
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      pts.forEach((p, i) => {
        const px = toX(i);
        const py = toY(p.wpm);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // Subtle error markers
      ctx.strokeStyle = theme.error || "#ca4754";
      ctx.lineWidth = 2.2;
      pts.forEach((p, i) => {
        if (p.errors > 0) {
          const ex = toX(i);
          const ey = toY(p.wpm);
          ctx.beginPath();
          ctx.moveTo(ex - 4, ey - 4);
          ctx.lineTo(ex + 4, ey + 4);
          ctx.moveTo(ex + 4, ey - 4);
          ctx.lineTo(ex - 4, ey + 4);
          ctx.stroke();
        }
      });
    }

    // Bottom stat tiles row
    const tiles = [
      { label: "RAW", val: `${Math.round(stats.rawWpm)}` },
      { label: "CPM", val: `${stats.cpm}` },
      { label: "CONS", val: `${Math.round(stats.consistency)}%` },
      { label: "TIME", val: `${stats.durationSec.toFixed(1)}s` },
    ];
    const tileGap = 14;
    const tileW = (gw + 40 - tileGap * (tiles.length - 1)) / tiles.length;
    const tileY = cardY + cardH - 110;
    const tileH = 74;
    tiles.forEach((t, i) => {
      const tx = gx - 20 + i * (tileW + tileGap);
      ctx.fillStyle = theme.bg;
      ctx.beginPath();
      ctx.roundRect(tx, tileY, tileW, tileH, 12);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(theme.subAlt, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = theme.sub;
      ctx.font = `500 13px ${monoFont}`;
      ctx.fillText(t.label, tx + 16, tileY + 26);
      ctx.fillStyle = theme.text;
      ctx.font = `600 24px ${monoFont}`;
      ctx.fillText(t.val, tx + 16, tileY + 56);
    });

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `typercodes-${stats.language}-${Math.round(stats.wpm)}wpm.png`;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  const activePoint = hoverIdx !== null ? chart.pts[hoverIdx] : null;
  const canReview = Boolean(stats.targetCode && stats.typedCode && stats.mode !== "zen");
  const unlockedAchievements = !stats.isFlagged ? (stats.unlockedAchievements ?? []) : [];
  const rankUp = !stats.isFlagged ? (stats.rankUp ?? null) : null;
  const streakMilestone = !stats.isFlagged ? (stats.streakMilestone ?? null) : null;
  const totalUnlocks =
    unlockedAchievements.length + (rankUp ? 1 : 0) + (streakMilestone ? 1 : 0);

  // Subtle milestone chime on PB or unlock when sound is enabled
  useEffect(() => {
    if (stats.isFlagged || stats.discardReason || stats.mode === "custom" || stats.mode === "zen") {
      return;
    }
    if (prefs.soundPack === "off" || (prefs.soundVolume ?? 0) <= 0) return;
    if (stats.isNewPb && chimeFiredRef.current !== "pb") {
      chimeFiredRef.current = "pb";
      playMilestoneChime("pb", prefs.soundVolume);
    } else if (totalUnlocks > 0 && chimeFiredRef.current === "none") {
      chimeFiredRef.current = "unlock";
      playMilestoneChime("unlock", prefs.soundVolume);
    }
  }, [
    prefs.soundPack,
    prefs.soundVolume,
    stats.discardReason,
    stats.isFlagged,
    stats.isNewPb,
    stats.mode,
    totalUnlocks,
  ]);

  // Focused celebratory burst when unlocking an achievement / rank-up without a new PB burst
  useEffect(() => {
    if (milestoneBurstFiredRef.current) return;
    if (totalUnlocks <= 0 || stats.isNewPb || stats.isFlagged || stats.discardReason) return;
    if (prefs.pbConfetti === false) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    milestoneBurstFiredRef.current = true;

    const theme = findThemeById(prefs.theme, partnerThemeDefs) ?? findThemeById("typer-dark")!;
    const canvas = document.createElement("canvas");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:80;";
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      return;
    }
    const palette = [theme.main, theme.text, theme.synFn];
    const originX = canvas.width * 0.5;
    const originY = Math.min(180, canvas.height * 0.24);
    const pieces = Array.from({ length: 28 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.65;
      const speed = 4 + Math.random() * 6.5;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        w: 4 + Math.random() * 4,
        h: 3 + Math.random() * 2.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.26,
        color: palette[Math.floor(Math.random() * palette.length)]!,
      };
    });
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fade = Math.max(0, 1 - elapsed / 1350);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2;
        p.rot += p.vrot;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (elapsed < 1350) raf = requestAnimationFrame(tick);
      else canvas.remove();
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.remove();
    };
  }, [totalUnlocks, stats.isNewPb, stats.isFlagged, stats.discardReason, prefs.pbConfetti, prefs.theme]);

  const unlockEyebrow =
    totalUnlocks > 1
      ? `${totalUnlocks} unlocked`
      : rankUp
      ? "rank up"
      : streakMilestone
      ? "streak milestone"
      : "achievement unlocked";

  const milestoneCards: Array<{
    key: string;
    icon: AchievementIconKind | TypingTierIconKind;
    title: string;
    subtitle: string;
    rarity?: AchievementRarity;
  }> = [
    ...(rankUp
      ? [
          {
            key: `rank-${rankUp.to}`,
            icon: rankUp.icon,
            title: `rank up: ${rankUp.to.toLowerCase()}`,
            subtitle: `promoted from ${rankUp.from.toLowerCase()}`,
          },
        ]
      : []),
    ...unlockedAchievements.map((ach) => ({
      key: `ach-${ach.id}`,
      icon: ach.icon,
      title: ach.title.toLowerCase(),
      subtitle: ach.description.toLowerCase(),
      rarity: ach.rarity,
    })),
    ...(streakMilestone
      ? [
          {
            key: `streak-${streakMilestone}`,
            icon: "flame" as const,
            title: `${streakMilestone}-day streak`,
            subtitle: "daily coding milestone reached",
          },
        ]
      : []),
  ];

  return (
    <div
      className={`w-full max-w-[1360px] mx-auto py-4 flex flex-col gap-8 tc-results-enter ${
        leaving ? "tc-stage-out" : ""
      }`}
    >
      {/* Smooth expanding unlock panel (expands with zero jump when /api/results resolves) */}
      <div
        className="tc-accordion-content"
        data-open={totalUnlocks > 0 ? "true" : "false"}
        aria-hidden={totalUnlocks === 0}
      >
        <div className="tc-accordion-inner">
          {totalUnlocks > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="relative overflow-hidden rounded-xl bg-[var(--bg-alt)] border-l-2 border-[var(--main)] px-4 py-3.5 flex flex-col gap-3"
            >
              <div
                aria-hidden="true"
                className="tc-unlock-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, color-mix(in srgb, var(--main) 14%, transparent), transparent)",
                }}
              />
              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="tc-unlock-icon inline-flex items-center justify-center text-[var(--main)]">
                    {renderMilestoneIcon(rankUp?.icon ?? unlockedAchievements[0]?.icon ?? "flame")}
                  </span>
                  <span className="text-[0.72rem] tracking-[0.04em] text-[var(--main)] font-medium">
                    {unlockEyebrow}
                  </span>
                </div>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1 text-[0.72rem] text-[var(--sub)] hover:text-[var(--main)] transition-colors"
                >
                  <span>view profile</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
              <div className="relative flex flex-wrap gap-2">
                {milestoneCards.map((card, idx) => (
                  <div
                    key={card.key}
                    style={{ animationDelay: `${idx * 75}ms` }}
                    className="tc-unlock-card flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[var(--bg)]/65 min-w-[200px] flex-1 sm:flex-initial"
                  >
                    <div
                      style={{ animationDelay: `${idx * 75 + 90}ms` }}
                      className="tc-unlock-icon w-7 h-7 rounded-md bg-[var(--main)]/14 text-[var(--main)] flex items-center justify-center shrink-0"
                    >
                      {renderMilestoneIcon(card.icon)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 leading-tight">
                        <span className="text-xs font-medium text-[var(--text)]">
                          {card.title}
                        </span>
                        {card.rarity && card.rarity !== "common" && (
                          <span className="text-[0.62rem] tracking-[0.04em] text-[var(--main)]/90">
                            {card.rarity}
                          </span>
                        )}
                      </div>
                      <div className="text-[0.7rem] text-[var(--sub)] leading-snug">
                        {card.subtitle}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top row: Hero WPM/ACC + Chart */}
      <div className="tc-stagger-1 grid grid-cols-1 md:grid-cols-[175px_1fr] gap-6 md:gap-10 items-center">
        <div className="flex flex-row md:flex-col gap-8 md:gap-4 justify-center md:justify-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[1.15rem] sm:text-[1.3rem] text-[var(--sub)] leading-none">
                {prefs.typingSpeedUnit}
              </span>
              {stats.isNewPb && !stats.discardReason && stats.mode !== "custom" && stats.mode !== "zen" && (
                <CustomTooltip heading="New personal best" detail="Fastest verified run in this mode and language.">
                  <span className="w-6 h-6 rounded-md bg-[var(--main)] text-[var(--bg-alt)] inline-flex items-center justify-center tc-tooltip-in">
                    <Crown size={14} strokeWidth={2.2} />
                  </span>
                </CustomTooltip>
              )}
            </div>
            <div className="text-[3.4rem] sm:text-[4.4rem] font-medium text-[var(--main)] leading-none tracking-tight tabular-nums">
              {formatSpeed(displayWpm, prefs.typingSpeedUnit, prefs.alwaysShowDecimal)}
            </div>
          </div>
          <div>
            <div className="text-[1.15rem] sm:text-[1.3rem] text-[var(--sub)] leading-none mb-1">acc</div>
            <div className="text-[3.4rem] sm:text-[4.4rem] font-medium text-[var(--main)] leading-none tracking-tight tabular-nums">
              {formatMetric(displayAcc, prefs.alwaysShowDecimal)}%
            </div>
          </div>
        </div>

        <div className="relative w-full h-[220px]">
          <svg
            viewBox={`0 0 ${chart.W} ${chart.H}`}
            className="w-full h-full overflow-visible"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <text
              x={10}
              y={chart.padT + chart.innerH / 2}
              transform={`rotate(-90, 10, ${chart.padT + chart.innerH / 2})`}
              textAnchor="middle"
              fill="var(--sub)"
              fontSize="9"
              opacity="0.7"
              fontFamily="var(--font-mono)"
            >
              Words per Minute
            </text>
            <text
              x={chart.W - 6}
              y={chart.padT + chart.innerH / 2}
              transform={`rotate(90, ${chart.W - 6}, ${chart.padT + chart.innerH / 2})`}
              textAnchor="middle"
              fill="var(--sub)"
              fontSize="9"
              opacity="0.7"
              fontFamily="var(--font-mono)"
            >
              Errors
            </text>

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

            {chart.pbY !== null && chart.prevPb !== null && (
              <g>
                <line
                  x1={chart.padL}
                  y1={chart.pbY}
                  x2={chart.W - chart.padR}
                  y2={chart.pbY}
                  stroke="var(--sub)"
                  strokeWidth="1.2"
                  strokeDasharray="5 5"
                  opacity="0.6"
                />
                <rect
                  x={chart.padL + chart.innerW / 2 - 44}
                  y={Math.max(chart.padT, chart.pbY - 9)}
                  width={88}
                  height={18}
                  rx={4}
                  fill="var(--bg-alt)"
                  stroke="var(--sub-alt)"
                  strokeWidth="1"
                />
                <text
                  x={chart.padL + chart.innerW / 2}
                  y={Math.max(chart.padT, chart.pbY - 9) + 12}
                  textAnchor="middle"
                  fill="var(--text)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {`PB: ${chart.prevPb.toFixed(1)}`}
                </text>
              </g>
            )}

            <path d={chart.areaPath} fill="var(--main)" opacity="0.08" />

            <path
              d={chart.rawLine}
              fill="none"
              stroke="var(--sub)"
              strokeWidth="2"
              strokeDasharray="4 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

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
              className="pointer-events-none absolute top-2 px-2.5 py-1.5 rounded bg-[var(--bg-alt)] border border-[var(--sub-alt)] text-[0.72rem] text-[var(--text)]"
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
      <div className="tc-stagger-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-6 pt-1 text-sm">
        <div>
          <div className="text-xs text-[var(--sub)] mb-1.5">test type</div>
          <div className="text-[var(--main)] text-[0.82rem] leading-snug">
            <div>
              {stats.mode} {stats.subMode}
            </div>
            <div>{langLabel}</div>
            {stats.sourceRepo && (
              <div className="text-[var(--sub)] truncate">{stats.sourceRepo}</div>
            )}
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1.5">raw</div>
          <div className="text-[1.9rem] sm:text-[2.1rem] text-[var(--main)] leading-none tabular-nums">
            {formatSpeed(stats.rawWpm, prefs.typingSpeedUnit, prefs.alwaysShowDecimal)}
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1.5">characters</div>
          <div className="text-[1.7rem] sm:text-[1.95rem] text-[var(--main)] leading-none tabular-nums" title="correct / incorrect / extra / missed">
            {stats.charsCorrect}/{stats.charsIncorrect}/{stats.charsExtra}/{stats.charsMissed}
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1.5">consistency</div>
          <div className="text-[1.9rem] sm:text-[2.1rem] text-[var(--main)] leading-none tabular-nums">
            {formatMetric(stats.consistency, prefs.alwaysShowDecimal)}%
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--sub)] mb-1.5">time</div>
          <div className="text-[1.9rem] sm:text-[2.1rem] text-[var(--main)] leading-none tabular-nums">
            {Math.round(stats.durationSec)}s
          </div>
          {typeof stats.todayTimeSec === "number" && (
            <div className="text-[0.68rem] text-[var(--sub)] mt-1 tabular-nums">
              {formatClockDuration(stats.todayTimeSec)} today
            </div>
          )}
        </div>

        <div>
          {stats.dailyRank ? (
            <>
              <div className="text-xs text-[var(--sub)] mb-1.5">daily leaderboard</div>
              <div className="text-[1.9rem] sm:text-[2.1rem] text-[var(--main)] leading-none tabular-nums">
                {formatOrdinalRank(stats.dailyRank)}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-[var(--sub)] mb-1.5">cpm</div>
              <div className="text-[1.9rem] sm:text-[2.1rem] text-[var(--main)] leading-none tabular-nums">
                {stats.cpm}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Clean Monkeytype-style bare-icon action row */}
      <div className="tc-stagger-3 flex flex-wrap items-center justify-center gap-3 sm:gap-8 pt-1">
        <CustomTooltip heading="next test" detail="Loads a fresh snippet (enter).">
          <button
            type="button"
            aria-label="Next test"
            onClick={() => triggerTransition(onNext)}
            className="p-3 rounded-lg text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg-alt)]/60 transition-colors cursor-pointer"
          >
            <ChevronRight size={20} strokeWidth={2.2} />
          </button>
        </CustomTooltip>
        <CustomTooltip heading="repeat test" detail="Restarts this exact snippet (shift + enter).">
          <button
            type="button"
            aria-label="Repeat test"
            onClick={() => triggerTransition(onRepeat)}
            className="p-3 rounded-lg text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg-alt)]/60 transition-colors cursor-pointer"
          >
            <RotateCw size={18} strokeWidth={2} />
          </button>
        </CustomTooltip>
        {(slowestSequences.length > 0 || weakKeysWithErrors.length > 0) && (
          <CustomTooltip heading="practice weak keys" detail="Drill your slowest transitions and missed symbols.">
            <button
              type="button"
              aria-label="Practice weak keys"
              onClick={() =>
                onDrillWeak(
                  slowestSequences.length > 0
                    ? slowestSequences.map((s) => s.sequence)
                    : weakKeysWithErrors.map((w) => w.symbol)
                )
              }
              className="p-3 rounded-lg text-[var(--sub)] hover:text-[var(--main)] hover:bg-[var(--bg-alt)]/60 transition-colors cursor-pointer"
            >
              <AlertTriangle size={18} strokeWidth={2} />
            </button>
          </CustomTooltip>
        )}
        {canReview && (
          <CustomTooltip heading="toggle mistake review" detail="Show every mistyped character inline.">
            <button
              type="button"
              aria-label="Toggle mistake review"
              aria-pressed={showReview}
              onClick={() => setShowReview((v) => !v)}
              className={`p-3 rounded-lg hover:bg-[var(--bg-alt)]/60 transition-colors cursor-pointer ${
                showReview ? "text-[var(--main)]" : "text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              <AlignJustify size={18} strokeWidth={2} />
            </button>
          </CustomTooltip>
        )}
        {stats.hasReplay && stats.resultId && !stats.isFlagged && (
          <CustomTooltip heading="watch replay" detail="Play back your keystrokes and race your ghost solo.">
            <button
              type="button"
              aria-label="Watch replay"
              onClick={() => setShowOwnReplay(true)}
              className="p-3 rounded-lg text-[var(--sub)] hover:text-[var(--text)] hover:bg-[var(--bg-alt)]/60 transition-colors cursor-pointer"
            >
              <Play size={18} strokeWidth={2} />
            </button>
          </CustomTooltip>
        )}
        <CustomTooltip disabled={shareOpen} heading="share & export" detail="Copy link, challenge a friend, or save a PNG card.">
          <button
            ref={shareBtnRef}
            type="button"
            aria-label="Share result"
            aria-expanded={shareOpen}
            aria-haspopup="menu"
            onClick={() => setShareOpen((v) => !v)}
            className={`p-3 rounded-lg hover:bg-[var(--bg-alt)]/60 transition-colors cursor-pointer ${
              shareOpen || copied || shareCopied
                ? "text-[var(--main)]"
                : "text-[var(--sub)] hover:text-[var(--text)]"
            }`}
          >
            {(copied || shareCopied) && !shareOpen ? (
              <Check size={18} strokeWidth={2.2} />
            ) : (
              <ImageIcon size={18} strokeWidth={2} />
            )}
          </button>
        </CustomTooltip>
      </div>

      {/* Syntax DNA: Minimalist expandable breakdown with smooth animation */}
      {prefs.showSyntaxDna !== false &&
        (slowestSequences.length > 0 || weakSymbols.length > 0) && (
          <div className="tc-stagger-2 rounded-xl bg-[var(--bg-alt)] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <button
                type="button"
                aria-expanded={dnaExpanded}
                onClick={() => setDnaExpanded((v) => !v)}
                className="flex-1 min-w-0 flex items-center gap-3 text-left text-xs cursor-pointer group"
              >
                <ChevronRight
                  size={14}
                  className={`shrink-0 transition-transform duration-200 ease-[var(--ease-out-expo)] ${
                    dnaExpanded
                      ? "rotate-90 text-[var(--main)]"
                      : "text-[var(--sub)] group-hover:text-[var(--text)]"
                  }`}
                />
                <span className="font-medium text-[var(--text)] group-hover:text-[var(--main)] transition-colors shrink-0">
                  syntax dna
                </span>
                <span
                  className={`hidden sm:flex items-center gap-2.5 text-xs text-[var(--sub)] truncate tabular-nums transition-opacity duration-150 ${
                    dnaExpanded ? "opacity-0 pointer-events-none" : "opacity-100"
                  }`}
                >
                  {(slowestSequences.length > 0
                    ? slowestSequences.slice(0, 3).map((entry) => ({
                        key: entry.sequence,
                        raw: entry.sequence,
                        accuracy: entry.accuracy,
                        latencyMs: entry.avgLatencyMs,
                      }))
                    : weakSymbols.slice(0, 3).map((entry) => ({
                        key: entry.symbol,
                        raw: entry.symbol,
                        accuracy: entry.accuracy,
                        latencyMs: entry.avgLatencyMs,
                      }))
                  ).map((item) => {
                    const accRounded = Math.round(item.accuracy);
                    const isErr = accRounded < 100;
                    return (
                      <span key={item.key} className="inline-flex items-center gap-1.5 shrink-0">
                        <code
                          className={`px-1.5 py-0.5 rounded bg-[var(--bg)] font-mono-code text-[0.74rem] leading-none ${
                            isErr ? "text-[var(--error)]" : "text-[var(--text)]"
                          }`}
                        >
                          {item.raw.split("").map((ch, ci) =>
                            ch === " " ? (
                              <span key={ci} className="opacity-40">
                                ·
                              </span>
                            ) : (
                              <span key={ci}>{ch}</span>
                            )
                          )}
                        </code>
                        <span className={isErr ? "text-[var(--error)]" : "text-[var(--sub)]"}>
                          {isErr ? `${accRounded}%` : `${item.latencyMs}ms`}
                        </span>
                      </span>
                    );
                  })}
                </span>
                <span
                  className={`sm:hidden text-[0.72rem] text-[var(--sub)] tabular-nums transition-opacity duration-150 ${
                    dnaExpanded ? "opacity-0 pointer-events-none" : "opacity-100"
                  }`}
                >
                  {slowestSequences.length || weakSymbols.length} tracked
                </span>
              </button>

              {(slowestSequences.length > 0 || weakKeysWithErrors.length > 0) && (
                <button
                  type="button"
                  onClick={() =>
                    onDrillWeak(
                      slowestSequences.length > 0
                        ? slowestSequences.map((s) => s.sequence)
                        : weakKeysWithErrors.map((w) => w.symbol)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg)] text-xs text-[var(--sub)] hover:text-[var(--main)] transition-colors cursor-pointer shrink-0"
                >
                  <Target size={12} />
                  <span>{slowestSequences.length > 0 ? "drill slowest" : "drill weak"}</span>
                </button>
              )}
            </div>

            <div
              className="tc-accordion-content"
              data-open={dnaExpanded ? "true" : "false"}
              aria-hidden={!dnaExpanded}
            >
              <div className="tc-accordion-inner">
                <div className="tc-dna-body px-4 pb-4 pt-3 border-t border-[var(--bg)] flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[0.72rem] text-[var(--sub)]">
                    {categoryStats.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                        {categoryStats.map((cat) => (
                          <span key={cat.label} className="inline-flex items-center gap-1.5">
                            <span>{cat.label}</span>
                            <span className="text-[var(--text)]">{cat.avgLatencyMs}ms</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span>slowest key transitions</span>
                    )}
                    <div className="flex items-center gap-3">
                      <span className="hidden sm:inline">click any token to drill</span>
                      <Link
                        href="/settings#hide"
                        tabIndex={dnaExpanded ? 0 : -1}
                        className="text-[var(--sub)] hover:text-[var(--text)] transition-colors"
                      >
                        hide
                      </Link>
                    </div>
                  </div>

                  {slowestSequences.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      {slowestSequences.map((entry, idx) => {
                        const isWeak = entry.errors > 0 || entry.accuracy < 92;
                        const displaySeq = entry.sequence.replace(/ /g, "·");
                        const accRounded = Math.round(entry.accuracy);
                        const barWidth = Math.max(
                          14,
                          Math.round((entry.avgLatencyMs / maxSequenceLatency) * 100)
                        );
                        return (
                          <CustomTooltip
                            key={entry.sequence}
                            heading={displaySeq}
                            detail={`${entry.avgLatencyMs}ms (${accRounded}% acc) — click to drill`}
                          >
                            <button
                              type="button"
                              tabIndex={dnaExpanded ? 0 : -1}
                              onClick={() => onDrillWeak([entry.sequence])}
                              className="w-full rounded-lg bg-[var(--bg)] px-3 py-2.5 flex flex-col gap-2 text-left cursor-pointer transition-colors duration-150 hover:ring-1 hover:ring-[var(--sub-alt)] tabular-nums group"
                            >
                              <div className="flex items-baseline justify-between gap-2 w-full">
                                <span
                                  className={`font-mono-code text-[0.92rem] font-medium leading-none transition-colors ${
                                    isWeak
                                      ? "text-[var(--error)]"
                                      : idx === 0
                                      ? "text-[var(--main)]"
                                      : "text-[var(--text)] group-hover:text-[var(--main)]"
                                  }`}
                                >
                                  {entry.sequence.split("").map((ch, ci) =>
                                    ch === " " ? (
                                      <span key={ci} className="opacity-40">
                                        ·
                                      </span>
                                    ) : (
                                      <span key={ci}>{ch}</span>
                                    )
                                  )}
                                </span>
                                <span className="flex items-baseline gap-1.5 text-[0.68rem] leading-none shrink-0">
                                  {accRounded < 100 && (
                                    <span className="text-[var(--error)]">{accRounded}%</span>
                                  )}
                                  <span
                                    className={
                                      idx === 0 && !isWeak
                                        ? "text-[var(--main)]"
                                        : "text-[var(--sub)]"
                                    }
                                  >
                                    {entry.avgLatencyMs}ms
                                  </span>
                                </span>
                              </div>
                              <div className="h-[2px] w-full rounded-full bg-[var(--bg-alt)] overflow-hidden">
                                <div
                                  className="tc-dna-bar-fill h-full rounded-full"
                                  style={{
                                    width: `${barWidth}%`,
                                    backgroundColor: isWeak
                                      ? "var(--error)"
                                      : idx === 0
                                      ? "var(--main)"
                                      : "var(--sub)",
                                    transitionDelay: dnaExpanded ? `${35 + idx * 20}ms` : "0ms",
                                  }}
                                />
                              </div>
                            </button>
                          </CustomTooltip>
                        );
                      })}
                    </div>
                  )}

                  {weakSymbols.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs tabular-nums">
                      <span className="text-[0.72rem] text-[var(--sub)] mr-1">symbols</span>
                      {weakSymbols.map((entry) => {
                        const isWeak = entry.errors > 0 || entry.accuracy < 92;
                        const accRounded = Math.round(entry.accuracy);
                        return (
                          <CustomTooltip
                            key={entry.symbol}
                            heading={entry.symbol}
                            detail={`${entry.avgLatencyMs}ms (${accRounded}% acc) — click to drill`}
                          >
                            <button
                              type="button"
                              tabIndex={dnaExpanded ? 0 : -1}
                              onClick={() => onDrillWeak([entry.symbol])}
                              className="inline-flex items-baseline gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg)] hover:ring-1 hover:ring-[var(--sub-alt)] transition-colors cursor-pointer"
                            >
                              <span
                                className={`font-mono-code font-medium ${
                                  isWeak ? "text-[var(--error)]" : "text-[var(--text)]"
                                }`}
                              >
                                {entry.symbol}
                              </span>
                              {accRounded < 100 && (
                                <span className="text-[0.68rem] text-[var(--error)]">
                                  {accRounded}%
                                </span>
                              )}
                              <span className="text-[0.68rem] text-[var(--sub)]">
                                {entry.avgLatencyMs}ms
                              </span>
                            </button>
                          </CustomTooltip>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      {/* Optional inline mistake review */}
      {showReview && canReview && stats.targetCode && stats.typedCode && (
        <div className="rounded-lg bg-[var(--bg-alt)] p-5 overflow-x-auto">
          <div className="text-xs text-[var(--sub)] mb-3">
            mistake review (typed length: {stats.typedCode.length} chars)
          </div>
          <pre className="font-mono-code text-[0.88rem] leading-relaxed whitespace-pre-wrap">
            {stats.targetCode
              .slice(0, Math.min(stats.targetCode.length, stats.typedCode.length))
              .split("")
              .map((ch, idx) => {
                const typedCh = stats.typedCode![idx];
                const ok = typedCh === ch;
                return (
                  <span
                    key={idx}
                    style={{
                      color: ok ? "var(--text)" : "var(--error)",
                      backgroundColor: !ok ? "var(--error-extra)" : undefined,
                      borderRadius: !ok ? "2px" : undefined,
                    }}
                  >
                    {ch === "\n" ? "\n" : ch}
                  </span>
                );
              })}
          </pre>
        </div>
      )}

      {stats.discardReason && !stats.isFlagged && (
        <div className="text-xs text-[var(--sub)] text-center">
          test not saved ({stats.discardReason}) — excluded from history and leaderboards.
        </div>
      )}
      {stats.isFlagged && (
        <div className="rounded-lg bg-[var(--error)]/14 border border-[var(--error)]/30 px-4 py-2.5 text-xs text-[var(--error)] text-center">
          flagged for review ({parseFlagReason(stats.flagReason).summary}) — excluded from public leaderboards.
        </div>
      )}
      {(stats.mode === "custom" || stats.mode === "zen") && !stats.isFlagged && (
        <div className="text-xs text-[var(--sub)] text-center">
          unranked mode — excluded from leaderboards, rank progression, and achievements.
        </div>
      )}
      {isGuest && (
        <div className="text-xs text-[var(--sub)] text-center">
          sign in to save your results, syntax dna history, xp levels, and leaderboard rankings.
        </div>
      )}

      {shareOpen &&
        sharePos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={shareMenuRef}
            role="menu"
            style={{ left: sharePos.left, bottom: sharePos.bottom, width: sharePos.width }}
            className="fixed z-40 rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.32)] flex flex-col gap-0.5 tc-modal-panel"
          >
            {stats.resultId && !stats.isFlagged && (
              <CustomTooltip
                className="flex w-full"
                heading="copy result link"
                detail="Copies a public URL with your score and live keystroke replay."
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleShareResult()}
                  className="w-full rounded-lg px-3 py-2 text-xs text-left flex items-center justify-between gap-2.5 text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {shareCopied ? (
                      <Check size={13} className="text-[var(--main)] shrink-0" />
                    ) : (
                      <Link2 size={13} className="text-[var(--sub)] shrink-0" />
                    )}
                    <span className={shareCopied ? "text-[var(--main)]" : ""}>
                      {shareCopied ? "link copied" : "copy link"}
                    </span>
                  </span>
                  {stats.mode !== "daily" && (
                    <span className="text-[0.68rem] text-[var(--sub)] shrink-0">c</span>
                  )}
                </button>
              </CustomTooltip>
            )}

            {stats.mode === "daily" && (
              <CustomTooltip
                className="flex w-full"
                heading="copy daily card"
                detail="Copies today's daily # score and accuracy grid for chat."
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleCopyDaily()}
                  className="w-full rounded-lg px-3 py-2 text-xs text-left flex items-center justify-between gap-2.5 text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {copied ? (
                      <Check size={13} className="text-[var(--main)] shrink-0" />
                    ) : (
                      <Copy size={13} className="text-[var(--sub)] shrink-0" />
                    )}
                    <span className={copied ? "text-[var(--main)]" : ""}>
                      {copied ? "daily copied" : "copy daily card"}
                    </span>
                  </span>
                  <span className="text-[0.68rem] text-[var(--sub)] shrink-0">c</span>
                </button>
              </CustomTooltip>
            )}

            {canChallenge && (
              <CustomTooltip
                className="flex w-full"
                heading="challenge a friend"
                detail="Creates a head-to-head invite link with this exact snippet."
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={challengeState === "creating"}
                  onClick={() => void handleChallengeFriend()}
                  className="w-full rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Swords
                    size={13}
                    className={`shrink-0 ${
                      challengeState === "copied" ? "text-[var(--main)]" : "text-[var(--sub)]"
                    }`}
                  />
                  <span className={challengeState === "copied" ? "text-[var(--main)]" : ""}>
                    {challengeState === "creating"
                      ? "creating..."
                      : challengeState === "copied"
                      ? "link copied"
                      : challengeState === "err"
                      ? "failed"
                      : "challenge a friend"}
                  </span>
                </button>
              </CustomTooltip>
            )}

            <CustomTooltip
              className="flex w-full"
              heading="save png card"
              detail="Downloads a 1200x630 PNG image card of this run."
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleDownloadPng();
                  setShareOpen(false);
                }}
                className="w-full rounded-lg px-3 py-2 text-xs text-left flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg)] hover:text-[var(--main)] transition-colors cursor-pointer"
              >
                <Download size={13} className="text-[var(--sub)] shrink-0" />
                <span>save image</span>
              </button>
            </CustomTooltip>
          </div>,
          document.body
        )}

      <div className="hidden sm:flex flex-wrap items-center justify-center gap-3 text-[0.7rem] text-[var(--sub)] select-none">
        <span>
          <span className="tc-kbd">enter</span> next
        </span>
        <span>
          <span className="tc-kbd">shift + enter</span> repeat
        </span>
        {stats.mode === "daily" ? (
          <span>
            <span className="tc-kbd">c</span> copy daily
          </span>
        ) : stats.resultId && !stats.isFlagged ? (
          <span>
            <span className="tc-kbd">c</span> copy link
          </span>
        ) : null}
      </div>

      <ReplayModal
        resultId={showOwnReplay && stats.resultId ? stats.resultId : null}
        onClose={() => setShowOwnReplay(false)}
      />
    </div>
  );
}
