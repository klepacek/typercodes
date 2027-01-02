import type { LanguageId } from "../types";
import type { ProceduralModule } from "./ast";
import { createRng } from "./prng";
import { toCamel, toKebab, toPascal, toSnake } from "./vocab";
import { clampToTargetLines, type ArchetypeResult } from "./packs/shared";

function hasSeq(targets: string[], seq: string): boolean {
  return targets.some((t) => t === seq || t.includes(seq));
}

function buildCommentLine(language: LanguageId, text: string): string {
  switch (language) {
    case "python":
    case "ruby":
    case "elixir":
    case "bash":
    case "yaml":
    case "graphql":
    case "r":
    case "julia":
    case "perl":
    case "dockerfile":
    case "terraform":
    case "toml":
    case "powershell":
      return `# ${text}`;
    case "clojure":
      return `; ${text}`;
    case "ocaml":
      return `(* ${text} *)`;
    case "sql":
    case "lua":
    case "haskell":
      return `-- ${text}`;
    case "html":
      return `<!-- ${text} -->`;
    case "css":
      return `/* ${text} */`;
    default:
      return `// ${text}`;
  }
}

function weaveSeqLine(
  language: LanguageId,
  seq: string,
  entity: string,
  col: string,
  field: string,
  threshold: number,
  idx: number
): string {
  const safe = seq.trim() || seq;
  const key = `${field}_${idx + 1}`;
  if (language === "python") {
    if (safe === "->") return `def check_${key}(val: int) -> bool: return val >= 0`;
    if (safe === "!=") return `active = [x for x in ${col} if x != "${field}"]`;
    if (safe === ":=") return `if (n := len(${col})) > ${threshold}: return n`;
    if (safe === "==") return `is_ok = ${col}[0] == "${field}"`;
    if (safe === "<=" || safe === ">=") return `ok = 0 <= len(${col}) <= ${threshold}`;
    if (safe.includes("{") || safe.includes("}")) return `cfg = {"${field}": {"limit": ${threshold}}}`;
    if (safe.includes("[") || safe.includes("]")) return `items = [${col}[0], "${field}", ${threshold}]`;
    return `res_${idx} = (${field} if "${safe}" != "" else ${threshold})`;
  }

  if (language === "rust") {
    if (safe === "->") return `fn step_${idx}(n: usize) -> Option<usize> { Some(n) }`;
    if (safe === "=>") return `match state { Some(v) => v + 1, None => ${threshold} }`;
    if (safe === "::") return `let mut map = std::collections::HashMap::new();`;
    if (safe === "!=") return `if count != ${threshold} { return Some(count); }`;
    if (safe === "&&" || safe === "||") return `let ok = count > 0 && count <= ${threshold};`;
    if (safe.includes("<") || safe.includes(">")) return `let box_val: Vec<Option<usize>> = Vec::new();`;
    return `let entry_${idx} = (${key}.len(), "${safe}");`;
  }

  if (language === "go") {
    if (safe === ":=") return `limit_${idx} := len(${col}) + ${threshold}`;
    if (safe === "!=") return `if err != nil { return ${threshold}, err }`;
    if (safe === "<-" || safe === "->") return `select { case v := <-ch: return v }`;
    if (safe.includes("{") || safe.includes("}")) return `cfg_${idx} := map[string]int{"${field}": ${threshold}}`;
    if (safe.includes("[") || safe.includes("]")) return `slice_${idx} := []string{"${field}", "${safe}"}`;
    return `ok_${idx} := len(${col}) >= 0 && "${safe}" != ""`;
  }

  if (language === "html") {
    const tag = idx % 2 === 0 ? "section" : "span";
    if (safe === "</" || safe === "/>") {
      return `  <${tag} data-key="${field}" class="drill">${entity}</${tag}>`;
    }
    if (safe.includes("=") || safe.includes('"')) {
      return `  <input type="text" name="${field}" value="${threshold}" />`;
    }
    return `  <a href="/${col}/${field}" aria-label="${safe}">${entity}</a>`;
  }

  if (language === "c" || language === "cpp") {
    if (safe === "->") return `if (node != nullptr && node->count > 0) return node->count;`;
    if (safe === "::") return `std::size_t n_${idx} = std::min<std::size_t>(${threshold}, len);`;
    if (safe === "<<") return `const unsigned mask_${idx} = (1u << ${(idx % 5) + 1});`;
    if (safe === ">>") return `const unsigned shifted_${idx} = (mask >> ${(idx % 3) + 1});`;
    if (safe === "!=") return `if (ptr != nullptr && *ptr != '\\0') ++total;`;
    return `const int pair_${idx}[] = { ${threshold}, static_cast<int>(len) };`;
  }

  // TypeScript / JavaScript / general C-family drill lines
  if (safe.includes("`") || safe.includes("${")) {
    return `const msg_${idx} = \`${entity}:${field}=\${${threshold}}\`;`;
  }
  if (safe === "=>") return `const map_${idx} = ${col}.filter((x) => x.ok).map((x) => x.${field});`;
  if (safe === "->") return `const arrow_${idx} = "${field} -> ${entity}";`;
  if (safe === "</" || safe === "/>") {
    return `const view_${idx} = <span data-id="${field}">${entity}</span>;`;
  }
  if (safe === "!=") return `if (${col}[0]?.${field} != null && count !== ${threshold}) return true;`;
  if (safe === "==") return `const exact_${idx} = item.status === "${field}" && item.ok == true;`;
  if (safe === "?.") return `const found_${idx} = state?.${col}?.[0]?.${field} ?? "${entity}";`;
  if (safe === "??") return `const limit_${idx} = config.${field} ?? ${threshold};`;
  if (safe === "&&" || safe === "||") return `const valid_${idx} = ready && (count < ${threshold} || forced);`;
  if (safe === "()" || safe === ");" || safe === "):" || safe === "){") {
    return `const out_${idx} = run(${col}, { limit: ${threshold} });`;
  }
  if (safe === "{}" || safe === "};" || safe === "({" || safe === "})") {
    return `const meta_${idx} = { ${field}: { max: ${threshold}, tag: "${entity}" } };`;
  }
  if (safe === "[]" || safe === "]:" || safe === "([") {
    return `const list_${idx} = [${col}[0], "${field}", ${threshold}];`;
  }
  if (safe.includes(":")) return `const pair_${idx} = { "${field}": "${safe}", limit: ${threshold} };`;
  return `const drill_${idx} = (${field}, "${safe}") => ({ ok: true, max: ${threshold} });`;
}

export function countPairOccurrences(code: string, pair: string): number {
  if (!pair) return 0;
  let count = 0;
  let idx = 0;
  while (true) {
    const found = code.indexOf(pair, idx);
    if (found === -1) break;
    count += 1;
    idx = found + Math.max(1, pair.length);
  }
  return count;
}

export function emitWeakSequenceDrill(
  language: LanguageId,
  mod: ProceduralModule
): ArchetypeResult {
  const rng = createRng(mod.seed ^ 0x5d11);
  const rawTargets = mod.weakSymbols.filter((s) => s.length > 0 && s.length <= 4).slice(0, 10);
  const targets = rawTargets.length > 0 ? rawTargets : ["=>", "!=", "{}", "()"];
  const top3 = targets.slice(0, 3);
  const entity = toPascal(mod.entityWords);
  const camelCol = toCamel(mod.collectionWords);
  const snakeCol = toSnake(mod.collectionWords);
  const col =
    language === "python" || language === "rust" || language === "c" || language === "cpp"
      ? snakeCol
      : camelCol;
  const fn = mod.functions[0]!;
  const field =
    language === "python" || language === "rust" || language === "c" || language === "cpp"
      ? toSnake(fn.stringField.words)
      : toCamel(fn.stringField.words);
  const slug = toKebab(mod.entityWords);

  const indent = language === "html" ? "" : "    ";
  const bodyLines: string[] = [];
  const label = targets.map((t) => t.replace(/ /g, "·")).join(" ");

  const loopCount = Math.max(targets.length * 2, Math.min(12, Math.max(8, mod.targetLines - 3)));
  for (let i = 0; i < loopCount; i++) {
    const seq = targets[i % targets.length]!;
    bodyLines.push(`${indent}${weaveSeqLine(language, seq, entity, col, field, fn.threshold, i)}`);
  }

  // Guarantee each of the top 3 slowest pairs appears at least 3 times in the drill snippet
  let extraIdx = loopCount;
  for (const pair of top3) {
    let attempts = 0;
    while (countPairOccurrences(bodyLines.join("\n"), pair) < 3 && attempts < 6) {
      let line = weaveSeqLine(language, pair, entity, col, field, fn.threshold, extraIdx++);
      if (!line.includes(pair)) {
        const cleanPair = pair.replace(/"/g, "'");
        if (language === "python") {
          line = `drill_tok_${extraIdx} = "${cleanPair}"  # ${cleanPair}`;
        } else if (language === "html") {
          line = `  <span data-pair="${cleanPair}">${cleanPair}</span>`;
        } else if (language === "rust") {
          line = `let pair_tok_${extraIdx} = "${cleanPair}";`;
        } else {
          line = `const drillTok${extraIdx} = "${cleanPair}";`;
        }
      }
      bodyLines.push(`${indent}${line}`);
      attempts += 1;
    }
  }

  const lines: string[] = [];
  if (mod.includeComments) {
    lines.push(buildCommentLine(language, `syntax dna drill: ${label}`));
  }

  if (language === "python") {
    lines.push(`def drill_${toSnake(mod.entityWords)}(${col}: list, limit: int = ${fn.threshold}):`);
    lines.push(...bodyLines);
    if (hasSeq(targets, "->")) {
      lines.push(`    return check_${field}_1(${fn.threshold})`);
    } else {
      lines.push(`    return (len(${col}), limit)`);
    }
    return { code: clampToTargetLines(lines), archetype: "syntax_dna_drill" };
  }

  if (language === "html") {
    lines.push(`<section id="${slug}-drill" data-focus="${slug}">`);
    lines.push(...bodyLines);
    lines.push(`</section>`);
    return { code: clampToTargetLines(lines), archetype: "syntax_dna_drill" };
  }

  if (language === "rust") {
    lines.push(`pub fn drill_${toSnake(mod.entityWords)}(${col}: &[&str], count: usize) -> Option<usize> {`);
    lines.push(...bodyLines);
    lines.push(`    Some(count)`);
    lines.push(`}`);
    return { code: clampToTargetLines(lines), archetype: "syntax_dna_drill" };
  }

  if (language === "go") {
    lines.push(`func Drill${entity}(${col} []string, ch <-chan int) (int, error) {`);
    lines.push(...bodyLines);
    lines.push(`    return len(${col}), nil`);
    lines.push(`}`);
    return { code: clampToTargetLines(lines), archetype: "syntax_dna_drill" };
  }

  if (language === "c" || language === "cpp") {
    lines.push(`int drill_${toSnake(mod.entityWords)}(const char *ptr, std::size_t len) {`);
    lines.push(`    int total = 0;`);
    lines.push(...bodyLines);
    lines.push(`    return total;`);
    lines.push(`}`);
    return { code: clampToTargetLines(lines), archetype: "syntax_dna_drill" };
  }

  // TS / JS / default
  const useTypes = language === "typescript" && mod.includeTypes;
  const sig = useTypes
    ? `export function drill${entity}(${col}: any[], count = ${rng.int(1, 9)}) {`
    : `export function drill${entity}(${col}, count = ${rng.int(1, 9)}) {`;
  lines.push(sig);
  lines.push(`    const ready = count > 0;`);
  lines.push(...bodyLines);
  if (hasSeq(targets, "=>")) {
    lines.push(`    return () => ({ ${field}: count, ok: ready });`);
  } else {
    lines.push(`    return { count, ok: ready };`);
  }
  lines.push(`}`);
  return { code: clampToTargetLines(lines), archetype: "syntax_dna_drill" };
}
