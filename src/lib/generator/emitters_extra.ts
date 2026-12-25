import { toCamel, toKebab, toPascal, toSnake } from "./vocab";
import { createRng } from "./prng";
import type { ProceduralModule } from "./ast";
import { clampToTargetLines, mapType } from "./emitters";

/* ──────────────────────────────────────────────────────────
 * Extra pattern emitters for core languages (more variety!)
 * ────────────────────────────────────────────────────────── */

export function emitExtraTypeScript(mod: ProceduralModule, style: number): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);
  const fn = mod.functions[0]!;
  const numF = toCamel(fn.numericField.words);
  const strF = toCamel(fn.stringField.words);

  if (style === 3) {
    // Exponential backoff retry helper
    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`export async function retry${entity}<T>(`);
    lines.push(`  task: () => Promise<T>,`);
    lines.push(`  maxAttempts = ${fn.stepLimit},`);
    lines.push(`  baseDelayMs = ${fn.threshold}`);
    lines.push(`): Promise<T> {`);
    lines.push(`  let lastError: unknown;`);
    lines.push(`  for (let attempt = 0; attempt < maxAttempts; attempt++) {`);
    lines.push(`    try {`);
    lines.push(`      return await task();`);
    lines.push(`    } catch (err) {`);
    lines.push(`      lastError = err;`);
    lines.push(`      const wait = baseDelayMs * 2 ** attempt;`);
    lines.push(`      await new Promise((r) => setTimeout(r, wait));`);
    lines.push(`    }`);
    lines.push(`  }`);
    lines.push(`  throw lastError ?? new Error("${fn.errorMsg}");`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (style === 4) {
    // Binary search on sorted domain objects
    if (mod.includeComments) lines.push(`// locate first ${toSnake(mod.entityWords)} at or above target`);
    lines.push(`export function find${entity}Index(`);
    lines.push(`  ${col}: readonly { ${numF}: number }[],`);
    lines.push(`  target: number`);
    lines.push(`): number {`);
    lines.push(`  let low = 0;`);
    lines.push(`  let high = ${col}.length;`);
    lines.push(`  while (low < high) {`);
    lines.push(`    const mid = (low + high) >>> 1;`);
    lines.push(`    if (${col}[mid]!.${numF} < target) {`);
    lines.push(`      low = mid + 1;`);
    lines.push(`    } else {`);
    lines.push(`      high = mid;`);
    lines.push(`    }`);
    lines.push(`  }`);
    lines.push(`  return low;`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  // style === 5: Typed EventBus / Pub-Sub
  if (mod.includeComments) lines.push(`// lightweight typed emitter for ${mod.pack.name} events`);
  lines.push(`type Handler<T> = (payload: T) => void;`);
  lines.push("");
  lines.push(`export class ${entity}Bus<T extends { ${strF}: string }> {`);
  lines.push(`  private listeners = new Map<string, Set<Handler<T>>>();`);
  lines.push("");
  lines.push(`  on(topic: string, fn: Handler<T>): () => void {`);
  lines.push(`    const group = this.listeners.get(topic) ?? new Set();`);
  lines.push(`    group.add(fn);`);
  lines.push(`    this.listeners.set(topic, group);`);
  lines.push(`    return () => group.delete(fn);`);
  lines.push(`  }`);
  lines.push("");
  lines.push(`  emit(topic: string, payload: T): void {`);
  lines.push(`    this.listeners.get(topic)?.forEach((fn) => fn(payload));`);
  lines.push(`  }`);
  lines.push(`}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitExtraJavaScript(mod: ProceduralModule, style: number): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);
  const fn = mod.functions[0]!;
  const numF = toCamel(fn.numericField.words);
  const strF = toCamel(fn.stringField.words);

  if (style === 1) {
    // Sliding window / debounce helper
    if (mod.includeComments) lines.push(`// coalesce rapid ${mod.pack.name} updates into one call`);
    lines.push(`export function debounce${entity}(fn, delay = ${fn.threshold}) {`);
    lines.push(`  let timer = null;`);
    lines.push(`  return (...args) => {`);
    lines.push(`    if (timer) clearTimeout(timer);`);
    lines.push(`    timer = setTimeout(() => {`);
    lines.push(`      timer = null;`);
    lines.push(`      fn(...args);`);
    lines.push(`    }, delay);`);
    lines.push(`  };`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (style === 2) {
    // Chunk array into fixed batches
    if (mod.includeComments) lines.push(`// split ${col} into fixed-size batches`);
    lines.push(`export function chunk${entity}(${col}, size = ${fn.stepLimit}) {`);
    lines.push(`  if (!Array.isArray(${col}) || size <= 0) return [];`);
    lines.push(`  const batches = [];`);
    lines.push(`  for (let i = 0; i < ${col}.length; i += size) {`);
    lines.push(`    batches.push(${col}.slice(i, i + size));`);
    lines.push(`  }`);
    lines.push(`  return batches;`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  // style === 3: Simple LRU cache map
  if (mod.includeComments) lines.push(`// bounded LRU map evicting oldest ${mod.pack.name} keys`);
  lines.push(`export function create${entity}Cache(limit = ${fn.threshold}) {`);
  lines.push(`  const store = new Map();`);
  lines.push(`  return {`);
  lines.push(`    get(key) {`);
  lines.push(`      if (!store.has(key)) return undefined;`);
  lines.push(`      const value = store.get(key);`);
  lines.push(`      store.delete(key);`);
  lines.push(`      store.set(key, value);`);
  lines.push(`      return value;`);
  lines.push(`    },`);
  lines.push(`    set(item) {`);
  lines.push(`      const key = item.${strF};`);
  lines.push(`      if (store.has(key)) store.delete(key);`);
  lines.push(`      else if (store.size >= limit) store.delete(store.keys().next().value);`);
  lines.push(`      store.set(key, item.${numF});`);
  lines.push(`    },`);
  lines.push(`  };`);
  lines.push(`}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitExtraPython(mod: ProceduralModule, style: number): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);
  const fn = mod.functions[0]!;
  const fnName = toSnake([...fn.verbWords, ...fn.targetWords]);
  const numF = toSnake(fn.numericField.words);
  const boolF = toSnake(fn.boolField.words);
  const strF = toSnake(fn.stringField.words);

  if (style === 4) {
    // Context manager / resource guard
    if (mod.includeComments) lines.push(`# ${fn.comment}`);
    lines.push(`from contextlib import contextmanager`);
    lines.push(`import time`);
    lines.push("");
    lines.push(`@contextmanager`);
    lines.push(`def track_${toSnake(mod.entityWords)}(label: str = "${fn.statusOk}"):`);
    lines.push(`    start = time.perf_counter()`);
    lines.push(`    state = {"label": label, "ok": True}`);
    lines.push(`    try:`);
    lines.push(`        yield state`);
    lines.push(`    except Exception as exc:`);
    lines.push(`        state["ok"] = False`);
    lines.push(`        state["error"] = str(exc)`);
    lines.push(`        raise`);
    lines.push(`    finally:`);
    lines.push(`        elapsed_ms = (time.perf_counter() - start) * 1000`);
    lines.push(`        state["elapsed_ms"] = round(elapsed_ms, 2)`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (style === 5) {
    // Binary search / bisect helper
    if (mod.includeComments) lines.push(`# find insertion index in sorted ${col}`);
    lines.push(`def find_${toSnake(mod.entityWords)}(${col}, target):`);
    lines.push(`    low, high = 0, len(${col})`);
    lines.push(`    while low < high:`);
    lines.push(`        mid = (low + high) // 2`);
    lines.push(`        if ${col}[mid].get("${numF}", 0) < target:`);
    lines.push(`            low = mid + 1`);
    lines.push(`        else:`);
    lines.push(`            high = mid`);
    lines.push(`    return low`);
    lines.push("");
    lines.push(`def test_${fnName}():`);
    lines.push(`    sample = [{"${numF}": 2}, {"${numF}": 5}, {"${numF}": 9}]`);
    lines.push(`    assert find_${toSnake(mod.entityWords)}(sample, 5) == 1`);
    lines.push(`    assert find_${toSnake(mod.entityWords)}(sample, 10) == 3`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  // style === 6: defaultdict grouping + decorator retry
  if (mod.includeComments) lines.push(`# group active ${col} by ${strF}`);
  lines.push(`from collections import defaultdict`);
  lines.push("");
  lines.push(`def group_${col}(${col}, limit=${fn.threshold}):`);
  lines.push(`    buckets = defaultdict(list)`);
  lines.push(`    for item in ${col}:`);
  lines.push(`        if item.get("${boolF}"):`);
  lines.push(`            continue`);
  lines.push(`        score = item.get("${numF}", 0)`);
  lines.push(`        if score <= limit:`);
  lines.push(`            key = item.get("${strF}", "${fn.statusFallback}")`);
  lines.push(`            buckets[key].append(score)`);
  lines.push("");
  lines.push(`    return {`);
  lines.push(`        k: sum(v) for k, v in sorted(buckets.items())`);
  lines.push(`    }`);
  lines.push("");
  lines.push(`# status: ${entity} -> ${fn.statusOk}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitExtraRust(mod: ProceduralModule, style: number): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);
  const fn = mod.functions[0]!;
  const numF = toSnake(fn.numericField.words);
  const strF = toSnake(fn.stringField.words);

  if (style === 2) {
    // Iterator fold + HashMap grouping
    if (mod.includeComments) lines.push(`// tally ${mod.pack.name} values per key`);
    lines.push(`use std::collections::HashMap;`);
    lines.push("");
    lines.push(`pub fn tally_${col}(${col}: &[(String, usize)]) -> HashMap<String, usize> {`);
    lines.push(`    let mut counts = HashMap::new();`);
    lines.push(`    for (key, value) in ${col} {`);
    lines.push(`        if *value <= ${fn.threshold} {`);
    lines.push(`            *counts.entry(key.clone()).or_insert(0) += *value;`);
    lines.push(`        }`);
    lines.push(`    }`);
    lines.push(`    counts`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  // style === 3: Option combinator + unit test
  if (mod.includeComments) lines.push(`// ${fn.comment}`);
  lines.push(`pub fn clamp_${toSnake(mod.entityWords)}(value: usize, limit: usize) -> Option<usize> {`);
  lines.push(`    if limit == 0 {`);
  lines.push(`        return None;`);
  lines.push(`    }`);
  lines.push(`    Some(value.min(limit))`);
  lines.push(`}`);
  lines.push("");
  lines.push(`#[cfg(test)]`);
  lines.push(`mod tests {`);
  lines.push(`    use super::*;`);
  lines.push("");
  lines.push(`    #[test]`);
  lines.push(`    fn checks_${numF}_and_${strF}() {`);
  lines.push(`        assert_eq!(clamp_${toSnake(mod.entityWords)}(12, 8), Some(8));`);
  lines.push(`        assert_eq!(clamp_${toSnake(mod.entityWords)}(4, 0), None);`);
  lines.push(`    }`);
  lines.push(`}`);
  lines.push(`// ${entity}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitExtraGo(mod: ProceduralModule, style: number): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const fn = mod.functions[0]!;
  const numF = toPascal(fn.numericField.words);
  const strF = toPascal(fn.stringField.words);

  if (style === 1) {
    // Worker channel pipeline
    if (mod.includeComments) lines.push(`// fan out ${mod.pack.name} jobs across bounded workers`);
    lines.push(`func Process${entity}s(ctx context.Context, in <-chan string) ([]string, error) {`);
    lines.push(`  var results []string`);
    lines.push(`  for {`);
    lines.push(`    select {`);
    lines.push(`    case <-ctx.Done():`);
    lines.push(`      return results, ctx.Err()`);
    lines.push(`    case item, ok := <-in:`);
    lines.push(`      if !ok {`);
    lines.push(`        return results, nil`);
    lines.push(`      }`);
    lines.push(`      if len(item) > 0 && len(results) < ${fn.threshold} {`);
    lines.push(`        results = append(results, item)`);
    lines.push(`      }`);
    lines.push(`    }`);
    lines.push(`  }`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  // style === 2: Mutex-guarded store
  if (mod.includeComments) lines.push(`// thread-safe ${mod.pack.name} registry`);
  lines.push(`type ${entity}Store struct {`);
  lines.push(`  mu    sync.RWMutex`);
  lines.push(`  items map[string]int`);
  lines.push(`}`);
  lines.push("");
  lines.push(`func (s *${entity}Store) Add(key string, val int) bool {`);
  lines.push(`  s.mu.Lock()`);
  lines.push(`  defer s.mu.Unlock()`);
  lines.push(`  if len(s.items) >= ${fn.threshold} {`);
  lines.push(`    return false`);
  lines.push(`  }`);
  lines.push(`  s.items[key] = val`);
  lines.push(`  return true`);
  lines.push(`}`);
  lines.push(`// fields: ${strF}, ${numF}`);
  return clampToTargetLines(lines, mod.targetLines);
}

/* ──────────────────────────────────────────────────────────
 * 11 New Language Emitters
 * ────────────────────────────────────────────────────────── */

export function emitC(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0xc0de);
  const style = rng.int(0, 1);
  const lines: string[] = [];
  const entity = toSnake(mod.entityWords);
  const col = toSnake(mod.collectionWords);
  const fn = mod.functions[0]!;
  const numF = toSnake(fn.numericField.words);
  const boolF = toSnake(fn.boolField.words);

  if (style === 1) {
    // Ring buffer push/pop
    if (mod.includeComments) lines.push(`// fixed-size ring buffer for ${mod.pack.name} items`);
    lines.push(`typedef struct {`);
    lines.push(`  int data[${fn.threshold}];`);
    lines.push(`  size_t head;`);
    lines.push(`  size_t count;`);
    lines.push(`} ${entity}_ring_t;`);
    lines.push("");
    lines.push(`int ring_push(${entity}_ring_t *r, int value) {`);
    lines.push(`  if (r == NULL || r->count >= ${fn.threshold}) {`);
    lines.push(`    return -1;`);
    lines.push(`  }`);
    lines.push(`  size_t idx = (r->head + r->count) % ${fn.threshold};`);
    lines.push(`  r->data[idx] = value;`);
    lines.push(`  r->count++;`);
    lines.push(`  return 0;`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (mod.includeComments) lines.push(`// ${fn.comment}`);
  lines.push(`typedef struct {`);
  lines.push(`  int ${numF};`);
  lines.push(`  int ${boolF};`);
  lines.push(`} ${entity}_t;`);
  lines.push("");
  lines.push(`int sum_${col}(const ${entity}_t *items, size_t len, int limit) {`);
  lines.push(`  if (items == NULL || len == 0) return 0;`);
  lines.push(`  int total = 0;`);
  lines.push(`  for (size_t i = 0; i < len; i++) {`);
  lines.push(`    if (!items[i].${boolF} && items[i].${numF} <= limit) {`);
  lines.push(`      total += items[i].${numF};`);
  lines.push(`    }`);
  lines.push(`  }`);
  lines.push(`  return total;`);
  lines.push(`}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitDart(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0xd477);
  const style = rng.int(0, 1);
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);
  const fn = mod.functions[0]!;
  const numF = toCamel(fn.numericField.words);
  const boolF = toCamel(fn.boolField.words);
  const strF = toCamel(fn.stringField.words);

  if (style === 1) {
    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`Future<List<${entity}>> load${entity}s(int limit) async {`);
    lines.push(`  if (limit <= 0) return const [];`);
    lines.push(`  final ${col} = <${entity}>[];`);
    lines.push(`  await for (final item in stream${entity}s()) {`);
    lines.push(`    if (!item.${boolF} && item.${numF} <= limit) {`);
    lines.push(`      ${col}.add(item);`);
    lines.push(`    }`);
    lines.push(`    if (${col}.length >= limit) break;`);
    lines.push(`  }`);
    lines.push(`  return ${col};`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (mod.includeComments) lines.push(`// immutable ${mod.pack.name} model`);
  lines.push(`class ${entity} {`);
  lines.push(`  const ${entity}({`);
  lines.push(`    required this.${strF},`);
  lines.push(`    required this.${numF},`);
  lines.push(`    this.${boolF} = false,`);
  lines.push(`  });`);
  lines.push("");
  lines.push(`  final String ${strF};`);
  lines.push(`  final ${mapType("dart", fn.numericField.type)} ${numF};`);
  lines.push(`  final bool ${boolF};`);
  lines.push(`}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitElixir(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0xe11c);
  const style = rng.int(0, 1);
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);
  const fn = mod.functions[0]!;
  const fnName = toSnake([...fn.verbWords, ...fn.targetWords]);
  const numF = toSnake(fn.numericField.words);
  const boolF = toSnake(fn.boolField.words);

  if (style === 1) {
    if (mod.includeComments) lines.push(`# ${fn.comment}`);
    lines.push(`defmodule ${entity}Pipe do`);
    lines.push(`  def ${fnName}([], _limit), do: {:error, "${fn.errorMsg}"}`);
    lines.push("");
    lines.push(`  def ${fnName}(${col}, limit) when limit > 0 do`);
    lines.push(`    selected =`);
    lines.push(`      ${col}`);
    lines.push(`      |> Enum.reject(& &1.${boolF})`);
    lines.push(`      |> Enum.filter(&(&1.${numF} <= limit))`);
    lines.push(`      |> Enum.sort_by(& &1.${numF}, :desc)`);
    lines.push("");
    lines.push(`    {:ok, selected}`);
    lines.push(`  end`);
    lines.push(`end`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  lines.push(`defmodule ${entity} do`);
  lines.push(`  defstruct [${mod.fields.map((f) => `:${toSnake(f.words)}`).join(", ")}]`);
  lines.push("");
  if (mod.includeComments) lines.push(`  # ${fn.comment}`);
  lines.push(`  def active_total(${col}, limit \\\\ ${fn.threshold}) do`);
  lines.push(`    Enum.reduce(${col}, 0, fn item, acc ->`);
  lines.push(`      if !item.${boolF} and item.${numF} <= limit do`);
  lines.push(`        acc + item.${numF}`);
  lines.push(`      else`);
  lines.push(`        acc`);
  lines.push(`      end`);
  lines.push(`    end)`);
  lines.push(`  end`);
  lines.push(`end`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitZig(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x2190);
  const style = rng.int(0, 1);
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);
  const fn = mod.functions[0]!;
  const numF = toSnake(fn.numericField.words);
  const boolF = toSnake(fn.boolField.words);

  if (style === 1) {
    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`pub fn clamp${entity}(value: usize, limit: usize) !usize {`);
    lines.push(`    if (limit == 0) {`);
    lines.push(`        return error.InvalidLimit;`);
    lines.push(`    }`);
    lines.push(`    if (value > limit) {`);
    lines.push(`        return limit;`);
    lines.push(`    }`);
    lines.push(`    return value;`);
    lines.push(`}`);
    lines.push("");
    lines.push(`test "clamps within budget" {`);
    lines.push(`    const out = try clamp${entity}(${fn.threshold + 5}, ${fn.threshold});`);
    lines.push(`    try std.testing.expectEqual(@as(usize, ${fn.threshold}), out);`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  lines.push(`const std = @import("std");`);
  lines.push("");
  lines.push(`pub const ${entity} = struct {`);
  lines.push(`    ${numF}: usize,`);
  lines.push(`    ${boolF}: bool,`);
  lines.push(`};`);
  lines.push("");
  if (mod.includeComments) lines.push(`// ${fn.comment}`);
  lines.push(`pub fn sumActive(${col}: []const ${entity}, limit: usize) usize {`);
  lines.push(`    var total: usize = 0;`);
  lines.push(`    for (${col}) |item| {`);
  lines.push(`        if (!item.${boolF} and item.${numF} <= limit) {`);
  lines.push(`            total += item.${numF};`);
  lines.push(`        }`);
  lines.push(`    }`);
  lines.push(`    return total;`);
  lines.push(`}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitScala(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);
  const fn = mod.functions[0]!;
  const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
  const numF = toCamel(fn.numericField.words);
  const boolF = toCamel(fn.boolField.words);
  const strF = toCamel(fn.stringField.words);

  if (mod.includeComments) lines.push(`// ${fn.comment}`);
  lines.push(`final case class ${entity}(`);
  lines.push(`  ${strF}: String,`);
  lines.push(`  ${numF}: ${mapType("scala", fn.numericField.type)},`);
  lines.push(`  ${boolF}: Boolean`);
  lines.push(`)`);
  lines.push("");
  lines.push(`object ${entity}Service:`);
  lines.push(`  def ${fnName}(${col}: List[${entity}], limit: Int = ${fn.threshold}): Either[String, List[${entity}]] =`);
  lines.push(`    if ${col}.isEmpty || limit <= 0 then`);
  lines.push(`      Left("${fn.errorMsg}")`);
  lines.push(`    else`);
  lines.push(`      Right(${col}.filter(item => !item.${boolF} && item.${numF} <= limit))`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitLua(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x10a0);
  const style = rng.int(0, 1);
  const lines: string[] = [];
  const entity = toSnake(mod.entityWords);
  const col = toSnake(mod.collectionWords);
  const fn = mod.functions[0]!;
  const fnName = toSnake([...fn.verbWords, ...fn.targetWords]);
  const numF = toSnake(fn.numericField.words);
  const boolF = toSnake(fn.boolField.words);

  if (style === 1) {
    if (mod.includeComments) lines.push(`-- neovim-style ${mod.pack.name} module helper`);
    lines.push(`local M = {}`);
    lines.push("");
    lines.push(`function M.setup(opts)`);
    lines.push(`  local limit = (opts and opts.limit) or ${fn.threshold}`);
    lines.push(`  M.config = { limit = limit, status = "${fn.statusOk}" }`);
    lines.push(`  return M.config`);
    lines.push(`end`);
    lines.push("");
    lines.push(`function M.${fnName}(${col})`);
    lines.push(`  local out = {}`);
    lines.push(`  for _, item in ipairs(${col}) do`);
    lines.push(`    if not item.${boolF} and item.${numF} <= M.config.limit then`);
    lines.push(`      table.insert(out, item)`);
    lines.push(`    end`);
    lines.push(`  end`);
    lines.push(`  return out`);
    lines.push(`end`);
    lines.push("");
    lines.push(`return M`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (mod.includeComments) lines.push(`-- ${fn.comment}`);
  lines.push(`local function filter_${entity}(${col}, limit)`);
  lines.push(`  limit = limit or ${fn.threshold}`);
  lines.push(`  local kept = {}`);
  lines.push(`  local total = 0`);
  lines.push(`  for _, entry in ipairs(${col}) do`);
  lines.push(`    if not entry.${boolF} and entry.${numF} <= limit then`);
  lines.push(`      kept[#kept + 1] = entry`);
  lines.push(`      total = total + entry.${numF}`);
  lines.push(`    end`);
  lines.push(`  end`);
  lines.push(`  return kept, total`);
  lines.push(`end`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitHaskell(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);
  const fn = mod.functions[0]!;
  const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
  const numF = toCamel(fn.numericField.words);
  const boolF = toCamel(fn.boolField.words);
  const strF = toCamel(fn.stringField.words);

  if (mod.includeComments) lines.push(`-- ${fn.comment}`);
  lines.push(`data ${entity} = ${entity}`);
  lines.push(`  { ${strF} :: String`);
  lines.push(`  , ${numF} :: Int`);
  lines.push(`  , ${boolF} :: Bool`);
  lines.push(`  } deriving (Show, Eq)`);
  lines.push("");
  lines.push(`${fnName} :: Int -> [${entity}] -> [${entity}]`);
  lines.push(`${fnName} limit ${col}`);
  lines.push(`  | limit <= 0 = []`);
  lines.push(`  | otherwise  = filter keep ${col}`);
  lines.push(`  where`);
  lines.push(`    keep item = not (${boolF} item) && ${numF} item <= limit`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitHtml(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x4711);
  const slug = toKebab(mod.entityWords);
  const title = toPascal(mod.entityWords);
  const fn = mod.functions[0]!;
  const lines: string[] = [];

  if (mod.includeComments) lines.push(`<!-- ${fn.comment} -->`);
  lines.push(`<section class="${slug}-panel" data-status="${fn.statusOk}">`);
  lines.push(`  <header class="panel-header">`);
  lines.push(`    <h2>${title}</h2>`);
  lines.push(`    <span class="badge">${rng.pick(mod.pack.statuses)}</span>`);
  lines.push(`  </header>`);
  lines.push(`  <form class="${slug}-form" action="/api/${slug}" method="post">`);
  lines.push(`    <label for="${slug}-limit">limit</label>`);
  lines.push(`    <input id="${slug}-limit" name="limit" type="number" value="${fn.threshold}" />`);
  lines.push(`    <button type="submit">${fn.verbWords[0]}</button>`);
  lines.push(`  </form>`);
  lines.push(`</section>`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitCss(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0xc551);
  const slug = toKebab(mod.entityWords);
  const fn = mod.functions[0]!;
  const lines: string[] = [];

  if (mod.includeComments) lines.push(`/* ${fn.comment} */`);
  lines.push(`.${slug}-grid {`);
  lines.push(`  display: grid;`);
  lines.push(`  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));`);
  lines.push(`  gap: ${rng.pick(["0.75rem", "1rem", "1.25rem"])};`);
  lines.push(`  padding: 1.5rem;`);
  lines.push(`  border-radius: 12px;`);
  lines.push(`  background: var(--bg-alt);`);
  lines.push(`}`);
  lines.push("");
  lines.push(`.${slug}-item:hover {`);
  lines.push(`  transform: translateY(-2px);`);
  lines.push(`  color: var(--main);`);
  lines.push(`  transition: color 140ms ease, transform 140ms ease;`);
  lines.push(`}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitYaml(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x7a41);
  const slug = toKebab(mod.entityWords);
  const fn = mod.functions[0]!;
  const port = rng.pick([3000, 4000, 8080, 9090]);
  const lines: string[] = [];

  if (mod.includeComments) lines.push(`# ${fn.comment}`);
  lines.push(`service: ${rng.pick(mod.pack.prefixes)}-${slug}`);
  lines.push(`version: ${rng.int(1, 3)}.${rng.int(0, 9)}.0`);
  lines.push(`replicas: ${rng.int(2, 6)}`);
  lines.push(`network:`);
  lines.push(`  port: ${port}`);
  lines.push(`  timeout_ms: ${fn.threshold * 10}`);
  lines.push(`  health_path: /api/health`);
  lines.push(`limits:`);
  lines.push(`  max_retries: ${fn.stepLimit}`);
  lines.push(`  status: ${fn.statusOk}`);
  lines.push(`tags:`);
  lines.push(`  - ${mod.pack.name}`);
  lines.push(`  - ${fn.statusOk}`);
  return clampToTargetLines(lines, mod.targetLines);
}

export function emitGraphql(mod: ProceduralModule): string {
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);
  const fn = mod.functions[0]!;
  const strF = toCamel(fn.stringField.words);
  const numF = toCamel(fn.numericField.words);
  const boolF = toCamel(fn.boolField.words);
  const lines: string[] = [];

  if (mod.includeComments) lines.push(`# ${fn.comment}`);
  lines.push(`type ${entity} {`);
  lines.push(`  id: ID!`);
  lines.push(`  ${strF}: String!`);
  lines.push(`  ${numF}: Int!`);
  lines.push(`  ${boolF}: Boolean!`);
  lines.push(`}`);
  lines.push("");
  lines.push(`query List${entity}s($limit: Int = ${fn.threshold}) {`);
  lines.push(`  ${col}(limit: $limit) {`);
  lines.push(`    id`);
  lines.push(`    ${strF}`);
  lines.push(`    ${numF}`);
  lines.push(`  }`);
  lines.push(`}`);
  return clampToTargetLines(lines, mod.targetLines);
}
