import type { Metadata } from "next";
import Link from "next/link";
import { GitBranch } from "lucide-react";
import { APP_VERSION, CHANGELOG_ENTRIES } from "@/lib/changelog";

export const metadata: Metadata = {
  title: "changelog",
  description: "Recent updates, fixes, and security improvements for typer.codes.",
};

export default function ChangelogPage() {
  return (
    <div className="w-full max-w-[780px] mx-auto py-10 flex flex-col gap-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <GitBranch size={20} className="text-[var(--main)]" />
          <h1 className="text-2xl font-medium text-[var(--text)]">changelog</h1>
        </div>
        <span className="text-xs text-[var(--sub)] tabular-nums">current: {APP_VERSION}</span>
      </div>

      <div className="flex flex-col gap-8">
        {CHANGELOG_ENTRIES.map((entry) => (
          <section
            key={entry.version}
            className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="text-base font-medium text-[var(--main)] tabular-nums">
                {entry.version}
              </h2>
              <span className="text-sm text-[var(--text)]">{entry.title}</span>
              <span className="text-xs text-[var(--sub)] sm:ml-auto">{entry.date}</span>
            </div>

            <ul className="flex flex-col gap-2.5 text-xs text-[var(--text)]/90 leading-relaxed">
              {entry.changes.map((c, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span
                    className={`shrink-0 px-1.5 py-0.5 rounded text-[0.62rem] font-medium uppercase tracking-wide leading-none mt-[2px] ${
                      c.kind === "feat"
                        ? "bg-[var(--main)]/15 text-[var(--main)]"
                        : c.kind === "security"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-[var(--bg)] text-[var(--sub)]"
                    }`}
                  >
                    {c.kind === "feat" ? "new" : c.kind === "security" ? "sec" : "fix"}
                  </span>
                  <span>
                    {c.label ? (
                      <>
                        <strong className="font-medium text-[var(--text)]">{c.label}</strong>
                        <span className="text-[var(--sub)]"> — </span>
                        <span className="text-[var(--text)]/85">{c.text}</span>
                      </>
                    ) : (
                      c.text
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div>
        <Link href="/" className="tc-btn-subtle text-xs">
          back to typing test
        </Link>
      </div>
    </div>
  );
}
