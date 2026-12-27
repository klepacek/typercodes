"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff, GitBranch, Loader2, LogIn, Mail, ShieldCheck, UserPlus } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { CustomCheckbox } from "@/components/ui/CustomCheckbox";
import { safeJson } from "@/lib/http";
import type { PublicUser } from "@/lib/types";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          theme?: "dark" | "light" | "auto";
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

async function solvePow(noncePrefix: string, difficulty: number): Promise<string> {
  const targetPrefix = "0".repeat(Math.max(1, Math.floor(difficulty / 4)));
  const enc = new TextEncoder();
  let nonce = 0;
  while (nonce < 2_000_000) {
    const digest = await crypto.subtle.digest("SHA-256", enc.encode(`${noncePrefix}:${nonce}`));
    const bytes = new Uint8Array(digest);
    const hexStart =
      bytes[0]!.toString(16).padStart(2, "0") + bytes[1]!.toString(16).padStart(2, "0");
    if (hexStart.startsWith(targetPrefix)) {
      return String(nonce);
    }
    nonce += 1;
    if (nonce % 2000 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  return String(nonce);
}

function safeNextPath(raw: string | null): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  return raw;
}

export function LoginForm({ githubOAuthEnabled }: { githubOAuthEnabled: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, siteSettings } = useApp();
  const nextUrl = safeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("error");

  // Register state (2-step email verification code)
  const [regStep, setRegStep] = useState<"details" | "verify">("details");
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  const [regCode, setRegCode] = useState("");
  const [regNotice, setRegNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showRegPw, setShowRegPw] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  // Anti-bot challenge state
  const [botToken, setBotToken] = useState("");
  const [botNoncePrefix, setBotNoncePrefix] = useState("");
  const [botDifficulty, setBotDifficulty] = useState(16);
  const [botNonce, setBotNonce] = useState("");
  const [botState, setBotState] = useState<"idle" | "solving" | "verified">("idle");
  const [honeypot, setHoneypot] = useState("");
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  const loadBotChallenge = useCallback(async () => {
    setBotNonce("");
    setBotState("idle");
    setTurnstileToken("");
    if (turnstileWidgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // ignore
      }
    }
    try {
      const res = await fetch("/api/auth/register/challenge", { cache: "no-store" });
      if (!res.ok) return;
      const data = await safeJson<{
        token?: string;
        noncePrefix?: string;
        difficulty?: number;
        turnstileSiteKey?: string | null;
      }>(res, {});
      if (data.token && data.noncePrefix) {
        setBotToken(data.token);
        setBotNoncePrefix(data.noncePrefix);
        setBotDifficulty(data.difficulty || 16);
      }
      setTurnstileSiteKey(data.turnstileSiteKey || null);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadBotChallenge();
  }, [loadBotChallenge]);

  useEffect(() => {
    if (!turnstileSiteKey || regStep !== "details") return;
    const renderWidget = () => {
      if (!turnstileRef.current || !window.turnstile || turnstileWidgetIdRef.current) return;
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: turnstileSiteKey,
        action: "signup",
        theme: "dark",
        callback: (token) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(""),
        "error-callback": () => setTurnstileToken(""),
      });
    };
    if (window.turnstile) {
      renderWidget();
      return;
    }
    const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
    if (existing) {
      existing.addEventListener("load", renderWidget);
      return () => existing.removeEventListener("load", renderWidget);
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = renderWidget;
    document.head.appendChild(script);
    return () => {
      turnstileWidgetIdRef.current = null;
    };
  }, [regStep, turnstileSiteKey]);

  const handleRunHumanCheck = async () => {
    if (botState === "solving" || botState === "verified") return;
    if (!botNoncePrefix || !botToken) {
      await loadBotChallenge();
      return;
    }
    setBotState("solving");
    setRegError(null);
    const solved = await solvePow(botNoncePrefix, botDifficulty);
    setBotNonce(solved);
    setBotState("verified");
  };

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  const sendVerificationCode = async () => {
    setRegError(null);
    setRegNotice(null);
    if (regPassword !== regPasswordConfirm) {
      setRegError("Passwords do not match.");
      return;
    }
    if (regStep === "details" && (botState !== "verified" || !botNonce || (turnstileSiteKey && !turnstileToken))) {
      setRegError("Please complete the human verification check first.");
      return;
    }
    setRegLoading(true);
    try {
      const res = await fetch("/api/auth/register/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: regUsername,
          email: regEmail,
          password: regPassword,
          botToken,
          botNonce,
          honeypot,
          turnstileToken,
        }),
      });
      const data = await safeJson<{ ok?: boolean; error?: string; devMode?: boolean }>(res, {});
      if (!res.ok || !data.ok) {
        setRegError(data.error || "Could not send verification code.");
        if (regStep === "details") {
          void loadBotChallenge();
        }
        return;
      }
      setRegStep("verify");
      setResendCooldown(45);
      setRegNotice(
        data.devMode
          ? "Dev mode: verification code logged to server console."
          : `6-digit code sent to ${regEmail.trim().toLowerCase()}.`
      );
    } catch {
      setRegError("Network error while sending verification code.");
    } finally {
      setRegLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regStep === "details") {
      await sendVerificationCode();
      return;
    }

    setRegError(null);
    setRegLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: regUsername,
          email: regEmail,
          password: regPassword,
          code: regCode.trim(),
        }),
      });
      const data = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
      if (!res.ok || !data.user) {
        setRegError(data.error || "Could not verify code.");
        return;
      }
      setUser(data.user);
      router.push(nextUrl);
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
      if (mfaToken) {
        const res = await fetch("/api/auth/login/mfa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mfaToken, code: mfaCode.trim() }),
        });
        const data = await safeJson<{ user?: PublicUser; error?: string }>(res, {});
        if (!res.ok || !data.user) {
          setLoginError(data.error || "Invalid verification code.");
          return;
        }
        setUser(data.user);
        router.push(nextUrl);
        router.refresh();
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginIdentifier,
          password: loginPassword,
          rememberMe,
        }),
      });
      const data = await safeJson<{
        user?: PublicUser;
        mfaRequired?: boolean;
        mfaToken?: string;
        error?: string;
      }>(res, {});
      if (res.ok && data.mfaRequired && data.mfaToken) {
        setMfaToken(data.mfaToken);
        setMfaCode("");
        return;
      }
      if (!res.ok || !data.user) {
        setLoginError(data.error || "Invalid credentials.");
        return;
      }
      setUser(data.user);
      router.push(nextUrl);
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
          {regStep === "verify" ? (
            <Mail size={15} className="text-[var(--main)]" />
          ) : (
            <UserPlus size={15} className="text-[var(--sub)]" />
          )}
          <span>{regStep === "verify" ? "verify email" : "register"}</span>
        </div>

        {!siteSettings.registrationOpen && (
          <div className="text-xs text-[var(--main)] bg-[var(--bg-alt)] rounded-lg px-3 py-2">
            new registrations are currently closed by admin.
          </div>
        )}

        {regStep === "details" ? (
          <>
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
            <div className="relative">
              <input
                type={showRegPw ? "text" : "password"}
                placeholder="password (min 8 chars)"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                disabled={!siteSettings.registrationOpen}
                required
                minLength={8}
                autoComplete="new-password"
                className="tc-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowRegPw((v) => !v)}
                aria-label={showRegPw ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                {showRegPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <input
              type={showRegPw ? "text" : "password"}
              placeholder="verify password"
              value={regPasswordConfirm}
              onChange={(e) => setRegPasswordConfirm(e.target.value)}
              disabled={!siteSettings.registrationOpen}
              required
              minLength={8}
              autoComplete="new-password"
              className="tc-input"
            />

            {/* Silent honeypot field (humans never fill this) */}
            <input
              type="text"
              name="website_url_confirm"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              aria-hidden="true"
              autoComplete="off"
              className="absolute -left-[9999px] w-px h-px opacity-0 pointer-events-none"
            />

            {/* Anti-bot human verification */}
            <button
              type="button"
              disabled={!siteSettings.registrationOpen || botState === "solving"}
              onClick={() => void handleRunHumanCheck()}
              className={`w-full rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs border transition-colors cursor-pointer ${
                botState === "verified"
                  ? "bg-[var(--bg-alt)] border-[var(--main)]/60 text-[var(--text)]"
                  : "bg-[var(--bg-alt)] border-[var(--sub-alt)]/70 text-[var(--sub)] hover:text-[var(--text)] hover:border-[var(--sub)]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span
                  className={`w-5 h-5 rounded-[4px] flex items-center justify-center border transition-colors ${
                    botState === "verified"
                      ? "bg-[var(--main)] border-[var(--main)] text-[var(--bg)]"
                      : "bg-[var(--bg)] border-[var(--sub-alt)]"
                  }`}
                >
                  {botState === "solving" ? (
                    <Loader2 size={12} className="animate-spin text-[var(--main)]" />
                  ) : botState === "verified" ? (
                    <Check size={13} strokeWidth={2.8} />
                  ) : null}
                </span>
                <span>
                  {botState === "solving"
                    ? "verifying you're human..."
                    : botState === "verified"
                    ? "human verified"
                    : "verify you are human"}
                </span>
              </span>
              <ShieldCheck
                size={15}
                className={botState === "verified" ? "text-[var(--main)]" : "text-[var(--sub)]/70"}
              />
            </button>

            {turnstileSiteKey && <div ref={turnstileRef} className="min-h-[65px]" />}
          </>
        ) : (
          <>
            {regNotice && (
              <p className="text-xs text-[var(--sub)] leading-relaxed">{regNotice}</p>
            )}
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={regCode}
              onChange={(e) => setRegCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
              autoFocus
              className="tc-input text-center font-mono-code text-lg tracking-[0.4em] tabular-nums"
            />
            <div className="flex items-center justify-between text-xs pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setRegStep("details");
                  setRegError(null);
                  setRegNotice(null);
                  void loadBotChallenge();
                }}
                className="text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                edit details
              </button>
              <button
                type="button"
                disabled={resendCooldown > 0 || regLoading}
                onClick={() => void sendVerificationCode()}
                className="text-[var(--sub)] hover:text-[var(--main)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {resendCooldown > 0 ? `resend in ${resendCooldown}s` : "resend code"}
              </button>
            </div>
          </>
        )}

        {regError && <p className="text-xs text-[var(--error)] pt-1">{regError}</p>}

        <button
          type="submit"
          disabled={
            regLoading ||
            !siteSettings.registrationOpen ||
            (regStep === "details" &&
              (botState !== "verified" || (Boolean(turnstileSiteKey) && !turnstileToken))) ||
            (regStep === "verify" && regCode.length !== 6)
          }
          className="tc-btn-subtle w-full mt-1"
        >
          {regStep === "verify" ? <Mail size={15} /> : <UserPlus size={15} />}
          <span>
            {regLoading
              ? regStep === "verify"
                ? "verifying..."
                : "sending code..."
              : regStep === "verify"
              ? "verify & create account"
              : "send verification code"}
          </span>
        </button>
      </form>

      {/* Right column: Login */}
      <form onSubmit={handleLogin} className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm text-[var(--text)] mb-1">
          {mfaToken ? (
            <ShieldCheck size={15} className="text-[var(--main)]" />
          ) : (
            <LogIn size={15} className="text-[var(--sub)]" />
          )}
          <span>{mfaToken ? "two-factor auth" : "login"}</span>
        </div>

        {mfaToken ? (
          <>
            <p className="text-xs text-[var(--sub)] leading-relaxed">
              Enter the 6-digit code from your authenticator app, or a single-use recovery code.
            </p>
            <input
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              placeholder="000000 or XXXX-XXXX"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              required
              autoFocus
              className="tc-input text-center font-mono-code text-base tracking-[0.2em]"
            />
            <div className="flex items-center justify-between text-xs pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setMfaToken(null);
                  setMfaCode("");
                  setLoginError(null);
                }}
                className="text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                back to login
              </button>
            </div>
            {loginError && <p className="text-xs text-[var(--error)]">{loginError}</p>}
            <button type="submit" disabled={loginLoading || !mfaCode.trim()} className="tc-btn-subtle w-full">
              <ShieldCheck size={15} />
              <span>{loginLoading ? "verifying..." : "verify & sign in"}</span>
            </button>
          </>
        ) : (
          <>
            {githubOAuthEnabled && (
              <>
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
              </>
            )}

            {oauthError && (
              <p className="text-xs text-[var(--main)] bg-[var(--bg-alt)] rounded-lg px-3 py-2">
                {oauthError === "github_unconfigured"
                  ? "GitHub sign-in is currently unavailable. Please sign in with email and password."
                  : oauthError === "account_banned"
                  ? "This account has been suspended."
                  : oauthError === "admin_oauth_disabled"
                  ? "Admin accounts must sign in with email and password."
                  : oauthError === "registration_closed"
                  ? "New registrations are currently closed by admin."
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
            <div className="relative">
              <input
                type={showLoginPw ? "text" : "password"}
                placeholder="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="tc-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowLoginPw((v) => !v)}
                aria-label={showLoginPw ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                {showLoginPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-1 text-xs">
              <CustomCheckbox
                checked={rememberMe}
                onChange={setRememberMe}
                label="remember me"
              />
              <Link
                href="/forgot-password"
                className="text-[var(--sub)] hover:text-[var(--main)] transition-colors"
              >
                forgot password?
              </Link>
            </div>

            {loginError && <p className="text-xs text-[var(--error)]">{loginError}</p>}

            <button type="submit" disabled={loginLoading} className="tc-btn-subtle w-full">
              <LogIn size={15} />
              <span>{loginLoading ? "signing in..." : "sign in"}</span>
            </button>
          </>
        )}
      </form>
    </div>
  );
}
