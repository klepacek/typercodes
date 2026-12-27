import { createRng } from "../prng";
import { toCamel, toKebab, toPascal, toSnake } from "../vocab";
import type { ProceduralModule } from "../ast";
import { clampToTargetLines, makeCompoundIdent, pickArchetype, type Archetype, type ArchetypeResult } from "./shared";

const TS_ARCHETYPES: Archetype[] = [
  {
    id: "react_component",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      const strF = toCamel(fn.stringField.words);
      const lines: string[] = [];
      lines.push(`interface ${entity}Props {`);
      lines.push(`  items: readonly { id: string; ${strF}: string }[];`);
      lines.push(`  onSelect: (id: string) => void;`);
      lines.push(`}`);
      lines.push("");
      lines.push(`export function ${entity}List({ items, onSelect }: ${entity}Props) {`);
      lines.push(`  const [query, setQuery] = useState("");`);
      lines.push(`  const visible = items.filter((item) =>`);
      lines.push(`    item.${strF}.toLowerCase().includes(query.toLowerCase())`);
      lines.push(`  );`);
      lines.push(`  return (`);
      lines.push(`    <section className="${toKebab(mod.entityWords)}">`);
      lines.push(`      <input value={query} onChange={(e) => setQuery(e.target.value)} />`);
      lines.push(`      {visible.map((row) => (`);
      lines.push(`        <button key={row.id} onClick={() => onSelect(row.id)}>`);
      lines.push(`          {row.${strF}}`);
      lines.push(`        </button>`);
      lines.push(`      ))} {/* ${col} */}`);
      lines.push(`    </section>`);
      lines.push(`  );`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "api_route_handler",
    emit(mod) {
      const fn = mod.functions[0]!;
      const numF = toCamel(fn.numericField.words);
      const lines: string[] = [];
      lines.push(`export async function POST(req: Request): Promise<Response> {`);
      lines.push(`  let body: { ${numF}?: number };`);
      lines.push(`  try {`);
      lines.push(`    body = (await req.json()) as { ${numF}?: number };`);
      lines.push(`  } catch {`);
      lines.push(`    return Response.json({ error: "Invalid JSON" }, { status: 400 });`);
      lines.push(`  }`);
      lines.push(`  if (typeof body.${numF} !== "number" || body.${numF} > ${fn.threshold}) {`);
      lines.push(`    return Response.json({ error: "${fn.errorMsg}" }, { status: 422 });`);
      lines.push(`  }`);
      lines.push(`  return Response.json({ ok: true, status: "${fn.statusOk}" });`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "union_reducer",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`type ${entity}Action =`);
      lines.push(`  | { type: "load" }`);
      lines.push(`  | { type: "success"; count: number }`);
      lines.push(`  | { type: "fail"; error: string };`);
      lines.push("");
      lines.push(`export function ${toCamel(mod.entityWords)}Reducer(state: { status: string; count: number }, action: ${entity}Action) {`);
      lines.push(`  switch (action.type) {`);
      lines.push(`    case "load":`);
      lines.push(`      return { ...state, status: "loading" };`);
      lines.push(`    case "success":`);
      lines.push(`      return { status: "ready", count: action.count };`);
      lines.push(`    case "fail":`);
      lines.push(`      return { ...state, status: action.error };`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "retry_backoff",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`// exponential backoff retry helper`);
      lines.push(`export async function retry${entity}<T>(`);
      lines.push(`  task: () => Promise<T>,`);
      lines.push(`  attempts = ${fn.stepLimit},`);
      lines.push(`  baseMs = ${fn.threshold}`);
      lines.push(`): Promise<T> {`);
      lines.push(`  let lastErr: unknown;`);
      lines.push(`  for (let i = 0; i < attempts; i++) {`);
      lines.push(`    try {`);
      lines.push(`      return await task();`);
      lines.push(`    } catch (err) {`);
      lines.push(`      lastErr = err;`);
      lines.push(`      await new Promise((r) => setTimeout(r, baseMs * 2 ** i));`);
      lines.push(`    }`);
      lines.push(`  }`);
      lines.push(`  throw lastErr ?? new Error("${fn.errorMsg}");`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "generic_lru_cache",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`export class ${entity}Cache<K, V> {`);
      lines.push(`  private readonly map = new Map<K, V>();`);
      lines.push(`  constructor(private readonly max = ${fn.threshold}) {}`);
      lines.push("");
      lines.push(`  get(key: K): V | undefined {`);
      lines.push(`    const val = this.map.get(key);`);
      lines.push(`    if (val === undefined) return undefined;`);
      lines.push(`    this.map.delete(key);`);
      lines.push(`    this.map.set(key, val);`);
      lines.push(`    return val;`);
      lines.push(`  }`);
      lines.push("");
      lines.push(`  set(key: K, value: V): void {`);
      lines.push(`    if (this.map.size >= this.max) {`);
      lines.push(`      const oldest = this.map.keys().next().value;`);
      lines.push(`      if (oldest !== undefined) this.map.delete(oldest);`);
      lines.push(`    }`);
      lines.push(`    this.map.set(key, value);`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "typed_event_bus",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`type Listener<T> = (event: T) => void;`);
      lines.push("");
      lines.push(`export class ${entity}Bus<Events extends Record<string, unknown>> {`);
      lines.push(`  private subs = new Map<keyof Events, Set<Listener<unknown>>>();`);
      lines.push("");
      lines.push(`  on<K extends keyof Events>(key: K, fn: Listener<Events[K]>): () => void {`);
      lines.push(`    const set = this.subs.get(key) ?? new Set();`);
      lines.push(`    set.add(fn as Listener<unknown>);`);
      lines.push(`    this.subs.set(key, set);`);
      lines.push(`    return () => set.delete(fn as Listener<unknown>);`);
      lines.push(`  }`);
      lines.push("");
      lines.push(`  emit<K extends keyof Events>(key: K, payload: Events[K]): void {`);
      lines.push(`    this.subs.get(key)?.forEach((fn) => fn(payload));`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "binary_search",
    emit(mod) {
      const col = toCamel(mod.collectionWords);
      const numF = toCamel(mod.functions[0]!.numericField.words);
      const lines: string[] = [];
      lines.push(`export function lowerBound(`);
      lines.push(`  ${col}: readonly { ${numF}: number }[],`);
      lines.push(`  target: number`);
      lines.push(`): number {`);
      lines.push(`  let low = 0;`);
      lines.push(`  let high = ${col}.length;`);
      lines.push(`  while (low < high) {`);
      lines.push(`    const mid = (low + high) >>> 1;`);
      lines.push(`    if (${col}[mid]!.${numF} < target) low = mid + 1;`);
      lines.push(`    else high = mid;`);
      lines.push(`  }`);
      lines.push(`  return low;`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "middleware_pipeline",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`type Next = () => Promise<void>;`);
      lines.push(`type Middleware<C> = (ctx: C, next: Next) => Promise<void>;`);
      lines.push("");
      lines.push(`export function compose${entity}<C>(stack: Middleware<C>[]) {`);
      lines.push(`  return async (ctx: C): Promise<void> => {`);
      lines.push(`    let idx = -1;`);
      lines.push(`    const dispatch = async (i: number): Promise<void> => {`);
      lines.push(`      if (i <= idx) throw new Error("next() called twice");`);
      lines.push(`      idx = i;`);
      lines.push(`      const fn = stack[i];`);
      lines.push(`      if (fn) await fn(ctx, () => dispatch(i + 1));`);
      lines.push(`    };`);
      lines.push(`    await dispatch(0);`);
      lines.push(`  };`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "vitest_suite",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const numF = toCamel(fn.numericField.words);
      const lines: string[] = [];
      lines.push(`import { describe, expect, it } from "vitest";`);
      lines.push("");
      lines.push(`describe("${entity}", () => {`);
      lines.push(`  it("accepts values within limit", () => {`);
      lines.push(`    const row = { ${numF}: ${Math.max(1, Math.floor(fn.threshold / 2))} };`);
      lines.push(`    expect(row.${numF}).toBeLessThanOrEqual(${fn.threshold});`);
      lines.push(`  });`);
      lines.push("");
      lines.push(`  it("rejects overflowing values", () => {`);
      lines.push(`    const row = { ${numF}: ${fn.threshold + 10} };`);
      lines.push(`    expect(row.${numF}).toBeGreaterThan(${fn.threshold});`);
      lines.push(`  });`);
      lines.push(`});`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "result_validator",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const fn = mod.functions[0]!;
      const strF = toCamel(fn.stringField.words);
      const numF = toCamel(fn.numericField.words);
      const lines: string[] = [];
      lines.push(`type Result<T> = { ok: true; data: T } | { ok: false; error: string };`);
      lines.push("");
      lines.push(`export function parse${entity}(raw: Record<string, unknown>): Result<{ ${strF}: string; ${numF}: number }> {`);
      lines.push(`  const ${strF} = typeof raw.${strF} === "string" ? raw.${strF}.trim() : "";`);
      lines.push(`  const ${numF} = Number(raw.${numF});`);
      lines.push(`  if (!${strF} || !Number.isFinite(${numF})) {`);
      lines.push(`    return { ok: false, error: "${fn.errorMsg}" };`);
      lines.push(`  }`);
      lines.push(`  return { ok: true, data: { ${strF}, ${numF} } };`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "pipeline_reconciler",
    emit(mod, rng) {
      const entity = toPascal(mod.entityWords);
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      const numF = toCamel(fn.numericField.words);
      const boolF = toCamel(fn.boolField.words);
      const budgetIdent = makeCompoundIdent(rng, "camel", ["budget", "limit"]);
      const outIdent = makeCompoundIdent(rng, "camel", mod.collectionWords);
      const lines: string[] = [];
      if (mod.includeComments) lines.push(`// reconcile ${mod.pack.name} batch`);
      lines.push(`export function reconcile${entity}(rows: { id: string; ${numF}: number; ${boolF}?: boolean }[], rawMax?: number) {`);
      lines.push(`  if (!rows.length) return [];`);
      lines.push(`  const ${budgetIdent} = Math.min(${fn.threshold}, Math.max(1, rawMax ?? 16));`);
      lines.push(`  const ${outIdent}: string[] = [];`);
      lines.push(`  let skipped = 0;`);
      lines.push(`  for (const row of rows) {`);
      lines.push(`    if (row.${boolF} || row.${numF} <= 0) {`);
      lines.push(`      skipped += 1;`);
      lines.push(`      continue;`);
      lines.push(`    }`);
      lines.push(`    if (${outIdent}.length >= ${budgetIdent}) break;`);
      lines.push(`    ${outIdent}.push(row.id.trim().toLowerCase());`);
      lines.push(`  }`);
      lines.push(`  return skipped > 0 ? ${outIdent}.slice(0, ${budgetIdent}) : ${outIdent};`);
      lines.push(`} // ${col}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "stream_batch_processor",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const strF = toCamel(fn.stringField.words);
      const numF = toCamel(fn.numericField.words);
      const indexIdent = makeCompoundIdent(rng, "camel", mod.entityWords);
      const lines: string[] = [];
      lines.push(`export function compactBatch(items: { key: string; ${strF}: string; ${numF}: number }[]) {`);
      lines.push(`  if (items.length < 2) return items;`);
      lines.push(`  const ${indexIdent} = new Map<string, number>();`);
      lines.push(`  const accepted = items.filter((r) => r.${numF} > 0 && r.${strF}.trim() !== "");`);
      lines.push(`  for (const row of accepted) {`);
      lines.push(`    const prev = ${indexIdent}.get(row.key) ?? 0;`);
      lines.push(`    ${indexIdent}.set(row.key, Math.min(${fn.threshold}, prev + row.${numF}));`);
      lines.push(`  }`);
      lines.push(`  return [...${indexIdent}.entries()].sort((a, b) => b[1] - a[1]);`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
];

const JS_ARCHETYPES: Archetype[] = [
  {
    id: "fetch_client",
    emit(mod) {
      const slug = toKebab(mod.entityWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`export async function fetch${toPascal(mod.entityWords)}(id, signal) {`);
      lines.push(`  const res = await fetch(\`/api/${slug}/\${encodeURIComponent(id)}\`, {`);
      lines.push(`    headers: { Accept: "application/json" },`);
      lines.push(`    signal,`);
      lines.push(`  });`);
      lines.push(`  if (!res.ok) {`);
      lines.push(`    throw new Error(\`${fn.errorMsg}: \${res.status}\`);`);
      lines.push(`  }`);
      lines.push(`  return res.json();`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "debounce_throttle",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`export function debounce(fn, delay = ${fn.threshold}) {`);
      lines.push(`  let timer = null;`);
      lines.push(`  return function (...args) {`);
      lines.push(`    clearTimeout(timer);`);
      lines.push(`    timer = setTimeout(() => {`);
      lines.push(`      timer = null;`);
      lines.push(`      fn.apply(this, args);`);
      lines.push(`    }, delay);`);
      lines.push(`  };`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "event_emitter",
    emit(mod) {
      const entity = toPascal(mod.entityWords);
      const lines: string[] = [];
      lines.push(`export class ${entity}Emitter {`);
      lines.push(`  #handlers = new Map();`);
      lines.push(`  on(name, cb) {`);
      lines.push(`    const list = this.#handlers.get(name) ?? [];`);
      lines.push(`    this.#handlers.set(name, [...list, cb]);`);
      lines.push(`  }`);
      lines.push(`  emit(name, payload) {`);
      lines.push(`    for (const cb of this.#handlers.get(name) ?? []) cb(payload);`);
      lines.push(`  }`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "express_middleware",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`export const rateGuard = (max = ${fn.threshold}) => {`);
      lines.push(`  const hits = new Map();`);
      lines.push(`  return (req, res, next) => {`);
      lines.push(`    const key = req.ip || "anon";`);
      lines.push(`    const count = (hits.get(key) ?? 0) + 1;`);
      lines.push(`    hits.set(key, count);`);
      lines.push(`    if (count > max) {`);
      lines.push(`      return res.status(429).json({ error: "${fn.errorMsg}" });`);
      lines.push(`    }`);
      lines.push(`    next();`);
      lines.push(`  };`);
      lines.push(`};`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "chunk_window",
    emit(mod) {
      const col = toCamel(mod.collectionWords);
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`export function chunk(${col}, size = ${fn.stepLimit}) {`);
      lines.push(`  if (!Array.isArray(${col}) || size <= 0) return [];`);
      lines.push(`  const out = [];`);
      lines.push(`  for (let i = 0; i < ${col}.length; i += size) {`);
      lines.push(`    out.push(${col}.slice(i, i + size));`);
      lines.push(`  }`);
      lines.push(`  return out;`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "cli_arg_parser",
    emit(mod) {
      const fn = mod.functions[0]!;
      const lines: string[] = [];
      lines.push(`export function parseArgs(argv) {`);
      lines.push(`  const flags = { limit: ${fn.threshold}, verbose: false };`);
      lines.push(`  for (let i = 0; i < argv.length; i++) {`);
      lines.push(`    const arg = argv[i];`);
      lines.push(`    if (arg === "--verbose" || arg === "-v") flags.verbose = true;`);
      lines.push(`    else if (arg === "--limit") flags.limit = Number(argv[++i]);`);
      lines.push(`  }`);
      lines.push(`  return flags;`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "deep_tree_walk",
    emit(mod) {
      const lines: string[] = [];
      lines.push(`export function flattenTree(node, out = []) {`);
      lines.push(`  if (!node) return out;`);
      lines.push(`  out.push(node.id);`);
      lines.push(`  if (Array.isArray(node.children)) {`);
      lines.push(`    for (const child of node.children) {`);
      lines.push(`      flattenTree(child, out);`);
      lines.push(`    }`);
      lines.push(`  }`);
      lines.push(`  return out;`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "promise_pool",
    emit(mod, rng) {
      const lines: string[] = [];
      lines.push(`export async function runPool(tasks, limit = ${rng.int(2, 6)}) {`);
      lines.push(`  const results = [];`);
      lines.push(`  const active = new Set();`);
      lines.push(`  for (const task of tasks) {`);
      lines.push(`    const p = Promise.resolve().then(task);`);
      lines.push(`    results.push(p);`);
      lines.push(`    active.add(p);`);
      lines.push(`    p.finally(() => active.delete(p));`);
      lines.push(`    if (active.size >= limit) await Promise.race(active);`);
      lines.push(`  }`);
      lines.push(`  return Promise.all(results);`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
  {
    id: "event_reconciler",
    emit(mod, rng) {
      const fn = mod.functions[0]!;
      const col = toCamel(mod.collectionWords);
      const numF = toCamel(fn.numericField.words);
      const filteredIdent = makeCompoundIdent(rng, "camel", mod.collectionWords);
      const lines: string[] = [];
      lines.push(`export function reconcile${toPascal(mod.entityWords)}(${col}, max = ${fn.threshold}) {`);
      lines.push(`  if (!Array.isArray(${col})) return [];`);
      lines.push(`  let dropped = 0;`);
      lines.push(`  const ${filteredIdent} = ${col}`);
      lines.push(`    .filter((row) => (row?.${numF} ?? 0) > 0 && row.active !== false)`);
      lines.push(`    .map((row) => ({ id: String(row.id).trim(), val: Math.min(max, row.${numF}) }));`);
      lines.push(`  if (!${filteredIdent}.length) return [];`);
      lines.push(`  dropped = ${col}.length - ${filteredIdent}.length;`);
      lines.push(`  return dropped >= 0 ? ${filteredIdent} : [];`);
      lines.push(`}`);
      return clampToTargetLines(lines);
    },
  },
];

export function emitTypeScriptPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x75c1);
  const arch = pickArchetype(rng, TS_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}

export function emitJavaScriptPack(mod: ProceduralModule): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x3b12);
  const arch = pickArchetype(rng, JS_ARCHETYPES, mod.excludeArchetypes);
  return { code: arch.emit(mod, rng), archetype: arch.id };
}
