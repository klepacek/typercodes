"use client";

import { useState } from "react";
import Link from "next/link";
import { Play, Swords } from "lucide-react";
import { ReplayModal } from "./ReplayModal";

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
