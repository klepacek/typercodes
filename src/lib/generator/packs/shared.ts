import type { LanguageId } from "../../types";
import type { AbstractType } from "../vocab";
import { toCamel, toPascal, toSnake } from "../vocab";
import type { Rng } from "../prng";
import type { ProceduralModule } from "../ast";

const IDENT_QUALIFIERS = [
  "resolved",
  "normalized",
  "effective",
  "active",
  "pending",
  "cached",
  "validated",
  "primary",
  "fallback",
  "bounded",
];

export function makeCompoundIdent(
  rng: Rng,
  style: "camel" | "snake" | "pascal",
  words: string[]
): string {
  const combined = [rng.pick(IDENT_QUALIFIERS), ...words];
  if (style === "snake") return toSnake(combined);
  if (style === "pascal") return toPascal(combined);
  return toCamel(combined);
}

export interface ArchetypeResult {
  code: string;
  archetype: string;
}

export interface Archetype {
  id: string;
  emit: (mod: ProceduralModule, rng: Rng) => string;
}

export function pickArchetype(
  rng: Rng,
  list: Archetype[],
  exclude: string[] = []
): Archetype {
  const excludeSet = new Set(exclude);
  let filtered = list.filter((a) => !excludeSet.has(a.id));
  if (filtered.length === 0 && exclude.length > 0 && list.length > 1) {
    // When cycling past every archetype in a pack, at minimum never repeat the most recent ones
    const recentTail = new Set(exclude.slice(-Math.max(1, Math.min(2, list.length - 1))));
    filtered = list.filter((a) => !recentTail.has(a.id));
  }
  const pool = filtered.length > 0 ? filtered : list;
  return rng.pick(pool);
}

export function mapType(lang: LanguageId, t: AbstractType): string {
  switch (lang) {
    case "typescript":
      return t === "bool"
        ? "boolean"
        : t === "int" || t === "float" || t === "timestamp"
        ? "number"
        : "string";
    case "python":
      return t === "bool"
        ? "bool"
        : t === "int" || t === "timestamp"
        ? "int"
        : t === "float"
        ? "float"
        : "str";
    case "rust":
      return t === "bool"
        ? "bool"
        : t === "int"
        ? "usize"
        : t === "timestamp"
        ? "u64"
        : t === "float"
        ? "f64"
        : "&str";
    case "go":
      return t === "bool"
        ? "bool"
        : t === "int"
        ? "int"
        : t === "timestamp"
        ? "int64"
        : t === "float"
        ? "float64"
        : "string";
    case "cpp":
      return t === "bool"
        ? "bool"
        : t === "int"
        ? "std::size_t"
        : t === "timestamp"
        ? "int64_t"
        : t === "float"
        ? "double"
        : "std::string";
    case "java":
      return t === "bool"
        ? "boolean"
        : t === "int"
        ? "int"
        : t === "timestamp"
        ? "long"
        : t === "float"
        ? "double"
        : "String";
    case "csharp":
      return t === "bool"
        ? "bool"
        : t === "int"
        ? "int"
        : t === "timestamp"
        ? "long"
        : t === "float"
        ? "double"
        : "string";
    case "php":
      return t === "bool"
        ? "bool"
        : t === "int" || t === "timestamp"
        ? "int"
        : t === "float"
        ? "float"
        : "string";
    case "swift":
      return t === "bool"
        ? "Bool"
        : t === "int" || t === "timestamp"
        ? "Int"
        : t === "float"
        ? "Double"
        : "String";
    case "kotlin":
      return t === "bool"
        ? "Boolean"
        : t === "int"
        ? "Int"
        : t === "timestamp"
        ? "Long"
        : t === "float"
        ? "Double"
        : "String";
    case "dart":
      return t === "bool"
        ? "bool"
        : t === "int" || t === "timestamp"
        ? "int"
        : t === "float"
        ? "double"
        : "String";
    case "scala":
      return t === "bool"
        ? "Boolean"
        : t === "int"
        ? "Int"
        : t === "timestamp"
        ? "Long"
        : t === "float"
        ? "Double"
        : "String";
    case "zig":
      return t === "bool"
        ? "bool"
        : t === "int"
        ? "usize"
        : t === "timestamp"
        ? "i64"
        : t === "float"
        ? "f64"
        : "[]const u8";
    default:
      return "string";
  }
}

export function clampToTargetLines(lines: string[], _targetLines?: number): string {
  const cleaned: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(/\t/g, "  ").replace(/\s+$/g, "");
    if (line === "" && (cleaned.length === 0 || cleaned[cleaned.length - 1] === "")) continue;
    cleaned.push(line);
  }
  while (cleaned.length > 0 && cleaned[cleaned.length - 1] === "") cleaned.pop();
  return cleaned.join("\n");
}

export function enforceExactLineCount(
  initialCode: string,
  targetLines: number,
  supplyExtraBlock: (pass: number) => string
): string {
  const target = Math.max(1, Math.floor(targetLines));
  let lines = initialCode
    .split("\n")
    .map((l) => l.replace(/\s+$/g, ""))
    .filter((l, idx, arr) => l !== "" || (idx > 0 && arr[idx - 1] !== ""));

  let pass = 1;
  while (lines.length < target && pass <= 10) {
    const extra = supplyExtraBlock(pass)
      .split("\n")
      .map((l) => l.replace(/\s+$/g, ""))
      .filter(Boolean);
    if (extra.length === 0) break;
    lines.push(...extra);
    pass += 1;
  }

  if (lines.length > target) {
    lines = lines.slice(0, target);
    while (lines.length > 0 && lines[lines.length - 1]!.trim() === "") {
      lines[lines.length - 1] = lines[Math.max(0, lines.length - 2)] || "  // done";
    }
  }

  while (lines.length < target) {
    lines.push(lines[lines.length % Math.max(1, lines.length)] || "");
  }

  return lines.slice(0, target).join("\n");
}
