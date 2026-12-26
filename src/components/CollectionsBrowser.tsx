"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Layers, Plus, Search, Trash2, X } from "lucide-react";
import { LANGUAGES, LANGUAGE_MAP } from "@/lib/languages";
import { safeJson } from "@/lib/http";
import { useApp } from "./AppContext";
import type { CollectionDTO } from "@/lib/featuredCollections";
import type { LanguageId } from "@/lib/types";

export function CollectionsBrowser() {
  const { user } = useApp();
  const router = useRouter();
  const [collections, setCollections] = useState<CollectionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState("all");
  const [q, setQ] = useState("");
  const [mine, setMine] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [newLang, setNewLang] = useState<LanguageId>("typescript");
  const [isPublic, setIsPublic] = useState(true);
  const [draftItems, setDraftItems] = useState<Array<{ title: string; code: string }>>([
    { title: "Snippet 1", code: "" },
  ]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (lang !== "all") params.set("lang", lang);
      if (q.trim()) params.set("q", q.trim());
      if (mine) params.set("mine", "1");
      const res = await fetch(`/api/collections?${params.toString()}`, { cache: "no-store" });
      const data = await safeJson<{ collections?: CollectionDTO[] }>(res, {});
      setCollections(data.collections ?? []);
    } finally {
      setLoading(false);
    }
  }, [lang, mine, q]);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch("/api/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          language: newLang,
          isPublic,
          items: draftItems,
        }),
      });
      const data = await safeJson<{ url?: string; error?: string }>(res, {});
      if (!res.ok || !data.url) {
        setErr(data.error || "Could not create collection.");
        return;
      }
      router.push(data.url);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-[1040px] mx-auto py-8 pb-16 flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-normal tracking-tight text-[var(--text)]">
            snippet collections
          </h1>
          <p className="text-xs text-[var(--sub)]">
            curated drill playlists and custom snippet packs you can share with friends.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user) {
              router.push("/login");
              return;
            }
            setCreateOpen((v) => !v);
            setErr(null);
          }}
          className="tc-btn-primary text-xs px-4 py-2"
        >
          {createOpen ? <X size={14} /> : <Plus size={14} />}
          <span>{createOpen ? "close builder" : "new collection"}</span>
        </button>
      </div>

      {/* Inline Collection Creator */}
      <div
        className="tc-accordion-content"
        data-open={createOpen ? "true" : "false"}
        aria-hidden={!createOpen}
      >
        <div className="tc-accordion-inner">
          <form
            onSubmit={handleCreate}
            className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 p-6 flex flex-col gap-4 text-xs mb-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-[var(--sub)]">collection title</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. TypeScript interview warmups"
                  className="tc-input bg-[var(--bg)] text-xs py-2"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[var(--sub)]">language</span>
                <select
                  value={newLang}
                  onChange={(e) => setNewLang(e.target.value as LanguageId)}
                  className="tc-input bg-[var(--bg)] text-xs py-2 cursor-pointer"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
              <label className="flex flex-col gap-1">
                <span className="text-[var(--sub)]">description (optional)</span>
                <input
                  type="text"
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="short overview of what these drills practice"
                  className="tc-input bg-[var(--bg)] text-xs py-2"
                />
              </label>
              <button
                type="button"
                onClick={() => setIsPublic((v) => !v)}
                className="tc-btn-subtle bg-[var(--bg)] text-xs py-2 px-3.5"
              >
                {isPublic ? "visibility: public" : "visibility: private"}
              </button>
            </div>

            <div className="flex flex-col gap-3 pt-2 border-t border-[var(--bg)]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--sub)]">snippets ({draftItems.length}/20)</span>
                {draftItems.length < 20 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftItems((prev) => [
                        ...prev,
                        { title: `Snippet ${prev.length + 1}`, code: "" },
                      ])
                    }
                    className="text-[var(--main)] hover:opacity-85 cursor-pointer"
                  >
                    + add snippet
                  </button>
                )}
              </div>

              {draftItems.map((item, idx) => (
                <div key={idx} className="rounded-lg bg-[var(--bg)] p-3 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={item.title}
                      onChange={(e) =>
                        setDraftItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                        )
                      }
                      placeholder={`Snippet ${idx + 1}`}
                      className="flex-1 bg-transparent text-[var(--text)] focus:outline-none text-xs"
                    />
                    {draftItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[var(--sub)] hover:text-[var(--error)] cursor-pointer"
                        aria-label="Remove snippet"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={4}
                    maxLength={3000}
                    required
                    value={item.code}
                    onChange={(e) =>
                      setDraftItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, code: e.target.value } : x))
                      )
                    }
                    placeholder="paste code snippet here..."
                    className="w-full bg-[var(--bg-alt)] rounded-md p-2.5 font-mono-code text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--main)]"
                  />
                </div>
              ))}
            </div>

            {err && <div className="text-[var(--error)]">{err}</div>}

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="tc-btn-primary text-xs px-5 py-2">
                {saving ? "publishing..." : "create collection"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sub)] pointer-events-none"
          />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="search collections..."
            className="tc-input text-xs py-2 pl-9"
          />
        </div>

        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          className="tc-input text-xs py-2 w-auto cursor-pointer"
        >
          <option value="all">all languages</option>
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>

        {user && (
          <button
            type="button"
            onClick={() => setMine((v) => !v)}
            className={mine ? "tc-mt-btn-active text-xs py-2" : "tc-mt-btn text-xs py-2"}
          >
            my packs
          </button>
        )}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[var(--sub)]">loading collections...</div>
      ) : collections.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-alt)]/60 py-14 text-center text-xs text-[var(--sub)]">
          no collections match this filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {collections.map((col) => (
            <Link
              key={col.id}
              href={`/collections/${encodeURIComponent(col.slug)}`}
              className="rounded-xl bg-[var(--bg-alt)] border border-[var(--sub-alt)]/50 hover:border-[var(--main)]/60 p-5 flex flex-col gap-3 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-medium text-[var(--text)] leading-snug">
                  {col.title}
                </div>
                {col.featured && (
                  <span className="shrink-0 px-2 py-0.5 rounded bg-[var(--main)] text-[var(--bg)] text-[0.65rem] font-medium">
                    featured
                  </span>
                )}
              </div>

              {col.description && (
                <p className="text-xs text-[var(--sub)] leading-relaxed line-clamp-2">
                  {col.description}
                </p>
              )}

              <div className="mt-auto pt-3 border-t border-[var(--bg)] flex items-center justify-between text-[0.7rem] text-[var(--sub)] tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
                  <Layers size={12} className="text-[var(--main)]" />
                  <span>{LANGUAGE_MAP[col.language]?.name || col.language}</span>
                </span>
                <span>
                  {col.itemCount} {col.itemCount === 1 ? "drill" : "drills"} · by {col.ownerUsername}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
