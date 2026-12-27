import type { ChangelogChange, ChangelogEntry, ChangelogKind } from "@/lib/changelog";

const REPO_URL = "https://github.com/klepacek/typercodes";
const DEFAULT_AUTHOR = "klepacek";

const SECTIONS: Array<{
  kind: ChangelogKind;
  heading: string;
  subtitle?: string;
  headingClass?: string;
}> = [
  { kind: "feat", heading: "Features", headingClass: "text-[var(--main)]" },
  { kind: "impr", heading: "Improvements", headingClass: "text-[var(--text)]" },
  { kind: "fix", heading: "Fixes", headingClass: "text-[var(--text)]" },
  { kind: "security", heading: "Security", headingClass: "text-emerald-400" },
  {
    kind: "nerd",
    heading: "Nerd stuff",
    subtitle:
      "These changes will not be visible to users, but are included for completeness and to credit contributors.",
    headingClass: "text-[var(--sub)]",
  },
];

function ChangeRow({ item }: { item: ChangelogChange }) {
  const author = item.author || DEFAULT_AUTHOR;
  const prefix = item.prefix || item.kind;
  return (
    <li className="flex items-start gap-2 leading-relaxed">
      <span className="text-[var(--sub)]/70 select-none shrink-0">-</span>
      <span className="min-w-0 break-words">
        <span className="font-mono-code text-[0.95em] text-[var(--text)]">{prefix}:</span>{" "}
        <span className="text-[var(--text)]/88">{item.text}</span>{" "}
        <a
          href={`https://github.com/${encodeURIComponent(author)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--sub)] hover:text-[var(--text)] transition-colors"
        >
          (@{author})
        </a>
        {item.commit && (
          <>
            {" "}
            <a
              href={`${REPO_URL}/commit/${encodeURIComponent(item.commit)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-code text-[0.9em] text-[var(--sub)] hover:text-[var(--main)] transition-colors"
            >
              ({item.commit})
            </a>
          </>
        )}
      </span>
    </li>
  );
}

export function ChangelogList({
  entries,
  compact = false,
}: {
  entries: ChangelogEntry[];
  compact?: boolean;
}) {
  return (
    <div className={compact ? "flex flex-col gap-9" : "flex flex-col gap-10"}>
      {entries.map((entry) => (
        <article
          key={entry.version}
          className={
            compact
              ? "flex flex-col gap-4 pb-8 border-b border-[var(--bg-alt)] last:border-b-0 last:pb-0"
              : "rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-5"
          }
        >
          <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2
              className={`font-medium text-[var(--main)] tabular-nums font-mono-code ${
                compact ? "text-base" : "text-lg"
              }`}
            >
              {entry.version}
            </h2>
            <span className={compact ? "text-sm text-[var(--text)]" : "text-base text-[var(--text)]"}>
              {entry.title}
            </span>
            <span className="text-xs text-[var(--sub)] sm:ml-auto tabular-nums">
              {entry.date}
            </span>
          </header>

          <div className="flex flex-col gap-4">
            {SECTIONS.map((sec) => {
              const items = entry.changes.filter((c) => c.kind === sec.kind);
              if (items.length === 0) return null;
              return (
                <section key={sec.kind} className="flex flex-col gap-1.5">
                  <h3 className={`text-xs font-medium tracking-wide ${sec.headingClass ?? "text-[var(--sub)]"}`}>
                    {sec.heading}
                  </h3>
                  {sec.subtitle && (
                    <p className="text-[0.7rem] text-[var(--sub)] leading-snug pb-0.5">
                      {sec.subtitle}
                    </p>
                  )}
                  <ul className="flex flex-col gap-1 text-xs font-mono-code/relaxed">
                    {items.map((item, idx) => (
                      <ChangeRow key={`${entry.version}-${sec.kind}-${idx}`} item={item} />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </article>
      ))}
    </div>
  );
}
