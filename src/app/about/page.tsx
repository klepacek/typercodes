import Link from "next/link";
import { LANGUAGES } from "@/lib/languages";

export default function AboutPage() {
  return (
    <div className="w-full max-w-[780px] mx-auto py-10 flex flex-col gap-10 text-sm leading-relaxed">
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-medium text-[var(--text)]">about typer.codes</h1>
        <p className="text-[var(--sub)]">
          typer.codes is a minimal, distraction-free typing platform built specifically for
          software developers. Rather than repeating static English word lists or a handful of
          recycled snippets, every session generates fresh, idiomatic code or pulls directly from
          real open-source repositories on GitHub.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-[var(--main)]">zero hardcoded snippets</h2>
        <p className="text-[var(--text)]/90">
          Our generator works in two modes. The procedural AST synthesizer composes random domain
          entities (caches, queues, routers, rate limiters, metrics, schedulers, auth tokens) and
          renders them through 14 language-specific emitters with real syntax, indentation, types,
          comments, and operators. Switch to <span className="text-[var(--main)]">github</span>{" "}
          mode to practice directly on live files fetched dynamically from curated public repos,
          or paste any public GitHub blob URL under{" "}
          <span className="text-[var(--main)]">custom</span>.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-[var(--main)]">syntax dna</h2>
        <p className="text-[var(--text)]/90">
          Speed on letters rarely limits how fast you code — symbols do. Every test measures your
          accuracy and keystroke latency on brackets, braces, semicolons, arrows, quotes, and
          operators. After a run, click <span className="text-[var(--main)]">drill weak symbols</span>{" "}
          to synthesize code biased specifically toward the characters that slowed you down.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-[var(--main)]">supported languages</h2>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => (
            <span
              key={l.id}
              className="px-2.5 py-1 rounded bg-[var(--bg-alt)] text-xs text-[var(--text)]"
            >
              {l.name}
            </span>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-[var(--main)]">scoring</h2>
        <div className="rounded-xl bg-[var(--bg-alt)] p-4 text-xs text-[var(--text)]/90 space-y-1.5">
          <div>
            <span className="text-[var(--main)]">wpm</span> = (correct characters / 5) / minutes
          </div>
          <div>
            <span className="text-[var(--main)]">raw wpm</span> = (total typed characters / 5) / minutes
          </div>
          <div>
            <span className="text-[var(--main)]">consistency</span> = normalized variance of your per-second raw speed
          </div>
          <div>
            <span className="text-[var(--main)]">anti-cheat</span> = scores above human thresholds or mismatched character math are flagged from leaderboards
          </div>
        </div>
      </section>

      <div className="pt-2">
        <Link href="/" className="tc-btn-primary text-xs">
          start typing
        </Link>
      </div>
    </div>
  );
}
