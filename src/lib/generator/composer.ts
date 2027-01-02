import type { LanguageId } from "../types";
import type { ProceduralModule } from "./ast";
import { createRng, type Rng } from "./prng";
import { toCamel, toKebab, toPascal, toSnake } from "./vocab";
import type { ArchetypeResult } from "./packs/shared";

type CompShape = "comp_sliding_window" | "comp_kv_parser" | "comp_retry_runner";

const SHAPES: readonly CompShape[] = [
  "comp_sliding_window",
  "comp_kv_parser",
  "comp_retry_runner",
];

const NON_COMPOSABLE = new Set<LanguageId>([
  "html",
  "css",
  "yaml",
  "json",
  "toml",
  "dockerfile",
  "terraform",
  "graphql",
  "regex",
  "cli",
]);

interface CompCtx {
  shape: CompShape;
  rng: Rng;
  mod: ProceduralModule;
  entityPascal: string;
  entityCamel: string;
  entitySnake: string;
  entityKebab: string;
  colCamel: string;
  colSnake: string;
  numCamel: string;
  numSnake: string;
  strCamel: string;
  strSnake: string;
  limit: number;
  windowMs: number;
  attempts: number;
  baseDelay: number;
  statusOk: string;
  statusAlt: string;
  errMsg: string;
  comment: string;
  maskHex: string;
  withTypes: boolean;
  withComments: boolean;
  symBoost: boolean;
}

function shapeMatchedComment(shape: CompShape, windowMs: number, attempts: number, errMsg: string): string {
  switch (shape) {
    case "comp_sliding_window":
      return `track counts inside rolling ${windowMs}ms window`;
    case "comp_kv_parser":
      return `parse delimited key=value pairs without mutating source`;
    case "comp_retry_runner":
      return `retry operation up to ${attempts} attempts on ${errMsg.replace(/[^a-z0-9 _-]/gi, "").slice(0, 24) || "failure"}`;
  }
}

function buildCtx(shape: CompShape, mod: ProceduralModule, rng: Rng): CompCtx {
  const fn = mod.functions[0]!;
  const windowMs = rng.pick([1000, 5000, 15000, 30000, 60000]);
  const attempts = rng.int(2, 6);
  return {
    shape,
    rng,
    mod,
    entityPascal: toPascal(mod.entityWords),
    entityCamel: toCamel(mod.entityWords),
    entitySnake: toSnake(mod.entityWords),
    entityKebab: toKebab(mod.entityWords),
    colCamel: toCamel(mod.collectionWords),
    colSnake: toSnake(mod.collectionWords),
    numCamel: toCamel(fn.numericField.words),
    numSnake: toSnake(fn.numericField.words),
    strCamel: toCamel(fn.stringField.words),
    strSnake: toSnake(fn.stringField.words),
    limit: fn.threshold,
    windowMs,
    attempts,
    baseDelay: rng.pick([50, 100, 150, 200, 250, 500]),
    statusOk: fn.statusOk,
    statusAlt: fn.statusFallback,
    errMsg: fn.errorMsg,
    comment: shapeMatchedComment(shape, windowMs, attempts, fn.errorMsg),
    maskHex: rng.pick(["0x0f", "0x1f", "0x3f", "0x7f", "0xff"]),
    withTypes: mod.includeTypes,
    withComments: mod.includeComments,
    symBoost: mod.symbolBoost,
  };
}

function finalize(lines: string[]): string {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(/\s+$/g, "");
    if (line === "" && (out.length === 0 || out[out.length - 1] === "")) continue;
    out.push(line);
  }
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out.join("\n");
}

function commentPrefix(lang: LanguageId): { open: string; close: string } {
  if (lang === "sql" || lang === "lua" || lang === "haskell") return { open: "-- ", close: "" };
  if (lang === "clojure") return { open: "; ", close: "" };
  if (lang === "ocaml") return { open: "(* ", close: " *)" };
  if (
    lang === "python" ||
    lang === "ruby" ||
    lang === "elixir" ||
    lang === "bash" ||
    lang === "r" ||
    lang === "julia" ||
    lang === "perl" ||
    lang === "powershell"
  ) {
    return { open: "# ", close: "" };
  }
  return { open: "// ", close: "" };
}

function composeJsTs(c: CompCtx, isTs: boolean): string {
  const t = isTs && c.withTypes;
  const lines: string[] = [];
  if (c.withComments) lines.push(`// ${c.comment}`);

  if (c.shape === "comp_sliding_window") {
    lines.push(`export class ${c.entityPascal}Limiter {`);
    lines.push(`  ${t ? "private " : ""}hits = new Map${t ? "<string, number[]>" : ""}();`);
    lines.push(`  constructor(${t ? "private readonly " : ""}max = ${c.limit}, ${t ? "private readonly " : ""}windowMs = ${c.windowMs}) {${t ? "" : " this.max = max; this.windowMs = windowMs; "}}`);
    lines.push(``);
    lines.push(`  allow(key${t ? ": string" : ""}, now = Date.now())${t ? ": boolean" : ""} {`);
    lines.push(`    const cutoff = now - this.windowMs;`);
    lines.push(`    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);`);
    if (c.symBoost) {
      lines.push(`    const ok = recent.length < this.max && ((recent.length & ${c.maskHex}) >= 0);`);
      lines.push(`    if (!ok) return false;`);
    } else {
      lines.push(`    if (recent.length >= this.max) return false;`);
    }
    lines.push(`    recent.push(now);`);
    lines.push(`    this.hits.set(key, recent);`);
    lines.push(`    return true;`);
    lines.push(`  }`);
    lines.push(`}`);
    return finalize(lines);
  }

  if (c.shape === "comp_kv_parser") {
    lines.push(`export function parse${c.entityPascal}Config(raw${t ? ": string" : ""})${t ? ": Record<string, string>" : ""} {`);
    lines.push(`  const out${t ? ": Record<string, string>" : ""} = {};`);
    lines.push(`  for (const line of raw.split("\\n")) {`);
    lines.push(`    const trimmed = line.trim();`);
    lines.push(`    if (!trimmed || trimmed.startsWith("#")) continue;`);
    lines.push(`    const sep = trimmed.indexOf("=");`);
    lines.push(`    if (sep <= 0) continue;`);
    lines.push(`    const key = trimmed.slice(0, sep).trim().toLowerCase();`);
    lines.push(`    const val = trimmed.slice(sep + 1).trim();`);
    if (c.symBoost) {
      lines.push(`    out[key] = val.startsWith('"') && val.endsWith('"') ? val.slice(1, -1) : (val || "${c.statusAlt}");`);
    } else {
      lines.push(`    out[key] = val;`);
    }
    lines.push(`  }`);
    lines.push(`  return out;`);
    lines.push(`}`);
    return finalize(lines);
  }

  // comp_retry_runner
  lines.push(`export async function run${c.entityPascal}WithRetry${t ? "<T>" : ""}(`);
  lines.push(`  task${t ? ": () => Promise<T>" : ""},`);
  lines.push(`  attempts = ${c.attempts},`);
  lines.push(`  baseMs = ${c.baseDelay}`);
  lines.push(`)${t ? ": Promise<T>" : ""} {`);
  lines.push(`  let lastError${t ? ": unknown" : ""} = null;`);
  lines.push(`  for (let i = 0; i < attempts; i++) {`);
  lines.push(`    try {`);
  lines.push(`      return await task();`);
  lines.push(`    } catch (err) {`);
  lines.push(`      lastError = err;`);
  const waitExpr = c.symBoost ? `baseMs * (1 << i)` : `baseMs * (i + 1)`;
  lines.push(`      await new Promise((r) => setTimeout(r, ${waitExpr}));`);
  lines.push(`    }`);
  lines.push(`  }`);
  lines.push(`  throw lastError ?? new Error("${c.errMsg}");`);
  lines.push(`}`);
  return finalize(lines);
}

function composePython(c: CompCtx): string {
  const t = c.withTypes;
  const lines: string[] = [];
  if (c.withComments) lines.push(`# ${c.comment}`);

  if (c.shape === "comp_sliding_window") {
    lines.push(`from collections import defaultdict, deque`);
    lines.push(``);
    lines.push(`class ${c.entityPascal}Window:`);
    lines.push(`    def __init__(self, limit${t ? ": int" : ""} = ${c.limit}, span_sec${t ? ": float" : ""} = ${(c.windowMs / 1000).toFixed(1)})${t ? " -> None" : ""}:`);
    lines.push(`        self.limit = limit`);
    lines.push(`        self.span_sec = span_sec`);
    lines.push(`        self._buckets = defaultdict(deque)`);
    lines.push(``);
    lines.push(`    def allow(self, key${t ? ": str" : ""}, now${t ? ": float" : ""})${t ? " -> bool" : ""}:`);
    lines.push(`        q = self._buckets[key]`);
    lines.push(`        cutoff = now - self.span_sec`);
    lines.push(`        while q and q[0] <= cutoff:`);
    lines.push(`            q.popleft()`);
    lines.push(`        if len(q) >= self.limit:`);
    lines.push(`            return False`);
    lines.push(`        q.append(now)`);
    lines.push(`        return True`);
    return finalize(lines);
  }

  if (c.shape === "comp_kv_parser") {
    lines.push(`def parse_${c.entitySnake}_pairs(text${t ? ": str" : ""})${t ? " -> dict[str, str]" : ""}:`);
    lines.push(`    parsed${t ? ": dict[str, str]" : ""} = {}`);
    lines.push(`    for raw_line in text.splitlines():`);
    lines.push(`        line = raw_line.strip()`);
    lines.push(`        if not line or line.startswith("#") or "=" not in line:`);
    lines.push(`            continue`);
    lines.push(`        key, value = line.split("=", 1)`);
    if (c.symBoost) {
      lines.push(`        clean = value.strip().strip('"') or "${c.statusAlt}"`);
      lines.push(`        parsed[key.strip().lower()] = clean`);
    } else {
      lines.push(`        parsed[key.strip().lower()] = value.strip()`);
    }
    lines.push(`    return parsed`);
    return finalize(lines);
  }

  // comp_retry_runner
  lines.push(`import time`);
  lines.push(``);
  lines.push(`def retry_${c.entitySnake}(fn, attempts${t ? ": int" : ""} = ${c.attempts}, delay${t ? ": float" : ""} = ${(c.baseDelay / 1000).toFixed(2)}):`);
  lines.push(`    last_err = None`);
  lines.push(`    for attempt in range(attempts):`);
  lines.push(`        try:`);
  lines.push(`            return fn()`);
  lines.push(`        except Exception as exc:`);
  lines.push(`            last_err = exc`);
  lines.push(`            wait = delay * ${c.symBoost ? `(1 << attempt)` : `(attempt + 1)`}`);
  lines.push(`            time.sleep(wait)`);
  lines.push(`    raise RuntimeError("${c.errMsg}") from last_err`);
  return finalize(lines);
}

function composeRust(c: CompCtx): string {
  const lines: string[] = [];
  if (c.withComments) lines.push(`// ${c.comment}`);

  if (c.shape === "comp_sliding_window") {
    lines.push(`use std::collections::VecDeque;`);
    lines.push(``);
    lines.push(`pub struct ${c.entityPascal}Window {`);
    lines.push(`    events: VecDeque<u64>,`);
    lines.push(`    limit: usize,`);
    lines.push(`    span_ms: u64,`);
    lines.push(`}`);
    lines.push(``);
    lines.push(`impl ${c.entityPascal}Window {`);
    lines.push(`    pub fn allow(&mut self, now: u64) -> bool {`);
    lines.push(`        let cutoff = now.saturating_sub(self.span_ms);`);
    lines.push(`        while self.events.front().is_some_and(|&t| t <= cutoff) {`);
    lines.push(`            self.events.pop_front();`);
    lines.push(`        }`);
    lines.push(`        if self.events.len() >= self.limit { return false; }`);
    lines.push(`        self.events.push_back(now);`);
    lines.push(`        true`);
    lines.push(`    }`);
    lines.push(`}`);
    return finalize(lines);
  }

  if (c.shape === "comp_kv_parser") {
    lines.push(`use std::collections::HashMap;`);
    lines.push(``);
    lines.push(`pub fn parse_${c.entitySnake}(raw: &str) -> HashMap<String, String> {`);
    lines.push(`    let mut map = HashMap::new();`);
    lines.push(`    for line in raw.lines() {`);
    lines.push(`        let trimmed = line.trim();`);
    lines.push(`        if trimmed.is_empty() || trimmed.starts_with('#') { continue; }`);
    lines.push(`        if let Some((k, v)) = trimmed.split_once('=') {`);
    lines.push(`            map.insert(k.trim().to_lowercase(), v.trim().to_string());`);
    lines.push(`        }`);
    lines.push(`    }`);
    lines.push(`    map`);
    lines.push(`}`);
    return finalize(lines);
  }

  lines.push(`pub fn retry_${c.entitySnake}<T, E, F>(attempts: usize, mut task: F) -> Result<T, E>`);
  lines.push(`where`);
  lines.push(`    F: FnMut(usize) -> Result<T, E>,`);
  lines.push(`{`);
  lines.push(`    for attempt in 1..=attempts {`);
  lines.push(`        match task(attempt) {`);
  lines.push(`            Ok(val) => return Ok(val),`);
  lines.push(`            Err(err) if attempt == attempts => return Err(err),`);
  lines.push(`            Err(_) => continue,`);
  lines.push(`        }`);
  lines.push(`    }`);
  lines.push(`    unreachable!()`);
  lines.push(`}`);
  return finalize(lines);
}

function composeGo(c: CompCtx): string {
  const lines: string[] = [];
  if (c.withComments) lines.push(`// ${c.comment}`);

  if (c.shape === "comp_sliding_window") {
    lines.push(`func allow${c.entityPascal}(events []int64, now int64, span int64, limit int) ([]int64, bool) {`);
    lines.push(`    cutoff := now - span`);
    lines.push(`    kept := events[:0]`);
    lines.push(`    for _, ts := range events {`);
    lines.push(`        if ts > cutoff {`);
    lines.push(`            kept = append(kept, ts)`);
    lines.push(`        }`);
    lines.push(`    }`);
    lines.push(`    if len(kept) >= limit { return kept, false }`);
    lines.push(`    return append(kept, now), true`);
    lines.push(`}`);
    return finalize(lines);
  }

  if (c.shape === "comp_kv_parser") {
    lines.push(`func parse${c.entityPascal}(raw string) map[string]string {`);
    lines.push(`    out := make(map[string]string)`);
    lines.push(`    for _, line := range strings.Split(raw, "\\n") {`);
    lines.push(`        trimmed := strings.TrimSpace(line)`);
    lines.push(`        if trimmed == "" || strings.HasPrefix(trimmed, "#") { continue }`);
    lines.push(`        k, v, ok := strings.Cut(trimmed, "=")`);
    lines.push(`        if !ok { continue }`);
    lines.push(`        out[strings.ToLower(strings.TrimSpace(k))] = strings.TrimSpace(v)`);
    lines.push(`    }`);
    lines.push(`    return out`);
    lines.push(`}`);
    return finalize(lines);
  }

  lines.push(`func retry${c.entityPascal}(attempts int, task func(int) error) error {`);
  lines.push(`    var lastErr error`);
  lines.push(`    for i := 0; i < attempts; i++ {`);
  lines.push(`        if err := task(i + 1); err == nil {`);
  lines.push(`            return nil`);
  lines.push(`        } else {`);
  lines.push(`            lastErr = err`);
  lines.push(`        }`);
  lines.push(`        time.Sleep(time.Duration(${c.baseDelay}*(1<<i)) * time.Millisecond)`);
  lines.push(`    }`);
  lines.push(`    return lastErr`);
  lines.push(`}`);
  return finalize(lines);
}

function composeGeneric(c: CompCtx, lang: LanguageId): string {
  const cp = commentPrefix(lang);
  const lines: string[] = [];
  if (c.withComments) lines.push(`${cp.open}${c.comment}${cp.close}`);

  switch (lang) {
    case "c":
    case "cpp":
      if (c.shape === "comp_sliding_window") {
        lines.push(`int check_${c.entitySnake}_window(const long *ts, size_t n, long cutoff, int limit) {`);
        lines.push(`    int active = 0;`);
        lines.push(`    for (size_t i = 0; i < n; ++i) {`);
        lines.push(`        if (ts[i] > cutoff) active++;`);
        lines.push(`    }`);
        lines.push(`    return active < limit ? 1 : 0;`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`const char *find_${c.entitySnake}_sep(const char *line) {`);
        lines.push(`    if (!line || *line == '#') return NULL;`);
        lines.push(`    for (const char *p = line; *p != '\\0'; ++p) {`);
        lines.push(`        if (*p == '=') return p + 1;`);
        lines.push(`    }`);
        lines.push(`    return NULL;`);
        lines.push(`}`);
      } else {
        lines.push(`int retry_${c.entitySnake}(int (*fn)(int), int max_tries) {`);
        lines.push(`    for (int i = 1; i <= max_tries; ++i) {`);
        lines.push(`        if (fn(i) == 0) return 0;`);
        lines.push(`    }`);
        lines.push(`    return -1;`);
        lines.push(`}`);
      }
      break;
    case "java":
    case "csharp": {
      const len = lang === "csharp" ? "Length" : "length";
      const str = lang === "csharp" ? "string" : "String";
      if (c.shape === "comp_sliding_window") {
        lines.push(`public static bool Allow${c.entityPascal}(long[] stamps, long cutoff, int limit) {`.replace("bool", lang === "java" ? "boolean" : "bool"));
        lines.push(`    int count = 0;`);
        lines.push(`    for (int i = 0; i < stamps.${len}; i++) {`);
        lines.push(`        if (stamps[i] > cutoff) count++;`);
        lines.push(`    }`);
        lines.push(`    return count < limit;`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`public static ${str} Extract${c.entityPascal}Value(${str} line) {`);
        lines.push(`    if (line == null || line.StartsWith("#")) return "";`.replace("StartsWith", lang === "java" ? "startsWith" : "StartsWith"));
        lines.push(`    int eq = line.IndexOf('=');`.replace("IndexOf", lang === "java" ? "indexOf" : "IndexOf"));
        lines.push(`    return eq > 0 ? line.Substring(eq + 1).Trim() : "";`.replace("Substring", lang === "java" ? "substring" : "Substring").replace("Trim", lang === "java" ? "trim" : "Trim"));
        lines.push(`}`);
      } else {
        lines.push(`public static int Compute${c.entityPascal}Backoff(int attempt, int baseMs) {`);
        lines.push(`    int exp = Math.${lang === "java" ? "min" : "Min"}(attempt, 5);`);
        lines.push(`    return baseMs * (1 << exp);`);
        lines.push(`}`);
      }
      break;
    }
    case "php":
      if (c.shape === "comp_sliding_window") {
        lines.push(`function allow${c.entityPascal}(array $stamps, int $cutoff, int $limit = ${c.limit}): bool {`);
        lines.push(`    $active = array_filter($stamps, fn($ts) => $ts > $cutoff);`);
        lines.push(`    return count($active) < $limit;`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`function parse${c.entityPascal}(string $raw): array {`);
        lines.push(`    $out = [];`);
        lines.push(`    foreach (explode("\\n", $raw) as $line) {`);
        lines.push(`        if (!str_contains($line, "=")) continue;`);
        lines.push(`        [$k, $v] = explode("=", $line, 2);`);
        lines.push(`        $out[strtolower(trim($k))] = trim($v);`);
        lines.push(`    }`);
        lines.push(`    return $out;`);
        lines.push(`}`);
      } else {
        lines.push(`function backoff${c.entityPascal}(int $attempt, int $baseMs = ${c.baseDelay}): int {`);
        lines.push(`    return $baseMs * (1 << min($attempt, 5));`);
        lines.push(`}`);
      }
      break;
    case "ruby":
      if (c.shape === "comp_sliding_window") {
        lines.push(`def allow_${c.entitySnake}(stamps, cutoff, limit = ${c.limit})`);
        lines.push(`  recent = stamps.select { |ts| ts > cutoff }`);
        lines.push(`  recent.length < limit`);
        lines.push(`end`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`def parse_${c.entitySnake}(raw)`);
        lines.push(`  raw.each_line.each_with_object({}) do |line, out|`);
        lines.push(`    next unless line.include?("=")`);
        lines.push(`    k, v = line.split("=", 2)`);
        lines.push(`    out[k.strip.downcase] = v.strip`);
        lines.push(`  end`);
        lines.push(`end`);
      } else {
        lines.push(`def retry_${c.entitySnake}(attempts = ${c.attempts})`);
        lines.push(`  tries = 0`);
        lines.push(`  begin`);
        lines.push(`    tries += 1`);
        lines.push(`    yield tries`);
        lines.push(`  rescue StandardError`);
        lines.push(`    retry if tries < attempts`);
        lines.push(`    raise`);
        lines.push(`  end`);
        lines.push(`end`);
      }
      break;
    case "sql":
      if (c.shape === "comp_sliding_window") {
        const tbl = c.rng.pick(c.mod.pack.tables);
        lines.push(`SELECT user_id, COUNT(*) AS hits`);
        lines.push(`FROM ${tbl}`);
        lines.push(`WHERE created_at >= NOW() - INTERVAL '${Math.max(1, Math.round(c.windowMs / 1000))} seconds'`);
        lines.push(`GROUP BY user_id`);
        lines.push(`HAVING COUNT(*) >= ${c.limit};`);
      } else if (c.shape === "comp_kv_parser") {
        const tbl = c.rng.pick(c.mod.pack.tables);
        lines.push(`SELECT SPLIT_PART(entry, '=', 1) AS k, SPLIT_PART(entry, '=', 2) AS v`);
        lines.push(`FROM ${tbl}`);
        lines.push(`WHERE entry LIKE '%=%'`);
        lines.push(`ORDER BY k ASC;`);
      } else {
        const tbl = c.rng.pick(c.mod.pack.tables);
        lines.push(`UPDATE ${tbl}`);
        lines.push(`SET attempts = attempts + 1, status = '${c.statusAlt}'`);
        lines.push(`WHERE attempts < ${c.attempts} AND status = '${c.statusOk}'`);
        lines.push(`RETURNING id, attempts;`);
      }
      break;
    case "bash":
      if (c.shape === "comp_sliding_window") {
        lines.push(`limit_${c.entitySnake}() {`);
        lines.push(`  local count="\${1:-0}" max="\${2:-${c.limit}}"`);
        lines.push(`  [[ "$count" -lt "$max" ]] && echo "${c.statusOk}" || echo "${c.statusAlt}"`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`parse_${c.entitySnake}() {`);
        lines.push(`  while IFS='=' read -r key val; do`);
        lines.push(`    [[ -z "$key" || "$key" == \#* ]] && continue`);
        lines.push(`    printf '%s=%s\\n' "$key" "$val"`);
        lines.push(`  done`);
        lines.push(`}`);
      } else {
        lines.push(`retry_${c.entitySnake}() {`);
        lines.push(`  local n=0 max="${c.attempts}"`);
        lines.push(`  until "$@"; do`);
        lines.push(`    n=$((n + 1)); [[ "$n" -ge "$max" ]] && return 1`);
        lines.push(`    sleep 1`);
        lines.push(`  done`);
        lines.push(`}`);
      }
      break;
    case "swift":
      if (c.shape === "comp_sliding_window") {
        lines.push(`func allow${c.entityPascal}(_ stamps: [Int], cutoff: Int, limit: Int = ${c.limit}) -> Bool {`);
        lines.push(`    let active = stamps.filter { $0 > cutoff }`);
        lines.push(`    return active.count < limit`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`func parse${c.entityPascal}(_ line: String) -> (String, String)? {`);
        lines.push(`    guard let idx = line.firstIndex(of: "=") else { return nil }`);
        lines.push(`    let key = String(line[..<idx]).lowercased()`);
        lines.push(`    let val = String(line[line.index(after: idx)...])`);
        lines.push(`    return (key, val)`);
        lines.push(`}`);
      } else {
        lines.push(`func backoff${c.entityPascal}(attempt: Int, baseMs: Int = ${c.baseDelay}) -> Int {`);
        lines.push(`    baseMs * (1 << min(attempt, 5))`);
        lines.push(`}`);
      }
      break;
    case "kotlin":
      if (c.shape === "comp_sliding_window") {
        lines.push(`fun allow${c.entityPascal}(stamps: List<Long>, cutoff: Long, limit: Int = ${c.limit}): Boolean {`);
        lines.push(`    return stamps.count { it > cutoff } < limit`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`fun parse${c.entityPascal}(raw: String): Map<String, String> =`);
        lines.push(`    raw.lineSequence()`);
        lines.push(`        .filter { "=" in it && !it.startsWith("#") }`);
        lines.push(`        .associate { it.substringBefore("=").trim() to it.substringAfter("=").trim() }`);
      } else {
        lines.push(`fun backoff${c.entityPascal}(attempt: Int, baseMs: Int = ${c.baseDelay}): Int =`);
        lines.push(`    baseMs shl attempt.coerceAtMost(5)`);
      }
      break;
    case "dart":
      if (c.shape === "comp_sliding_window") {
        lines.push(`bool allow${c.entityPascal}(List<int> stamps, int cutoff, {int limit = ${c.limit}}) {`);
        lines.push(`  final recent = stamps.where((ts) => ts > cutoff).length;`);
        lines.push(`  return recent < limit;`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`Map<String, String> parse${c.entityPascal}(String raw) {`);
        lines.push(`  final map = <String, String>{};`);
        lines.push(`  for (final line in raw.split('\\n')) {`);
        lines.push(`    final idx = line.indexOf('=');`);
        lines.push(`    if (idx > 0) map[line.substring(0, idx).trim()] = line.substring(idx + 1).trim();`);
        lines.push(`  }`);
        lines.push(`  return map;`);
        lines.push(`}`);
      } else {
        lines.push(`int backoff${c.entityPascal}(int attempt, {int baseMs = ${c.baseDelay}}) {`);
        lines.push(`  final exp = attempt > 5 ? 5 : attempt;`);
        lines.push(`  return baseMs * (1 << exp);`);
        lines.push(`}`);
      }
      break;
    case "elixir":
      if (c.shape === "comp_sliding_window") {
        lines.push(`defmodule ${c.entityPascal}Window do`);
        lines.push(`  def allow?(stamps, cutoff, limit \\\\ ${c.limit}) do`);
        lines.push(`    Enum.count(stamps, &(&1 > cutoff)) < limit`);
        lines.push(`  end`);
        lines.push(`end`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`defmodule ${c.entityPascal}Parser do`);
        lines.push(`  def parse(line) do`);
        lines.push(`    case String.split(line, "=", parts: 2) do`);
        lines.push(`      [k, v] -> {:ok, String.trim(k), String.trim(v)}`);
        lines.push(`      _ -> :error`);
        lines.push(`    end`);
        lines.push(`  end`);
        lines.push(`end`);
      } else {
        lines.push(`defmodule ${c.entityPascal}Retry do`);
        lines.push(`  def backoff(attempt, base_ms \\\\ ${c.baseDelay}) do`);
        lines.push(`    base_ms * Integer.pow(2, min(attempt, 5))`);
        lines.push(`  end`);
        lines.push(`end`);
      }
      break;
    case "zig":
      if (c.shape === "comp_sliding_window") {
        lines.push(`pub fn allow${c.entityPascal}(stamps: []const i64, cutoff: i64, limit: usize) bool {`);
        lines.push(`    var active: usize = 0;`);
        lines.push(`    for (stamps) |ts| { if (ts > cutoff) active += 1; }`);
        lines.push(`    return active < limit;`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`pub fn find${c.entityPascal}Eq(line: []const u8) ?usize {`);
        lines.push(`    for (line, 0..) |ch, i| { if (ch == '=') return i; }`);
        lines.push(`    return null;`);
        lines.push(`}`);
      } else {
        lines.push(`pub fn backoff${c.entityPascal}(attempt: u5, base_ms: u32) u32 {`);
        lines.push(`    const shift: u5 = if (attempt > 5) 5 else attempt;`);
        lines.push(`    return base_ms << shift;`);
        lines.push(`}`);
      }
      break;
    case "scala":
      if (c.shape === "comp_sliding_window") {
        lines.push(`def allow${c.entityPascal}(stamps: Seq[Long], cutoff: Long, limit: Int = ${c.limit}): Boolean =`);
        lines.push(`  stamps.count(_ > cutoff) < limit`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`def parse${c.entityPascal}(raw: String): Map[String, String] =`);
        lines.push(`  raw.linesIterator.flatMap { line =>`);
        lines.push(`    line.split("=", 2) match {`);
        lines.push(`      case Array(k, v) => Some(k.trim -> v.trim)`);
        lines.push(`      case _ => None`);
        lines.push(`    }`);
        lines.push(`  }.toMap`);
      } else {
        lines.push(`def backoff${c.entityPascal}(attempt: Int, baseMs: Int = ${c.baseDelay}): Int =`);
        lines.push(`  baseMs * (1 << math.min(attempt, 5))`);
      }
      break;
    case "lua":
      if (c.shape === "comp_sliding_window") {
        lines.push(`local function allow_${c.entitySnake}(stamps, cutoff, limit)`);
        lines.push(`  local active = 0`);
        lines.push(`  for _, ts in ipairs(stamps) do`);
        lines.push(`    if ts > cutoff then active = active + 1 end`);
        lines.push(`  end`);
        lines.push(`  return active < (limit or ${c.limit})`);
        lines.push(`end`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`local function parse_${c.entitySnake}(line)`);
        lines.push(`  local k, v = line:match("^%s*([^=]+)%s*=%s*(.-)%s*$")`);
        lines.push(`  if not k then return nil end`);
        lines.push(`  return k:lower(), v`);
        lines.push(`end`);
      } else {
        lines.push(`local function backoff_${c.entitySnake}(attempt, base_ms)`);
        lines.push(`  local exp = math.min(attempt, 5)`);
        lines.push(`  return (base_ms or ${c.baseDelay}) * (2 ^ exp)`);
        lines.push(`end`);
      }
      break;
    case "haskell":
      if (c.shape === "comp_sliding_window") {
        if (c.withTypes) lines.push(`allow${c.entityPascal} :: Int -> Int -> [Int] -> Bool`);
        lines.push(`allow${c.entityPascal} cutoff limit stamps = length (filter (> cutoff) stamps) < limit`);
      } else if (c.shape === "comp_kv_parser") {
        if (c.withTypes) lines.push(`split${c.entityPascal} :: String -> (String, String)`);
        lines.push(`split${c.entityPascal} s = let (k, v) = break (== '=') s in (k, drop 1 v)`);
      } else {
        if (c.withTypes) lines.push(`backoff${c.entityPascal} :: Int -> Int -> Int`);
        lines.push(`backoff${c.entityPascal} baseMs attempt = baseMs * (2 ^ min attempt 5)`);
      }
      break;
    case "solidity":
      if (c.shape === "comp_sliding_window") {
        lines.push(`contract ${c.entityPascal}Guard {`);
        lines.push(`    mapping(address => uint256) public lastSeen;`);
        lines.push(`    function check(uint256 cooldown) external {`);
        lines.push(`        require(block.timestamp >= lastSeen[msg.sender] + cooldown, "rate limited");`);
        lines.push(`        lastSeen[msg.sender] = block.timestamp;`);
        lines.push(`    }`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`contract ${c.entityPascal}Store {`);
        lines.push(`    mapping(bytes32 => bytes32) public entries;`);
        lines.push(`    function setEntry(bytes32 key, bytes32 val) external {`);
        lines.push(`        require(key != bytes32(0), "empty key");`);
        lines.push(`        entries[key] = val;`);
        lines.push(`    }`);
        lines.push(`}`);
      } else {
        lines.push(`contract ${c.entityPascal}Backoff {`);
        lines.push(`    function delay(uint256 attempt, uint256 baseSec) external pure returns (uint256) {`);
        lines.push(`        uint256 exp = attempt > 5 ? 5 : attempt;`);
        lines.push(`        return baseSec * (1 << exp);`);
        lines.push(`    }`);
        lines.push(`}`);
      }
      break;
    case "r":
      if (c.shape === "comp_sliding_window") {
        lines.push(`allow_${c.entitySnake} <- function(stamps, cutoff, limit = ${c.limit}) {`);
        lines.push(`  recent <- stamps[stamps > cutoff]`);
        lines.push(`  length(recent) < limit`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`parse_${c.entitySnake} <- function(lines) {`);
        lines.push(`  keep <- lines[grepl("=", lines) & !startsWith(trimws(lines), "#")]`);
        lines.push(`  parts <- strsplit(keep, "=", fixed = TRUE)`);
        lines.push(`  stats::setNames(trimws(vapply(parts, "[", "", 2)), tolower(trimws(vapply(parts, "[", "", 1))))`);
        lines.push(`}`);
      } else {
        lines.push(`backoff_${c.entitySnake} <- function(attempt, base_ms = ${c.baseDelay}) {`);
        lines.push(`  base_ms * (2 ^ min(attempt, 5))`);
        lines.push(`}`);
      }
      break;
    case "julia":
      if (c.shape === "comp_sliding_window") {
        lines.push(`function allow_${c.entitySnake}(stamps, cutoff; limit = ${c.limit})`);
        lines.push(`    count(>(cutoff), stamps) < limit`);
        lines.push(`end`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`function parse_${c.entitySnake}(raw)`);
        lines.push(`    out = Dict{String, String}()`);
        lines.push(`    for line in split(raw, '\\n')`);
        lines.push(`        occursin('=', line) || continue`);
        lines.push(`        k, v = split(line, '=', limit = 2)`);
        lines.push(`        out[lowercase(strip(k))] = strip(v)`);
        lines.push(`    end`);
        lines.push(`    return out`);
        lines.push(`end`);
      } else {
        lines.push(`backoff_${c.entitySnake}(attempt; base_ms = ${c.baseDelay}) = base_ms << min(attempt, 5)`);
      }
      break;
    case "ocaml":
      if (c.shape === "comp_sliding_window") {
        lines.push(`let allow_${c.entitySnake} ~cutoff ~limit stamps =`);
        lines.push(`  List.length (List.filter (fun ts -> ts > cutoff) stamps) < limit`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`let parse_${c.entitySnake} line =`);
        lines.push(`  match String.split_on_char '=' line with`);
        lines.push(`  | k :: rest -> Some (String.trim k, String.trim (String.concat "=" rest))`);
        lines.push(`  | [] -> None`);
      } else {
        lines.push(`let backoff_${c.entitySnake} ~base_ms attempt =`);
        lines.push(`  base_ms lsl (min attempt 5)`);
      }
      break;
    case "fsharp":
      if (c.shape === "comp_sliding_window") {
        lines.push(`let allow${c.entityPascal} cutoff limit stamps =`);
        lines.push(`    stamps |> List.filter (fun ts -> ts > cutoff) |> List.length < limit`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`let parse${c.entityPascal} (line: string) =`);
        lines.push(`    match line.Split('=', 2) with`);
        lines.push(`    | [| k; v |] -> Some (k.Trim().ToLowerInvariant(), v.Trim())`);
        lines.push(`    | _ -> None`);
      } else {
        lines.push(`let backoff${c.entityPascal} baseMs attempt =`);
        lines.push(`    baseMs <<< min attempt 5`);
      }
      break;
    case "clojure":
      if (c.shape === "comp_sliding_window") {
        lines.push(`(defn allow-${c.entityKebab}`);
        lines.push(`  [stamps cutoff limit]`);
        lines.push(`  (< (count (filter #(> % cutoff) stamps)) limit))`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`(defn parse-${c.entityKebab}`);
        lines.push(`  [line]`);
        lines.push(`  (let [[k v] (clojure.string/split line #"=" 2)]`);
        lines.push(`    (when (and k v) [(clojure.string/trim k) (clojure.string/trim v)])))`);
      } else {
        lines.push(`(defn backoff-${c.entityKebab}`);
        lines.push(`  [attempt base-ms]`);
        lines.push(`  (* base-ms (bit-shift-left 1 (min attempt 5))))`);
      }
      break;
    case "perl":
      if (c.shape === "comp_sliding_window") {
        lines.push(`sub allow_${c.entitySnake} {`);
        lines.push(`    my ($stamps, $cutoff, $limit) = @_;`);
        lines.push(`    my @recent = grep { $_ > $cutoff } @$stamps;`);
        lines.push(`    return scalar(@recent) < ($limit // ${c.limit});`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`sub parse_${c.entitySnake} {`);
        lines.push(`    my ($line) = @_;`);
        lines.push(`    return unless $line =~ /^\\s*([^=]+?)\\s*=\\s*(.*?)\\s*$/;`);
        lines.push(`    return (lc($1), $2);`);
        lines.push(`}`);
      } else {
        lines.push(`sub backoff_${c.entitySnake} {`);
        lines.push(`    my ($attempt, $base_ms) = @_;`);
        lines.push(`    my $exp = $attempt > 5 ? 5 : $attempt;`);
        lines.push(`    return ($base_ms // ${c.baseDelay}) << $exp;`);
        lines.push(`}`);
      }
      break;
    case "groovy":
      if (c.shape === "comp_sliding_window") {
        lines.push(`boolean allow${c.entityPascal}(List<Long> stamps, long cutoff, int limit = ${c.limit}) {`);
        lines.push(`    return stamps.count { it > cutoff } < limit`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`Map<String, String> parse${c.entityPascal}(String raw) {`);
        lines.push(`    raw.readLines().findAll { it.contains('=') }.collectEntries {`);
        lines.push(`        def (k, v) = it.split('=', 2)`);
        lines.push(`        [(k.trim().toLowerCase()): v.trim()]`);
        lines.push(`    }`);
        lines.push(`}`);
      } else {
        lines.push(`int backoff${c.entityPascal}(int attempt, int baseMs = ${c.baseDelay}) {`);
        lines.push(`    return baseMs << Math.min(attempt, 5)`);
        lines.push(`}`);
      }
      break;
    case "powershell":
      if (c.shape === "comp_sliding_window") {
        lines.push(`function Test-${c.entityPascal}Limit {`);
        lines.push(`    param([long[]]$Stamps, [long]$Cutoff, [int]$Limit = ${c.limit})`);
        lines.push(`    return @($Stamps | Where-Object { $_ -gt $Cutoff }).Count -lt $Limit`);
        lines.push(`}`);
      } else if (c.shape === "comp_kv_parser") {
        lines.push(`function ConvertFrom-${c.entityPascal}Line {`);
        lines.push(`    param([string]$Line)`);
        lines.push(`    $k, $v = $Line.Split("=", 2)`);
        lines.push(`    return @{ Key = $k.Trim().ToLower(); Value = $v.Trim() }`);
        lines.push(`}`);
      } else {
        lines.push(`function Get-${c.entityPascal}Backoff {`);
        lines.push(`    param([int]$Attempt, [int]$BaseMs = ${c.baseDelay})`);
        lines.push(`    return $BaseMs * [math]::Pow(2, [math]::Min($Attempt, 5))`);
        lines.push(`}`);
      }
      break;
  }
  return finalize(lines);
}

export function composeProceduralCode(
  language: LanguageId,
  mod: ProceduralModule
): ArchetypeResult | null {
  if (NON_COMPOSABLE.has(language)) return null;
  const excludeSet = new Set(mod.excludeArchetypes);
  const avail = SHAPES.filter((s) => !excludeSet.has(`${s}_${language}`));
  if (avail.length === 0) return null;

  const rng = createRng(mod.seed ^ 0x51a7);
  const shape = rng.pick(avail);
  const c = buildCtx(shape, mod, rng);

  let code: string;
  if (language === "typescript" || language === "javascript") {
    code = composeJsTs(c, language === "typescript");
  } else if (language === "python") {
    code = composePython(c);
  } else if (language === "rust") {
    code = composeRust(c);
  } else if (language === "go") {
    code = composeGo(c);
  } else {
    code = composeGeneric(c, language);
  }

  return {
    code,
    archetype: `${shape}_${language}`,
  };
}
