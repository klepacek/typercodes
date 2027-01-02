"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff, Loader2, LogIn, Mail, ShieldCheck, UserPlus } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { BrandLogo } from "@/components/BrandLogo";
import { GithubIcon } from "@/components/GithubIcon";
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
      remove?: (widgetId: string) => void;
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

function GoogleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.73-2.46 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.14 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.02C.37 7.55 0 9.03 0 11.7s.37 4.15 1.02 5.45l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.86 1.02 6.25l4.01 3.14c.98-2.95 3.73-4.64 6.97-4.64Z"
      />
    </svg>
  );
}

export function LoginForm({
  githubOAuthEnabled,
  googleOAuthEnabled,
}: {
  githubOAuthEnabled: boolean;
  googleOAuthEnabled: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, siteSettings } = useApp();
  const nextUrl = safeNextPath(searchParams.get("next"));
  const oauthError = searchParams.get("error");
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);

  const initialTab = searchParams.get("tab") === "register" ? "register" : "login";
  const [authTab, setAuthTab] = useState<"login" | "register">(initialTab);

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
  const botIssuedAtRef = useRef<number>(0);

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
      if (!res.ok) return null;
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
        botIssuedAtRef.current = Date.now();
      }
      setTurnstileSiteKey(data.turnstileSiteKey || null);
      return data.token && data.noncePrefix
        ? {
            token: data.token,
            noncePrefix: data.noncePrefix,
            difficulty: data.difficulty || 16,
            turnstileSiteKey: data.turnstileSiteKey || null,
          }
        : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void loadBotChallenge();
  }, [loadBotChallenge]);

  // When Cloudflare Turnstile is active, silently solve the PoW challenge in the
  // background so the user only sees one human verification widget.
  useEffect(() => {
    if (!turnstileSiteKey || !botToken || !botNoncePrefix || botState !== "idle") return;
    let cancelled = false;
    setBotState("solving");
    void solvePow(botNoncePrefix, botDifficulty).then((solved) => {
      if (cancelled) return;
      setBotNonce(solved);
      setBotState("verified");
    });
    return () => {
      cancelled = true;
    };
  }, [turnstileSiteKey, botToken, botNoncePrefix, botDifficulty, botState]);

  useEffect(() => {
    if (!turnstileSiteKey) return;
    const renderWidget = () => {
      if (!turnstileRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current) {
        try {
          window.turnstile.remove?.(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
        turnstileWidgetIdRef.current = null;
      }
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
      return () => {
        if (turnstileWidgetIdRef.current && window.turnstile?.remove) {
          try {
            window.turnstile.remove(turnstileWidgetIdRef.current);
          } catch {
            // ignore
          }
          turnstileWidgetIdRef.current = null;
        }
      };
    }
    const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
    if (existing) {
      existing.addEventListener("load", renderWidget);
      return () => {
        existing.removeEventListener("load", renderWidget);
        if (turnstileWidgetIdRef.current && window.turnstile?.remove) {
          try {
            window.turnstile.remove(turnstileWidgetIdRef.current);
          } catch {
            // ignore
          }
          turnstileWidgetIdRef.current = null;
        }
      };
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = renderWidget;
    document.head.appendChild(script);
    return () => {
      if (turnstileWidgetIdRef.current && window.turnstile?.remove) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
      }
      turnstileWidgetIdRef.current = null;
    };
  }, [regStep, turnstileSiteKey, authTab]);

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

  const usernameTrimmed = regUsername.trim();
  const usernameStatus = useMemo(() => {
    if (!usernameTrimmed) return null;
    if (usernameTrimmed.length < 3) return { ok: false, text: "at least 3 characters" };
    if (usernameTrimmed.length > 20) return { ok: false, text: "max 20 characters" };
    if (!/^[a-zA-Z0-9_-]+$/.test(usernameTrimmed)) {
      return { ok: false, text: "letters, numbers, _ and - only" };
    }
    return { ok: true, text: "looks good" };
  }, [usernameTrimmed]);

  const pwStrength = useMemo(() => getPasswordStrength(regPassword), [regPassword]);
  const passwordsMatch =
    regPasswordConfirm.length > 0 && regPassword === regPasswordConfirm;

  const sendVerificationCode = async () => {
    setRegError(null);
    setRegNotice(null);
    if (regPassword !== regPasswordConfirm) {
      setRegError("Passwords do not match.");
      return;
    }

    let tokenToUse = botToken;
    let nonceToUse = botNonce;

    if (regStep === "details") {
      if (turnstileSiteKey) {
        if (!turnstileToken) {
          setRegError("Please complete the human verification check first.");
          return;
        }
        if (!tokenToUse || !botNoncePrefix) {
          const fresh = await loadBotChallenge();
          if (!fresh) {
            setRegError("Could not initialize verification check. Please try again.");
            return;
          }
          tokenToUse = fresh.token;
          await new Promise((r) => setTimeout(r, 2100));
          nonceToUse = await solvePow(fresh.noncePrefix, fresh.difficulty);
        } else {
          const elapsed = Date.now() - botIssuedAtRef.current;
          if (elapsed < 2100) {
            await new Promise((r) => setTimeout(r, 2100 - elapsed));
          }
          if (!nonceToUse) {
            nonceToUse = await solvePow(botNoncePrefix, botDifficulty);
          }
        }
      } else if (botState !== "verified" || !nonceToUse) {
        setRegError("Please complete the human verification check first.");
        return;
      }
    } else {
      // On resend, ensure we have a fresh unused PoW challenge token (preloaded on step change)
      if (!tokenToUse || !botNoncePrefix) {
        const fresh = await loadBotChallenge();
        if (!fresh) {
          setRegError("Could not refresh verification check. Please try again.");
          return;
        }
        tokenToUse = fresh.token;
        // Wait briefly to satisfy server minimum dwell time if freshly minted
        await new Promise((r) => setTimeout(r, 2100));
        nonceToUse = await solvePow(fresh.noncePrefix, fresh.difficulty);
      } else {
        const elapsed = Date.now() - botIssuedAtRef.current;
        if (elapsed < 2100) {
          await new Promise((r) => setTimeout(r, 2100 - elapsed));
        }
        if (!nonceToUse) {
          nonceToUse = await solvePow(botNoncePrefix, botDifficulty);
        }
      }
      if (turnstileSiteKey && !turnstileToken) {
        setRegError("Please complete the Cloudflare verification check below to resend.");
        return;
      }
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
          botToken: tokenToUse,
          botNonce: nonceToUse,
          honeypot,
          turnstileToken,
        }),
      });
      const data = await safeJson<{ ok?: boolean; error?: string; devMode?: boolean }>(res, {});
      if (!res.ok || !data.ok) {
        setRegError(data.error || "Could not send verification code.");
        void loadBotChallenge();
        return;
      }
      setRegStep("verify");
      setResendCooldown(45);
      // Preload a fresh unused challenge so "resend code" works reliably after cooldown
      void loadBotChallenge();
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

  const cardCls =
    "rounded-2xl bg-[var(--bg-alt)]/75 border border-[var(--sub-alt)]/60 p-6 sm:p-7 flex flex-col gap-3.5";

  return (
    <div className="w-full max-w-[440px] mx-auto py-8 sm:py-12 flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col items-center text-center gap-2">
        <BrandLogo width={42} height={27} />
        <h1 className="text-xl sm:text-2xl font-medium text-[var(--text)] tracking-[-0.02em]">
          welcome to typer.codes
        </h1>
        <p className="text-xs sm:text-[0.82rem] text-[var(--sub)] max-w-sm">
          save runs, track syntax dna, climb leaderboards, and race 1v1
        </p>
      </div>

      {/* Unified segmented tab switcher */}
      <div
        role="tablist"
        aria-label="Account access"
        className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 text-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={authTab === "login"}
          onClick={() => setAuthTab("login")}
          className={`py-2.5 rounded-lg font-medium transition-colors cursor-pointer ${
            authTab === "login"
              ? "bg-[var(--bg)] text-[var(--main)]"
              : "text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={authTab === "register"}
          onClick={() => setAuthTab("register")}
          className={`py-2.5 rounded-lg font-medium transition-colors cursor-pointer ${
            authTab === "register"
              ? "bg-[var(--bg)] text-[var(--main)]"
              : "text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          create account
        </button>
      </div>

      <div className="w-full">
        {/* Register card */}
        <form
          onSubmit={handleRegister}
          className={`${cardCls} ${authTab === "register" ? "flex tc-auth-step" : "hidden"}`}
        >
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)]">
              {regStep === "verify" ? (
                <Mail size={15} className="text-[var(--main)]" />
              ) : (
                <UserPlus size={15} className="text-[var(--main)]" />
              )}
              <span>{regStep === "verify" ? "verify email" : "create account"}</span>
            </div>
            <span className="text-[0.68rem] text-[var(--sub)] tabular-nums">
              {regStep === "verify" ? "step 2 of 2" : "step 1 of 2"}
            </span>
          </div>

          {!siteSettings.registrationOpen && (
            <div className="text-xs text-[var(--main)] bg-[var(--bg)] rounded-lg px-3 py-2">
              new registrations are currently closed by admin.
            </div>
          )}

          {regStep === "details" ? (
            <div key="reg-details" className="flex flex-col gap-2.5 tc-auth-step flex-1">
              <div className="grid grid-cols-2 gap-2.5">
                {githubOAuthEnabled ? (
                  <a
                    href="/api/auth/github"
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5"
                  >
                    <GithubIcon size={15} />
                    <span>github</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOauthNotice("GitHub sign in is not configured yet on the server.")}
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5 opacity-75 cursor-pointer"
                  >
                    <GithubIcon size={15} />
                    <span>github</span>
                  </button>
                )}
                {googleOAuthEnabled ? (
                  <a
                    href="/api/auth/google"
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5"
                  >
                    <GoogleIcon size={14} />
                    <span>google</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOauthNotice("Google sign in is not configured yet on the server.")}
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5 opacity-75 cursor-pointer"
                  >
                    <GoogleIcon size={14} />
                    <span>google</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 text-[0.68rem] text-[var(--sub)] my-0.5">
                <span className="flex-1 h-px bg-[var(--sub-alt)]" />
                <span>or</span>
                <span className="flex-1 h-px bg-[var(--sub-alt)]" />
              </div>

              {oauthNotice && (
                <p className="text-xs text-[var(--main)] bg-[var(--bg)] rounded-lg px-3 py-2">
                  {oauthNotice}
                </p>
              )}

              <div className="flex flex-col gap-1">
                <input
                  type="text"
                  placeholder="username"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  disabled={!siteSettings.registrationOpen}
                  required
                  autoComplete="username"
                  className="tc-input bg-[var(--bg)]"
                />
                {usernameStatus && (
                  <span
                    className={`text-[0.68rem] px-1 ${
                      usernameStatus.ok ? "text-[var(--sub)]" : "text-[var(--error)]"
                    }`}
                  >
                    {usernameStatus.text}
                  </span>
                )}
              </div>

              <input
                type="email"
                placeholder="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                disabled={!siteSettings.registrationOpen}
                required
                autoComplete="email"
                className="tc-input bg-[var(--bg)]"
              />

              <div className="flex flex-col gap-1.5">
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
                    className="tc-input bg-[var(--bg)] pr-10"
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
                {regPassword.length > 0 && (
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
                  type={showRegPw ? "text" : "password"}
                  placeholder="verify password"
                  value={regPasswordConfirm}
                  onChange={(e) => setRegPasswordConfirm(e.target.value)}
                  disabled={!siteSettings.registrationOpen}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="tc-input bg-[var(--bg)]"
                />
                {regPasswordConfirm.length > 0 && (
                  <span
                    className={`text-[0.68rem] px-1 ${
                      passwordsMatch ? "text-[var(--main)]" : "text-[var(--error)]"
                    }`}
                  >
                    {passwordsMatch ? "passwords match" : "passwords do not match"}
                  </span>
                )}
              </div>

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

              {/* Anti-bot human verification: show Turnstile alone when configured, otherwise custom PoW check */}
              {turnstileSiteKey ? (
                <div ref={turnstileRef} className="min-h-[65px]" />
              ) : (
                <button
                  type="button"
                  disabled={!siteSettings.registrationOpen || botState === "solving"}
                  onClick={() => void handleRunHumanCheck()}
                  className={`w-full rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs border transition-colors cursor-pointer mt-0.5 ${
                    botState === "verified"
                      ? "bg-[var(--bg)] border-[var(--main)]/60 text-[var(--text)]"
                      : "bg-[var(--bg)] border-[var(--sub-alt)]/70 text-[var(--sub)] hover:text-[var(--text)] hover:border-[var(--sub)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`w-5 h-5 rounded-[4px] flex items-center justify-center border transition-colors ${
                        botState === "verified"
                          ? "bg-[var(--main)] border-[var(--main)] text-[var(--bg)]"
                          : "bg-[var(--bg-alt)] border-[var(--sub-alt)]"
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
              )}
            </div>
          ) : (
            <div key="reg-verify" className="flex flex-col gap-3 tc-auth-step flex-1">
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
                className="tc-input bg-[var(--bg)] text-center font-mono-code text-xl tracking-[0.45em] tabular-nums py-3"
              />
              {turnstileSiteKey && <div ref={turnstileRef} className="min-h-[65px]" />}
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
            </div>
          )}

          {regError && (
            <p className="text-xs text-[var(--error)] tc-error-shake">{regError}</p>
          )}

          <button
            type="submit"
            disabled={
              regLoading ||
              !siteSettings.registrationOpen ||
              (regStep === "details" &&
                (turnstileSiteKey ? !turnstileToken : botState !== "verified")) ||
              (regStep === "verify" && regCode.length !== 6)
            }
            className="tc-btn-primary w-full mt-auto"
          >
            {regLoading ? (
              <Loader2 size={15} className="animate-spin" />
            ) : regStep === "verify" ? (
              <Mail size={15} />
            ) : (
              <UserPlus size={15} />
            )}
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

        {/* Login card */}
        <form
          onSubmit={handleLogin}
          className={`${cardCls} ${authTab === "login" ? "flex tc-auth-step" : "hidden"}`}
        >
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)] mb-0.5">
            {mfaToken ? (
              <ShieldCheck size={15} className="text-[var(--main)]" />
            ) : (
              <LogIn size={15} className="text-[var(--main)]" />
            )}
            <span>{mfaToken ? "two-factor auth" : "sign in"}</span>
          </div>

          {mfaToken ? (
            <div key="login-mfa" className="flex flex-col gap-3 tc-auth-step flex-1">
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
                className="tc-input bg-[var(--bg)] text-center font-mono-code text-base tracking-[0.2em] py-3"
              />
              <button
                type="button"
                onClick={() => {
                  setMfaToken(null);
                  setMfaCode("");
                  setLoginError(null);
                }}
                className="text-xs text-[var(--sub)] hover:text-[var(--text)] transition-colors cursor-pointer w-fit"
              >
                back to sign in
              </button>
              {loginError && (
                <p className="text-xs text-[var(--error)] tc-error-shake">{loginError}</p>
              )}
              <button
                type="submit"
                disabled={loginLoading || !mfaCode.trim()}
                className="tc-btn-primary w-full mt-auto"
              >
                {loginLoading ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <ShieldCheck size={15} />
                )}
                <span>{loginLoading ? "verifying..." : "verify & sign in"}</span>
              </button>
            </div>
          ) : (
            <div key="login-creds" className="flex flex-col gap-3 tc-auth-step flex-1">
              <div className="grid grid-cols-2 gap-2.5">
                {githubOAuthEnabled ? (
                  <a
                    href="/api/auth/github"
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5"
                  >
                    <GithubIcon size={15} />
                    <span>github</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOauthNotice("GitHub sign in is not configured yet on the server.")}
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5 opacity-75 cursor-pointer"
                  >
                    <GithubIcon size={15} />
                    <span>github</span>
                  </button>
                )}
                {googleOAuthEnabled ? (
                  <a
                    href="/api/auth/google"
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5"
                  >
                    <GoogleIcon size={14} />
                    <span>google</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOauthNotice("Google sign in is not configured yet on the server.")}
                    className="tc-btn-subtle bg-[var(--bg)] hover:bg-[var(--sub-alt)] w-full text-xs flex items-center justify-center gap-2 py-2.5 opacity-75 cursor-pointer"
                  >
                    <GoogleIcon size={14} />
                    <span>google</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 text-[0.68rem] text-[var(--sub)] my-0.5">
                <span className="flex-1 h-px bg-[var(--sub-alt)]" />
                <span>or</span>
                <span className="flex-1 h-px bg-[var(--sub-alt)]" />
              </div>

              {oauthNotice && (
                <p className="text-xs text-[var(--main)] bg-[var(--bg)] rounded-lg px-3 py-2">
                  {oauthNotice}
                </p>
              )}

              {oauthError && (
                <p className="text-xs text-[var(--main)] bg-[var(--bg)] rounded-lg px-3 py-2 tc-error-shake">
                  {oauthError === "github_unconfigured"
                    ? "GitHub sign in is currently unavailable. Please sign in with email and password."
                    : oauthError === "google_unconfigured"
                    ? "Google sign in is currently unavailable. Please sign in with email and password."
                    : oauthError === "google_failed"
                    ? "Google sign in could not be completed. Try again."
                    : oauthError === "account_banned"
                    ? "This account has been suspended."
                    : oauthError === "admin_oauth_disabled"
                    ? "Admin accounts must sign in with email and password."
                    : oauthError === "registration_closed"
                    ? "New registrations are currently closed by admin."
                    : "Sign in could not be completed. Try again."}
                </p>
              )}

              <input
                type="text"
                placeholder="email or username"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                required
                autoComplete="username"
                className="tc-input bg-[var(--bg)]"
              />
              <div className="relative">
                <input
                  type={showLoginPw ? "text" : "password"}
                  placeholder="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="tc-input bg-[var(--bg)] pr-10"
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

              {loginError && (
                <p className="text-xs text-[var(--error)] tc-error-shake">{loginError}</p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="tc-btn-primary w-full mt-auto"
              >
                {loginLoading ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <LogIn size={15} />
                )}
                <span>{loginLoading ? "signing in..." : "sign in"}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
