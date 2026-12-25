import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="w-full max-w-[780px] mx-auto py-10 flex flex-col gap-7 text-sm leading-relaxed">
      <h1 className="text-2xl font-medium text-[var(--text)]">privacy policy</h1>
      <p className="text-[var(--sub)] text-xs">last updated: December 2026</p>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">what we store</h2>
        <p className="text-[var(--text)]/90">
          If you practice as a guest, your preferences and local personal bests stay in your
          browser&apos;s local storage. If you create an account, we store your username, email
          address, PBKDF2-SHA256 hashed password, optional bio and GitHub handle, synced
          preferences, and completed test statistics (including Syntax DNA symbol metrics).
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">cookies</h2>
        <p className="text-[var(--text)]/90">
          We only set a single HTTP-only session cookie (<code className="text-[var(--main)]">tc_session</code>)
          when you sign in. We do not use third-party advertising trackers.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-base text-[var(--main)]">data location &amp; deletion</h2>
        <p className="text-[var(--text)]/90">
          Account and result data are stored in Cloudflare D1 (SQLite in Western Europe). You
          can permanently delete your account and active sessions directly from your{" "}
          <Link href="/profile" className="text-[var(--main)] underline underline-offset-2">
            profile page
          </Link>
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
