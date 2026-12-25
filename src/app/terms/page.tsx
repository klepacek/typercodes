import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="w-full max-w-[780px] mx-auto py-10 flex flex-col gap-7 text-sm leading-relaxed">
      <h1 className="text-2xl font-medium text-[var(--text)]">terms of service</h1>
      <p className="text-[var(--sub)] text-xs">last updated: December 2026</p>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">using typer.codes</h2>
        <p className="text-[var(--text)]/90">
          typer.codes is provided as a typing practice and benchmarking tool for developers. Keep
          usernames, bios, and custom snippets respectful and lawful.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">leaderboards &amp; fair play</h2>
        <p className="text-[var(--text)]/90">
          Automated typing, pasted input, scripts, or modified network payloads are prohibited.
          Anomalous scores are automatically flagged and may be removed by administrators.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">open-source code snippets</h2>
        <p className="text-[var(--text)]/90">
          Procedural snippets are generated dynamically in memory. Live GitHub mode fetches
          public source files directly from their original repositories with attribution links.
          Each repository remains subject to its own open-source license.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">account termination</h2>
        <p className="text-[var(--text)]/90">
          You can delete your account anytime from your profile page. Accounts violating fair
          play or abuse rules may be suspended.
        </p>
      </section>

      <div className="pt-2">
        <Link href="/" className="tc-btn-subtle text-xs">
          back to typing test
        </Link>
      </div>
    </div>
  );
}
