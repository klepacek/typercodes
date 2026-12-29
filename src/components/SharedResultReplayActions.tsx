"use client";

import { useState } from "react";
import Link from "next/link";
import { Play, Swords } from "lucide-react";
import { ReplayModal } from "./ReplayModal";
import { ReplayPlayer } from "./ReplayPlayer";
import type { ReplayFrame } from "@/lib/replay";
import type { LanguageId } from "@/lib/types";

export function SharedResultReplayActions({ resultId }: { resultId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tc-btn-subtle bg-[var(--bg)] text-xs px-4 py-2.5"
      >
        <Play size={13} />
        <span>watch replay</span>
      </button>
      <Link
        href={`/race/ghost/${encodeURIComponent(resultId)}`}
        className="tc-btn-subtle bg-[var(--bg)] text-xs px-4 py-2.5"
      >
        <Swords size={13} />
        <span>race this ghost</span>
      </Link>
      <ReplayModal resultId={open ? resultId : null} onClose={() => setOpen(false)} />
    </>
  );
}

export function SharedResultInlineReplay({
  resultId,
  targetCode,
  language,
  frames,
  finalWpm,
  finalAccuracy,
}: {
  resultId: string;
  targetCode: string;
  language: LanguageId;
  frames: ReplayFrame[];
  finalWpm: number;
  finalAccuracy: number;
}) {
  return (
    <section className="rounded-xl bg-[var(--bg-alt)] p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[var(--sub)]">replay preview</span>
        <Link
          href={`/race/ghost/${encodeURIComponent(resultId)}`}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--main)] hover:opacity-80 transition-opacity"
        >
          <Swords size={12} />
          <span>race this ghost</span>
        </Link>
      </div>
      <ReplayPlayer
        targetCode={targetCode}
        language={language}
        frames={frames}
        finalWpm={finalWpm}
        finalAccuracy={finalAccuracy}
        autoPlay={false}
        compact
        ghostHref={`/race/ghost/${encodeURIComponent(resultId)}`}
      />
    </section>
  );
}
