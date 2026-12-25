import type { LanguageId } from "../types";
import type { AbstractType, DomainPack } from "./vocab";
import { toCamel, toKebab, toPascal, toSnake } from "./vocab";
import { createRng } from "./prng";
import type { ProceduralModule } from "./ast";
import {
  emitC,
  emitCss,
  emitDart,
  emitElixir,
  emitExtraGo,
  emitExtraJavaScript,
  emitExtraPython,
  emitExtraRust,
  emitExtraTypeScript,
  emitGraphql,
  emitHaskell,
  emitHtml,
  emitLua,
  emitScala,
  emitYaml,
  emitZig,
} from "./emitters_extra";

export function mapType(lang: LanguageId, t: AbstractType): string {
  switch (lang) {
    case "typescript":
      return t === "bool" ? "boolean" : t === "int" || t === "float" || t === "timestamp" ? "number" : "string";
    case "python":
      return t === "bool" ? "bool" : t === "int" || t === "timestamp" ? "int" : t === "float" ? "float" : "str";
    case "rust":
      return t === "bool" ? "bool" : t === "int" ? "usize" : t === "timestamp" ? "u64" : t === "float" ? "f64" : "&str";
    case "go":
      return t === "bool" ? "bool" : t === "int" ? "int" : t === "timestamp" ? "int64" : t === "float" ? "float64" : "string";
    case "cpp":
      return t === "bool" ? "bool" : t === "int" ? "std::size_t" : t === "timestamp" ? "int64_t" : t === "float" ? "double" : "std::string";
    case "java":
      return t === "bool" ? "boolean" : t === "int" ? "int" : t === "timestamp" ? "long" : t === "float" ? "double" : "String";
    case "csharp":
      return t === "bool" ? "bool" : t === "int" ? "int" : t === "timestamp" ? "long" : t === "float" ? "double" : "string";
    case "php":
      return t === "bool" ? "bool" : t === "int" || t === "timestamp" ? "int" : t === "float" ? "float" : "string";
    case "swift":
      return t === "bool" ? "Bool" : t === "int" || t === "timestamp" ? "Int" : t === "float" ? "Double" : "String";
    case "kotlin":
      return t === "bool" ? "Boolean" : t === "int" ? "Int" : t === "timestamp" ? "Long" : t === "float" ? "Double" : "String";
    case "dart":
      return t === "bool" ? "bool" : t === "int" || t === "timestamp" ? "int" : t === "float" ? "double" : "String";
    case "scala":
      return t === "bool" ? "Boolean" : t === "int" ? "Int" : t === "timestamp" ? "Long" : t === "float" ? "Double" : "String";
    case "zig":
      return t === "bool" ? "bool" : t === "int" ? "usize" : t === "timestamp" ? "i64" : t === "float" ? "f64" : "[]const u8";
    default:
      return "string";
  }
}

function unquote(s: string): string {
  return s.replace(/^["']|["']$/g, "");
}

export function clampToTargetLines(lines: string[], _targetLines: number): string {
  // Remove leading/trailing empty lines and collapse double blank lines,
  // keeping complete, syntactically balanced functions and queries intact.
  const cleaned: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(/\t/g, "  ").replace(/\s+$/g, "");
    if (line === "" && (cleaned.length === 0 || cleaned[cleaned.length - 1] === "")) continue;
    cleaned.push(line);
  }
  while (cleaned.length > 0 && cleaned[cleaned.length - 1] === "") cleaned.pop();
  return cleaned.join("\n");
}

function emitTypeScript(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x75c1);
  const style = rng.int(0, 5);
  if (style >= 3) {
    return emitExtraTypeScript(mod, style);
  }
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);
  const fn = mod.functions[0]!;
  const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
  const numF = toCamel(fn.numericField.words);
  const boolF = toCamel(fn.boolField.words);
  const strF = toCamel(fn.stringField.words);

  if (style === 1) {
    // Async service class with Result union
    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`type ${entity}Result<T> =`);
    lines.push(`  | { ok: true; data: T }`);
    lines.push(`  | { ok: false; error: string };`);
    lines.push("");
    lines.push(`export async function ${fnName}(`);
    lines.push(`  ${col}: readonly { ${strF}: string; ${numF}: number }[],`);
    lines.push(`  limit = ${fn.threshold}`);
    lines.push(`): Promise<${entity}Result<number>> {`);
    lines.push(`  if (${col}.length === 0 || limit <= 0) {`);
    lines.push(`    return { ok: false, error: "${fn.errorMsg}" };`);
    lines.push(`  }`);
    lines.push(`  const valid = ${col}.filter((x) => x.${numF} <= limit);`);
    lines.push(`  const total = valid.reduce(`);
    lines.push(`    (acc, row) => acc + row.${numF}, 0`);
    lines.push(`  );`);
    lines.push(`  return { ok: true, data: total };`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (style === 2) {
    // Stateful class helper with generics
    if (mod.includeComments) lines.push(`// ${mod.pack.comments[0]}`);
    lines.push(`export class ${entity}Store<T extends { ${strF}: string }> {`);
    lines.push(`  private readonly map = new Map<string, T>();`);
    lines.push("");
    lines.push(`  set(item: T): void {`);
    lines.push(`    this.map.set(item.${strF}, item);`);
    lines.push(`  }`);
    lines.push("");
    lines.push(`  get(key: string): T | undefined {`);
    lines.push(`    return this.map.get(key);`);
    lines.push(`  }`);
    lines.push("");
    lines.push(`  size(): number {`);
    lines.push(`    return this.map.size;`);
    lines.push(`  }`);
    lines.push(`}`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (mod.includeTypes) {
    if (mod.includeComments) lines.push(`// ${mod.pack.comments[0]}`);
    lines.push(`export interface ${entity} {`);
    for (const f of mod.fields) {
      lines.push(`  readonly ${toCamel(f.words)}: ${mapType("typescript", f.type)};`);
    }
    lines.push(`}`);
    lines.push("");
  }

  for (const fnItem of mod.functions) {
    const fName = `${toCamel([...fnItem.verbWords, ...fnItem.targetWords])}`;
    const nf = toCamel(fnItem.numericField.words);
    const bf = toCamel(fnItem.boolField.words);
    const sf = toCamel(fnItem.stringField.words);
    const sigType = mod.includeTypes ? `: ${entity}[]` : "";
    const retType = mod.includeTypes ? `: { items: ${entity}[]; total: number }` : "";

    if (mod.includeComments) lines.push(`// ${fnItem.comment}`);
    const sig = `export function ${fName}(${col}${sigType}, limit = ${fnItem.threshold})${retType} {`;
    if (sig.length > 56) {
      lines.push(`export function ${fName}(`);
      lines.push(`  ${col}${sigType},`);
      lines.push(`  limit = ${fnItem.threshold}`);
      lines.push(`)${retType} {`);
    } else {
      lines.push(sig);
    }
    if (fnItem.includeGuard) {
      lines.push(`  if (${col}.length === 0 || limit <= 0) {`);
      lines.push(`    return { items: [], total: 0 };`);
      lines.push(`  }`);
    }
    lines.push(`  const active = ${col}.filter(`);
    lines.push(`    (item) => !item.${bf} && item.${nf} <= limit`);
    lines.push(`  );`);
    if (fnItem.includeMapLookup) {
      lines.push(`  const weights = new Map<string, number>();`);
      lines.push(`  for (const item of active) {`);
      lines.push(`    const key = item.${sf} ?? "${fnItem.statusFallback}";`);
      lines.push(`    const prev = weights.get(key) ?? 0;`);
      lines.push(`    weights.set(key, prev + item.${nf} * ${fnItem.multiplier});`);
      lines.push(`  }`);
    }
    if (fnItem.includeBitwise) {
      lines.push(`  const mask = (active.length << 2) | (limit & 0x0f);`);
      lines.push(`  const total = active.reduce(`);
      lines.push(`    (acc, row) => acc + row.${nf}, mask`);
      lines.push(`  );`);
    } else if (fnItem.includeTernary) {
      lines.push(`  const bonus = active.length > ${fnItem.stepLimit} ? ${fnItem.multiplier} : 0;`);
      lines.push(`  const total = active.reduce(`);
      lines.push(`    (sum, row) => sum + row.${nf}, bonus`);
      lines.push(`  );`);
    } else {
      lines.push(`  const total = active.reduce(`);
      lines.push(`    (sum, row) => sum + row.${nf}, 0`);
      lines.push(`  );`);
    }
    lines.push(`  return { items: active, total };`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitJavaScript(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x3b12);
  const style = rng.int(0, 3);
  if (style >= 1) {
    return emitExtraJavaScript(mod, style);
  }
  const lines: string[] = [];
  const col = toCamel(mod.collectionWords);

  for (const fn of mod.functions) {
    const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
    const numF = toCamel(fn.numericField.words);
    const boolF = toCamel(fn.boolField.words);
    const strF = toCamel(fn.stringField.words);

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`export const ${fnName} = (${col}, options = {}) => {`);
    lines.push(`  const limit = options.limit ?? ${fn.threshold};`);
    if (fn.includeGuard) {
      lines.push(`  if (!Array.isArray(${col}) || ${col}.length === 0) {`);
      lines.push(`    return { ok: false, status: "${fn.statusFallback}", items: [] };`);
      lines.push(`  }`);
    }
    lines.push(`  const selected = ${col}`);
    lines.push(`    .filter((entry) => !entry.${boolF} && entry.${numF} <= limit)`);
    lines.push(`    .map((entry) => ({ ...entry, tag: entry.${strF} || "${fn.statusOk}" }));`);
    if (fn.includeMapLookup) {
      lines.push(`  const grouped = selected.reduce((acc, row) => {`);
      lines.push(`    acc[row.tag] = (acc[row.tag] ?? 0) + row.${numF};`);
      lines.push(`    return acc;`);
      lines.push(`  }, {});`);
      lines.push(`  return { ok: true, status: "${fn.statusOk}", items: selected, grouped };`);
    } else if (fn.includeTernary) {
      lines.push(`  const state = selected.length >= ${fn.stepLimit} ? "${fn.statusOk}" : "${fn.statusFallback}";`);
      lines.push(`  return { ok: true, status: state, items: selected };`);
    } else {
      lines.push(`  return { ok: true, status: "${fn.statusOk}", items: selected };`);
    }
    lines.push(`};`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitPython(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x91e7);
  const style = rng.int(0, 6);
  if (style >= 4) {
    return emitExtraPython(mod, style);
  }
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);
  const fn = mod.functions[0]!;
  const fnName = toSnake([...fn.verbWords, ...fn.targetWords]);
  const numF = toSnake(fn.numericField.words);
  const boolF = toSnake(fn.boolField.words);
  const strF = toSnake(fn.stringField.words);
  const attrType = mapType("python", fn.numericField.type);

  if (style === 0) {
    // Idiomatic function using loops, enumerate, dict.get, f-strings, and sorted
    if (mod.includeComments) lines.push(`# ${fn.comment}`);
    if (mod.includeTypes) {
      lines.push(`def ${fnName}(`);
      lines.push(`    ${col}: list[dict],`);
      lines.push(`    limit: ${attrType} = ${fn.threshold},`);
      lines.push(`) -> list[dict]:`);
    } else {
      lines.push(`def ${fnName}(${col}, limit=${fn.threshold}):`);
    }
    lines.push(`    if not ${col} or limit <= 0:`);
    lines.push(`        return []`);
    lines.push("");
    lines.push(`    results = []`);
    lines.push(`    counts = {}`);
    lines.push(`    for idx, item in enumerate(${col}):`);
    lines.push(`        if item.get("${boolF}"):`);
    lines.push(`            continue`);
    lines.push(`        val = item.get("${numF}", 0)`);
    lines.push(`        if val <= limit:`);
    lines.push(`            key = item.get("${strF}") or "${fn.statusFallback}"`);
    lines.push(`            counts[key] = counts.get(key, 0) + 1`);
    lines.push(`            results.append(item)`);
    lines.push(`            if idx >= ${fn.stepLimit * 4}:`);
    lines.push(`                break`);
    lines.push("");
    lines.push(`    return sorted(`);
    lines.push(`        results,`);
    lines.push(`        key=lambda x: x.get("${numF}", 0),`);
    lines.push(`        reverse=True,`);
    lines.push(`    )`);
  } else if (style === 1) {
    // Stateful Python class with __init__, methods, __len__, try/except
    if (mod.includeComments) lines.push(`# ${mod.pack.comments[0]}`);
    lines.push(`class ${entity}Manager:`);
    lines.push(`    def __init__(self, limit=${fn.threshold}):`);
    lines.push(`        self.limit = limit`);
    lines.push(`        self._items = []`);
    lines.push("");
    lines.push(`    def __len__(self):`);
    lines.push(`        return len(self._items)`);
    lines.push("");
    lines.push(`    def ${toSnake(fn.verbWords)}(self, item):`);
    lines.push(`        if len(self._items) >= self.limit:`);
    lines.push(`            raise ValueError("${fn.errorMsg}")`);
    lines.push(`        if item.get("${boolF}"):`);
    lines.push(`            return False`);
    lines.push(`        self._items.append(item)`);
    lines.push(`        return True`);
    lines.push("");
    lines.push(`    def active_keys(self):`);
    lines.push(`        keys = []`);
    lines.push(`        for item in self._items:`);
    lines.push(`            name = item.get("${strF}", "${fn.statusOk}")`);
    lines.push(`            keys.append(f"{name}")`);
    lines.push(`        return keys`);
  } else if (style === 2) {
    // Generator / streaming Python function with yield, any/sum, and clean guards
    if (mod.includeComments) lines.push(`# ${fn.comment}`);
    lines.push(`def iter_${fnName}(${col}, limit=${fn.threshold}):`);
    lines.push(`    seen = set()`);
    lines.push(`    for item in ${col}:`);
    lines.push(`        key = item.${strF}`);
    lines.push(`        if not key or key in seen:`);
    lines.push(`            continue`);
    lines.push(`        if item.${boolF}:`);
    lines.push(`            continue`);
    lines.push(`        if item.${numF} <= limit:`);
    lines.push(`            seen.add(key)`);
    lines.push(`            yield item`);
    lines.push("");
    lines.push(`def summarize_${col}(${col}, limit=${fn.threshold}):`);
    lines.push(`    matched = list(iter_${fnName}(${col}, limit))`);
    lines.push(`    total = sum(x.${numF} for x in matched)`);
    lines.push(`    return {`);
    lines.push(`        "status": "${fn.statusOk}" if matched else "${fn.statusFallback}",`);
    lines.push(`        "count": len(matched),`);
    lines.push(`        "total": total,`);
    lines.push(`    }`);
  } else {
    // Concise dataclass + clean helper with PEP 8 line wrapping
    if (mod.includeTypes) {
      lines.push(`from dataclasses import dataclass`);
      lines.push("");
      lines.push(`@dataclass`);
      lines.push(`class ${entity}:`);
      for (const f of mod.fields) {
        lines.push(`    ${toSnake(f.words)}: ${mapType("python", f.type)}`);
      }
      lines.push("");
    }
    if (mod.includeComments) lines.push(`# ${fn.comment}`);
    lines.push(`def ${fnName}(${col}, limit=${fn.threshold}):`);
    lines.push(`    if not ${col}:`);
    lines.push(`        return [], 0`);
    lines.push("");
    lines.push(`    kept = []`);
    lines.push(`    total = 0`);
    lines.push(`    for item in ${col}:`);
    lines.push(`        if item.${boolF}:`);
    lines.push(`            continue`);
    lines.push(`        if item.${numF} <= limit:`);
    lines.push(`            kept.append(item)`);
    lines.push(`            total += item.${numF}`);
    lines.push("");
    lines.push(`    return kept, total`);
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitRust(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x4157);
  const style = rng.int(0, 3);
  if (style >= 2) {
    return emitExtraRust(mod, style);
  }
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);

  if (style === 1) {
    const fn = mod.functions[0]!;
    const numF = toSnake(fn.numericField.words);
    const boolF = toSnake(fn.boolField.words);
    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`pub enum ${entity}State {`);
    lines.push(`    Ready(${mapType("rust", fn.numericField.type)}),`);
    lines.push(`    Skipped,`);
    lines.push(`}`);
    lines.push("");
    lines.push(`impl ${entity}State {`);
    lines.push(`    pub fn from_value(v: usize, off: bool) -> Self {`);
    lines.push(`        match (off, v <= ${fn.threshold}) {`);
    lines.push(`            (true, _) => Self::Skipped,`);
    lines.push(`            (false, true) => Self::Ready(v),`);
    lines.push(`            _ => Self::Skipped,`);
    lines.push(`        }`);
    lines.push(`    }`);
    lines.push(`}`);
    lines.push("");
    lines.push(`// guard against ${boolF} and ${numF} drift`);
    return clampToTargetLines(lines, mod.targetLines);
  }

  if (mod.includeTypes) {
    lines.push(`#[derive(Debug, Clone)]`);
    lines.push(`pub struct ${entity} {`);
    for (const f of mod.fields) {
      const rt = f.type === "string" ? "String" : mapType("rust", f.type);
      lines.push(`    pub ${toSnake(f.words)}: ${rt},`);
    }
    lines.push(`}`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = toSnake([...fn.verbWords, ...fn.targetWords]);
    const numF = toSnake(fn.numericField.words);
    const boolF = toSnake(fn.boolField.words);
    const strF = toSnake(fn.stringField.words);
    const numType = fn.numericField.type === "float" ? "f64" : "usize";

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`pub fn ${fnName}(`);
    lines.push(`    ${col}: &[${entity}],`);
    lines.push(`    limit: ${numType},`);
    lines.push(`) -> Result<${numType}, &'static str> {`);
    if (fn.includeGuard) {
      lines.push(`    if ${col}.is_empty() {`);
      lines.push(`        return Err("${fn.errorMsg}");`);
      lines.push(`    }`);
    }
    lines.push(`    let mut total: ${numType} = ${fn.numericField.type === "float" ? "0.0" : "0"};`);
    lines.push(`    for item in ${col}.iter().filter(|e| !e.${boolF}) {`);
    lines.push(`        if item.${numF} <= limit && !item.${strF}.is_empty() {`);
    lines.push(`            total += item.${numF} * ${fn.numericField.type === "float" ? `${fn.multiplier}.0` : fn.multiplier};`);
    lines.push(`        }`);
    lines.push(`    }`);
    if (fn.includeBitwise && fn.numericField.type !== "float") {
      lines.push(`    Ok(total ^ (limit & 0x0f))`);
    } else {
      lines.push(`    Ok(total)`);
    }
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitGo(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x6060);
  const style = rng.int(0, 2);
  if (style >= 1) {
    return emitExtraGo(mod, style);
  }
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);

  if (mod.includeTypes) {
    lines.push(`type ${entity} struct {`);
    for (const f of mod.fields) {
      lines.push(`  ${toPascal(f.words)} ${mapType("go", f.type)}`);
    }
    lines.push(`}`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = toPascal([...fn.verbWords, ...fn.targetWords]);
    const numF = toPascal(fn.numericField.words);
    const boolF = toPascal(fn.boolField.words);
    const numType = mapType("go", fn.numericField.type);

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`func ${fnName}(${col} []${entity}, limit ${numType}) ([]${entity}, error) {`);
    if (fn.includeGuard) {
      lines.push(`  if len(${col}) == 0 || limit <= 0 {`);
      lines.push(`    return nil, fmt.Errorf("${fn.errorMsg}")`);
      lines.push(`  }`);
    }
    lines.push(`  out := make([]${entity}, 0, len(${col}))`);
    lines.push(`  for _, item := range ${col} {`);
    lines.push(`    if !item.${boolF} && item.${numF} <= limit {`);
    lines.push(`      out = append(out, item)`);
    lines.push(`    }`);
    lines.push(`  }`);
    if (fn.includeNestedBranch) {
      lines.push(`  if len(out) == 0 {`);
      lines.push(`    return nil, fmt.Errorf("${fn.statusFallback}: %d", len(${col}))`);
      lines.push(`  }`);
    }
    lines.push(`  return out, nil`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitCpp(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);

  if (mod.includeTypes) {
    lines.push(`struct ${entity} {`);
    for (const f of mod.fields) {
      lines.push(`  ${mapType("cpp", f.type)} ${toSnake(f.words)};`);
    }
    lines.push(`};`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = toSnake([...fn.verbWords, ...fn.targetWords]);
    const numF = toSnake(fn.numericField.words);
    const boolF = toSnake(fn.boolField.words);
    const numType = mapType("cpp", fn.numericField.type);

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`std::vector<${entity}> ${fnName}(const std::vector<${entity}>& ${col}, ${numType} limit) {`);
    lines.push(`  std::vector<${entity}> result;`);
    if (fn.includeGuard) {
      lines.push(`  if (${col}.empty() || limit <= 0) return result;`);
    }
    lines.push(`  result.reserve(${col}.size());`);
    lines.push(`  for (const auto& item : ${col}) {`);
    lines.push(`    if (!item.${boolF} && item.${numF} <= limit) {`);
    lines.push(`      result.push_back(item);`);
    lines.push(`    }`);
    lines.push(`  }`);
    lines.push(`  return result;`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitJava(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);

  if (mod.includeTypes) {
    const fieldsList = mod.fields.map((f) => `${mapType("java", f.type)} ${toCamel(f.words)}`).join(", ");
    lines.push(`public record ${entity}(${fieldsList}) {}`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
    const numF = toCamel(fn.numericField.words);
    const boolF = toCamel(fn.boolField.words);
    const numType = mapType("java", fn.numericField.type);

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`public List<${entity}> ${fnName}(List<${entity}> ${col}, ${numType} limit) {`);
    if (fn.includeGuard) {
      lines.push(`    if (${col} == null || ${col}.isEmpty()) {`);
      lines.push(`        return List.of();`);
      lines.push(`    }`);
    }
    lines.push(`    return ${col}.stream()`);
    lines.push(`        .filter(item -> !item.${boolF}() && item.${numF}() <= limit)`);
    lines.push(`        .limit(${fn.stepLimit * 4})`);
    lines.push(`        .toList();`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitCSharp(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);

  if (mod.includeTypes) {
    lines.push(`public sealed record ${entity}(`);
    mod.fields.forEach((f, idx) => {
      const comma = idx < mod.fields.length - 1 ? "," : "";
      lines.push(`    ${mapType("csharp", f.type)} ${toPascal(f.words)}${comma}`);
    });
    lines.push(`);`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = toPascal([...fn.verbWords, ...fn.targetWords]);
    const numF = toPascal(fn.numericField.words);
    const boolF = toPascal(fn.boolField.words);
    const numType = mapType("csharp", fn.numericField.type);

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`public static IReadOnlyList<${entity}> ${fnName}(IEnumerable<${entity}> ${col}, ${numType} limit)`);
    lines.push(`{`);
    if (fn.includeGuard) {
      lines.push(`    if (limit <= 0) return Array.Empty<${entity}>();`);
    }
    lines.push(`    return ${col}`);
    lines.push(`        .Where(item => !item.${boolF} && item.${numF} <= limit)`);
    lines.push(`        .OrderByDescending(item => item.${numF})`);
    lines.push(`        .ToList();`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitPhp(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);

  for (const fn of mod.functions) {
    const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
    const numF = toCamel(fn.numericField.words);
    const boolF = toCamel(fn.boolField.words);
    const paramType = mod.includeTypes ? `array ` : "";
    const numType = mod.includeTypes ? `${mapType("php", fn.numericField.type)} ` : "";
    const retType = mod.includeTypes ? `: array` : "";

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`function ${fnName}(${paramType}$${col}, ${numType}$limit = ${fn.threshold})${retType}`);
    lines.push(`{`);
    if (fn.includeGuard) {
      lines.push(`    if (empty($${col}) || $limit <= 0) {`);
      lines.push(`        return ['status' => '${fn.statusFallback}', 'items' => []];`);
      lines.push(`    }`);
    }
    lines.push(`    $filtered = array_filter($${col}, fn (${entity} $item): bool =>`);
    lines.push(`        !$item->${boolF} && $item->${numF} <= $limit`);
    lines.push(`    );`);
    lines.push(`    return ['status' => '${fn.statusOk}', 'items' => array_values($filtered)];`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitRuby(mod: ProceduralModule): string {
  const lines: string[] = [];
  const modName = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);

  lines.push(`module ${modName}Service`);
  for (const fn of mod.functions) {
    const fnName = toSnake([...fn.verbWords, ...fn.targetWords]);
    const numF = toSnake(fn.numericField.words);
    const boolF = toSnake(fn.boolField.words);

    if (mod.includeComments) lines.push(`  # ${fn.comment}`);
    lines.push(`  def self.${fnName}(${col}, limit: ${fn.threshold})`);
    if (fn.includeGuard) {
      lines.push(`    return { status: :${fn.statusFallback}, items: [] } if ${col}.empty? || limit <= 0`);
    }
    lines.push(`    active = ${col}.reject { |item| item.${boolF} }`);
    lines.push(`      .select { |item| item.${numF} <= limit }`);
    lines.push(`      .sort_by { |item| -item.${numF} }`);
    lines.push(`    { status: :${fn.statusOk}, items: active, count: active.size }`);
    lines.push(`  end`);
    lines.push("");
  }
  lines.push(`end`);

  return clampToTargetLines(lines, mod.targetLines);
}

function emitSwift(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);

  if (mod.includeTypes) {
    lines.push(`struct ${entity}: Sendable {`);
    for (const f of mod.fields) {
      lines.push(`    let ${toCamel(f.words)}: ${mapType("swift", f.type)}`);
    }
    lines.push(`}`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
    const numF = toCamel(fn.numericField.words);
    const boolF = toCamel(fn.boolField.words);
    const numType = mapType("swift", fn.numericField.type);

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`func ${fnName}(_ ${col}: [${entity}], limit: ${numType} = ${fn.threshold}) -> [${entity}] {`);
    if (fn.includeGuard) {
      lines.push(`    guard !${col}.isEmpty, limit > 0 else {`);
      lines.push(`        return []`);
      lines.push(`    }`);
    }
    lines.push(`    return ${col}`);
    lines.push(`        .filter { !$0.${boolF} && $0.${numF} <= limit }`);
    lines.push(`        .sorted { $0.${numF} > $1.${numF} }`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitKotlin(mod: ProceduralModule): string {
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);

  if (mod.includeTypes) {
    lines.push(`data class ${entity}(`);
    mod.fields.forEach((f, idx) => {
      const comma = idx < mod.fields.length - 1 ? "," : "";
      lines.push(`    val ${toCamel(f.words)}: ${mapType("kotlin", f.type)}${comma}`);
    });
    lines.push(`)`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = toCamel([...fn.verbWords, ...fn.targetWords]);
    const numF = toCamel(fn.numericField.words);
    const boolF = toCamel(fn.boolField.words);
    const numType = mapType("kotlin", fn.numericField.type);

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    lines.push(`fun ${fnName}(${col}: List<${entity}>, limit: ${numType} = ${fn.threshold}): List<${entity}> {`);
    if (fn.includeGuard) {
      lines.push(`    if (${col}.isEmpty() || limit <= 0) return emptyList()`);
    }
    lines.push(`    return ${col}`);
    lines.push(`        .filter { !it.${boolF} && it.${numF} <= limit }`);
    lines.push(`        .sortedByDescending { it.${numF} }`);
    lines.push(`        .take(${fn.stepLimit * 3})`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitSql(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x51a7);
  const pack: DomainPack = mod.pack;
  const table = rng.pick(pack.tables);
  const f1 = toSnake(mod.fields[0]?.words ?? ["id"]);
  const f2 = toSnake(mod.fields[1]?.words ?? ["status"]);
  const numField = mod.functions[0]?.numericField ?? mod.fields[0]!;
  const numCol = toSnake(numField.words);
  const threshold = mod.functions[0]?.threshold ?? 60;
  const lines: string[] = [];

  if (mod.includeComments) lines.push(`-- ${pack.comments[0]}`);
  if (mod.includeTypes && rng.chance(0.55)) {
    lines.push(`CREATE TABLE IF NOT EXISTS ${table} (`);
    lines.push(`  id TEXT PRIMARY KEY,`);
    for (const f of mod.fields) {
      const colType =
        f.type === "bool" ? "BOOLEAN NOT NULL DEFAULT FALSE" :
        f.type === "int" ? "INTEGER NOT NULL DEFAULT 0" :
        f.type === "float" ? "NUMERIC(10, 2) NOT NULL DEFAULT 0" :
        "TEXT NOT NULL";
      lines.push(`  ${toSnake(f.words)} ${colType},`);
    }
    lines.push(`  created_at TIMESTAMP NOT NULL DEFAULT NOW()`);
    lines.push(`);`);
    lines.push("");
  }

  if (mod.includeComments) lines.push(`-- aggregate ${pack.name} rollup by window`);
  lines.push(`WITH recent_${pack.name} AS (`);
  lines.push(`  SELECT`);
  lines.push(`    ${f1},`);
  lines.push(`    ${f2},`);
  lines.push(`    COALESCE(${numCol}, 0) AS metric_value`);
  lines.push(`  FROM ${table}`);
  lines.push(`  WHERE ${numCol} <= ${threshold}`);
  lines.push(`    AND created_at >= NOW() - INTERVAL '${rng.pick([1, 6, 24, 72])} hours'`);
  lines.push(`)`);
  lines.push(`SELECT`);
  lines.push(`  ${f1},`);
  lines.push(`  COUNT(*) AS total_rows,`);
  lines.push(`  ROUND(AVG(metric_value), 2) AS avg_value,`);
  lines.push(`  MAX(metric_value) AS peak_value`);
  lines.push(`FROM recent_${pack.name}`);
  lines.push(`GROUP BY ${f1}`);
  lines.push(`HAVING COUNT(*) >= ${rng.int(2, 10)}`);
  lines.push(`ORDER BY avg_value DESC`);
  lines.push(`LIMIT ${rng.pick([10, 25, 50, 100])};`);

  return clampToTargetLines(lines, mod.targetLines);
}

function emitBash(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0xba54);
  const pack = mod.pack;
  const dir = rng.pick(pack.paths);
  const fnName = toSnake([...mod.functions[0]!.verbWords, ...mod.functions[0]!.targetWords]);
  const envVar = toSnake([pack.prefixes[0]!, "max", "items"]).toUpperCase();
  const limit = mod.functions[0]?.threshold ?? 50;
  const slug = toKebab(mod.entityWords);
  const lines: string[] = [];

  lines.push(`#!/usr/bin/env bash`);
  lines.push(`set -euo pipefail`);
  lines.push("");
  if (mod.includeComments) lines.push(`# ${mod.functions[0]!.comment}`);
  lines.push(`readonly TARGET_DIR="\${1:-${dir}}"`);
  lines.push(`readonly ${envVar}="\${${envVar}:-${limit}}"`);
  lines.push("");
  lines.push(`${fnName}() {`);
  lines.push(`  local source_dir="$1"`);
  lines.push(`  local count=0`);
  lines.push(`  if [[ ! -d "$source_dir" ]]; then`);
  lines.push(`    printf "error: missing directory %s\\n" "$source_dir" >&2`);
  lines.push(`    return 1`);
  lines.push(`  fi`);
  lines.push(`  for file in "$source_dir"/*.${rng.pick(["log", "json", "cfg", "dat"])}; do`);
  lines.push(`    [[ -e "$file" ]] || continue`);
  lines.push(`    printf "[${slug}] checking %s\\n" "$(basename "$file")"`);
  lines.push(`    count=$((count + 1))`);
  lines.push(`    if (( count >= ${envVar} )); then`);
  lines.push(`      break`);
  lines.push(`    fi`);
  lines.push(`  done`);
  lines.push(`  printf "status=${mod.functions[0]!.statusOk} processed=%d\\n" "$count"`);
  lines.push(`}`);
  lines.push("");
  lines.push(`${fnName} "$TARGET_DIR"`);

  return clampToTargetLines(lines, mod.targetLines);
}

function emitRegex(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x2e63);
  const pack = mod.pack;
  const prefix = rng.pick(pack.prefixes);
  const statusA = pack.statuses[0] || "ok";
  const statusB = pack.statuses[1] || "err";
  const pool: Array<{ comment: string; pattern: string }> = [
    { comment: `match iso-8601 date and optional time`, pattern: `^\\d{4}-\\d{2}-\\d{2}(?:[T ]\\d{2}:\\d{2}:\\d{2}Z)?$` },
    { comment: `validate semantic version strings`, pattern: `^v?(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$` },
    { comment: `capture ${prefix} id token`, pattern: `\\b${prefix}_[a-f0-9]{${rng.pick([6, 8, 12])}}\\b` },
    { comment: `match ${statusA} or ${statusB} log level`, pattern: `\\[(${statusA.toUpperCase()}|${statusB.toUpperCase()})\\]\\s+(.+)$` },
    { comment: `extract env key=value pairs`, pattern: `^([A-Z_][A-Z0-9_]*)=(?:"([^"]*)"|([^\\s#]+))$` },
    { comment: `validate url slug path segments`, pattern: `^\\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\\/[a-z0-9_-]+)*$` },
    { comment: `match ipv4 address octets`, pattern: `\\b(?:\\d{1,3}\\.){3}\\d{1,3}(?::\\d{2,5})?\\b` },
    { comment: `match uuid v4 identifier`, pattern: `[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}` },
  ];
  const chosen = rng.pickN(pool, 4);
  const lines: string[] = [];
  for (const item of chosen) {
    if (mod.includeComments) lines.push(`// ${item.comment}`);
    lines.push(`/${item.pattern}/${rng.pick(["gm", "i", "g", ""])}`);
    lines.push("");
  }
  return clampToTargetLines(lines, mod.targetLines);
}

function emitCli(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x4110);
  const pack = mod.pack;
  const slug = toKebab(mod.entityWords);
  const prefix = rng.pick(pack.prefixes);
  const dir = rng.pick(pack.paths);
  const port = rng.pick([3000, 4000, 5432, 6379, 8080, 9090]);
  const pool: Array<{ comment: string; cmd: string }> = [
    { comment: `search ${prefix} files excluding dist`, cmd: `rg -n "${slug}" src/ --glob '!dist/**'` },
    { comment: `inspect recent commits on branch`, cmd: `git log --oneline -n ${rng.int(5, 20)} --graph` },
    { comment: `build and tag container image`, cmd: `docker build -t ${prefix}/${slug}:v1 .` },
    { comment: `tail running container logs`, cmd: `docker logs -f --tail 100 ${slug}-api` },
    { comment: `check rollout status in cluster`, cmd: `kubectl rollout status deploy/${slug} -n prod` },
    { comment: `filter json output with jq`, cmd: `curl -s http://localhost:${port}/health | jq '.status'` },
    { comment: `archive target folder cleanly`, cmd: `tar -czf ${slug}.tar.gz ${dir}` },
    { comment: `squash or rebase onto main`, cmd: `git fetch origin && git rebase origin/main` },
  ];
  const chosen = rng.pickN(pool, 5);
  const lines: string[] = [];
  for (const item of chosen) {
    if (mod.includeComments) lines.push(`# ${item.comment}`);
    lines.push(item.cmd);
    lines.push("");
  }
  return clampToTargetLines(lines, mod.targetLines);
}

function emitJson(mod: ProceduralModule): string {
  const rng = createRng(mod.seed ^ 0x1501);
  const pack = mod.pack;
  const slug = toKebab(mod.entityWords);
  const fn = mod.functions[0]!;
  const obj: Record<string, unknown> = {
    name: `${rng.pick(pack.prefixes)}-${slug}`,
    version: `${rng.int(1, 3)}.${rng.int(0, 9)}.${rng.int(0, 14)}`,
    status: fn.statusOk,
    enabled: rng.chance(0.8),
    limits: {
      maxItems: fn.threshold,
      retries: rng.int(2, 5),
      timeoutMs: rng.pick([800, 1500, 3000, 5000]),
    },
    tags: [pack.name, fn.statusOk, fn.statusFallback],
  };
  return JSON.stringify(obj, null, 2);
}

export function emitCode(language: LanguageId, mod: ProceduralModule): string {
  switch (language) {
    case "typescript": return emitTypeScript(mod);
    case "javascript": return emitJavaScript(mod);
    case "python": return emitPython(mod);
    case "rust": return emitRust(mod);
    case "go": return emitGo(mod);
    case "c": return emitC(mod);
    case "cpp": return emitCpp(mod);
    case "java": return emitJava(mod);
    case "csharp": return emitCSharp(mod);
    case "php": return emitPhp(mod);
    case "ruby": return emitRuby(mod);
    case "swift": return emitSwift(mod);
    case "kotlin": return emitKotlin(mod);
    case "dart": return emitDart(mod);
    case "elixir": return emitElixir(mod);
    case "zig": return emitZig(mod);
    case "scala": return emitScala(mod);
    case "lua": return emitLua(mod);
    case "haskell": return emitHaskell(mod);
    case "sql": return emitSql(mod);
    case "bash": return emitBash(mod);
    case "html": return emitHtml(mod);
    case "css": return emitCss(mod);
    case "yaml": return emitYaml(mod);
    case "graphql": return emitGraphql(mod);
    case "regex": return emitRegex(mod);
    case "cli": return emitCli(mod);
    case "json": return emitJson(mod);
  }
}

export { unquote };
