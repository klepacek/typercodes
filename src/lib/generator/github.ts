import { getDb, getSiteSettings, rowToGithubSource } from "../db";
import { newId } from "../auth/crypto";
import { getEnvVar } from "../env";
import { LANGUAGES, LANGUAGE_MAP } from "../languages";
import type { GithubSourceDTO, LanguageId, SnippetResponse } from "../types";
import { generateProceduralSnippet } from "./index";

const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const TREE_MEM_TTL_MS = 1000 * 60 * 15; // 15 minutes
const TREE_D1_TTL_MS = 1000 * 60 * 30; // 30 minutes
const ALLOWED_HOSTS = new Set(["github.com", "raw.githubusercontent.com", "api.github.com"]);
const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const BRANCH_RE = /^[A-Za-z0-9._/-]{1,120}$/;
const MAX_FETCH_BYTES = 200_000;

interface CachedTreeEntry {
  path: string;
  size: number;
  sha: string;
}

const REPO_META_CACHE = new Map<
  string,
  { defaultBranch: string; isPrivate: boolean; expiresAt: number }
>();
const REPO_TREE_CACHE = new Map<
  string,
  { entries: CachedTreeEntry[]; expiresAt: number }
>();

function trimSlashes(input: string, maxLen = 200): string {
  const s = input.trim().slice(0, maxLen);
  let start = 0;
  let end = s.length;
  while (start < end && s.charCodeAt(start) === 47) start++;
  while (end > start && s.charCodeAt(end - 1) === 47) end--;
  return s.slice(start, end);
}

function isSafeRepoSegment(owner: string, repo: string): boolean {
  return OWNER_RE.test(owner) && REPO_RE.test(repo) && repo !== "." && repo !== "..";
}

function isSafeBranch(branch: string): boolean {
  if (!BRANCH_RE.test(branch)) return false;
  if (branch.startsWith("/") || branch.endsWith("/")) return false;
  const parts = branch.split("/");
  return parts.every((p) => p.length > 0 && p !== "." && p !== "..");
}

function isSafeFilePath(segments: string[]): boolean {
  if (segments.length === 0) return false;
  let total = 0;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === "..") return false;
    if (/[%\\\u0000-\u001f\u007f]/.test(seg)) return false;
    total += seg.length + 1;
  }
  return total <= 300;
}

async function readResponseTextCapped(res: Response, maxBytes = MAX_FETCH_BYTES): Promise<string | null> {
  const clHeader = res.headers.get("content-length");
  if (clHeader) {
    const cl = Number(clHeader);
    if (Number.isFinite(cl) && cl > maxBytes) {
      return null;
    }
  }
  if (!res.body) {
    const txt = await res.text();
    return txt.length <= maxBytes ? txt : null;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

async function githubHeaders(useAuthToken = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "User-Agent": "typer.codes/1.0",
    Accept: "application/vnd.github+json",
  };
  if (useAuthToken) {
    const token = await getEnvVar("GITHUB_TOKEN");
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

function detectLanguageFromPath(filePath: string): LanguageId | null {
  const lower = filePath.toLowerCase();
  const base = lower.split("/").pop() || lower;
  if (base === "dockerfile" || base.startsWith("dockerfile.")) return "dockerfile";
  for (const lang of LANGUAGES) {
    if (lang.extensions.some((ext) => lower.endsWith(ext.toLowerCase()))) {
      return lang.id;
    }
  }
  return null;
}

async function fetchGithubApi(
  url: string,
  useAuthToken = true
): Promise<Response> {
  const res = await fetch(url, {
    headers: await githubHeaders(useAuthToken),
    signal: AbortSignal.timeout(8000),
  });
  // If a server GITHUB_TOKEN is expired/invalid/scoped and returns 401/403, retry unauthenticated for public repos
  if (useAuthToken && (res.status === 401 || res.status === 403)) {
    const token = await getEnvVar("GITHUB_TOKEN");
    if (token) {
      return fetch(url, {
        headers: await githubHeaders(false),
        signal: AbortSignal.timeout(8000),
      });
    }
  }
  return res;
}

function buildFallbackWindowFromFile(
  raw: string,
  targetLines: number,
  includeComments: boolean
): string | null {
  const normalized = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(expandLeadingTabs);
  const filtered = stripBoilerplateAndComments(normalized, includeComments);
  const nonEmpty = filtered.filter((l) => l.trim().length > 0 && l.length <= 120);
  const slice = normalizeIndentToFourSpaces(nonEmpty.slice(0, Math.max(6, Math.min(40, targetLines))));
  const out = slice.join("\n").trim();
  return out.length >= 12 ? out : null;
}

export function parseCustomGithubUrl(rawUrl: string): {
  kind: "file" | "repo";
  rawFetchUrl?: string;
  repo: string;
  branch?: string;
  pathPrefix?: string;
  filePath?: string;
  htmlUrl: string;
} | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) return null;
  // Support shorthand owner/repo or owner/repo.git (e.g. "encode/httpx")
  if (/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    const [owner, rawRepo] = trimmed.split("/") as [string, string];
    const repo = rawRepo.replace(/\.git$/i, "");
    if (!isSafeRepoSegment(owner, repo)) return null;
    const encOwner = encodeURIComponent(owner);
    const encRepo = encodeURIComponent(repo);
    return {
      kind: "repo",
      repo: `${encOwner}/${encRepo}`,
      htmlUrl: `https://github.com/${encOwner}/${encRepo}`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (
    parsed.protocol !== "https:" ||
    !ALLOWED_HOSTS.has(parsed.hostname) ||
    parsed.username ||
    parsed.password ||
    parsed.port
  ) {
    return null;
  }

  if (parsed.hostname === "raw.githubusercontent.com") {
    const segs = parsed.pathname.split("/").filter(Boolean);
    if (segs.length < 4) return null;
    const [owner, rawRepo] = segs as [string, string];
    const repo = rawRepo.replace(/\.git$/i, "");
    let branch: string;
    let rest: string[];
    if (segs.length >= 6 && segs[2] === "refs" && segs[3] === "heads") {
      branch = segs[4]!;
      rest = segs.slice(5);
    } else {
      branch = segs[2]!;
      rest = segs.slice(3);
    }
    if (!isSafeRepoSegment(owner, repo) || !isSafeBranch(branch) || !isSafeFilePath(rest)) {
      return null;
    }
    const encOwner = encodeURIComponent(owner);
    const encRepo = encodeURIComponent(repo);
    const encBranch = branch.split("/").map((seg) => encodeURIComponent(seg)).join("/");
    const encPath = rest.map((seg) => encodeURIComponent(seg)).join("/");
    const rawFetchUrl = `https://raw.githubusercontent.com/${encOwner}/${encRepo}/${encBranch}/${encPath}`;
    if (new URL(rawFetchUrl).origin !== "https://raw.githubusercontent.com") {
      return null;
    }
    const filePath = rest.join("/");
    return {
      kind: "file",
      rawFetchUrl,
      repo: `${encOwner}/${encRepo}`,
      branch,
      filePath,
      htmlUrl: `https://github.com/${encOwner}/${encRepo}/blob/${encBranch}/${encPath}`,
    };
  }

  if (parsed.hostname === "github.com") {
    const segs = parsed.pathname.split("/").filter(Boolean);
    if (segs.length >= 5 && (segs[2] === "blob" || segs[2] === "raw")) {
      const [owner, rawRepo, , branch, ...rest] = segs as [string, string, string, string, ...string[]];
      const repo = rawRepo.replace(/\.git$/i, "");
      if (!isSafeRepoSegment(owner, repo) || !isSafeBranch(branch) || !isSafeFilePath(rest)) {
        return null;
      }
      const encOwner = encodeURIComponent(owner);
      const encRepo = encodeURIComponent(repo);
      const encBranch = branch.split("/").map((seg) => encodeURIComponent(seg)).join("/");
      const encPath = rest.map((seg) => encodeURIComponent(seg)).join("/");
      const rawFetchUrl = `https://raw.githubusercontent.com/${encOwner}/${encRepo}/${encBranch}/${encPath}`;
      if (new URL(rawFetchUrl).origin !== "https://raw.githubusercontent.com") {
        return null;
      }
      const filePath = rest.join("/");
      return {
        kind: "file",
        rawFetchUrl,
        repo: `${encOwner}/${encRepo}`,
        branch,
        filePath,
        htmlUrl: `https://github.com/${encOwner}/${encRepo}/blob/${encBranch}/${encPath}`,
      };
    }
    if (segs.length >= 4 && segs[2] === "tree") {
      const [owner, rawRepo, , branch, ...rest] = segs as [string, string, string, string, ...string[]];
      const repo = rawRepo.replace(/\.git$/i, "");
      if (!isSafeRepoSegment(owner, repo) || !isSafeBranch(branch)) {
        return null;
      }
      if (rest.length > 0 && !isSafeFilePath(rest)) return null;
      const encOwner = encodeURIComponent(owner);
      const encRepo = encodeURIComponent(repo);
      const pathPrefix = rest.join("/");
      return {
        kind: "repo",
        repo: `${encOwner}/${encRepo}`,
        branch,
        pathPrefix,
        htmlUrl: `https://github.com/${encOwner}/${encRepo}/tree/${encodeURIComponent(branch)}${
          pathPrefix ? `/${rest.map(encodeURIComponent).join("/")}` : ""
        }`,
      };
    }
    if (segs.length === 2) {
      const [owner, rawRepo] = segs as [string, string];
      const repo = rawRepo.replace(/\.git$/i, "");
      if (!isSafeRepoSegment(owner, repo)) return null;
      const encOwner = encodeURIComponent(owner);
      const encRepo = encodeURIComponent(repo);
      return {
        kind: "repo",
        repo: `${encOwner}/${encRepo}`,
        htmlUrl: `https://github.com/${encOwner}/${encRepo}`,
      };
    }
  }

  return null;
}

const LICENSE_COMMENT_RE =
  /copyright|license|spdx|permission is hereby granted|all rights reserved|redistribution and use|apache\s+2|mit\s+license|https?:\/\//i;

const SINGLE_LINE_COMMENT_RE = /^\s*(\/\/[\/!]*|#(?!!)|--(?!-))/;

const CONSTRUCT_START_RE =
  /^(export\s+|function\s+|async\s+|const\s+|let\s+|var\s+|class\s+|def\s+|fn\s+|pub\s+|func\s+|struct\s+|impl\s+|interface\s+|type\s+|enum\s+|if\s*\(|if\s+|for\s*\(|for\s+|while\s*\(|while\s+|match\s+|switch\s+|try\b|return\s+)/;

const NOISE_START_RE =
  /^(import\s+|from\s+\S+\s+import\s+|package\s+|use\s+|using\s+|export\s+type\s+|#include\b|[}\]);,]+$)/;

const CODE_TOKEN_RE = /[{}()[\];:=<>+\-*/&|!]/;

function lineIndent(line: string): number {
  return line.match(/^\s*/)?.[0].length ?? 0;
}

function collapseBlankLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (line.trim() === "") {
      if (out.length === 0 || out[out.length - 1] === "") continue;
      out.push("");
    } else {
      out.push(line.replace(/\s+$/, ""));
    }
  }
  while (out.length > 0 && out[0] === "") out.shift();
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
}

function stripBoilerplateAndComments(
  rawLines: string[],
  includeComments: boolean
): string[] {
  const stripped: string[] = [];
  let inBlockComment = false;
  let inHtmlComment = false;
  let tripleQuote: '"""' | "'''" | null = null;
  let pastHeader = false;

  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i]!.replace(/\s+$/, "");
    const trimmed = rawLine.trim();

    // Handle active /* ... */ block comments
    if (inBlockComment) {
      const endIdx = rawLine.indexOf("*/");
      if (endIdx !== -1) {
        inBlockComment = false;
        const rest = rawLine.slice(endIdx + 2).trim();
        if (rest) {
          pastHeader = true;
          stripped.push(rest);
        }
      }
      continue;
    }

    // Handle active <!-- ... --> HTML comments
    if (inHtmlComment) {
      const endIdx = rawLine.indexOf("-->");
      if (endIdx !== -1) {
        inHtmlComment = false;
        const rest = rawLine.slice(endIdx + 3).trim();
        if (rest) {
          pastHeader = true;
          stripped.push(rest);
        }
      }
      continue;
    }

    // Handle active Python/Elixir """...""" or '''...''' docstrings
    if (tripleQuote) {
      if (trimmed.includes(tripleQuote)) {
        tripleQuote = null;
      }
      continue;
    }

    // Drop leading blanks, shebangs, encoding pragmas, and full comment headers
    if (!pastHeader) {
      if (
        trimmed === "" ||
        trimmed.startsWith("#!") ||
        /^#.*coding[:=]/i.test(trimmed)
      ) {
        continue;
      }
    }

    // Block comment start on standalone line (/* ... */ or /** ... */)
    if (trimmed.startsWith("/*")) {
      const endIdx = trimmed.indexOf("*/", 2);
      if (endIdx === -1) {
        inBlockComment = true;
      }
      continue;
    }

    // HTML comment start on standalone line (<!-- ... -->)
    if (trimmed.startsWith("<!--")) {
      const endIdx = trimmed.indexOf("-->", 4);
      if (endIdx === -1) {
        inHtmlComment = true;
      }
      continue;
    }

    // Standalone triple-quoted docstrings (single-line or multi-line)
    if (trimmed.startsWith('"""') || trimmed.startsWith("'''")) {
      const quote = trimmed.startsWith('"""') ? '"""' : "'''";
      const rest = trimmed.slice(3);
      if (!rest.includes(quote)) {
        tripleQuote = quote;
      }
      continue;
    }

    // Single-line comments
    if (SINGLE_LINE_COMMENT_RE.test(rawLine)) {
      if (!pastHeader || !includeComments || LICENSE_COMMENT_RE.test(trimmed)) {
        continue;
      }
      // Keep single comments only if part of a 1-line comment (collapse 2+ runs below)
      stripped.push(rawLine);
      continue;
    }

    pastHeader = true;
    stripped.push(rawLine);
  }

  // Drop any remaining consecutive run of 2+ full-line comments
  const result: string[] = [];
  let idx = 0;
  while (idx < stripped.length) {
    if (SINGLE_LINE_COMMENT_RE.test(stripped[idx]!)) {
      let end = idx + 1;
      while (end < stripped.length && SINGLE_LINE_COMMENT_RE.test(stripped[end]!)) {
        end++;
      }
      if (includeComments && end - idx === 1) {
        result.push(stripped[idx]!);
      }
      idx = end;
    } else {
      result.push(stripped[idx]!);
      idx++;
    }
  }

  return collapseBlankLines(result);
}

const CONTROL_FLOW_RE =
  /^(if|else|for|while|switch|catch|match|loop|with|try|return|throw|yield|await|case|default)\b/;

const FN_HEADER_BRACE_RE =
  /^(?:export\s+(?:default\s+)?)?(?:public|private|protected|internal|static|final|virtual|override|abstract|extern|inline|constexpr|pub(?:\([^)]*\))?|async|unsafe|suspend)?\s*(?:(?:public|private|protected|static|async|inline|unsafe|override|final)\s+)*(?:function\s+[A-Za-z_$][\w$]*|fn\s+[A-Za-z_]\w*|func\s+(?:\([^)]*\)\s*)?[A-Za-z_]\w*|(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::\s*[^=]+)?=>\s*\{?|(?:[A-Za-z_$][\w$<>\[\]:*&.,\s]*\s+)?[A-Za-z_$][\w$]*\s*(?:<[^>]+>)?\s*\([^;]*\)\s*(?::\s*[^{;=]+|->\s*[^{;=]+|throws\s+[^{;=]+)?\s*\{?)$/;

const PY_DEF_RE = /^(?:async\s+)?def\s+[A-Za-z_]\w*\s*\(/;
const END_DEF_RE = /^(?:def|defp|local\s+function|function)\s+[A-Za-z_]\w*/;

function expandLeadingTabs(line: string): string {
  const m = line.match(/^[\t ]+/);
  if (!m) return line;
  const expanded = m[0].replace(/\t/g, "    ");
  return expanded + line.slice(m[0].length);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function normalizeIndentToFourSpaces(lines: string[]): string[] {
  const expanded = lines.map((l) => expandLeadingTabs(l).replace(/\s+$/, ""));
  const nonEmptyIndents = expanded
    .filter((l) => l.trim().length > 0)
    .map((l) => lineIndent(l));
  const minIndent = nonEmptyIndents.length > 0 ? Math.min(...nonEmptyIndents) : 0;

  const dedented = expanded.map((l) =>
    l.trim().length === 0 ? "" : l.slice(minIndent)
  );

  const positiveIndents = dedented
    .filter((l) => l.trim().length > 0)
    .map((l) => lineIndent(l))
    .filter((n) => n > 0);

  let unit = 4;
  if (positiveIndents.length > 0) {
    const g = positiveIndents.reduce((acc, n) => gcd(acc, n));
    if (g === 2 || g === 3 || g === 4 || g === 8) {
      unit = g;
    } else if (positiveIndents.every((n) => n % 2 === 0)) {
      unit = 2;
    } else {
      unit = 4;
    }
  }

  const normalized =
    unit === 4
      ? dedented
      : dedented.map((l) => {
          if (l.trim().length === 0) return "";
          const indent = lineIndent(l);
          if (indent === 0) return l;
          const levels = Math.round(indent / unit);
          return "    ".repeat(levels) + l.trimStart();
        });

  return collapseBlankLines(normalized);
}

function countBracesOutsideStrings(line: string): { open: number; close: number } {
  let open = 0;
  let close = 0;
  let quote: '"' | "'" | "`" | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    const next = line[i + 1];
    if (quote) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "/") break;
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") open++;
    else if (ch === "}") close++;
  }
  return { open, close };
}

function extractFunctionBlocks(lines: string[]): Array<{ start: number; end: number }> {
  const blocks: Array<{ start: number; end: number }> = [];
  const maxBlockLines = 45;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!;
    const trimmed = raw.trim();
    if (!trimmed || SINGLE_LINE_COMMENT_RE.test(raw)) continue;
    const baseIndent = lineIndent(raw);

    // Python def / async def
    if (PY_DEF_RE.test(trimmed)) {
      let sigEnd = i;
      while (sigEnd < lines.length && sigEnd <= i + 6) {
        const sigLine = lines[sigEnd]!.replace(/#.*$/, "").trimEnd();
        if (sigLine.endsWith(":")) break;
        sigEnd++;
      }
      if (sigEnd >= lines.length || sigEnd > i + 6) continue;
      let end = sigEnd;
      for (let j = sigEnd + 1; j < lines.length && j - i <= maxBlockLines; j++) {
        const l = lines[j]!;
        if (l.trim() === "") {
          end = j;
          continue;
        }
        if (lineIndent(l) <= baseIndent) break;
        end = j;
      }
      while (end > i && lines[end]!.trim() === "") end--;
      if (end - i + 1 >= 4) {
        blocks.push({ start: i, end });
      }
      continue;
    }

    // Ruby / Elixir / Lua def ... end
    if (END_DEF_RE.test(trimmed) && !trimmed.includes("{")) {
      for (let j = i + 1; j < lines.length && j - i <= maxBlockLines; j++) {
        const l = lines[j]!;
        if (l.trim().startsWith("end") && lineIndent(l) === baseIndent) {
          if (j - i + 1 >= 4) blocks.push({ start: i, end: j });
          break;
        }
      }
      continue;
    }

    // Brace-based languages
    if (CONTROL_FLOW_RE.test(trimmed)) continue;
    if (!FN_HEADER_BRACE_RE.test(trimmed)) continue;
    if (trimmed.endsWith(";")) continue;

    // Require either explicit fn keyword or a "(" in header to avoid structs/classes/objects
    const hasExplicitFn = /\b(function|fn|func)\b|=>/.test(trimmed);
    const hasParens = trimmed.includes("(");
    if (!hasExplicitFn && !hasParens) continue;

    let openIdx = -1;
    let depth = 0;
    for (let j = i; j < lines.length && j <= i + 5; j++) {
      const counts = countBracesOutsideStrings(lines[j]!);
      if (counts.open > 0) {
        openIdx = j;
        break;
      }
      if (lines[j]!.trim().endsWith(";")) break;
    }
    if (openIdx === -1) continue;

    for (let j = openIdx; j < lines.length && j - i <= maxBlockLines; j++) {
      const counts = countBracesOutsideStrings(lines[j]!);
      depth += counts.open - counts.close;
      if (depth === 0) {
        if (j - i + 1 >= 4) {
          blocks.push({ start: i, end: j });
        }
        break;
      }
      if (depth < 0) break;
    }
  }

  return blocks;
}

export function extractCleanWindow(
  raw: string,
  targetLines: number,
  opts?: { includeComments?: boolean }
): string | null {
  const includeComments = opts?.includeComments ?? true;
  const normalized = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(expandLeadingTabs)
    .join("\n");
  const candidate = stripBoilerplateAndComments(normalized.split("\n"), includeComments);
  const maxAllowed = Math.max(6, Math.min(48, targetLines));

  if (candidate.length < 4) return null;

  // Priority 1: Extract one complete function/method normalized to 4-space indentation
  const fnBlocks = extractFunctionBlocks(candidate);
  if (fnBlocks.length > 0) {
    const maxFnLines = Math.max(maxAllowed + 8, 28);
    const strictFits: string[] = [];
    const looseFits: string[] = [];
    const relaxedFits: string[] = [];

    for (const block of fnBlocks) {
      const norm = normalizeIndentToFourSpaces(candidate.slice(block.start, block.end + 1));
      const nonEmpty = norm.filter((l) => l.trim().length > 0);
      if (nonEmpty.length < 4 || norm.length > maxFnLines) continue;
      const codeLines = nonEmpty.filter((l) => CODE_TOKEN_RE.test(l));
      if (codeLines.length / nonEmpty.length < 0.5) continue;
      const maxLen = Math.max(...nonEmpty.map((l) => l.length));
      const joined = norm.join("\n");
      if (joined.length < 50) continue;

      if (maxLen <= 92) {
        if (Math.abs(norm.length - maxAllowed) <= 6) {
          strictFits.push(joined);
        } else {
          looseFits.push(joined);
        }
      } else if (maxLen <= 104) {
        relaxedFits.push(joined);
      }
    }

    const fnPool = strictFits.length > 0 ? strictFits : looseFits.length > 0 ? looseFits : relaxedFits;
    if (fnPool.length > 0) {
      return fnPool[Math.floor(Math.random() * fnPool.length)]!;
    }
  }

  // Priority 2: Fallback heuristic window normalized to 4-space indentation
  const preferredStarts: number[] = [];
  const validStarts: number[] = [];

  for (let i = 0; i <= Math.max(0, candidate.length - 4); i++) {
    const firstRaw = candidate[i]!;
    const first = firstRaw.trim();
    if (!first || NOISE_START_RE.test(first)) continue;
    // Don't start on a stray lone comment if we can avoid it
    if (SINGLE_LINE_COMMENT_RE.test(firstRaw)) continue;

    const firstIndent = lineIndent(firstRaw);
    const end = Math.min(candidate.length, i + maxAllowed);
    const chunk = candidate.slice(i, end);
    const nonEmpty = chunk.filter((l) => l.trim().length > 0);
    if (nonEmpty.length < Math.min(4, maxAllowed)) continue;

    // Enforce flush-left Line 1 invariant: no line in the window may be indented less than Line 1
    if (nonEmpty.some((l) => lineIndent(l) < firstIndent)) continue;

    // Measure lines relative to firstIndent (what the user actually types)
    const dedented = nonEmpty.map((l) => l.slice(firstIndent));
    if (dedented.some((l) => l.length > 88)) continue;

    const codeLines = dedented.filter((l) => CODE_TOKEN_RE.test(l));
    if (codeLines.length / dedented.length < 0.5) continue;

    // Require enough lines for a satisfying test when the file is long enough
    if (candidate.length >= maxAllowed && nonEmpty.length < Math.min(6, maxAllowed - 2)) {
      continue;
    }

    validStarts.push(i);
    if (CONSTRUCT_START_RE.test(first)) {
      preferredStarts.push(i);
    }
  }

  let pickPool = preferredStarts.length > 0 ? preferredStarts : validStarts;

  // Fallback: relax the max line length slightly (100) while keeping flush-left Line 1 invariant
  if (pickPool.length === 0) {
    const relaxed: number[] = [];
    for (let i = 0; i <= Math.max(0, candidate.length - 4); i++) {
      const firstRaw = candidate[i]!;
      const first = firstRaw.trim();
      if (!first || NOISE_START_RE.test(first)) continue;
      const firstIndent = lineIndent(firstRaw);
      const chunk = candidate.slice(i, Math.min(candidate.length, i + maxAllowed));
      const nonEmpty = chunk.filter((l) => l.trim().length > 0);
      if (nonEmpty.length < 4) continue;
      if (nonEmpty.some((l) => lineIndent(l) < firstIndent)) continue;
      if (nonEmpty.some((l) => l.slice(firstIndent).length > 100)) continue;
      relaxed.push(i);
    }
    pickPool = relaxed;
  }

  if (pickPool.length === 0) return null;

  const pickStart = pickPool[Math.floor(Math.random() * pickPool.length)]!;
  const rawWindow = candidate.slice(pickStart, Math.min(candidate.length, pickStart + maxAllowed));
  const window = normalizeIndentToFourSpaces(rawWindow);

  if (window.length < 4) return null;
  const result = window.join("\n");
  if (result.length < 50) return null;
  return result;
}

async function fetchRepoMetaCached(
  repo: string,
  useAuthToken = false
): Promise<{ defaultBranch: string; isPrivate: boolean } | { error: string; status: number }> {
  const now = Date.now();
  const hit = REPO_META_CACHE.get(repo);
  if (hit && hit.expiresAt > now) {
    return { defaultBranch: hit.defaultBranch, isPrivate: hit.isPrivate };
  }
  const metaRes = await fetchGithubApi(`https://api.github.com/repos/${repo}`, useAuthToken);
  if (!metaRes.ok) {
    return {
      status: metaRes.status,
      error:
        metaRes.status === 404
          ? "repository not found or private. custom imports support public github repositories"
          : metaRes.status === 403 || metaRes.status === 429
          ? "github api rate limit reached. try pasting a direct blob or raw file url"
          : `github responded with status ${metaRes.status}`,
    };
  }
  const metaData = (await metaRes.json()) as { default_branch?: string; private?: boolean };
  const result = {
    defaultBranch:
      metaData.default_branch && isSafeBranch(metaData.default_branch)
        ? metaData.default_branch
        : "main",
    isPrivate: metaData.private === true,
  };
  REPO_META_CACHE.set(repo, { ...result, expiresAt: now + TREE_MEM_TTL_MS });
  return result;
}

async function fetchRepoTreeCached(
  repo: string,
  branch: string,
  useAuthToken: boolean
): Promise<{ entries: CachedTreeEntry[] } | { error: string; status: number }> {
  const cacheKey = `${repo}@${branch}`;
  const now = Date.now();
  const memHit = REPO_TREE_CACHE.get(cacheKey);
  if (memHit && memHit.expiresAt > now) {
    return { entries: memHit.entries };
  }

  try {
    const db = await getDb();
    const cutoff = new Date(now - TREE_D1_TTL_MS).toISOString();
    const row = await db.first<{ content: string }>(
      `SELECT content FROM snippet_cache
       WHERE language = '_tree' AND repo = ? AND file_path = ? AND fetched_at >= ?
       ORDER BY fetched_at DESC LIMIT 1`,
      [repo, branch, cutoff]
    );
    if (row?.content) {
      const parsed = JSON.parse(row.content) as CachedTreeEntry[];
      if (Array.isArray(parsed)) {
        REPO_TREE_CACHE.set(cacheKey, { entries: parsed, expiresAt: now + TREE_MEM_TTL_MS });
        return { entries: parsed };
      }
    }
  } catch {
    // ignore D1 tree cache read error
  }

  const treeUrl = `https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(
    branch
  )}?recursive=1`;
  const treeRes = await fetchGithubApi(treeUrl, useAuthToken);
  if (!treeRes.ok) {
    return {
      status: treeRes.status,
      error:
        treeRes.status === 404
          ? "branch or repository tree not found on github"
          : treeRes.status === 403 || treeRes.status === 429
          ? "github api rate limit reached while listing repo files. try a direct blob or raw url"
          : `github responded with status ${treeRes.status}`,
    };
  }

  const treeData = (await treeRes.json()) as {
    tree?: Array<{ path?: string; type?: string; size?: number; sha?: string }>;
  };
  const entries: CachedTreeEntry[] = [];
  for (const entry of treeData.tree ?? []) {
    if (entry.type !== "blob" || !entry.path) continue;
    const size = entry.size ?? 0;
    if (size < 120 || size > 45000) continue;
    entries.push({ path: entry.path, size, sha: entry.sha ?? "" });
    if (entries.length >= 2500) break;
  }

  REPO_TREE_CACHE.set(cacheKey, { entries, expiresAt: now + TREE_MEM_TTL_MS });
  try {
    const db = await getDb();
    const fetchedAt = new Date().toISOString();
    await db.run(
      `DELETE FROM snippet_cache WHERE language = '_tree' AND repo = ? AND file_path = ?`,
      [repo, branch]
    );
    await db.run(
      `INSERT INTO snippet_cache (id, language, repo, file_path, sha, content, fetched_at)
       VALUES (?, '_tree', ?, ?, ?, ?, ?)`,
      [newId(), repo, branch, "tree", JSON.stringify(entries), fetchedAt]
    );
  } catch {
    // ignore D1 tree cache write error
  }
  return { entries };
}

export async function fetchFromSourceDetailed(
  source: GithubSourceDTO,
  targetLines: number,
  includeComments = true,
  useAuthToken = true,
  allowAnyLanguageFallback = false
): Promise<
  | {
      code: string;
      filePath: string;
      url: string;
      sha: string;
      detectedLanguage?: LanguageId;
    }
  | { error: string; status: number }
> {
  const langMeta = LANGUAGE_MAP[source.language];
  const exts = langMeta?.extensions ?? [];
  const treeResult = await fetchRepoTreeCached(source.repo, source.branch, useAuthToken);
  if ("error" in treeResult) {
    return treeResult;
  }

  const prefix = trimSlashes(source.pathPrefix);
  const candidates = treeResult.entries.filter((entry) => {
    if (prefix && !entry.path.startsWith(prefix)) return false;
    if (/\b(test|spec|mock|fixture|__tests__|generated|min\.)\b/i.test(entry.path)) return false;
    return true;
  });

  let files = candidates.filter((entry) =>
    exts.some((ext) => entry.path.toLowerCase().endsWith(ext.toLowerCase()))
  );
  if (files.length === 0 && allowAnyLanguageFallback) {
    files = candidates.filter((entry) => detectLanguageFromPath(entry.path) !== null);
  }

  if (files.length === 0) {
    return { error: `no supported source files found in ${source.repo}`, status: 422 };
  }

  // Try up to 4 random files to find a clean window
  for (let attempt = 0; attempt < Math.min(4, files.length); attempt++) {
    const chosen = files[Math.floor(Math.random() * files.length)]!;
    const encodedPath = chosen.path.split("/").map(encodeURIComponent).join("/");
    const rawUrl = `https://raw.githubusercontent.com/${source.repo}/${encodeURIComponent(
      source.branch
    )}/${encodedPath}`;
    // Public raw fetches use plain User-Agent — never send API Accept/Authorization headers to raw.githubusercontent.com
    const rawRes = await fetch(rawUrl, {
      headers: { "User-Agent": "typer.codes/1.0" },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!rawRes.ok) continue;
    const text = await readResponseTextCapped(rawRes, MAX_FETCH_BYTES);
    if (!text) continue;
    const cleaned =
      extractCleanWindow(text, targetLines, { includeComments }) ??
      (allowAnyLanguageFallback
        ? buildFallbackWindowFromFile(text, targetLines, includeComments)
        : null);
    if (cleaned) {
      return {
        code: cleaned,
        filePath: chosen.path,
        url: `https://github.com/${source.repo}/blob/${encodeURIComponent(source.branch)}/${encodedPath}`,
        sha: chosen.sha,
        detectedLanguage: detectLanguageFromPath(chosen.path) ?? source.language,
      };
    }
  }

  return { error: `could not extract a clean code window from ${source.repo}`, status: 422 };
}

export async function fetchFromSource(
  source: GithubSourceDTO,
  targetLines: number,
  includeComments = true,
  useAuthToken = true,
  allowAnyLanguageFallback = false
): Promise<{
  code: string;
  filePath: string;
  url: string;
  sha: string;
  detectedLanguage?: LanguageId;
} | null> {
  const res = await fetchFromSourceDetailed(
    source,
    targetLines,
    includeComments,
    useAuthToken,
    allowAnyLanguageFallback
  );
  return "error" in res ? null : res;
}

export async function fetchGithubSnippet(params: {
  language: LanguageId;
  targetLines?: number;
  customUrl?: string;
  includeComments?: boolean;
}): Promise<SnippetResponse> {
  const targetLines = Math.max(6, Math.min(40, params.targetLines ?? 14));
  const includeComments = params.includeComments ?? true;

  // Custom user-supplied GitHub URL or owner/repo path (public repositories only; never leak server GITHUB_TOKEN private scope)
  if (params.customUrl) {
    const parsed = parseCustomGithubUrl(params.customUrl);
    if (!parsed) {
      return {
        code: "",
        language: params.language,
        meta: {
          source: "custom",
          isCustom: true,
          error: "only https://github.com/owner/repo, tree/blob/raw urls, or owner/repo are allowed",
          status: 400,
        },
      };
    }
    try {
      if (parsed.kind === "repo") {
        const meta = await fetchRepoMetaCached(parsed.repo, false);
        if ("error" in meta) {
          return {
            code: "",
            language: params.language,
            meta: {
              source: "custom",
              isCustom: true,
              error: meta.error,
              status: meta.status,
            },
          };
        }
        if (meta.isPrivate) {
          return {
            code: "",
            language: params.language,
            meta: {
              source: "custom",
              isCustom: true,
              error: "only public github repositories are supported for custom imports",
              status: 403,
            },
          };
        }
        const branch =
          parsed.branch && isSafeBranch(parsed.branch)
            ? parsed.branch
            : meta.defaultBranch;
        const fetched = await fetchFromSourceDetailed(
          {
            id: "custom",
            language: params.language,
            repo: parsed.repo,
            branch,
            pathPrefix: parsed.pathPrefix || "",
            isActive: true,
            lastFetchedAt: null,
            createdAt: new Date().toISOString(),
          },
          targetLines,
          includeComments,
          false,
          true
        );
        if ("error" in fetched) {
          return {
            code: "",
            language: params.language,
            meta: {
              source: "custom",
              isCustom: true,
              error: fetched.error,
              status: fetched.status,
            },
          };
        }
        return {
          code: fetched.code,
          language: fetched.detectedLanguage ?? params.language,
          meta: {
            source: "custom",
            isCustom: true,
            repo: parsed.repo,
            filePath: fetched.filePath,
            url: fetched.url,
          },
        };
      }

      const safeFetchUrl = new URL(parsed.rawFetchUrl!);
      if (
        safeFetchUrl.protocol !== "https:" ||
        safeFetchUrl.hostname !== "raw.githubusercontent.com"
      ) {
        throw new Error("Blocked host");
      }
      const res = await fetch(safeFetchUrl.toString(), {
        headers: { "User-Agent": "typer.codes/1.0" },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return {
          code: "",
          language: params.language,
          meta: {
            source: "custom",
            isCustom: true,
            status: res.status,
            error:
              res.status === 404
                ? "github could not find that file or branch. check the url and branch name"
                : res.status === 401 || res.status === 403
                ? "github denied access to that file. only public repositories are supported"
                : res.status === 429
                ? "github rate limit reached. wait a moment and try again"
                : `github responded with status ${res.status}`,
          },
        };
      }
      const text = await readResponseTextCapped(res, MAX_FETCH_BYTES);
      if (!text) {
        return {
          code: "",
          language: params.language,
          meta: {
            source: "custom",
            isCustom: true,
            status: 413,
            error: "that file is too large to load safely",
          },
        };
      }
      const cleaned =
        extractCleanWindow(text, targetLines, { includeComments }) ??
        buildFallbackWindowFromFile(text, targetLines, includeComments);
      if (!cleaned) {
        return {
          code: "",
          language: params.language,
          meta: {
            source: "custom",
            isCustom: true,
            status: 422,
            error: "could not extract a clean readable window from that file",
          },
        };
      }
      const detectedLang = parsed.filePath ? detectLanguageFromPath(parsed.filePath) : null;
      return {
        code: cleaned,
        language: detectedLang ?? params.language,
        meta: {
          source: "custom",
          isCustom: true,
          repo: parsed.repo,
          filePath: parsed.filePath,
          url: parsed.htmlUrl,
        },
      };
    } catch {
      return {
        code: "",
        language: params.language,
        meta: {
          source: "custom",
          isCustom: true,
          status: 502,
          error: "failed to reach github. check your url or try again",
        },
      };
    }
  }

  const settings = await getSiteSettings();
  if (!settings.githubFetcherEnabled) {
    return {
      ...generateProceduralSnippet({ language: params.language, targetLines }),
      meta: {
        source: "procedural",
        fallbackReason: "live github fetcher is currently disabled by admin",
      },
    };
  }

  const db = await getDb();
  const sourceRows = await db.all<Record<string, unknown>>(
    "SELECT * FROM github_sources WHERE language = ? AND is_active = 1",
    [params.language]
  );
  const sources = sourceRows.map(rowToGithubSource);

  const freshCutoff = new Date(Date.now() - CACHE_TTL_MS).toISOString();
  const cachedRows = await db.all<{
    id: string;
    repo: string;
    file_path: string;
    content: string;
  }>(
    `SELECT id, repo, file_path, content FROM snippet_cache
     WHERE language = ? AND fetched_at >= ?
     ORDER BY RANDOM() LIMIT 3`,
    [params.language, freshCutoff]
  );

  // Fast D1 cache path: only hit live GitHub API 15% of the time once we have >= 3 cached snippets
  const shouldTryLive =
    sources.length > 0 &&
    (cachedRows.length === 0 || (cachedRows.length >= 3 ? Math.random() < 0.15 : Math.random() < 0.35));

  if (shouldTryLive) {
    const shuffled = [...sources].sort(() => Math.random() - 0.5);
    for (const source of shuffled.slice(0, 2)) {
      try {
        const fetched = await fetchFromSource(source, targetLines, includeComments);
        if (fetched) {
          const now = new Date().toISOString();
          await db.run(
            `INSERT INTO snippet_cache (id, language, repo, file_path, sha, content, fetched_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [newId(), params.language, source.repo, fetched.filePath, fetched.sha, fetched.code, now]
          );
          await db.run("UPDATE github_sources SET last_fetched_at = ? WHERE id = ?", [now, source.id]);

          return {
            code: fetched.code,
            language: params.language,
            meta: {
              source: "github",
              repo: source.repo,
              filePath: fetched.filePath,
              url: fetched.url,
              cached: false,
            },
          };
        }
      } catch {
        // try next source
      }
    }
  }

  if (cachedRows.length > 0) {
    const hit = cachedRows[0]!;
    const rawLines = includeComments
      ? hit.content.split("\n")
      : stripBoilerplateAndComments(hit.content.split("\n"), false);
    const code = normalizeIndentToFourSpaces(rawLines).join("\n") || hit.content;
    return {
      code,
      language: params.language,
      meta: {
        source: "github",
        repo: hit.repo,
        filePath: hit.file_path,
        url: `https://github.com/${hit.repo}/blob/main/${hit.file_path}`,
        cached: true,
      },
    };
  }

  const staleHit = await db.first<{ repo: string; file_path: string; content: string }>(
    `SELECT repo, file_path, content FROM snippet_cache
     WHERE language = ? ORDER BY RANDOM() LIMIT 1`,
    [params.language]
  );
  if (staleHit) {
    const rawLines = includeComments
      ? staleHit.content.split("\n")
      : stripBoilerplateAndComments(staleHit.content.split("\n"), false);
    const code = normalizeIndentToFourSpaces(rawLines).join("\n") || staleHit.content;
    return {
      code,
      language: params.language,
      meta: {
        source: "github",
        repo: staleHit.repo,
        filePath: staleHit.file_path,
        cached: true,
      },
    };
  }

  return {
    ...generateProceduralSnippet({ language: params.language, targetLines }),
    meta: {
      source: "procedural",
      fallbackReason: "github rate limit or offline — showing procedural code",
    },
  };
}
