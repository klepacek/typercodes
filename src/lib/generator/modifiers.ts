import type { LanguageId } from "../types";
import type { ProceduralModule } from "./ast";
import type { Rng } from "./prng";
import { toCamel, toSnake } from "./vocab";

function commentSyntax(language: LanguageId): {
  kind: "hash" | "slash" | "dash" | "semi" | "html" | "css" | "ocaml" | "none";
  line: (text: string) => string;
} {
  switch (language) {
    case "json":
    case "regex":
      return { kind: "none", line: () => "" };
    case "html":
      return { kind: "html", line: (t) => `<!-- ${t} -->` };
    case "css":
      return { kind: "css", line: (t) => `/* ${t} */` };
    case "ocaml":
      return { kind: "ocaml", line: (t) => `(* ${t} *)` };
    case "clojure":
      return { kind: "semi", line: (t) => `; ${t}` };
    case "sql":
    case "lua":
    case "haskell":
      return { kind: "dash", line: (t) => `-- ${t}` };
    case "python":
    case "ruby":
    case "elixir":
    case "bash":
    case "cli":
    case "yaml":
    case "graphql":
    case "r":
    case "julia":
    case "perl":
    case "dockerfile":
    case "terraform":
    case "toml":
    case "powershell":
      return { kind: "hash", line: (t) => `# ${t}` };
    default:
      return { kind: "slash", line: (t) => `// ${t}` };
  }
}

function isDirectiveLine(trimmed: string, language: LanguageId): boolean {
  if (trimmed.startsWith("#!")) return true;
  if (language === "rust" && (trimmed.startsWith("#[") || trimmed.startsWith("#!["))) return true;
  if (language === "c" || language === "cpp") {
    if (/^#\s*(include|define|ifdef|ifndef|if|elif|else|endif|pragma|undef)\b/.test(trimmed)) {
      return true;
    }
  }
  return false;
}

function stripRepeatedly(input: string, pattern: RegExp): string {
  let cur = input;
  let prev: string;
  do {
    prev = cur;
    cur = cur.replace(pattern, "");
  } while (cur !== prev);
  return cur;
}

export function stripComments(code: string, language: LanguageId): string {
  const syn = commentSyntax(language);
  if (syn.kind === "none") return code;

  // Strip JSX comments {/* ... */} and HTML comments <!-- ... -->
  let src = code;
  if (syn.kind === "html") {
    src = stripRepeatedly(src, /<!--[\s\S]*?-->/g);
  } else if (syn.kind === "ocaml") {
    src = stripRepeatedly(src, /\(\*[\s\S]*?\*\)/g);
  } else if (syn.kind === "css") {
    src = stripRepeatedly(src, /\/\*[\s\S]*?\*\//g);
  } else if (syn.kind === "slash") {
    src = stripRepeatedly(src, /\{\s*\/\*[\s\S]*?\*\/\s*\}/g);
  }

  const outLines: string[] = [];
  let inBlock = false;
  const rawLines = src.split("\n");

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!inBlock && isDirectiveLine(trimmed, language)) {
      outLines.push(rawLine.replace(/\s+$/g, ""));
      continue;
    }

    let out = "";
    let inQuote: string | null = null;
    let i = 0;
    while (i < rawLine.length) {
      const ch = rawLine[i]!;
      const next = rawLine[i + 1] ?? "";

      if (inBlock) {
        if (ch === "*" && next === "/") {
          inBlock = false;
          i += 2;
          continue;
        }
        i++;
        continue;
      }

      if (inQuote) {
        out += ch;
        if (ch === "\\" && i + 1 < rawLine.length) {
          out += rawLine[i + 1]!;
          i += 2;
          continue;
        }
        if (ch === inQuote) inQuote = null;
        i++;
        continue;
      }

      if (ch === '"' || ch === "'" || ch === "`") {
        // Avoid treating Rust lifetime 'a as a quote
        if (language === "rust" && ch === "'" && /[a-zA-Z_]/.test(next) && rawLine[i + 2] !== "'") {
          out += ch;
          i++;
          continue;
        }
        inQuote = ch;
        out += ch;
        i++;
        continue;
      }

      if (syn.kind === "slash" && ch === "/" && next === "/") {
        break;
      }
      if (syn.kind === "slash" && ch === "/" && next === "*") {
        inBlock = true;
        i += 2;
        continue;
      }
      if (syn.kind === "hash" && ch === "#") {
        // Keep PHP attributes #[...]
        if (language === "php" && next === "[") {
          out += ch;
          i++;
          continue;
        }
        // Keep CSS-style hex colors? Only relevant in css/html which use different syn.kind
        break;
      }
      if (syn.kind === "dash" && ch === "-" && next === "-") {
        break;
      }
      if (syn.kind === "semi" && ch === ";") {
        break;
      }

      out += ch;
      i++;
    }

    const cleaned = out.replace(/\s+$/g, "");
    if (cleaned.trim() === "" && rawLine.trim() !== "") {
      // Dropped comment-only line
      continue;
    }
    if (cleaned === "" && (outLines.length === 0 || outLines[outLines.length - 1] === "")) {
      continue;
    }
    outLines.push(cleaned);
  }

  while (outLines.length > 0 && outLines[outLines.length - 1] === "") outLines.pop();
  return outLines.join("\n");
}

function hasComment(code: string, language: LanguageId): boolean {
  const syn = commentSyntax(language);
  if (syn.kind === "none") return true;
  if (syn.kind === "html") return code.includes("<!--");
  if (syn.kind === "css") return code.includes("/*");
  if (syn.kind === "ocaml") return code.includes("(*");
  if (syn.kind === "semi") return code.split("\n").some((l) => l.trimStart().startsWith(";"));
  if (syn.kind === "dash") return code.split("\n").some((l) => l.trimStart().startsWith("--"));
  if (syn.kind === "hash") {
    return code.split("\n").some((l) => {
      const t = l.trimStart();
      return t.startsWith("#") && !isDirectiveLine(t, language);
    });
  }
  return code.split("\n").some((l) => {
    const t = l.trimStart();
    return t.startsWith("//") || t.startsWith("/*");
  });
}

function ensureComment(
  code: string,
  language: LanguageId,
  mod: ProceduralModule,
  rng: Rng
): string {
  const syn = commentSyntax(language);
  if (syn.kind === "none" || hasComment(code, language)) return code;
  const text = rng.pick(mod.pack.comments);
  const cmt = syn.line(text);
  if (!cmt) return code;
  return `${cmt}\n${code}`;
}

export function stripOptionalTypes(code: string, language: LanguageId): string {
  if (language === "typescript") {
    const lines = code.split("\n");
    const kept: string[] = [];
    let skipInterfaceDepth = 0;
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (skipInterfaceDepth > 0) {
        const opens = (raw.match(/\{/g) ?? []).length;
        const closes = (raw.match(/\}/g) ?? []).length;
        skipInterfaceDepth += opens - closes;
        continue;
      }
      if (/^(export\s+)?interface\s+\w+/.test(trimmed)) {
        const opens = (raw.match(/\{/g) ?? []).length;
        const closes = (raw.match(/\}/g) ?? []).length;
        if (opens > closes) skipInterfaceDepth = opens - closes;
        continue;
      }
      if (/^(export\s+)?type\s+\w+[\s\S]*=/.test(trimmed)) {
        // Skip single-line type alias
        if (trimmed.endsWith(";")) continue;
        // Multi-line union/object type alias without braces
        if (trimmed.endsWith("=")) {
          skipInterfaceDepth = 0;
          continue;
        }
      }
      if (trimmed.startsWith("| {") && kept.length > 0 && kept[kept.length - 1] === "") {
        continue;
      }
      let line = raw;
      // Strip generic declarations on function/class lines
      line = line.replace(/\b(function|class)\s+(\w+)<[^>]+>/g, "$1 $2");
      // Strip return type annotations before `{` or `=>`
      line = line.replace(/\)\s*:\s*[A-Za-z0-9_<>{}[\]|\s,?.]+(?=\s*(\{|=>))/g, ")");
      // Strip `as Type` assertions
      line = line.replace(/\s+as\s+[A-Za-z_][A-Za-z0-9_<>[\]|]*/g, "");
      // Strip parameter annotations ONLY on function/method/constructor signature lines (never object literals/returns)
      if (/\b(function|constructor)\s*\w*\s*\(/.test(line) || /\([^)]*:\s*[^)]*\)\s*(?::\s*[^=]+)?=>/.test(line)) {
        line = line.replace(/\(([^()]*)\)/, (_, inner: string) => {
          const cleaned = inner
            .split(",")
            .map((part) => {
              const eqIdx = part.indexOf("=");
              const head = eqIdx === -1 ? part : part.slice(0, eqIdx);
              const tail = eqIdx === -1 ? "" : part.slice(eqIdx);
              const stripped = head.replace(
                /^(\s*(?:readonly\s+|private\s+|public\s+|protected\s+)?[a-zA-Z_]\w*)\??\s*:\s*.+$/,
                "$1"
              );
              return tail ? `${stripped.trimEnd()} ${tail.trimStart()}` : stripped;
            })
            .join(",");
          return `(${cleaned})`;
        });
      }
      // Strip variable annotations `let x: number =`
      line = line.replace(/\b(const|let|var)\s+([a-zA-Z_]\w*)\s*:\s*[A-Za-z_][A-Za-z0-9_<>[\]|.\s]*(?=\s*[=;])/g, "$1 $2");
      kept.push(line);
    }
    return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  if (language === "python") {
    return code
      .split("\n")
      .map((raw) => {
        let line = raw;
        if (line.trimStart().startsWith("def ") || line.trimStart().startsWith("async def ")) {
          // Strip return annotation
          line = line.replace(/\)\s*->\s*[^:]+:/, "):");
          // Strip param annotations inside parens
          line = line.replace(/\(([^)]*)\)/, (_, inner: string) => {
            const cleaned = inner
              .split(",")
              .map((part) => {
                const eqIdx = part.indexOf("=");
                const head = eqIdx === -1 ? part : part.slice(0, eqIdx);
                const tail = eqIdx === -1 ? "" : part.slice(eqIdx);
                const stripped = head.replace(/:\s*[A-Za-z0-9_[\]|.,\s]+$/, "");
                return tail ? `${stripped.trimEnd()} = ${tail.trimStart().slice(1).trimStart()}` : stripped;
              })
              .join(",");
            return `(${cleaned})`;
          });
        }
        return line;
      })
      .join("\n");
  }

  if (language === "php") {
    return code
      .split("\n")
      .map((line) => {
        if (!line.includes("function ")) return line;
        return line
          .replace(/\)\s*:\s*\??[A-Za-z_\\|]+\s*\{/, ") {")
          .replace(/\b(int|string|float|bool|array|object|mixed|\?[A-Za-z_]+)\s+(\$\w+)/g, "$2");
      })
      .join("\n");
  }

  return code;
}

function symbolDensity(code: string): number {
  const compact = code.replace(/\s+/g, "");
  if (compact.length === 0) return 0;
  const matches = compact.match(/[{}[\]()<>=>!?:&|^~;#$%]/g);
  return (matches?.length ?? 0) / compact.length;
}

function boostSymbols(
  code: string,
  language: LanguageId,
  mod: ProceduralModule,
  rng: Rng
): string {
  if (symbolDensity(code) >= 0.28) return code;
  const camel = toCamel(mod.functions[0]!.numericField.words);
  const snake = toSnake(mod.functions[0]!.numericField.words);
  const mask = rng.pick(["0x0f", "0x1f", "0x3f", "0xff"]);
  const lim = mod.functions[0]!.threshold;

  let extra: string[] = [];
  if (language === "typescript" || language === "javascript") {
    extra = [
      `const mask_${camel} = (cfg?.${camel} ?? ${lim}) & ${mask};`,
      `const flag_${camel} = mask_${camel} !== 0 ? (mask_${camel} << 1) : (${lim} | 1);`,
    ];
  } else if (language === "python") {
    extra = [
      `mask_${snake} = (val if (val := ${lim}) != 0 else 1) & ${mask}`,
      `flags_${snake} = [x for x in (mask_${snake}, mask_${snake} << 1) if x >= 0]`,
    ];
  } else if (language === "rust") {
    extra = [
      `let _mask = (${lim}_usize & ${mask}) | (1 << 2);`,
      `let _ok = _mask != 0 && _mask <= ${lim};`,
    ];
  } else if (language === "go") {
    extra = [
      `mask := (${lim} & ${mask}) | (1 << 2)`,
      `ok := mask != 0 && mask <= ${lim}`,
    ];
  } else if (language === "php") {
    extra = [
      `$mask = ($cfg["${snake}"] ?? ${lim}) & ${mask};`,
      `$ok = ($mask !== 0) ? ($mask << 1) : ${lim};`,
    ];
  } else if (language === "ruby") {
    extra = [
      `mask = (cfg[:${snake}] || ${lim}) & ${mask}`,
      `ok = mask != 0 ? (mask << 1) : ${lim}`,
    ];
  } else if (language === "bash" || language === "cli") {
    extra = [
      `mask=$(( (${lim} & ${mask}) | (1 << 2) )) && [[ "$mask" -ne 0 ]] || exit 1`,
    ];
  } else if (language === "c" || language === "cpp") {
    extra = [
      `unsigned int _mask = (${lim}u & ${mask}u) | (1u << 2);`,
      `int _ok = (_mask != 0u) ? (_mask <= ${lim}u) : 0;`,
    ];
  } else if (language === "java" || language === "csharp") {
    const boolKw = language === "csharp" ? "bool" : "boolean";
    extra = [
      `int _mask = (${lim} & ${mask}) | (1 << 2);`,
      `${boolKw} _ok = (_mask != 0) ? (_mask <= ${lim}) : false;`,
    ];
  } else if (language === "solidity") {
    extra = [
      `uint256 _mask = (${lim} & ${mask}) | (1 << 2);`,
      `require(_mask != 0 && _mask <= ${lim}, "mask bounds");`,
    ];
  }

  if (extra.length === 0) return code;
  const lines = code.split("\n");
  // Prefer inserting right before the last top-level `return ` so boosted lines stay reachable
  if (
    language === "typescript" ||
    language === "javascript" ||
    language === "python" ||
    language === "rust" ||
    language === "go" ||
    language === "php" ||
    language === "ruby" ||
    language === "c" ||
    language === "cpp" ||
    language === "java" ||
    language === "csharp"
  ) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const m = /^(\s*)return\b/.exec(lines[i]!);
      if (m) {
        const indent = m[1]!;
        lines.splice(i, 0, ...extra.map((l) => `${indent}${l}`));
        return lines.join("\n");
      }
    }
  }
  const lastIdx = lines.length - 1;
  if (
    (language === "typescript" ||
      language === "javascript" ||
      language === "rust" ||
      language === "go" ||
      language === "php") &&
    lines[lastIdx]?.trim() === "}"
  ) {
    lines.splice(lastIdx, 0, ...extra.map((l) => `  ${l}`));
    return lines.join("\n");
  }
  return `${code}\n${extra.join("\n")}`;
}

export function applyCodeModifiers(
  code: string,
  language: LanguageId,
  mod: ProceduralModule,
  rng: Rng
): string {
  let out = code;
  if (!mod.includeTypes) {
    out = stripOptionalTypes(out, language);
  }
  if (!mod.includeComments) {
    out = stripComments(out, language);
  } else {
    out = ensureComment(out, language, mod, rng);
  }
  if (mod.symbolBoost) {
    out = boostSymbols(out, language, mod, rng);
  }
  return out;
}
