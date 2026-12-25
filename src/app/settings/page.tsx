"use client";

import { RotateCcw, Settings } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { THEMES } from "@/lib/themes";
import { LANGUAGES } from "@/lib/languages";
import type { CaretStyle, HighlightMode, SoundPack } from "@/lib/types";

function ToggleRow({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
      <div>
        <div className="text-sm text-[var(--text)]">{label}</div>
        <div className="text-xs text-[var(--sub)] mt-0.5">{description}</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`px-3.5 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
            !value
              ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
              : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          off
        </button>
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`px-3.5 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
            value
              ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
              : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
          }`}
        >
          on
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { prefs, updatePrefs, resetPrefs, user } = useApp();

  return (
    <div className="w-full max-w-[920px] mx-auto py-8 flex flex-col gap-10">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Settings size={20} className="text-[var(--main)]" />
          <h1 className="text-xl font-medium text-[var(--text)]">settings</h1>
        </div>
        <div className="text-xs text-[var(--sub)]">
          {user ? "synced to your account" : "saved locally in this browser"}
        </div>
      </div>

      {/* Appearance / Theme Grid */}
      <section className="flex flex-col gap-4">
        <h2 className="text-sm text-[var(--main)]">theme</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {THEMES.map((theme) => {
            const active = prefs.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => updatePrefs({ theme: theme.id })}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs cursor-pointer transition-all ${
                  active ? "ring-2 ring-[var(--main)]" : "hover:opacity-90"
                }`}
                style={{ backgroundColor: theme.bgAlt, color: theme.text }}
              >
                <span className="truncate">{theme.name}</span>
                <span className="flex items-center gap-1 shrink-0">
                  <span style={{ backgroundColor: theme.main }} className="w-2.5 h-2.5 rounded-full" />
                  <span style={{ backgroundColor: theme.sub }} className="w-2.5 h-2.5 rounded-full" />
                  <span style={{ backgroundColor: theme.text }} className="w-2.5 h-2.5 rounded-full" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Code & Generator */}
      <section>
        <h2 className="text-sm text-[var(--main)] mb-2">code &amp; generator</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
          <div>
            <div className="text-sm text-[var(--text)]">default language</div>
            <div className="text-xs text-[var(--sub)] mt-0.5">
              language loaded when opening a fresh session
            </div>
          </div>
          <select
            value={prefs.language}
            onChange={(e) => updatePrefs({ language: e.target.value as typeof prefs.language })}
            style={{ width: "auto" }}
            className="tc-input min-w-[160px] text-xs py-2 px-3"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
          <div>
            <div className="text-sm text-[var(--text)]">syntax highlighting</div>
            <div className="text-xs text-[var(--sub)] mt-0.5">
              choose whether syntax colors appear as you type, upfront, or monochrome
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(["typed", "full", "mono"] as HighlightMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => updatePrefs({ highlightMode: m })}
                className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                  prefs.highlightMode === m
                    ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                    : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          label="auto indent on enter"
          description="automatically skip leading indentation spaces after pressing enter"
          value={prefs.autoIndent}
          onChange={(autoIndent) => updatePrefs({ autoIndent })}
        />
        <ToggleRow
          label="line numbers"
          description="show muted line numbers along the left gutter of the code canvas"
          value={prefs.lineNumbers}
          onChange={(lineNumbers) => updatePrefs({ lineNumbers })}
        />
        <ToggleRow
          label="whitespace indicators"
          description="render subtle dots for spaces and brighter newline glyphs"
          value={prefs.showWhitespaces}
          onChange={(showWhitespaces) => updatePrefs({ showWhitespaces })}
        />
        <ToggleRow
          label="comments in generated code"
          description="include realistic inline comments when synthesizing procedural snippets"
          value={prefs.includeComments}
          onChange={(includeComments) => updatePrefs({ includeComments })}
        />
        <ToggleRow
          label="type annotations"
          description="include structs, interfaces, records, and parameter types where supported"
          value={prefs.includeTypes}
          onChange={(includeTypes) => updatePrefs({ includeTypes })}
        />
        <ToggleRow
          label="symbol density boost"
          description="favor operators, brackets, ternaries, and bitwise syntax for harder drills"
          value={prefs.symbolBoost}
          onChange={(symbolBoost) => updatePrefs({ symbolBoost })}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
          <div>
            <div className="text-sm text-[var(--text)]">font size</div>
            <div className="text-xs text-[var(--sub)] mt-0.5">code canvas text size ({prefs.fontSize}px)</div>
          </div>
          <input
            type="range"
            min={16}
            max={38}
            value={prefs.fontSize}
            onChange={(e) => updatePrefs({ fontSize: Number(e.target.value) })}
            className="w-44 accent-[var(--main)]"
          />
        </div>
      </section>

      {/* Behavior & Caret */}
      <section>
        <h2 className="text-sm text-[var(--main)] mb-2">behavior &amp; caret</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
          <div>
            <div className="text-sm text-[var(--text)]">caret style</div>
            <div className="text-xs text-[var(--sub)] mt-0.5">visual cursor shape on the typing canvas</div>
          </div>
          <div className="flex items-center gap-2">
            {(["line", "block", "underline", "outline"] as CaretStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => updatePrefs({ caretStyle: s })}
                className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                  prefs.caretStyle === s
                    ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                    : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          label="smooth caret"
          description="glide the caret smoothly between characters"
          value={prefs.smoothCaret}
          onChange={(smoothCaret) => updatePrefs({ smoothCaret })}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
          <div>
            <div className="text-sm text-[var(--text)]">pace caret (ghost cursor)</div>
            <div className="text-xs text-[var(--sub)] mt-0.5">
              race a secondary muted caret at your personal best or a target WPM
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["off", "pb", "custom"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updatePrefs({ paceCaret: mode })}
                className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                  prefs.paceCaret === mode
                    ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                    : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {mode === "pb" ? "personal best" : mode}
              </button>
            ))}
          </div>
        </div>

        {prefs.paceCaret === "custom" && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
            <div>
              <div className="text-sm text-[var(--text)]">pace caret speed</div>
              <div className="text-xs text-[var(--sub)] mt-0.5">{prefs.paceCaretWpm} wpm</div>
            </div>
            <input
              type="range"
              min={30}
              max={180}
              value={prefs.paceCaretWpm}
              onChange={(e) => updatePrefs({ paceCaretWpm: Number(e.target.value) })}
              className="w-44 accent-[var(--main)]"
            />
          </div>
        )}

        <ToggleRow
          label="ide auto-close pairs"
          description="automatically complete matching (), {}, [], and quotes while typing"
          value={prefs.autoClosePairs}
          onChange={(autoClosePairs) => updatePrefs({ autoClosePairs })}
        />
        <ToggleRow
          label="stop on error"
          description="block cursor advancement until the expected character is typed correctly"
          value={prefs.stopOnError}
          onChange={(stopOnError) => updatePrefs({ stopOnError })}
        />
        <ToggleRow
          label="strict restart mode"
          description="instantly restart the run on any mistake for perfection drills"
          value={prefs.strictMode}
          onChange={(strictMode) => updatePrefs({ strictMode })}
        />
      </section>

      {/* Sound */}
      <section>
        <h2 className="text-sm text-[var(--main)] mb-2">sound</h2>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 -mx-3 rounded-lg hover:bg-[var(--bg-alt)]/55 transition-colors">
          <div>
            <div className="text-sm text-[var(--text)]">keystroke audio</div>
            <div className="text-xs text-[var(--sub)] mt-0.5">synthesized Web Audio clicks — zero audio file latency</div>
          </div>
          <div className="flex items-center gap-2">
            {(["off", "mechanical", "soft", "typewriter"] as SoundPack[]).map((pack) => (
              <button
                key={pack}
                type="button"
                onClick={() => updatePrefs({ soundPack: pack })}
                className={`px-3 py-1.5 rounded-md text-xs cursor-pointer ${
                  prefs.soundPack === pack
                    ? "bg-[var(--main)] text-[var(--bg-alt)] font-semibold"
                    : "bg-[var(--bg-alt)] text-[var(--sub)] hover:text-[var(--text)]"
                }`}
              >
                {pack}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Reset */}
      <div className="pt-2 flex justify-end">
        <button type="button" onClick={resetPrefs} className="tc-btn-subtle text-xs">
          <RotateCcw size={14} />
          <span>reset preferences to defaults</span>
        </button>
      </div>
    </div>
  );
}
