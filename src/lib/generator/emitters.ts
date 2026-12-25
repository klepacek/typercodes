import type { LanguageId } from "../types";
import type { AbstractType, DomainPack } from "./vocab";
import { toCamel, toKebab, toPascal, toSnake } from "./vocab";
import { createRng } from "./prng";
import type { ProceduralModule } from "./ast";

function mapType(lang: LanguageId, t: AbstractType): string {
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
    default:
      return "string";
  }
}

function unquote(s: string): string {
  return s.replace(/^["']|["']$/g, "");
}

function clampToTargetLines(lines: string[], _targetLines: number): string {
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
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toCamel(mod.collectionWords);

  if (mod.includeTypes) {
    if (mod.includeComments) lines.push(`// ${mod.pack.comments[0]}`);
    lines.push(`export interface ${entity} {`);
    for (const f of mod.fields) {
      lines.push(`  readonly ${toCamel(f.words)}: ${mapType("typescript", f.type)};`);
    }
    lines.push(`}`);
    lines.push("");
  }

  for (const fn of mod.functions) {
    const fnName = `${toCamel([...fn.verbWords, ...fn.targetWords])}`;
    const numF = toCamel(fn.numericField.words);
    const boolF = toCamel(fn.boolField.words);
    const strF = toCamel(fn.stringField.words);
    const sigType = mod.includeTypes ? `: ${entity}[]` : "";
    const retType = mod.includeTypes ? `: { items: ${entity}[]; total: number }` : "";

    if (mod.includeComments) lines.push(`// ${fn.comment}`);
    const sig = `export function ${fnName}(${col}${sigType}, limit = ${fn.threshold})${retType} {`;
    if (sig.length > 56) {
      lines.push(`export function ${fnName}(`);
      lines.push(`  ${col}${sigType},`);
      lines.push(`  limit = ${fn.threshold}`);
      lines.push(`)${retType} {`);
    } else {
      lines.push(sig);
    }
    if (fn.includeGuard) {
      lines.push(`  if (${col}.length === 0 || limit <= 0) {`);
      lines.push(`    return { items: [], total: 0 };`);
      lines.push(`  }`);
    }
    lines.push(`  const active = ${col}.filter(`);
    lines.push(`    (item) => !item.${boolF} && item.${numF} <= limit`);
    lines.push(`  );`);
    if (fn.includeMapLookup) {
      lines.push(`  const weights = new Map<string, number>();`);
      lines.push(`  for (const item of active) {`);
      lines.push(`    const key = item.${strF} ?? "${fn.statusFallback}";`);
      lines.push(`    const prev = weights.get(key) ?? 0;`);
      lines.push(`    weights.set(key, prev + item.${numF} * ${fn.multiplier});`);
      lines.push(`  }`);
    }
    if (fn.includeBitwise) {
      lines.push(`  const mask = (active.length << 2) | (limit & 0x0f);`);
      lines.push(`  const total = active.reduce(`);
      lines.push(`    (acc, row) => acc + row.${numF}, mask`);
      lines.push(`  );`);
    } else if (fn.includeTernary) {
      lines.push(`  const bonus = active.length > ${fn.stepLimit} ? ${fn.multiplier} : 0;`);
      lines.push(`  const total = active.reduce(`);
      lines.push(`    (sum, row) => sum + row.${numF}, bonus`);
      lines.push(`  );`);
    } else {
      lines.push(`  const total = active.reduce(`);
      lines.push(`    (sum, row) => sum + row.${numF}, 0`);
      lines.push(`  );`);
    }
    lines.push(`  return { items: active, total };`);
    lines.push(`}`);
    lines.push("");
  }

  return clampToTargetLines(lines, mod.targetLines);
}

function emitJavaScript(mod: ProceduralModule): string {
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
  const style = rng.int(0, 3);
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
  const lines: string[] = [];
  const entity = toPascal(mod.entityWords);
  const col = toSnake(mod.collectionWords);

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
    const sig = `pub fn ${fnName}(${col}: &[${entity}], limit: ${numType}) -> Result<${numType}, &'static str> {`;
    if (sig.length > 56) {
      lines.push(`pub fn ${fnName}(`);
      lines.push(`    ${col}: &[${entity}],`);
      lines.push(`    limit: ${numType},`);
      lines.push(`) -> Result<${numType}, &'static str> {`);
    } else {
      lines.push(sig);
    }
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

export function emitCode(language: LanguageId, mod: ProceduralModule): string {
  switch (language) {
    case "typescript": return emitTypeScript(mod);
    case "javascript": return emitJavaScript(mod);
    case "python": return emitPython(mod);
    case "rust": return emitRust(mod);
    case "go": return emitGo(mod);
    case "cpp": return emitCpp(mod);
    case "java": return emitJava(mod);
    case "csharp": return emitCSharp(mod);
    case "php": return emitPhp(mod);
    case "ruby": return emitRuby(mod);
    case "swift": return emitSwift(mod);
    case "kotlin": return emitKotlin(mod);
    case "sql": return emitSql(mod);
    case "bash": return emitBash(mod);
  }
}

export { unquote };
