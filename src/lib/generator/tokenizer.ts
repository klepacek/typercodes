import type { LanguageId } from "../types";

export type TokenKind = "plain" | "kw" | "type" | "fn" | "str" | "num" | "cmt" | "op";

const KEYWORDS_COMMON = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while", "do",
  "switch", "case", "break", "continue", "try", "catch", "finally", "throw", "new",
  "class", "interface", "type", "enum", "struct", "impl", "fn", "pub", "use", "mod",
  "match", "mut", "ref", "async", "await", "export", "import", "from", "default",
  "extends", "implements", "static", "private", "public", "protected", "readonly",
  "override", "final", "abstract", "namespace", "package", "func", "defer", "go",
  "chan", "select", "range", "map", "def", "elif", "pass", "with", "as", "in", "is",
  "not", "and", "or", "lambda", "yield", "raise", "none", "true", "false", "null",
  "nil", "self", "this", "super", "void", "auto", "constexpr", "template", "typename",
  "end", "then", "elsif", "unless", "module", "require", "echo", "local", "fi", "done",
  "esac", "until", "case", "shift", "exit", "val", "fun", "data", "object", "when",
  "guard", "throw", "throws", "catch", "using", "foreach", "where", "orderby", "group",
  "into", "having", "limit", "offset", "create", "table", "index", "alter", "drop",
  "insert", "update", "delete", "values", "set", "join", "left", "right", "inner",
  "outer", "on", "distinct", "order", "by", "asc", "desc", "union", "exists", "primary",
  "key", "references", "null", "begin", "commit", "rollback", "coalesce", "count",
  "sum", "avg", "min", "max", "case", "like", "ilike", "between", "and", "or", "as",
  "with", "select", "from", "filter", "some", "every", "let", "mut", "move", "ok", "err",
  "Some", "None", "Ok", "Err", "True", "False", "NULL", "SELECT", "FROM", "WHERE",
  "WITH", "JOIN", "LEFT", "INNER", "ON", "GROUP", "BY", "ORDER", "LIMIT", "OFFSET",
  "HAVING", "AS", "AND", "OR", "NOT", "IN", "IS", "DESC", "ASC", "INSERT", "INTO",
  "VALUES", "UPDATE", "SET", "DELETE", "CREATE", "TABLE", "INDEX", "IF", "EXISTS",
  "COALESCE", "COUNT", "SUM", "AVG", "ROUND", "CASE", "WHEN", "THEN", "ELSE", "END",
  "FILTER", "INTERVAL", "NOW", "PRIMARY", "KEY", "DEFAULT", "TEXT", "INTEGER", "BOOLEAN",
  "NUMERIC", "TIMESTAMP", "BIGINT", "VARCHAR", "RETURNS", "UNIQUE", "CONFLICT", "DO",
  "NOTHING", "RETURNING", "TRUE", "FALSE",
]);

const TYPES = new Set([
  "string", "number", "boolean", "bigint", "symbol", "unknown", "any", "never", "object",
  "Promise", "Array", "Record", "Map", "Set", "Partial", "Readonly", "Error", "Date",
  "int", "int8", "int16", "int32", "int64", "uint", "uint32", "uint64", "usize", "isize",
  "i32", "i64", "u32", "u64", "f32", "f64", "float", "double", "bool", "str", "String",
  "Vec", "Option", "Result", "Box", "HashMap", "BTreeMap", "char", "byte", "bytes",
  "rune", "error", "size_t", "std", "vector", "optional", "unordered_map", "List",
  "Dictionary", "Task", "Int", "Double", "Float", "Boolean", "Long", "Short", "Any",
  "Unit", "ArrayList", "Optional", "Integer", "Stream", "Iterable", "Dict", "Tuple",
  "Decimal", "UUID", "Void", "Object", "Integer", "Float64", "Time", "Duration",
]);

export function tokenizeCode(code: string, lang: LanguageId): TokenKind[] {
  const n = code.length;
  const out: TokenKind[] = new Array(n).fill("plain");

  const hashComment = lang === "python" || lang === "ruby" || lang === "bash" || lang === "php";
  const dashComment = lang === "sql";
  const slashComment = !dashComment && lang !== "python" && lang !== "ruby" && lang !== "bash";

  let i = 0;
  while (i < n) {
    const ch = code[i]!;
    const next = code[i + 1] ?? "";

    // Comments
    if (slashComment && ch === "/" && next === "/") {
      const end = code.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      for (let k = i; k < stop; k++) out[k] = "cmt";
      i = stop;
      continue;
    }
    if (slashComment && ch === "/" && next === "*") {
      const end = code.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      for (let k = i; k < stop; k++) out[k] = "cmt";
      i = stop;
      continue;
    }
    if (hashComment && ch === "#") {
      const end = code.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      for (let k = i; k < stop; k++) out[k] = "cmt";
      i = stop;
      continue;
    }
    if (dashComment && ch === "-" && next === "-") {
      const end = code.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      for (let k = i; k < stop; k++) out[k] = "cmt";
      i = stop;
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (code[j] === "\\") {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j++;
          break;
        }
        if (code[j] === "\n" && quote !== "`") {
          break;
        }
        j++;
      }
      for (let k = i; k < Math.min(j, n); k++) out[k] = "str";
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(code[i - 1]!))) {
      let j = i + 1;
      while (j < n && /[0-9._xXa-fA-F]/.test(code[j]!)) j++;
      for (let k = i; k < j; k++) out[k] = "num";
      i = j;
      continue;
    }

    // Identifiers / keywords / types / function calls
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_]/.test(code[j]!)) j++;
      const word = code.slice(i, j);
      let kind: TokenKind = "plain";
      if (KEYWORDS_COMMON.has(word)) {
        kind = "kw";
      } else if (TYPES.has(word) || (word.length > 1 && /^[A-Z][a-zA-Z0-9]*$/.test(word))) {
        kind = "type";
      } else {
        let p = j;
        while (p < n && code[p] === " ") p++;
        if (code[p] === "(") kind = "fn";
      }
      for (let k = i; k < j; k++) out[k] = kind;
      i = j;
      continue;
    }

    // Operators & punctuation
    if (/[=<>!&|+\-*/%?:;.,{}()[\]$@~^\\]/.test(ch)) {
      out[i] = "op";
    }

    i++;
  }

  return out;
}
