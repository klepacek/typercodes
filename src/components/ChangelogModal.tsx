"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GitBranch, X } from "lucide-react";
import { useApp } from "./AppContext";
import { APP_VERSION, CHANGELOG_ENTRIES } from "@/lib/changelog";

export function ChangelogModal() {
  const { changelogOpen, setChangelogOpen } = useApp();
  const [rendered, setRendered] = useState(changelogOpen);
  const [closing, setClosing] = useState(false);

  if (changelogOpen && (!rendered || closing)) {
    setRendered(true);
    setClosing(false);
  }

  useEffect(() => {
    if (!changelogOpen && rendered) {
      setClosing(true);
      const id = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 120);
      return () => window.clearTimeout(id);
    }
  }, [changelogOpen, rendered]);

  if (!rendered) return null;

  const handleClose = () => setChangelogOpen(false);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/65 ${
        closing ? "tc-modal-backdrop-out" : "tc-modal-backdrop"
      }`}
      onMouseDown={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="typer.codes changelog"
        className={`w-full max-w-[720px] max-h-[80vh] flex flex-col rounded-2xl bg-[var(--bg)] border-[3px] border-[var(--bg-alt)] shadow-[0_24px_70px_rgba(0,0,0,0.55)] overflow-hidden ${
          closing ? "tc-modal-panel-out" : "tc-modal-panel"
        }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-7 py-5 border-b border-[var(--bg-alt)] shrink-0">
          <div className="flex items-center gap-2.5">
            <GitBranch size={18} className="text-[var(--main)]" />
            <h2 className="text-lg font-medium text-[var(--text)]">changelog</h2>
            <span className="text-xs text-[var(--sub)]">{APP_VERSION}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/changelog"
              onClick={handleClose}
              className="text-xs text-[var(--sub)] hover:text-[var(--main)] transition-colors"
            >
              open full page
            </Link>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close changelog"
              className="p-1 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-7 py-6 flex flex-col gap-7">
          {CHANGELOG_ENTRIES.map((entry) => (
            <article key={entry.version} className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="text-sm font-medium text-[var(--main)] tabular-nums">
                  {entry.version}
                </span>
                <span className="text-sm text-[var(--text)]">{entry.title}</span>
                <span className="text-[0.7rem] text-[var(--sub)] ml-auto">{entry.date}</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-xs text-[var(--text)]/88 leading-relaxed">
                {entry.changes.map((c, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="shrink-0 w-14 text-[0.68rem] text-[var(--sub)] pt-[1px]">
                      {c.kind}
                    </span>
                    <span>{c.text}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
