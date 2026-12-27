"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import QRCode from "qrcode";
import { safeJson } from "@/lib/http";

export function AdminMfaCard() {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [recoveryRemaining, setRecoveryRemaining] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Enrollment state
  const [setupSecret, setSetupSecret] = useState("");
  const [setupQrDataUrl, setSetupQrDataUrl] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Recovery codes display (shown once after enable / regenerate)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Manage (disable / regenerate) state
  const [manageMode, setManageMode] = useState<null | "regenerate" | "disable">(null);
  const [managePassword, setManagePassword] = useState("");
  const [manageCode, setManageCode] = useState("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/mfa", { cache: "no-store" });
      if (!res.ok) return;
      const data = await safeJson<{ enabled?: boolean; recoveryRemaining?: number }>(res, {});
      setEnabled(Boolean(data.enabled));
      setRecoveryRemaining(Number(data.recoveryRemaining ?? 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleBegin = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "begin" }),
      });
      const data = await safeJson<{ secret?: string; otpauthUri?: string; error?: string }>(res, {});
      if (!res.ok || !data.secret || !data.otpauthUri) {
        setError(data.error || "Could not start 2FA setup.");
        return;
      }
      const qrUrl = await QRCode.toDataURL(data.otpauthUri, {
        width: 180,
        margin: 1,
        color: { dark: "#111214", light: "#ffffff" },
      });
      setSetupSecret(data.secret);
      setSetupQrDataUrl(qrUrl);
      setConfirmCode("");
      setRecoveryCodes(null);
    } catch {
      setError("Network error while starting 2FA setup.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm", code: confirmCode.trim() }),
      });
      const data = await safeJson<{ ok?: boolean; recoveryCodes?: string[]; error?: string }>(res, {});
      if (!res.ok || !data.ok) {
        setError(data.error || "Invalid verification code.");
        return;
      }
      setEnabled(true);
      setSetupSecret("");
      setSetupQrDataUrl("");
      setConfirmCode("");
      setRecoveryCodes(data.recoveryCodes ?? []);
      setRecoveryRemaining(data.recoveryCodes?.length ?? 0);
      setNotice("Two-factor authentication is now enabled. Save your recovery codes below.");
    } catch {
      setError("Network error while verifying code.");
    } finally {
      setBusy(false);
    }
  };

  const handleManageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manageMode) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res =
        manageMode === "disable"
          ? await fetch("/api/admin/mfa", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ password: managePassword, code: manageCode.trim() }),
            })
          : await fetch("/api/admin/mfa", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "regenerate_recovery",
                password: managePassword,
                code: manageCode.trim(),
              }),
            });
      const data = await safeJson<{ ok?: boolean; recoveryCodes?: string[]; error?: string }>(res, {});
      if (!res.ok || !data.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      if (manageMode === "disable") {
        setEnabled(false);
        setRecoveryCodes(null);
        setRecoveryRemaining(0);
        setNotice("Two-factor authentication has been disabled.");
      } else {
        setRecoveryCodes(data.recoveryCodes ?? []);
        setRecoveryRemaining(data.recoveryCodes?.length ?? 0);
        setNotice("New recovery codes generated. Previous codes no longer work.");
      }
      setManageMode(null);
      setManagePassword("");
      setManageCode("");
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (value: string, kind: "secret" | "codes") => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === "secret") {
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 1800);
      } else {
        setCopiedCodes(true);
        setTimeout(() => setCopiedCodes(false), 1800);
      }
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="pt-5 border-t border-[var(--bg)] flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm text-[var(--text)]">
            <ShieldCheck size={15} className={enabled ? "text-[var(--main)]" : "text-[var(--sub)]"} />
            <span>two-factor authentication (totp)</span>
          </div>
          <p className="text-xs text-[var(--sub)] mt-0.5">
            {loading
              ? "checking 2fa status..."
              : enabled
              ? `enabled · ${recoveryRemaining} recovery code${recoveryRemaining === 1 ? "" : "s"} remaining`
              : "protect your admin account with an authenticator app (1password, google/apple authenticator, authy)."}
          </p>
        </div>

        {!loading && !enabled && !setupSecret && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBegin()}
            className="tc-btn-primary text-xs py-2 px-4 shrink-0"
          >
            {busy ? "starting..." : "set up 2fa"}
          </button>
        )}

        {!loading && enabled && !manageMode && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setManageMode("regenerate");
                setError(null);
                setManagePassword("");
                setManageCode("");
              }}
              className="tc-btn-subtle bg-[var(--bg)] text-xs py-1.5 px-3"
            >
              <KeyRound size={13} />
              <span>new recovery codes</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setManageMode("disable");
                setError(null);
                setManagePassword("");
                setManageCode("");
              }}
              className="tc-btn-subtle bg-[var(--bg)] text-[var(--error)] text-xs py-1.5 px-3"
            >
              <ShieldOff size={13} />
              <span>disable</span>
            </button>
          </div>
        )}
      </div>

      {/* Setup step */}
      {!enabled && setupSecret && (
        <form onSubmit={handleConfirm} className="rounded-lg bg-[var(--bg)] p-4 flex flex-col sm:flex-row gap-5 items-start">
          {setupQrDataUrl && (
            <img
              src={setupQrDataUrl}
              alt="TOTP QR code"
              width={160}
              height={160}
              className="rounded-lg bg-white p-2 shrink-0"
            />
          )}
          <div className="flex-1 flex flex-col gap-3 w-full">
            <div className="text-xs text-[var(--sub)] leading-relaxed">
              Scan this QR code with your authenticator app, or enter the key manually:
            </div>
            <div className="flex items-center gap-2">
              <code className="font-mono-code text-xs bg-[var(--bg-alt)] text-[var(--text)] px-2.5 py-1.5 rounded break-all flex-1">
                {setupSecret}
              </code>
              <button
                type="button"
                onClick={() => void copyText(setupSecret, "secret")}
                className="tc-btn-subtle bg-[var(--bg-alt)] text-xs py-1.5 px-2.5 shrink-0"
              >
                {copiedSecret ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="6-digit code"
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                className="tc-input bg-[var(--bg-alt)] font-mono-code text-sm tracking-[0.25em] w-44"
              />
              <button
                type="submit"
                disabled={busy || confirmCode.length !== 6}
                className="tc-btn-primary text-xs py-2 px-4"
              >
                {busy ? "verifying..." : "verify & enable"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSetupSecret("");
                  setSetupQrDataUrl("");
                  setConfirmCode("");
                }}
                className="tc-btn-subtle bg-[var(--bg-alt)] text-xs py-2 px-3"
              >
                cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* One-time recovery codes */}
      {recoveryCodes && recoveryCodes.length > 0 && (
        <div className="rounded-lg bg-[var(--bg)] p-4 flex flex-col gap-3 border border-[var(--main)]/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[var(--main)] font-medium">
              save these single-use recovery codes somewhere safe (shown once)
            </div>
            <button
              type="button"
              onClick={() => void copyText(recoveryCodes.join("\n"), "codes")}
              className="tc-btn-subtle bg-[var(--bg-alt)] text-xs py-1 px-2.5"
            >
              {copiedCodes ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedCodes ? "copied" : "copy all"}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {recoveryCodes.map((c) => (
              <code
                key={c}
                className="font-mono-code text-xs bg-[var(--bg-alt)] text-[var(--text)] px-2.5 py-1.5 rounded text-center tracking-wider"
              >
                {c}
              </code>
            ))}
          </div>
        </div>
      )}

      {/* Disable / regenerate form */}
      {manageMode && (
        <form onSubmit={handleManageSubmit} className="rounded-lg bg-[var(--bg)] p-4 flex flex-col gap-3">
          <div className="text-xs text-[var(--text)]">
            {manageMode === "disable"
              ? "Confirm your password and a valid authenticator or recovery code to disable 2FA:"
              : "Confirm your password and a current 6-digit authenticator code to generate new recovery codes:"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              placeholder="current password"
              value={managePassword}
              onChange={(e) => setManagePassword(e.target.value)}
              required
              autoComplete="current-password"
              className="tc-input bg-[var(--bg-alt)] text-xs flex-1 min-w-[180px]"
            />
            <input
              type="text"
              placeholder={manageMode === "disable" ? "6-digit or recovery code" : "6-digit code"}
              value={manageCode}
              onChange={(e) => setManageCode(e.target.value)}
              required
              autoComplete="one-time-code"
              className="tc-input bg-[var(--bg-alt)] font-mono-code text-xs flex-1 min-w-[160px]"
            />
            <button type="submit" disabled={busy} className="tc-btn-primary text-xs py-2 px-4">
              {busy ? "working..." : manageMode === "disable" ? "disable 2fa" : "regenerate"}
            </button>
            <button
              type="button"
              onClick={() => {
                setManageMode(null);
                setManagePassword("");
                setManageCode("");
              }}
              className="tc-btn-subtle bg-[var(--bg-alt)] text-xs py-2 px-3"
            >
              cancel
            </button>
          </div>
        </form>
      )}

      {notice && <p className="text-xs text-[var(--main)]">{notice}</p>}
      {error && <p className="text-xs text-[var(--error)]">{error}</p>}
    </div>
  );
}
