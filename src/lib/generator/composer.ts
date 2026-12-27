import type { LanguageId } from "../types";
import type { ProceduralModule } from "./ast";
import { createRng, type Rng } from "./prng";
import { toCamel, toKebab, toPascal, toSnake } from "./vocab";
import type { ArchetypeResult } from "./packs/shared";

type CompShape =
  | "comp_pipeline"
  | "comp_validator"
  | "comp_aggregator"
  | "comp_class_service"
  | "comp_state_reducer"
  | "comp_batch_worker"
  | "comp_rate_window"
  | "comp_parser_transform";

const SHAPES: readonly CompShape[] = [
  "comp_pipeline",
  "comp_validator",
  "comp_aggregator",
  "comp_class_service",
  "comp_state_reducer",
  "comp_batch_worker",
  "comp_rate_window",
  "comp_parser_transform",
];

const QUALIFIERS = [
  "active",
  "pending",
  "bounded",
  "cached",
  "next",
  "raw",
  "stale",
  "live",
  "valid",
  "safe",
  "scoped",
  "merged",
  "ranked",
  "queued",
  "prime",
  "delta",
];

const SUFFIXES = [
  "batch",
  "window",
  "pass",
  "state",
  "index",
  "entry",
  "quota",
  "slice",
  "pool",
  "guard",
  "score",
  "map",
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
  fnCamel: string;
  fnSnake: string;
  fnPascal: string;
  paramCamel: string;
  paramSnake: string;
  numCamel: string;
  numSnake: string;
  boolCamel: string;
  boolSnake: string;
  strCamel: string;
  strSnake: string;
  limit: number;
  floor: number;
  mult: number;
  steps: number;
  cmp: "<=" | "<" | ">=" | ">";
  eq: "==" | "!=";
  statusOk: string;
  statusAlt: string;
  errMsg: string;
  comment: string;
  maskHex: string;
  shiftBits: number;
  withTypes: boolean;
  withComments: boolean;
  symBoost: boolean;
}

function pickShape(rng: Rng, exclude: string[]): CompShape {
  const ex = new Set(exclude);
  const avail = SHAPES.filter((s) => !ex.has(s));
  return rng.pick(avail.length > 0 ? avail : SHAPES);
}

function buildCtx(mod: ProceduralModule, rng: Rng): CompCtx {
  const fn = mod.functions[0]!;
  const qual = rng.pick(QUALIFIERS);
  const suf = rng.pick(SUFFIXES);
  const verb = fn.verbWords;
  const target = rng.chance(0.55) ? mod.entityWords : mod.collectionWords;
  const fnWords = rng.chance(0.5) ? [...verb, qual, ...target.slice(0, 1)] : [...verb, ...target.slice(0, 1), suf];
  const entityPascal = toPascal(mod.entityWords);
  const entityCamel = toCamel(mod.entityWords);
  const entitySnake = toSnake(mod.entityWords);
  const entityKebab = toKebab(mod.entityWords);
  const limit = fn.threshold;
  const floor = rng.int(1, Math.max(2, Math.min(12, limit - 1)));
  const cmp = rng.pick(["<=", "<", ">=", ">"] as const);
  const eq = rng.pick(["==", "!="] as const);
  const maskHex = rng.pick(["0x0f", "0x1f", "0x3f", "0x7f", "0xff"]);
  return {
    shape: pickShape(rng, mod.excludeArchetypes),
    rng,
    mod,
    entityPascal,
    entityCamel,
    entitySnake,
    entityKebab,
    colCamel: toCamel(mod.collectionWords),
    colSnake: toSnake(mod.collectionWords),
    fnCamel: toCamel(fnWords),
    fnSnake: toSnake(fnWords),
    fnPascal: toPascal(fnWords),
    paramCamel: toCamel(fn.paramWords),
    paramSnake: toSnake(fn.paramWords),
    numCamel: toCamel(fn.numericField.words),
    numSnake: toSnake(fn.numericField.words),
    boolCamel: toCamel(fn.boolField.words),
    boolSnake: toSnake(fn.boolField.words),
    strCamel: toCamel(fn.stringField.words),
    strSnake: toSnake(fn.stringField.words),
    limit,
    floor,
    mult: fn.multiplier,
    steps: fn.stepLimit,
    cmp,
    eq,
    statusOk: fn.statusOk,
    statusAlt: fn.statusFallback,
    errMsg: fn.errorMsg,
    comment: rng.pick(mod.pack.comments),
    maskHex,
    shiftBits: rng.int(1, 5),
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

function composeJsTs(c: CompCtx, isTs: boolean): string {
  const typed = isTs && c.withTypes;
  const lines: string[] = [];
  if (c.withComments) lines.push(`// ${c.comment}`);

  const ifaceName = c.entityPascal.endsWith("Item") ? `${c.entityPascal}Data` : `${c.entityPascal}Item`;
  if (typed && (c.shape === "comp_class_service" || c.shape === "comp_pipeline" || c.shape === "comp_validator")) {
    lines.push(`interface ${ifaceName} {`);
    lines.push(`  id: string;`);
    lines.push(`  ${c.numCamel}: number;`);
    lines.push(`  ${c.boolCamel}: boolean;`);
    lines.push(`  ${c.strCamel}: string;`);
    lines.push(`}`);
    lines.push(``);
  }

  const itemType = typed ? ifaceName : "";
  const arrParam = typed ? `${c.colCamel}: readonly ${itemType}[]` : c.colCamel;
  const limParam = typed ? `limit: number = ${c.limit}` : `limit = ${c.limit}`;
  const retType = typed ? `: Record<string, number | string>` : "";

  if (c.shape === "comp_class_service") {
    const priv = typed ? "private " : "";
    const ctorSig = typed ? `maxItems: number = ${c.limit}` : `maxItems = ${c.limit}`;
    lines.push(`export class ${c.entityPascal}Store {`);
    lines.push(`  ${priv}entries = new Map${typed ? `<string, ${itemType}>` : ""}();`);
    lines.push(`  ${priv}maxItems${typed ? ": number" : ""};`);
    lines.push(`  constructor(${ctorSig}) {`);
    lines.push(`    this.maxItems = maxItems;`);
    lines.push(`  }`);
    lines.push(`  ${c.fnCamel}(item${typed ? `: ${itemType}` : ""})${typed ? ": boolean" : ""} {`);
    if (c.symBoost) {
      lines.push(`    const score = (item.${c.numCamel} ?? 0) > this.maxItems ? this.maxItems : (item.${c.numCamel} & ${c.maskHex});`);
      lines.push(`    if (this.entries.size >= this.maxItems || score < ${c.floor}) return false;`);
    } else {
      lines.push(`    if (this.entries.size >= this.maxItems) return false;`);
    }
    lines.push(`    this.entries.set(item.id, item);`);
    lines.push(`    return true;`);
    lines.push(`  }`);
    lines.push(`}`);
    return finalize(lines);
  }

  const isArrow = c.rng.chance(c.symBoost ? 0.65 : 0.35);
  const sig = isArrow
    ? `export const ${c.fnCamel} = (${arrParam}, ${limParam})${typed ? `: { count: number; total: number; status: string }` : ""} => {`
    : `export function ${c.fnCamel}(${arrParam}, ${limParam})${retType} {`;
  lines.push(sig);

  const blocks = c.rng.shuffle(["guard", "filter", "agg", "branch", "clamp"]);
  const picked = blocks.slice(0, c.rng.int(2, 4));
  let totalDeclared = false;
  let validDeclared = false;

  if (picked.includes("guard")) {
    lines.push(`  if (!Array.isArray(${c.colCamel}) || ${c.colCamel}.length === 0) {`);
    lines.push(`    return { count: 0, total: 0, status: "${c.statusAlt}" };`);
    lines.push(`  }`);
  }

  if (picked.includes("filter") || c.symBoost) {
    validDeclared = true;
    if (c.symBoost) {
      lines.push(`  const valid = ${c.colCamel}.filter((row) => (row?.${c.numCamel} ?? 0) ${c.cmp} limit && row?.${c.boolCamel} !== true);`);
    } else {
      lines.push(`  const valid = ${c.colCamel}.filter((row) => row.${c.numCamel} ${c.cmp} limit);`);
    }
  }

  const srcVar = validDeclared ? "valid" : c.colCamel;
  if (picked.includes("agg")) {
    totalDeclared = true;
    lines.push(`  let total = 0;`);
    lines.push(`  for (const entry of ${srcVar}) {`);
    if (c.symBoost) {
      lines.push(`    const delta = (entry.${c.numCamel} | 0) & ${c.maskHex};`);
      lines.push(`    total += delta > ${c.floor} ? delta * ${c.mult} : delta;`);
    } else {
      lines.push(`    total += entry.${c.numCamel};`);
    }
    lines.push(`  }`);
  }

  if (picked.includes("clamp")) {
    const base = totalDeclared ? "total" : `${srcVar}.length * ${c.mult}`;
    if (c.symBoost) {
      lines.push(`  const bounded = Math.min(limit, Math.max(${c.floor}, ${base})) << ${c.shiftBits > 2 ? 1 : c.shiftBits};`);
      lines.push(`  const label = \`${c.entityKebab}:\${bounded ?? 0}\`;`);
      lines.push(`  return { count: ${srcVar}.length, total: bounded, status: bounded > 0 ? "${c.statusOk}" : label };`);
      lines.push(isArrow ? `};` : `}`);
      return finalize(lines);
    }
    lines.push(`  const bounded = Math.min(limit, Math.max(${c.floor}, ${base}));`);
    lines.push(`  return { count: ${srcVar}.length, total: bounded, status: "${c.statusOk}" };`);
    lines.push(isArrow ? `};` : `}`);
    return finalize(lines);
  }

  if (picked.includes("branch")) {
    const val = totalDeclared ? "total" : `${srcVar}.length`;
    lines.push(`  const status = ${val} ${c.cmp} ${c.steps} ? "${c.statusOk}" : "${c.statusAlt}";`);
    lines.push(`  return { count: ${srcVar}.length, total: ${val}, status };`);
  } else {
    const val = totalDeclared ? "total" : `${srcVar}.length`;
    lines.push(`  return { count: ${srcVar}.length, total: ${val}, status: "${c.statusOk}" };`);
  }

  lines.push(isArrow ? `};` : `}`);
  return finalize(lines);
}

function composePython(c: CompCtx): string {
  const lines: string[] = [];
  if (c.withComments) lines.push(`# ${c.comment}`);
  const t = c.withTypes;

  if (t && (c.shape === "comp_class_service" || c.shape === "comp_validator")) {
    lines.push(`from dataclasses import dataclass`);
    lines.push(``);
    lines.push(`@dataclass`);
    lines.push(`class ${c.entityPascal}:`);
    lines.push(`    id: str`);
    lines.push(`    ${c.numSnake}: int`);
    lines.push(`    ${c.boolSnake}: bool = False`);
    lines.push(``);
  }

  if (c.shape === "comp_class_service") {
    lines.push(`class ${c.entityPascal}Pool:`);
    lines.push(`    def __init__(self, limit${t ? ": int" : ""} = ${c.limit})${t ? " -> None" : ""}:`);
    lines.push(`        self.limit = limit`);
    lines.push(`        self.items${t ? ": dict[str, int]" : ""} = {}`);
    lines.push(``);
    lines.push(`    def ${c.fnSnake}(self, key${t ? ": str" : ""}, value${t ? ": int" : ""})${t ? " -> bool" : ""}:`);
    if (c.symBoost) {
      lines.push(`        score = (value & ${c.maskHex}) if value > 0 else 0`);
      lines.push(`        if len(self.items) >= self.limit or score ${c.cmp} ${c.floor}:`);
    } else {
      lines.push(`        if len(self.items) >= self.limit:`);
    }
    lines.push(`            return False`);
    lines.push(`        self.items[key] = value`);
    lines.push(`        return True`);
    return finalize(lines);
  }

  const sig = t
    ? `def ${c.fnSnake}(${c.colSnake}: list[dict], limit: int = ${c.limit}) -> dict[str, int | str]:`
    : `def ${c.fnSnake}(${c.colSnake}, limit=${c.limit}):`;
  lines.push(sig);
  lines.push(`    if not ${c.colSnake}:`);
  lines.push(`        return {"count": 0, "total": 0, "status": "${c.statusAlt}"}`);

  const blocks = c.rng.shuffle(["filter", "agg", "clamp", "branch"]);
  const take = blocks.slice(0, c.rng.int(2, 3));
  let hasTotal = false;

  if (take.includes("filter") || c.symBoost) {
    lines.push(`    active = [row for row in ${c.colSnake} if row.get("${c.numSnake}", 0) ${c.cmp} limit]`);
  } else {
    lines.push(`    active = list(${c.colSnake})`);
  }

  if (take.includes("agg")) {
    hasTotal = true;
    lines.push(`    total = 0`);
    lines.push(`    for entry in active:`);
    if (c.symBoost) {
      lines.push(`        val = int(entry.get("${c.numSnake}", 0)) & ${c.maskHex}`);
      lines.push(`        total += val * ${c.mult} if val > ${c.floor} else val`);
    } else {
      lines.push(`        total += entry.get("${c.numSnake}", 0)`);
    }
  }

  if (take.includes("clamp") && hasTotal) {
    lines.push(`    bounded = min(limit, max(${c.floor}, total))`);
    lines.push(`    status = "${c.statusOk}" if bounded ${c.cmp} limit else "${c.statusAlt}"`);
    lines.push(`    return {"count": len(active), "total": bounded, "status": status}`);
  } else {
    const outVal = hasTotal ? "total" : "len(active)";
    lines.push(`    status = "${c.statusOk}" if ${outVal} >= ${c.floor} else "${c.statusAlt}"`);
    lines.push(`    return {"count": len(active), "total": ${outVal}, "status": status}`);
  }
  return finalize(lines);
}

function composeRust(c: CompCtx): string {
  const lines: string[] = [];
  if (c.withComments) lines.push(`// ${c.comment}`);
  if (c.withTypes) {
    lines.push(`pub struct ${c.entityPascal} {`);
    lines.push(`    pub ${c.numSnake}: usize,`);
    lines.push(`    pub ${c.boolSnake}: bool,`);
    lines.push(`}`);
    lines.push(``);
    lines.push(`pub fn ${c.fnSnake}(${c.colSnake}: &[${c.entityPascal}], limit: usize) -> Option<usize> {`);
    lines.push(`    if ${c.colSnake}.is_empty() { return None; }`);
    lines.push(`    let mut total = 0usize;`);
    lines.push(`    for item in ${c.colSnake} {`);
    if (c.symBoost) {
      lines.push(`        let masked = (item.${c.numSnake} & ${c.maskHex}) << 1;`);
      lines.push(`        if !item.${c.boolSnake} && masked ${c.cmp} limit { total += masked; }`);
    } else {
      lines.push(`        if item.${c.numSnake} ${c.cmp} limit { total += item.${c.numSnake}; }`);
    }
    lines.push(`    }`);
    lines.push(`    Some(total.min(limit))`);
    lines.push(`}`);
  } else {
    lines.push(`pub fn ${c.fnSnake}(values: &[usize], limit: usize) -> usize {`);
    lines.push(`    let mut acc = 0;`);
    lines.push(`    for val in values {`);
    if (c.symBoost) {
      lines.push(`        let n = (*val & ${c.maskHex}) | ${c.floor};`);
      lines.push(`        if n ${c.cmp} limit { acc += n; }`);
    } else {
      lines.push(`        if *val ${c.cmp} limit { acc += *val; }`);
    }
    lines.push(`    }`);
    lines.push(`    acc`);
    lines.push(`}`);
  }
  return finalize(lines);
}

function composeGo(c: CompCtx): string {
  const lines: string[] = [];
  if (c.withComments) lines.push(`// ${c.comment}`);
  if (c.withTypes) {
    lines.push(`type ${c.entityPascal} struct {`);
    lines.push(`    ID string`);
    lines.push(`    ${toPascal(c.mod.functions[0]!.numericField.words)} int`);
    lines.push(`}`);
    lines.push(``);
    lines.push(`func ${c.fnPascal}(${c.colCamel} []${c.entityPascal}, limit int) (int, string) {`);
  } else {
    lines.push(`func ${c.fnPascal}(items []int, limit int) int {`);
  }
  lines.push(`    total := 0`);
  if (c.withTypes) {
    const nf = toPascal(c.mod.functions[0]!.numericField.words);
    lines.push(`    for _, item := range ${c.colCamel} {`);
    if (c.symBoost) {
      lines.push(`        v := (item.${nf} & ${c.maskHex}) * ${c.mult}`);
      lines.push(`        if v ${c.cmp} limit && v != 0 { total += v }`);
    } else {
      lines.push(`        if item.${nf} ${c.cmp} limit { total += item.${nf} }`);
    }
    lines.push(`    }`);
    lines.push(`    if total == 0 { return 0, "${c.statusAlt}" }`);
    lines.push(`    return total, "${c.statusOk}"`);
  } else {
    lines.push(`    for _, v := range items {`);
    if (c.symBoost) {
      lines.push(`        if (v & ${c.maskHex}) ${c.cmp} limit { total += v }`);
    } else {
      lines.push(`        if v ${c.cmp} limit { total += v }`);
    }
    lines.push(`    }`);
    lines.push(`    return total`);
  }
  lines.push(`}`);
  return finalize(lines);
}

function composeCFamily(c: CompCtx, lang: LanguageId): string {
  const lines: string[] = [];
  if (c.withComments) lines.push(`// ${c.comment}`);
  const isCpp = lang === "cpp";
  const isC = lang === "c";
  const isJava = lang === "java";
  const isCs = lang === "csharp";
  const isKt = lang === "kotlin";
  const isSwift = lang === "swift";
  const isDart = lang === "dart";
  const isScala = lang === "scala";
  const isZig = lang === "zig";
  const isSol = lang === "solidity";
  const isGroovy = lang === "groovy";

  const expr = c.symBoost
    ? `(val & ${c.maskHex}) ${c.cmp} limit ? (val * ${c.mult}) : 0`
    : `val ${c.cmp} limit ? val : 0`;

  if (isZig) {
    lines.push(`pub fn ${c.fnSnake}(values: []const usize, limit: usize) usize {`);
    lines.push(`    var total: usize = 0;`);
    lines.push(`    for (values) |val| {`);
    lines.push(`        if ((val${c.symBoost ? ` & ${c.maskHex}` : ""}) ${c.cmp} limit) total += val;`);
    lines.push(`    }`);
    lines.push(`    return total;`);
    lines.push(`}`);
    return finalize(lines);
  }
  if (isSol) {
    lines.push(`pragma solidity ^0.8.24;`);
    lines.push(`contract ${c.entityPascal}Calc {`);
    lines.push(`    function ${c.fnCamel}(uint256[] calldata items, uint256 limit) external pure returns (uint256 total) {`);
    lines.push(`        for (uint256 i = 0; i < items.length; i++) {`);
    lines.push(`            uint256 v = items[i]${c.symBoost ? ` & ${c.maskHex}` : ""};`);
    lines.push(`            if (v ${c.cmp} limit) total += v;`);
    lines.push(`        }`);
    lines.push(`    }`);
    lines.push(`}`);
    return finalize(lines);
  }
  if (isKt) {
    lines.push(`fun ${c.fnCamel}(items${c.withTypes ? ": List<Int>" : ""}, limit${c.withTypes ? ": Int" : ""} = ${c.limit})${c.withTypes ? ": Int" : ""} {`);
    lines.push(`    val filtered = items.filter { (it${c.symBoost ? ` and ${c.maskHex}` : ""}) ${c.cmp} limit }`);
    lines.push(`    return if (filtered.isEmpty()) 0 else filtered.sum()`);
    lines.push(`}`);
    return finalize(lines);
  }
  if (isSwift) {
    lines.push(`func ${c.fnCamel}(_ items: [Int], limit: Int = ${c.limit}) -> Int {`);
    lines.push(`    var total = 0`);
    lines.push(`    for val in items {`);
    lines.push(`        if (val${c.symBoost ? ` & ${c.maskHex}` : ""}) ${c.cmp} limit { total += val }`);
    lines.push(`    }`);
    lines.push(`    return total == 0 ? ${c.floor} : total`);
    lines.push(`}`);
    return finalize(lines);
  }
  if (isScala) {
    lines.push(`def ${c.fnCamel}(items: Seq[Int], limit: Int = ${c.limit}): Int = {`);
    lines.push(`  items.filter(v => (v${c.symBoost ? ` & ${c.maskHex}` : ""}) ${c.cmp} limit).sum`);
    lines.push(`}`);
    return finalize(lines);
  }
  if (isDart) {
    const t = c.withTypes;
    lines.push(`${t ? "int " : ""}${c.fnCamel}(${t ? "List<int> " : ""}items, {${t ? "int " : ""}limit = ${c.limit}}) {`);
    lines.push(`  ${t ? "var" : "var"} total = 0;`);
    lines.push(`  for (final val in items) {`);
    lines.push(`    total += ${expr};`);
    lines.push(`  }`);
    lines.push(`  return total;`);
    lines.push(`}`);
    return finalize(lines);
  }
  if (isGroovy) {
    const t = c.withTypes;
    lines.push(`${t ? "int " : "def "}${c.fnCamel}(${t ? "List<Integer> " : ""}items, ${t ? "int " : ""}limit = ${c.limit}) {`);
    lines.push(`    def matched = items.findAll { (it${c.symBoost ? ` & ${c.maskHex}` : ""}) ${c.cmp} limit }`);
    lines.push(`    return matched ? matched.sum() : 0`);
    lines.push(`}`);
    return finalize(lines);
  }
  if (isJava || isCs) {
    const modPrefix = isJava ? "public static int" : "public static int";
    const listType = isJava ? "int[]" : "int[]";
    const lenExpr = isJava ? "items.length" : "items.Length";
    lines.push(`${modPrefix} ${isCs ? c.fnPascal : c.fnCamel}(${listType} items, int limit) {`);
    lines.push(`    int total = 0;`);
    lines.push(`    for (int i = 0; i < ${lenExpr}; i++) {`);
    lines.push(`        int val = items[i];`);
    lines.push(`        total += ${expr};`);
    lines.push(`    }`);
    lines.push(`    return total;`);
    lines.push(`}`);
    return finalize(lines);
  }
  // C / C++
  const sizeType = isCpp ? "std::size_t" : "size_t";
  const fnName = c.fnSnake;
  lines.push(`int ${fnName}(const int *items, ${sizeType} len, int limit) {`);
  lines.push(`    int total = 0;`);
  lines.push(`    for (${sizeType} i = 0; i < len; ++i) {`);
  lines.push(`        int val = items[i];`);
  lines.push(`        total += ${expr};`);
  lines.push(`    }`);
  lines.push(`    return total;`);
  lines.push(`}`);
  return finalize(lines);
}

function composeDynamic(c: CompCtx, lang: LanguageId): string {
  const lines: string[] = [];
  if (c.withComments) {
    const prefix =
      lang === "sql" || lang === "lua" || lang === "haskell"
        ? "--"
        : lang === "clojure"
        ? ";"
        : lang === "ocaml"
        ? "(*"
        : "#";
    const suffix = lang === "ocaml" ? " *)" : "";
    lines.push(`${prefix} ${c.comment}${suffix}`);
  }

  switch (lang) {
    case "php": {
      const t = c.withTypes;
      lines.push(`function ${c.fnCamel}(${t ? "array " : ""}$${c.colCamel}, ${t ? "int " : ""}$limit = ${c.limit})${t ? ": array" : ""} {`);
      lines.push(`    $total = 0;`);
      lines.push(`    foreach ($${c.colCamel} as $row) {`);
      lines.push(`        $val = (int)($row["${c.numSnake}"] ?? 0);`);
      lines.push(`        if ($val ${c.cmp} $limit) {`);
      lines.push(`            $total += ${c.symBoost ? `($val & ${c.maskHex}) * ${c.mult}` : `$val`};`);
      lines.push(`        }`);
      lines.push(`    }`);
      lines.push(`    return ["status" => "${c.statusOk}", "total" => $total];`);
      lines.push(`}`);
      break;
    }
    case "ruby": {
      lines.push(`def ${c.fnSnake}(${c.colSnake}, limit = ${c.limit})`);
      lines.push(`  valid = ${c.colSnake}.select { |row| row[:${c.numSnake}].to_i ${c.cmp} limit }`);
      lines.push(`  total = valid.sum { |row| ${c.symBoost ? `(row[:${c.numSnake}] & ${c.maskHex})` : `row[:${c.numSnake}]`} }`);
      lines.push(`  { status: "${c.statusOk}", count: valid.length, total: total }`);
      lines.push(`end`);
      break;
    }
    case "elixir": {
      lines.push(`defmodule ${c.entityPascal} do`);
      lines.push(`  def ${c.fnSnake}(${c.colSnake}, limit \\\\ ${c.limit}) do`);
      lines.push(`    ${c.colSnake}`);
      lines.push(`    |> Enum.filter(fn row -> row.${c.numSnake} ${c.cmp} limit end)`);
      lines.push(`    |> Enum.reduce(0, fn row, acc -> acc + row.${c.numSnake} end)`);
      lines.push(`  end`);
      lines.push(`end`);
      break;
    }
    case "lua": {
      lines.push(`local function ${c.fnSnake}(${c.colSnake}, limit)`);
      lines.push(`  local cap = limit or ${c.limit}`);
      lines.push(`  local total = 0`);
      lines.push(`  for _, row in ipairs(${c.colSnake}) do`);
      lines.push(`    if row.${c.numSnake} ${c.cmp} cap then`);
      lines.push(`      total = total + row.${c.numSnake}`);
      lines.push(`    end`);
      lines.push(`  end`);
      lines.push(`  return { status = "${c.statusOk}", total = total }`);
      lines.push(`end`);
      break;
    }
    case "haskell": {
      if (c.withTypes) {
        lines.push(`${c.fnCamel} :: Int -> [Int] -> Int`);
      }
      lines.push(`${c.fnCamel} limit items =`);
      lines.push(`  sum [x | x <- items, x ${c.cmp} limit]`);
      break;
    }
    case "sql": {
      const tbl = c.rng.pick(c.mod.pack.tables);
      lines.push(`SELECT ${c.strSnake}, COUNT(*) AS total, SUM(${c.numSnake}) AS sum_val`);
      lines.push(`FROM ${tbl}`);
      lines.push(`WHERE ${c.numSnake} ${c.cmp} ${c.limit}`);
      lines.push(`GROUP BY ${c.strSnake}`);
      lines.push(`ORDER BY total DESC`);
      lines.push(`LIMIT ${c.steps};`);
      break;
    }
    case "bash": {
      lines.push(`${c.fnSnake}() {`);
      lines.push(`  local limit="\${1:-${c.limit}}"`);
      lines.push(`  local count=0`);
      lines.push(`  for entry in "\${@:2}"; do`);
      lines.push(`    if [[ "$entry" -le "$limit" ]]; then`);
      lines.push(`      count=$((count + 1))`);
      lines.push(`    fi`);
      lines.push(`  done`);
      lines.push(`  echo "${c.statusOk}:$count"`);
      lines.push(`}`);
      break;
    }
    case "r": {
      lines.push(`${c.fnSnake} <- function(values, limit = ${c.limit}) {`);
      lines.push(`  clean <- values[is.finite(values) & values ${c.cmp} limit]`);
      lines.push(`  if (length(clean) == 0L) return(list(status = "${c.statusAlt}", total = 0))`);
      lines.push(`  list(status = "${c.statusOk}", count = length(clean), total = sum(clean))`);
      lines.push(`}`);
      break;
    }
    case "julia": {
      const t = c.withTypes;
      lines.push(`function ${c.fnSnake}(values${t ? "::Vector{Int}" : ""}; limit${t ? "::Int" : ""} = ${c.limit})${t ? "::Int" : ""}`);
      lines.push(`    matched = filter(x -> x ${c.cmp} limit, values)`);
      lines.push(`    return isempty(matched) ? 0 : sum(matched)`);
      lines.push(`end`);
      break;
    }
    case "ocaml": {
      const t = c.withTypes;
      lines.push(`let ${c.fnSnake} ?(limit = ${c.limit}) (${c.colSnake}${t ? " : int list" : ""})${t ? " : int" : ""} =`);
      lines.push(`  ${c.colSnake}`);
      lines.push(`  |> List.filter (fun x -> x ${c.cmp} limit)`);
      lines.push(`  |> List.fold_left ( + ) 0`);
      break;
    }
    case "fsharp": {
      const t = c.withTypes;
      lines.push(`let ${c.fnCamel} (limit${t ? ": int" : ""}) (${c.colCamel}${t ? ": int list" : ""}) =`);
      lines.push(`    ${c.colCamel}`);
      lines.push(`    |> List.filter (fun x -> x ${c.cmp} limit)`);
      lines.push(`    |> List.sum`);
      break;
    }
    case "clojure": {
      lines.push(`(defn ${toKebab([c.fnSnake])}`);
      lines.push(`  [${toKebab([c.colSnake])} limit]`);
      lines.push(`  (->> ${toKebab([c.colSnake])}`);
      lines.push(`       (filter #(${c.cmp} % limit))`);
      lines.push(`       (reduce + 0)))`);
      break;
    }
    case "perl": {
      lines.push(`sub ${c.fnSnake} {`);
      lines.push(`    my ($items, $limit) = @_;`);
      lines.push(`    $limit //= ${c.limit};`);
      lines.push(`    my @hit = grep { $_ ${c.cmp} $limit } @$items;`);
      lines.push(`    return scalar @hit;`);
      lines.push(`}`);
      break;
    }
    case "powershell": {
      const t = c.withTypes;
      lines.push(`function Invoke-${c.fnPascal} {`);
      lines.push(`    param(${t ? "[int[]]" : ""}$Items, ${t ? "[int]" : ""}$Limit = ${c.limit})`);
      lines.push(`    $matched = $Items | Where-Object { $_ ${c.cmp === "<=" ? "-le" : c.cmp === "<" ? "-lt" : c.cmp === ">=" ? "-ge" : "-gt"} $Limit }`);
      lines.push(`    return ($matched | Measure-Object -Sum).Sum`);
      lines.push(`}`);
      break;
    }
  }
  return finalize(lines);
}

export function composeProceduralCode(
  language: LanguageId,
  mod: ProceduralModule
): ArchetypeResult | null {
  if (NON_COMPOSABLE.has(language)) return null;
  const rng = createRng(mod.seed ^ 0x51a7);
  const c = buildCtx(mod, rng);

  let code: string;
  if (language === "typescript" || language === "javascript") {
    code = composeJsTs(c, language === "typescript");
  } else if (language === "python") {
    code = composePython(c);
  } else if (language === "rust") {
    code = composeRust(c);
  } else if (language === "go") {
    code = composeGo(c);
  } else if (
    language === "c" ||
    language === "cpp" ||
    language === "java" ||
    language === "csharp" ||
    language === "kotlin" ||
    language === "swift" ||
    language === "scala" ||
    language === "dart" ||
    language === "zig" ||
    language === "solidity" ||
    language === "groovy"
  ) {
    code = composeCFamily(c, language);
  } else {
    code = composeDynamic(c, language);
  }

  return {
    code,
    archetype: `${c.shape}_${language}`,
  };
}
