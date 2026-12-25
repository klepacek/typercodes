import Link from "next/link";

export default function SecurityPage() {
  return (
    <div className="w-full max-w-[780px] mx-auto py-10 flex flex-col gap-7 text-sm leading-relaxed">
      <h1 className="text-2xl font-medium text-[var(--text)]">security</h1>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">authentication &amp; sessions</h2>
        <p className="text-[var(--text)]/90">
          Passwords are hashed using Web Crypto PBKDF2-SHA256 with unique random salts and
          compared in constant time. Session tokens are cryptographically random, stored as
          SHA-256 digests in Cloudflare D1, and delivered via HTTP-only, SameSite=Lax cookies.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">abuse &amp; SSRF protection</h2>
        <p className="text-[var(--text)]/90">
          State-changing endpoints enforce origin checks and sliding-window rate limits. Custom
          GitHub imports strictly allow only HTTPS requests to{" "}
          <code className="text-[var(--main)]">github.com</code> and{" "}
          <code className="text-[var(--main)]">raw.githubusercontent.com</code>. Score
          submissions are validated server-side before entering public leaderboards.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">reporting issues</h2>
        <p className="text-[var(--text)]/90">
          If you discover a security vulnerability, please report it responsibly via the
          repository&apos;s security advisory page on GitHub.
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
