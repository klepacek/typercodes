"use client";

import type { LanguageId } from "@/lib/types";

const BASE_BRACKETS = ["{", "}", "(", ")", "[", "]"];

const LANG_SYMBOLS: Partial<Record<LanguageId, string[]>> = {
  typescript: ["=>", "!=", "?.", ";", ":", "=", "<", ">", '"', "'", "`", "_", "/"],
  javascript: ["=>", "!=", "?.", ";", ":", "=", "<", ">", '"', "'", "`", "_", "/"],
  python: ["->", "!=", ":=", ":", "=", "_", '"', "'", "#", "/", "<", ">"],
  rust: ["->", "=>", "::", "!=", "&", ";", ":", "<", ">", '"', "_", "?"],
  go: [":=", "!=", "<-", "&", "*", ":", "=", '"', "_", "/"],
  html: ["</", "/>", "<", ">", "=", '"', "'", "-", "/", ":"],
  c: ["->", "!=", "<<", ">>", "&", "*", ";", ":", "=", '"', "_"],
  cpp: ["->", "::", "!=", "<<", ">>", "&", "*", ";", ":", "=", '"', "_"],
  php: ["->", "=>", "$", "!=", ";", ":", "=", '"', "'", "_"],
  css: [":", ";", "#", ".", "-", "%", "/", '"'],
  json: ['"', ":", ",", "/", "-"],
  bash: ["$", "|", "&&", "!=", "-", "/", '"', "'", "_"],
  cli: ["$", "|", "&&", "!=", "-", "/", '"', "'", "_"],
  sql: ["!=", "<=", ">=", "*", ";", "'", "_", ","],
  r: ["<-", "%>%", "|>", "::", "$", "=", '"', "#", "_"],
  julia: ["->", "=>", "::", "!=", "&&", "||", "=", '"', "_"],
  ocaml: ["->", "|>", "::", ";;", "<>", "(*", "*)", "="],
  fsharp: ["|>", "->", "<-", "::", "<>", "=", '"', "_"],
  clojure: ["->", "->>", ":", "#", "@", "'", '"', "-"],
  perl: ["->", "=>", "$", "@", "%", "=~", ";", "_"],
  groovy: ["->", "?.", "==", "!=", ":", "$", '"', "'"],
  solidity: ["=>", "==", "!=", ";", ":", "<", ">", "_"],
  dockerfile: ["=", ":", "/", "-", "$", "&&", "\\", '"'],
  terraform: ["=", "{", "}", ":", ".", '"', "$", "_"],
  toml: ["=", ".", '"', "'", "#", "-", "_", ","],
  powershell: ["$", "-", "|", "@", ":", "=", '"', "'"],
};

const DEFAULT_SYMBOLS = ["=>", "->", "!=", ";", ":", "=", "<", ">", '"', "'", "_", "/"];

export function getSymbolsForLanguage(language: LanguageId): string[] {
  const extras = LANG_SYMBOLS[language] ?? DEFAULT_SYMBOLS;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const sym of [...BASE_BRACKETS, ...extras]) {
    if (!seen.has(sym)) {
      seen.add(sym);
      out.push(sym);
    }
  }
  return out;
}

export function MobileSymbolBar({
  language,
  nextExpected = "",
  disabled = false,
  onInsert,
  extraAction,
}: {
  language: LanguageId;
  nextExpected?: string;
  disabled?: boolean;
  onInsert: (sym: string) => void;
  extraAction?: { label: string; onClick: () => void };
}) {
  const symbols = getSymbolsForLanguage(language);

  // Highlight exact 2-char match (e.g. "=>" or "</") ahead of 1-char prefix (e.g. "=" or "<")
  const exactTwoMatch =
    nextExpected.length >= 2 && symbols.includes(nextExpected.slice(0, 2))
      ? nextExpected.slice(0, 2)
      : null;

  return (
    <div
      className="flex sm:hidden items-center gap-1.5 overflow-x-auto tc-no-scrollbar py-1 px-0.5 select-none touch-manipulation"
      aria-label="Quick code symbols"
    >
      {symbols.map((sym) => {
        const isHighlighted = exactTwoMatch
          ? sym === exactTwoMatch
          : nextExpected.length > 0 && sym === nextExpected[0];
        return (
          <button
            key={sym}
            type="button"
            disabled={disabled}
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={() => {
              if (disabled) return;
              onInsert(sym);
            }}
            className={`shrink-0 min-w-[36px] h-9 px-2.5 rounded-md text-xs font-mono-code cursor-pointer transition-colors border ${
              isHighlighted
                ? "bg-[var(--bg-alt)] border-[var(--main)]/75 text-[var(--main)]"
                : "bg-[var(--bg-alt)] border-transparent text-[var(--text)] active:bg-[var(--main)] active:text-[var(--bg)]"
            } disabled:opacity-45`}
          >
            {sym}
          </button>
        );
      })}
      {extraAction && (
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={extraAction.onClick}
          className="shrink-0 h-9 px-3 rounded-md bg-[var(--main)] text-[var(--bg)] text-xs font-medium cursor-pointer"
        >
          {extraAction.label}
        </button>
      )}
    </div>
  );
}
