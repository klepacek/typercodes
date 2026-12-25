"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GitBranch, LogIn, UserPlus } from "lucide-react";
import { useApp } from "@/components/AppContext";
import type { PublicUser } from "@/lib/types";
import { Suspense } from "react";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, siteSettings } = useApp();
  const nextUrl = searchParams.get("next") || "/";
  const oauthError = searchParams.get("error");

  // Register state
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regEmailConfirm, setRegEmailConfirm] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  const [regError, setRegError] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (regEmail.trim().toLowerCase() !== regEmailConfirm.trim().toLowerCase()) {
      setRegError("Emails do not match.");
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setRegError("Passwords do not match.");
      return;
    }
    setRegLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: regUsername,
          email: regEmail,
          password: regPassword,
        }),
      });
      const data = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setRegError(data.error || "Could not create account.");
        return;
      }
      setUser(data.user);
      router.push(nextUrl.startsWith("/") ? nextUrl : "/");
      router.refresh();
    } catch {
      setRegError("Network error while creating account.");
    } finally {
      setRegLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginIdentifier,
          password: loginPassword,
          rememberMe,
        }),
      });
      const data = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setLoginError(data.error || "Invalid credentials.");
        return;
      }
      setUser(data.user);
      router.push(nextUrl.startsWith("/") ? nextUrl : "/");
      router.refresh();
    } catch {
      setLoginError("Network error while signing in.");
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[780px] mx-auto py-8 grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-24 items-start">
      {/* Left column: Register */}
      <form onSubmit={handleRegister} className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm text-[var(--text)] mb-1">
          <UserPlus size={15} className="text-[var(--sub)]" />
          <span>register</span>
        </div>

        {!siteSettings.registrationOpen && (
          <div className="text-xs text-[var(--main)] bg-[var(--bg-alt)] rounded-lg px-3 py-2">
            new registrations are currently closed by admin.
          </div>
        )}

        <input
          type="text"
          placeholder="username"
          value={regUsername}
          onChange={(e) => setRegUsername(e.target.value)}
          disabled={!siteSettings.registrationOpen}
          required
          autoComplete="username"
          className="tc-input"
        />
        <input
          type="email"
          placeholder="email"
          value={regEmail}
          onChange={(e) => setRegEmail(e.target.value)}
          disabled={!siteSettings.registrationOpen}
          required
          autoComplete="email"
          className="tc-input"
        />
        <input
          type="email"
          placeholder="verify email"
          value={regEmailConfirm}
          onChange={(e) => setRegEmailConfirm(e.target.value)}
          disabled={!siteSettings.registrationOpen}
          required
          autoComplete="email"
          className="tc-input"
        />
        <input
          type="password"
          placeholder="password (min 8 chars)"
          value={regPassword}
          onChange={(e) => setRegPassword(e.target.value)}
          disabled={!siteSettings.registrationOpen}
          required
          minLength={8}
          autoComplete="new-password"
          className="tc-input"
        />
        <input
          type="password"
          placeholder="verify password"
          value={regPasswordConfirm}
          onChange={(e) => setRegPasswordConfirm(e.target.value)}
          disabled={!siteSettings.registrationOpen}
          required
          minLength={8}
          autoComplete="new-password"
          className="tc-input"
        />

        {regError && <p className="text-xs text-[var(--error)] pt-1">{regError}</p>}

        <button
          type="submit"
          disabled={regLoading || !siteSettings.registrationOpen}
          className="tc-btn-subtle w-full mt-1"
        >
          <UserPlus size={15} />
          <span>{regLoading ? "creating..." : "sign up"}</span>
        </button>
      </form>

      {/* Right column: Login */}
      <form onSubmit={handleLogin} className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm text-[var(--text)] mb-1">
          <LogIn size={15} className="text-[var(--sub)]" />
          <span>login</span>
        </div>

        <a
          href="/api/auth/github"
          className="tc-btn-subtle w-full text-xs flex items-center justify-center gap-2"
        >
          <GitBranch size={14} />
          <span>continue with github</span>
        </a>

        <div className="flex items-center gap-3 text-[0.7rem] text-[var(--sub)] my-0.5">
          <span className="flex-1 h-px bg-[var(--sub-alt)]" />
          <span>or</span>
          <span className="flex-1 h-px bg-[var(--sub-alt)]" />
        </div>

        {oauthError && (
          <p className="text-xs text-[var(--main)] bg-[var(--bg-alt)] rounded-lg px-3 py-2">
            {oauthError === "github_unconfigured"
              ? "GitHub OAuth is not configured yet. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in .env.local."
              : "GitHub sign-in could not be completed. Try again."}
          </p>
        )}

        <input
          type="text"
          placeholder="email or username"
          value={loginIdentifier}
          onChange={(e) => setLoginIdentifier(e.target.value)}
          required
          autoComplete="username"
          className="tc-input"
        />
        <input
          type="password"
          placeholder="password"
          value={loginPassword}
          onChange={(e) => setLoginPassword(e.target.value)}
          required
          autoComplete="current-password"
          className="tc-input"
        />

        <label className="flex items-center gap-2.5 text-xs text-[var(--text)] cursor-pointer select-none py-1">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="accent-[var(--main)] w-3.5 h-3.5 cursor-pointer"
          />
          <span>remember me</span>
        </label>

        {loginError && <p className="text-xs text-[var(--error)]">{loginError}</p>}

        <button type="submit" disabled={loginLoading} className="tc-btn-subtle w-full">
          <LogIn size={15} />
          <span>{loginLoading ? "signing in..." : "sign in"}</span>
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-[var(--sub)]">loading...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
