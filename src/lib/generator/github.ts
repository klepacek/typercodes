import { getDb, getSiteSettings, plain, plainAll, rowToGithubSource } from "../db";
import { newId } from "../auth/crypto";
import { LANGUAGE_MAP } from "../languages";
import type { GithubSourceDTO, LanguageId, SnippetResponse } from "../types";
import { generateProceduralSnippet } from "./index";

const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const ALLOWED_HOSTS = new Set(["github.com", "raw.githubusercontent.com", "api.github.com"]);

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": "typer.codes/1.0",
    Accept: "application/vnd.github+json",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function parseCustomGithubUrl(rawUrl: string): {
  kind: "file" | "repo";
  rawFetchUrl?: string;
  repo: string;
  filePath?: string;
  htmlUrl: string;
} | null {
  const trimmed = rawUrl.trim();
  // Support shorthand owner/repo (e.g. "encode/httpx")
  if (/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return {
      kind: "repo",
      repo: trimmed,
      htmlUrl: `https://github.com/${trimmed}`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    return null;
  }

  if (parsed.hostname === "raw.githubusercontent.com") {
    const segs = parsed.pathname.split("/").filter(Boolean);
    if (segs.length < 4) return null;
    const [owner, repo, branch, ...rest] = segs;
    const filePath = rest.join("/");
    return {
      kind: "file",
      rawFetchUrl: parsed.toString(),
      repo: `${owner}/${repo}`,
      filePath,
      htmlUrl: `https://github.com/${owner}/${repo}/blob/${branch}/${filePath}`,
    };
  }

  if (parsed.hostname === "github.com") {
    const segs = parsed.pathname.split("/").filter(Boolean);
    if (segs.length >= 5 && segs[2] === "blob") {
      const [owner, repo, , branch, ...rest] = segs;
      const filePath = rest.join("/");
      return {
        kind: "file",
        rawFetchUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`,
        repo: `${owner}/${repo}`,
        filePath,
        htmlUrl: parsed.toString(),
      };
    }
    if (segs.length === 2) {
      const [owner, repo] = segs;
      return {
        kind: "repo",
        repo: `${owner}/${repo}`,
        htmlUrl: `https://github.com/${owner}/${repo}`,
      };
    }
  }

  return null;
}

export function extractCleanWindow(raw: string, targetLines: number): string | null {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\t/g, "  ");
  const allLines = normalized.split("\n");

  // Drop common license header comments and empty leading lines
  let startIdx = 0;
  while (
    startIdx < allLines.length &&
    (allLines[startIdx]!.trim() === "" ||
      allLines[startIdx]!.trim().startsWith("/*") ||
      allLines[startIdx]!.trim().startsWith("*") ||
      allLines[startIdx]!.trim().startsWith("*/") ||
      allLines[startIdx]!.trim().startsWith("// Copyright") ||
      allLines[startIdx]!.trim().startsWith("# Copyright") ||
      allLines[startIdx]!.trim().startsWith("// SPDX"))
  ) {
    startIdx++;
  }

  const candidate = allLines.slice(startIdx);
  const maxAllowed = Math.max(8, Math.min(48, targetLines));

  // Find a dense, readable block without giant minified lines
  const validStarts: number[] = [];
  for (let i = 0; i < Math.max(1, candidate.length - maxAllowed); i++) {
    const first = candidate[i]?.trim() ?? "";
    if (!first || first.startsWith("import ") || first.startsWith("export type")) continue;
    const chunk = candidate.slice(i, i + maxAllowed);
    const nonEmpty = chunk.filter((l) => l.trim().length > 0);
    const tooLong = chunk.some((l) => l.length > 96);
    if (nonEmpty.length >= Math.min(6, maxAllowed - 2) && !tooLong) {
      validStarts.push(i);
    }
  }

  const pickStart =
    validStarts.length > 0
      ? validStarts[Math.floor(Math.random() * validStarts.length)]!
      : 0;

  let window = candidate.slice(pickStart, pickStart + maxAllowed);
  // Strip common leading indentation so typing starts flush left
  const nonEmptyIndents = window
    .filter((l) => l.trim().length > 0)
    .map((l) => l.match(/^\s*/)?.[0].length ?? 0);
  const minIndent = nonEmptyIndents.length > 0 ? Math.min(...nonEmptyIndents) : 0;

  window = window.map((l) => (l.length >= minIndent ? l.slice(minIndent).replace(/\s+$/, "") : ""));
  while (window.length > 0 && window[0] === "") window.shift();
  while (window.length > 0 && window[window.length - 1] === "") window.pop();

  if (window.length < 4) return null;
  const result = window.join("\n");
  if (result.length < 60) return null;
  return result;
}

export async function fetchFromSource(
  source: GithubSourceDTO,
  targetLines: number
): Promise<{ code: string; filePath: string; url: string; sha: string } | null> {
  const langMeta = LANGUAGE_MAP[source.language];
  const exts = langMeta?.extensions ?? [];
  const treeUrl = `https://api.github.com/repos/${source.repo}/git/trees/${encodeURIComponent(
    source.branch
  )}?recursive=1`;

  const treeRes = await fetch(treeUrl, {
    headers: githubHeaders(),
    signal: AbortSignal.timeout(8000),
  });
  if (!treeRes.ok) return null;

  const treeData = (await treeRes.json()) as {
    tree?: Array<{ path?: string; type?: string; size?: number; sha?: string }>;
  };
  const prefix = source.pathPrefix.replace(/^\/+|\/+$/g, "");
  const files = (treeData.tree ?? []).filter((entry) => {
    if (entry.type !== "blob" || !entry.path) return false;
    if (prefix && !entry.path.startsWith(prefix)) return false;
    if (/\b(test|spec|mock|fixture|__tests__|generated|min\.)\b/i.test(entry.path)) return false;
    const size = entry.size ?? 0;
    if (size < 400 || size > 45000) return false;
    return exts.some((ext) => entry.path!.endsWith(ext));
  });

  if (files.length === 0) return null;

  // Try up to 3 random files to find a clean window
  for (let attempt = 0; attempt < Math.min(3, files.length); attempt++) {
    const chosen = files[Math.floor(Math.random() * files.length)]!;
    const rawUrl = `https://raw.githubusercontent.com/${source.repo}/${source.branch}/${chosen.path}`;
    const rawRes = await fetch(rawUrl, {
      headers: { "User-Agent": "typer.codes/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!rawRes.ok) continue;
    const text = await rawRes.text();
    const cleaned = extractCleanWindow(text, targetLines);
    if (cleaned) {
      return {
        code: cleaned,
        filePath: chosen.path!,
        url: `https://github.com/${source.repo}/blob/${source.branch}/${chosen.path}`,
        sha: chosen.sha ?? "",
      };
    }
  }

  return null;
}

export async function fetchGithubSnippet(params: {
  language: LanguageId;
  targetLines?: number;
  customUrl?: string;
}): Promise<SnippetResponse> {
  const targetLines = Math.max(6, Math.min(40, params.targetLines ?? 14));

  // Custom user-supplied GitHub URL or owner/repo path
  if (params.customUrl) {
    const parsed = parseCustomGithubUrl(params.customUrl);
    if (!parsed) {
      return {
        ...generateProceduralSnippet({ language: params.language, targetLines }),
        meta: {
          source: "procedural",
          fallbackReason: "only https://github.com/owner/repo, blob URLs, raw URLs, or owner/repo are allowed",
        },
      };
    }
    try {
      if (parsed.kind === "repo") {
        const metaRes = await fetch(`https://api.github.com/repos/${parsed.repo}`, {
          headers: githubHeaders(),
          signal: AbortSignal.timeout(8000),
        });
        const metaData = metaRes.ok
          ? ((await metaRes.json()) as { default_branch?: string })
          : { default_branch: "main" };
        const branch = metaData.default_branch || "main";
        const fetched = await fetchFromSource(
          {
            id: "custom",
            language: params.language,
            repo: parsed.repo,
            branch,
            pathPrefix: "",
            isActive: true,
            lastFetchedAt: null,
            createdAt: new Date().toISOString(),
          },
          targetLines
        );
        if (!fetched) {
          return {
            ...generateProceduralSnippet({ language: params.language, targetLines }),
            meta: {
              source: "procedural",
              fallbackReason: `no matching ${params.language} files found in ${parsed.repo}`,
            },
          };
        }
        return {
          code: fetched.code,
          language: params.language,
          meta: {
            source: "github",
            repo: parsed.repo,
            filePath: fetched.filePath,
            url: fetched.url,
          },
        };
      }

      const res = await fetch(parsed.rawFetchUrl!, {
        headers: { "User-Agent": "typer.codes/1.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return {
          ...generateProceduralSnippet({ language: params.language, targetLines }),
          meta: {
            source: "procedural",
            fallbackReason: `github responded with status ${res.status}`,
          },
        };
      }
      const text = await res.text();
      const cleaned = extractCleanWindow(text, targetLines);
      if (!cleaned) {
        return {
          ...generateProceduralSnippet({ language: params.language, targetLines }),
          meta: {
            source: "procedural",
            fallbackReason: "could not extract a clean readable window from that file",
          },
        };
      }
      return {
        code: cleaned,
        language: params.language,
        meta: {
          source: "github",
          repo: parsed.repo,
          filePath: parsed.filePath,
          url: parsed.htmlUrl,
        },
      };
    } catch {
      return {
        ...generateProceduralSnippet({ language: params.language, targetLines }),
        meta: {
          source: "procedural",
          fallbackReason: "failed to reach github — generated a procedural snippet instead",
        },
      };
    }
  }

  const settings = getSiteSettings();
  if (!settings.githubFetcherEnabled) {
    return {
      ...generateProceduralSnippet({ language: params.language, targetLines }),
      meta: {
        source: "procedural",
        fallbackReason: "live github fetcher is currently disabled by admin",
      },
    };
  }

  const db = getDb();
  const sourceRows = plainAll<Record<string, unknown>>(
    db
      .prepare("SELECT * FROM github_sources WHERE language = ? AND is_active = 1")
      .all(params.language)
  );
  const sources = sourceRows.map(rowToGithubSource);

  // Check fresh cache occasionally to avoid hammering GitHub API while still staying varied
  const freshCutoff = new Date(Date.now() - CACHE_TTL_MS).toISOString();
  const cachedRows = plainAll<{
    id: string;
    repo: string;
    file_path: string;
    content: string;
  }>(
    db
      .prepare(
        `SELECT id, repo, file_path, content FROM snippet_cache
         WHERE language = ? AND fetched_at >= ?
         ORDER BY RANDOM() LIMIT 1`
      )
      .all(params.language, freshCutoff)
  );

  const shouldTryLive = sources.length > 0 && (cachedRows.length === 0 || Math.random() < 0.45);

  if (shouldTryLive) {
    const shuffled = [...sources].sort(() => Math.random() - 0.5);
    for (const source of shuffled.slice(0, 2)) {
      try {
        const fetched = await fetchFromSource(source, targetLines);
        if (fetched) {
          const now = new Date().toISOString();
          db.prepare(
            `INSERT INTO snippet_cache (id, language, repo, file_path, sha, content, fetched_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).run(newId(), params.language, source.repo, fetched.filePath, fetched.sha, fetched.code, now);
          db.prepare("UPDATE github_sources SET last_fetched_at = ? WHERE id = ?").run(now, source.id);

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
    return {
      code: hit.content,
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

  // Fallback to any older cached snippet before procedural
  const staleHit = plain<{ repo: string; file_path: string; content: string }>(
    db
      .prepare(
        `SELECT repo, file_path, content FROM snippet_cache
         WHERE language = ? ORDER BY RANDOM() LIMIT 1`
      )
      .get(params.language)
  );
  if (staleHit) {
    return {
      code: staleHit.content,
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
