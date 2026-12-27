"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Swords } from "lucide-react";
import { LANGUAGES } from "@/lib/languages";
import { LanguageIcon } from "@/components/LanguageIcon";
import { useApp } from "@/components/AppContext";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { safeJson } from "@/lib/http";
import type { LanguageId } from "@/lib/types";

export default function RaceLobbyPage() {
  const router = useRouter();
  const { user, prefs } = useApp();
  const [language, setLanguage] = useState<LanguageId>(prefs.language);
  const [lines, setLines] = useState<number>(10);
  const [username, setUsername] = useState<string>(user?.username || "");
  const [joinCode, setJoinCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/race", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, lines, username: username || user?.username }),
      });
      const data = await safeJson<{
        room?: { code: string };
        playerId?: string;
        username?: string;
        error?: string;
      }>(res, {});
      if (!res.ok || !data.room) {
        setError(data.error || "Could not create room");
        return;
      }
      if (!user && data.playerId) {
        sessionStorage.setItem("tc:race_pid", data.playerId);
        sessionStorage.setItem("tc:race_pname", data.username || "host");
      }
      router.push(`/race/${data.room.code}`);
    } catch {
      setError("Network error while creating race room");
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length < 4) {
      setError("Enter a valid 6-character room code");
      return;
    }
    router.push(`/race/${clean}`);
  };

  return (
    <div className="w-full max-w-[780px] mx-auto py-12 flex flex-col gap-6">
      <div className="flex items-center gap-2.5">
        <Swords size={20} strokeWidth={1.75} className="text-[var(--main)]" />
        <h1 className="text-xl font-medium text-[var(--text)]">live code race</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={handleCreate} className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-4">
          <h2 className="text-sm font-medium text-[var(--main)]">create room</h2>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-[var(--sub)]">display name</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={user?.username || "your handle"}
              className="tc-input bg-[var(--bg)] text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">language</label>
              <CustomSelect
                ariaLabel="Race language"
                value={language}
                searchable
                searchPlaceholder="search language..."
                onChange={(val) => setLanguage(val as LanguageId)}
                options={LANGUAGES.map((l) => ({
                  value: l.id,
                  label: l.name,
                  hint: `.${l.short}`,
                  icon: <LanguageIcon language={l.id} size={13} />,
                }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-[var(--sub)]">length</label>
              <CustomSelect
                ariaLabel="Race length"
                value={String(lines)}
                onChange={(val) => setLines(Number(val))}
                options={[
                  { value: "6", label: "short (6 lines)" },
                  { value: "10", label: "medium (10 lines)" },
                  { value: "16", label: "long (16 lines)" },
                ]}
              />
            </div>
          </div>

          <button type="submit" disabled={creating} className="tc-btn-primary text-xs mt-1">
            {creating ? "creating..." : "create race room"}
          </button>
        </form>

        <form onSubmit={handleJoin} className="rounded-xl bg-[var(--bg-alt)] p-6 flex flex-col gap-4">
          <h2 className="text-sm font-medium text-[var(--text)]">join room</h2>
          <p className="text-xs text-[var(--sub)] leading-relaxed">
            Paste a 6-character invite code from another developer to race the exact same procedurally generated snippet in real time.
          </p>
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="e.g. A7K9P2"
            maxLength={6}
            className="tc-input bg-[var(--bg)] text-sm tracking-widest uppercase"
          />
          <button type="submit" className="tc-btn-subtle bg-[var(--bg)] text-xs mt-auto">
            join room
          </button>
        </form>
      </div>

      {error && <p className="text-xs text-[var(--error)] text-center">{error}</p>}
    </div>
  );
}
