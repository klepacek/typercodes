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
          Admin sessions are capped at a shorter lifetime and changing your password revokes all
          other active sessions automatically.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">password recovery</h2>
        <p className="text-[var(--text)]/90">
          Password reset tokens are single-use, expire after 30 minutes, and are stored only as
          SHA-256 hashes. Recovery requests always return a generic confirmation message to
          prevent account enumeration, and completing a reset invalidates all existing sessions.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">admin protection &amp; rate limiting</h2>
        <p className="text-[var(--text)]/90">
          Privileged routes return 404 to unauthorized visitors, enforce optional username
          allowlisting, log failed access attempts to an immutable audit trail, and are guarded
          by persistent D1-backed sliding-window rate limits alongside login and registration
          throttles.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">headers, CSRF &amp; SSRF protection</h2>
        <p className="text-[var(--text)]/90">
          State-changing endpoints enforce strict Origin/Referer and Fetch Metadata CSRF checks.
          Responses include a Content Security Policy, HSTS on HTTPS, X-Frame-Options: DENY, and
          no-store caching on auth and admin paths. Custom GitHub imports strictly allow only
          HTTPS requests to <code className="text-[var(--main)]">github.com</code> and{" "}
          <code className="text-[var(--main)]">raw.githubusercontent.com</code>.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">reporting issues</h2>
        <p className="text-[var(--text)]/90">
          If you discover a security vulnerability, please report it responsibly via the
          repository&apos;s security advisory page on GitHub or email{" "}
          <a
            href="mailto:vojtechklep@gmail.com"
            className="text-[var(--main)] hover:underline"
          >
            vojtechklep@gmail.com
          </a>
          .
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
