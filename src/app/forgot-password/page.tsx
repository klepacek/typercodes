"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Mail } from "lucide-react";
import { safeJson } from "@/lib/http";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await safeJson<{ ok?: boolean; message?: string; error?: string }>(res, {});
      if (!res.ok) {
        setError(data.error || "Could not process request.");
        return;
      }
      setSentMessage(
        data.message || "If an account exists for that email, a password reset link has been sent."
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] mx-auto py-12 flex flex-col gap-5">
      <div className="rounded-2xl bg-[var(--bg-alt)]/55 border border-[var(--sub-alt)]/60 p-6 sm:p-7 flex flex-col gap-4 tc-auth-step">
        <div className="flex items-center gap-2 text-sm text-[var(--text)]">
          <KeyRound size={16} className="text-[var(--main)]" />
          <h1 className="text-base font-medium">forgot password</h1>
        </div>

        {sentMessage ? (
          <div className="rounded-xl bg-[var(--bg)] p-4 flex flex-col gap-2.5 text-xs leading-relaxed tc-auth-step">
            <p className="text-[var(--text)]">{sentMessage}</p>
            <p className="text-[var(--sub)]">
              Reset links expire after 30 minutes. If you don&apos;t see an email, check your spam
              folder or ask an administrator for a one-time reset link.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <p className="text-xs text-[var(--sub)] leading-relaxed">
              Enter the email address linked to your account and we&apos;ll send you a one-time link
              to set a new password.
            </p>
            <input
              type="email"
              placeholder="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="tc-input bg-[var(--bg)]"
            />
            {error && <p className="text-xs text-[var(--error)] tc-error-shake">{error}</p>}
            <button type="submit" disabled={loading} className="tc-btn-primary w-full mt-1">
              <Mail size={14} />
              <span>{loading ? "sending..." : "send reset link"}</span>
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--sub)] hover:text-[var(--text)] transition-colors w-fit pt-1"
        >
          <ArrowLeft size={13} />
          <span>back to sign in</span>
        </Link>
      </div>
    </div>
  );
}
