"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";
import { safeJson } from "@/lib/http";

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "var(--sub-alt)" };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^a-zA-Z0-9]/.test(pw)) score += 1;
  const clamped = Math.max(1, Math.min(4, score));
  if (clamped === 1) return { score: 1, label: "weak", color: "var(--error)" };
  if (clamped === 2) return { score: 2, label: "fair", color: "var(--main)" };
  if (clamped === 3) return { score: 3, label: "good", color: "var(--main)" };
  return { score: 4, label: "strong", color: "#56f09f" };
}

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const pwStrength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Missing reset token. Request a new password reset link.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await safeJson<{ ok?: boolean; error?: string }>(res, {});
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!token && !done) {
    return (
      <div className="w-full max-w-[420px] mx-auto py-12">
        <div className="rounded-2xl bg-[var(--bg-alt)]/55 border border-[var(--sub-alt)]/60 p-6 sm:p-7 flex flex-col gap-4 tc-auth-step">
          <div className="flex items-center gap-2 text-sm text-[var(--error)]">
            <KeyRound size={16} />
            <h1 className="text-base font-medium">invalid reset link</h1>
          </div>
          <p className="text-xs text-[var(--sub)] leading-relaxed">
            This password reset link is missing a token or has expired. Request a new link to
            continue.
          </p>
          <Link href="/forgot-password" className="tc-btn-primary text-xs w-fit">
            request new link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[420px] mx-auto py-12">
      <div className="rounded-2xl bg-[var(--bg-alt)]/55 border border-[var(--sub-alt)]/60 p-6 sm:p-7 flex flex-col gap-5 tc-auth-step">
        <div className="flex items-center gap-2 text-sm text-[var(--text)]">
          <KeyRound size={16} className="text-[var(--main)]" />
          <h1 className="text-base font-medium">reset password</h1>
        </div>

        {done ? (
          <div className="rounded-xl bg-[var(--bg)] p-4 flex flex-col gap-2.5 text-xs tc-auth-step">
            <div className="flex items-center gap-2 text-[var(--main)] font-medium">
              <CheckCircle2 size={15} />
              <span>password updated</span>
            </div>
            <p className="text-[var(--sub)] leading-relaxed">
              Your password has been changed and all previous sessions were signed out. Redirecting
              to sign in...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  placeholder="new password (min 8 chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="tc-input bg-[var(--bg)] pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {password.length > 0 && (
                <div className="flex items-center gap-2 px-1">
                  <div className="flex-1 grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((seg) => (
                      <span
                        key={seg}
                        style={{
                          backgroundColor:
                            pwStrength.score >= seg ? pwStrength.color : "var(--sub-alt)",
                        }}
                        className="h-1 rounded-full transition-colors duration-200"
                      />
                    ))}
                  </div>
                  <span className="text-[0.66rem] text-[var(--sub)] w-10 text-right">
                    {pwStrength.label}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <input
                type={showPw ? "text" : "password"}
                placeholder="confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="tc-input bg-[var(--bg)]"
              />
              {confirmPassword.length > 0 && (
                <span
                  className={`text-[0.68rem] px-1 ${
                    passwordsMatch ? "text-[var(--main)]" : "text-[var(--error)]"
                  }`}
                >
                  {passwordsMatch ? "passwords match" : "passwords do not match"}
                </span>
              )}
            </div>

            {error && <p className="text-xs text-[var(--error)] tc-error-shake">{error}</p>}

            <button type="submit" disabled={loading} className="tc-btn-primary w-full mt-1">
              <span>{loading ? "updating..." : "set new password"}</span>
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--sub)] hover:text-[var(--text)] transition-colors w-fit"
        >
          <ArrowLeft size={13} />
          <span>back to sign in</span>
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={<div className="py-16 text-center text-xs text-[var(--sub)]">loading...</div>}
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
