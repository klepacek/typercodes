"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, MailX, TriangleAlert } from "lucide-react";
import { safeJson } from "@/lib/http";

type State =
  | { kind: "loading" }
  | { kind: "ready"; username: string }
  | { kind: "already"; username: string }
  | { kind: "done"; username: string }
  | { kind: "error"; message: string };

export function StreakUnsubscribeClient() {
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") || "").trim();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setState({ kind: "error", message: "Missing unsubscribe token in this link." });
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/unsubscribe/streak?token=${encodeURIComponent(token)}`,
          { cache: "no-store" }
        );
        const data = await safeJson<{
          ok?: boolean;
          username?: string;
          alreadyDisabled?: boolean;
          error?: string;
        } | null>(res, null);
        if (cancelled) return;
        if (!res.ok || !data?.ok || !data.username) {
          setState({
            kind: "error",
            message: data?.error || "This unsubscribe link is invalid or has expired.",
          });
          return;
        }
        setState(
          data.alreadyDisabled
            ? { kind: "already", username: data.username }
            : { kind: "ready", username: data.username }
        );
      } catch {
        if (!cancelled) {
          setState({ kind: "error", message: "Unable to verify this link right now." });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleConfirm = async () => {
    if (!token || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/unsubscribe/streak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await safeJson<{
        ok?: boolean;
        username?: string;
        error?: string;
      } | null>(res, null);
      if (!res.ok || !data?.ok) {
        setState({
          kind: "error",
          message: data?.error || "Could not update your email preferences.",
        });
        return;
      }
      setState({
        kind: "done",
        username: data.username || (state.kind === "ready" ? state.username : "account"),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto py-16 px-4">
      <div className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/40 p-6 flex flex-col gap-5">
        <div className="flex items-center gap-2.5">
          {state.kind === "done" || state.kind === "already" ? (
            <Check size={18} className="text-[var(--main)] shrink-0" />
          ) : state.kind === "error" ? (
            <TriangleAlert size={18} className="text-[var(--error)] shrink-0" />
          ) : (
            <MailX size={18} className="text-[var(--sub)] shrink-0" />
          )}
          <h1 className="text-base font-medium text-[var(--text)]">
            {state.kind === "done"
              ? "Streak emails turned off"
              : state.kind === "already"
              ? "Already unsubscribed"
              : state.kind === "error"
              ? "Link unavailable"
              : "Streak reminder emails"}
          </h1>
        </div>

        {state.kind === "loading" && (
          <p className="text-sm text-[var(--sub)]">Checking your unsubscribe link...</p>
        )}

        {state.kind === "ready" && (
          <>
            <p className="text-sm text-[var(--sub)] leading-relaxed">
              Stop sending daily streak reminder emails to{" "}
              <span className="text-[var(--text)] font-medium">{state.username}</span>. You can
              turn them back on anytime in your profile settings.
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm()}
              className="h-9 px-4 rounded-lg bg-[var(--main)] text-[var(--bg)] text-sm font-medium cursor-pointer disabled:opacity-50 transition-opacity self-start"
            >
              {submitting ? "Updating..." : "Turn off streak emails"}
            </button>
          </>
        )}

        {state.kind === "already" && (
          <p className="text-sm text-[var(--sub)] leading-relaxed">
            Streak reminder emails are already turned off for{" "}
            <span className="text-[var(--text)] font-medium">{state.username}</span>.
          </p>
        )}

        {state.kind === "done" && (
          <p className="text-sm text-[var(--sub)] leading-relaxed">
            You will no longer receive streak reminder emails for{" "}
            <span className="text-[var(--text)] font-medium">{state.username}</span>. You can
            re-enable them anytime from your profile.
          </p>
        )}

        {state.kind === "error" && (
          <p className="text-sm text-[var(--error)] leading-relaxed">{state.message}</p>
        )}

        <div className="pt-3 border-t border-[var(--bg)] flex items-center gap-4 text-xs text-[var(--sub)]">
          <Link href="/" className="hover:text-[var(--text)] transition-colors">
            Back to typing
          </Link>
          <Link href="/profile" className="hover:text-[var(--text)] transition-colors">
            Profile settings
          </Link>
        </div>
      </div>
    </div>
  );
}
