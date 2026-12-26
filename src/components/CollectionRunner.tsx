"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, Copy, RotateCw, Trash2 } from "lucide-react";
import { LANGUAGE_MAP } from "@/lib/languages";
import { calcAccuracy, calcWpm } from "@/lib/scoring";
import { playKeySound } from "@/lib/sound";
import { safeJson } from "@/lib/http";
import { useApp } from "./AppContext";
import type { CollectionDTO } from "@/lib/featuredCollections";

const INPUT_SENTINEL = " ";

interface DrillScore {
  title: string;
  wpm: number;
  accuracy: number;
  durationSec: number;
}

export function CollectionRunner({ slug }: { slug: string }) {
  const router = useRouter();
  const { prefs } = useApp();
  const [collection, setCollection] = useState<CollectionDTO | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState<Record<number, DrillScore>>({});
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [drillDone, setDrillDone] = useState(false);
  const [playlistDone, setPlaylistDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typedRef = useRef("");
  const totalKeysRef = useRef(0);
  const totalErrRef = useRef(0);
  const playCountedRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/collections/${encodeURIComponent(slug)}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Collection not found");
      const data = await safeJson<{ collection?: CollectionDTO; isOwner?: boolean }>(res, {});
      if (!data.collection) throw new Error("Collection not found");
      setCollection(data.collection);
      setIsOwner(Boolean(data.isOwner));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load collection");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const items = collection?.items ?? [];
  const currentItem = items[index] ?? null;
  const code = currentItem?.code ?? "";

  const resetCurrent = useCallback(() => {
    setTyped("");
    typedRef.current = "";
    setStartedAt(null);
    setDrillDone(false);
    totalKeysRef.current = 0;
    totalErrRef.current = 0;
    if (inputRef.current) inputRef.current.value = INPUT_SENTINEL;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const jumpTo = (nextIdx: number) => {
    setIndex(nextIdx);
    setPlaylistDone(false);
    setTyped("");
    typedRef.current = "";
    setStartedAt(null);
    setDrillDone(false);
    totalKeysRef.current = 0;
    totalErrRef.current = 0;
    if (inputRef.current) inputRef.current.value = INPUT_SENTINEL;
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const applyChar = (ch: string) => {
    if (drillDone || playlistDone || !code) return;
    if (!startedAt) {
      setStartedAt(Date.now());
      if (!playCountedRef.current) {
        playCountedRef.current = true;
        void fetch(`/api/collections/${encodeURIComponent(slug)}/play`, { method: "POST" }).catch(
          () => undefined
        );
      }
    }
    const cur = typedRef.current;
    if (cur.length >= code.length) return;
    const expected = code[cur.length];
    const ok = ch === expected;
    totalKeysRef.current += 1;
    if (!ok) totalErrRef.current += 1;
    playKeySound(
      prefs.soundPack,
      ch === "\n" ? "enter" : ok ? "ok" : "err",
      prefs.soundVolume,
      prefs.soundOnError
    );

    let next = cur + ch;
    if (ch === "\n" && expected === "\n" && prefs.autoIndent) {
      let i = next.length;
      while (i < code.length && code[i] === " ") {
        next += " ";
        i++;
      }
    }
    typedRef.current = next;
    setTyped(next);

    if (next.length >= code.length) {
      const durationSec = Math.max(0.5, startedAt ? (Date.now() - startedAt) / 1000 : 1);
      let correct = 0;
      for (let i = 0; i < code.length; i++) {
        if (next[i] === code[i]) correct++;
      }
      const wpm = calcWpm(correct, durationSec);
      const accuracy = calcAccuracy(
        Math.max(0, totalKeysRef.current - totalErrRef.current),
        totalKeysRef.current || next.length
      );
      setScores((prev) => ({
        ...prev,
        [index]: { title: currentItem?.title || `Snippet ${index + 1}`, wpm, accuracy, durationSec },
      }));
      setDrillDone(true);
    }
  };

  const applyBackspace = () => {
    if (drillDone || playlistDone) return;
    const cur = typedRef.current;
    if (!cur) return;
    const next = cur.slice(0, -1);
    typedRef.current = next;
    setTyped(next);
  };

  const handleCopy = async () => {
    const url = `${window.location.origin}/collections/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDelete = async () => {
    const res = await fetch(`/api/collections/${encodeURIComponent(slug)}`, { method: "DELETE" });
    if (res.ok) router.push("/collections");
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--sub)]">loading collection...</div>;
  }
  if (error || !collection) {
    return (
      <div className="py-16 text-center flex flex-col items-center gap-4">
        <p className="text-sm text-[var(--error)]">{error || "Collection not found"}</p>
        <Link href="/collections" className="tc-btn-primary text-xs px-4 py-2">
          back to collections
        </Link>
      </div>
    );
  }

  const completedList = Object.values(scores);
  const avgWpm =
    completedList.length > 0
      ? Math.round(completedList.reduce((a, s) => a + s.wpm, 0) / completedList.length)
      : 0;
  const avgAcc =
    completedList.length > 0
      ? completedList.reduce((a, s) => a + s.accuracy, 0) / completedList.length
      : 0;

  return (
    <div className="w-full max-w-[960px] mx-auto py-8 pb-16 flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/collections"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--sub)] hover:text-[var(--text)] w-fit"
          >
            <ArrowLeft size={13} />
            <span>all collections</span>
          </Link>
          <h1 className="text-2xl font-normal text-[var(--text)]">{collection.title}</h1>
          {collection.description && (
            <p className="text-xs text-[var(--sub)] max-w-xl">{collection.description}</p>
          )}
          <div className="text-xs text-[var(--sub)]">
            {LANGUAGE_MAP[collection.language]?.name || collection.language} · {items.length}{" "}
            {items.length === 1 ? "drill" : "drills"} · by {collection.ownerUsername}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={handleCopy} className="tc-btn-subtle text-xs py-2 px-3">
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "copied" : "share"}</span>
          </button>
          {isOwner && !collection.featured && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              className="tc-btn-subtle text-xs py-2 px-3 text-[var(--error)]"
              title="Delete collection"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Playlist selector pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => {
          const done = Boolean(scores[i]);
          const active = !playlistDone && i === index;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => jumpTo(i)}
              className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                active
                  ? "bg-[var(--main)] text-[var(--bg)] font-medium"
                  : done
                  ? "bg-[var(--bg-alt)] text-[var(--text)] border border-[var(--main)]/40"
                  : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
              }`}
            >
              {i + 1}. {item.title}
            </button>
          );
        })}
      </div>

      {playlistDone ? (
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-5">
          <h2 className="text-lg font-medium text-[var(--text)]">collection complete</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-[var(--sub)]">avg wpm</div>
              <div className="text-3xl font-medium text-[var(--main)] tabular-nums">{avgWpm}</div>
            </div>
            <div>
              <div className="text-xs text-[var(--sub)]">avg accuracy</div>
              <div className="text-3xl font-medium text-[var(--text)] tabular-nums">
                {avgAcc.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--sub)]">drills done</div>
              <div className="text-3xl font-medium text-[var(--text)] tabular-nums">
                {completedList.length} / {items.length}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setScores({});
                jumpTo(0);
              }}
              className="tc-btn-primary text-xs px-5 py-2.5"
            >
              replay collection
            </button>
            <Link href="/collections" className="tc-btn-subtle text-xs px-4 py-2.5">
              browse more
            </Link>
          </div>
        </section>
      ) : drillDone && scores[index] ? (
        <section className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4">
          <div className="text-xs text-[var(--sub)]">
            drill {index + 1} / {items.length} complete · {currentItem?.title}
          </div>
          <div className="flex flex-wrap gap-8">
            <div>
              <div className="text-xs text-[var(--sub)]">wpm</div>
              <div className="text-3xl font-medium text-[var(--main)] tabular-nums">
                {Math.round(scores[index]!.wpm)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--sub)]">accuracy</div>
              <div className="text-3xl font-medium text-[var(--text)] tabular-nums">
                {scores[index]!.accuracy.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--sub)]">time</div>
              <div className="text-3xl font-medium text-[var(--text)] tabular-nums">
                {scores[index]!.durationSec.toFixed(1)}s
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            {index + 1 < items.length ? (
              <button
                type="button"
                onClick={() => jumpTo(index + 1)}
                className="tc-btn-primary text-xs px-5 py-2.5"
              >
                <span>next drill</span>
                <ChevronRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPlaylistDone(true)}
                className="tc-btn-primary text-xs px-5 py-2.5"
              >
                finish collection
              </button>
            )}
            <button type="button" onClick={resetCurrent} className="tc-btn-subtle text-xs px-4 py-2.5">
              retry drill
            </button>
          </div>
        </section>
      ) : (
        <div
          onClick={() => inputRef.current?.focus()}
          className="relative rounded-xl bg-[var(--bg-alt)]/70 border border-[var(--sub-alt)]/50 p-5 sm:p-7 cursor-text"
        >
          <div className="flex items-center justify-between text-xs text-[var(--sub)] mb-4">
            <span>
              {index + 1} / {items.length} · {currentItem?.title}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetCurrent();
              }}
              className="hover:text-[var(--text)] cursor-pointer"
              title="Restart drill"
            >
              <RotateCw size={13} />
            </button>
          </div>
          <textarea
            ref={inputRef}
            defaultValue={INPUT_SENTINEL}
            aria-label="Collection drill input"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            data-tc-typing-input="true"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.metaKey || e.ctrlKey || e.altKey) return;
              if (e.key === "Backspace") {
                e.preventDefault();
                applyBackspace();
              } else if (e.key === "Enter") {
                e.preventDefault();
                applyChar("\n");
              } else if (e.key === "Tab") {
                e.preventDefault();
                applyChar(" ");
                applyChar(" ");
              } else if (e.key.length === 1) {
                e.preventDefault();
                applyChar(e.key);
              }
            }}
            onChange={(e) => {
              const v = e.target.value;
              if (v.length < INPUT_SENTINEL.length) {
                applyBackspace();
              } else if (v.length > INPUT_SENTINEL.length) {
                const inserted = v.slice(INPUT_SENTINEL.length);
                for (const ch of inserted) applyChar(ch);
              }
              e.target.value = INPUT_SENTINEL;
            }}
            className="absolute opacity-0 w-px h-px top-0 left-0"
            style={{ fontSize: "16px" }}
          />
          <pre
            className={`font-mono-code text-[0.95rem] sm:text-[1.1rem] leading-[1.7] whitespace-pre-wrap break-words select-none transition-opacity ${
              !focused && !startedAt ? "opacity-75" : "opacity-100"
            }`}
          >
            {code.split("").map((ch, i) => {
              const isTyped = i < typed.length;
              const isCurrent = i === typed.length;
              const ok = isTyped && typed[i] === ch;
              const err = isTyped && typed[i] !== ch;
              return (
                <span
                  key={i}
                  className={isCurrent && focused ? "border-l-2 border-[var(--caret)]" : undefined}
                  style={{
                    color: err ? "var(--error)" : ok ? "var(--text)" : "var(--sub)",
                    backgroundColor: err && ch === " " ? "var(--error-extra)" : undefined,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </pre>
          {!focused && !startedAt && (
            <div className="mt-4 text-xs text-[var(--sub)]">click here and start typing</div>
          )}
        </div>
      )}
    </div>
  );
}
