import type { LanguageId } from "./types";

export type LanguageCategory = "code" | "shell" | "data";

export interface LanguageMeta {
  id: LanguageId;
  name: string;
  short: string;
  category: LanguageCategory;
  extensions: string[];
  commentPrefix: string;
  indent: number;
  casing: "camel" | "snake" | "pascal";
}

export const LANGUAGES: LanguageMeta[] = [
  { id: "typescript", name: "typescript", short: "ts", category: "code", extensions: [".ts", ".tsx"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "javascript", name: "javascript", short: "js", category: "code", extensions: [".js", ".mjs"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "python", name: "python", short: "py", category: "code", extensions: [".py"], commentPrefix: "#", indent: 4, casing: "snake" },
  { id: "rust", name: "rust", short: "rs", category: "code", extensions: [".rs"], commentPrefix: "//", indent: 4, casing: "snake" },
  { id: "go", name: "go", short: "go", category: "code", extensions: [".go"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "c", name: "c", short: "c", category: "code", extensions: [".c", ".h"], commentPrefix: "//", indent: 2, casing: "snake" },
  { id: "cpp", name: "c++", short: "cpp", category: "code", extensions: [".cpp", ".hpp", ".cc", ".h"], commentPrefix: "//", indent: 2, casing: "snake" },
  { id: "java", name: "java", short: "java", category: "code", extensions: [".java"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "csharp", name: "c#", short: "cs", category: "code", extensions: [".cs"], commentPrefix: "//", indent: 4, casing: "pascal" },
  { id: "php", name: "php", short: "php", category: "code", extensions: [".php"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "ruby", name: "ruby", short: "rb", category: "code", extensions: [".rb"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "swift", name: "swift", short: "swift", category: "code", extensions: [".swift"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "kotlin", name: "kotlin", short: "kt", category: "code", extensions: [".kt"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "dart", name: "dart", short: "dart", category: "code", extensions: [".dart"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "elixir", name: "elixir", short: "ex", category: "code", extensions: [".ex", ".exs"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "zig", name: "zig", short: "zig", category: "code", extensions: [".zig"], commentPrefix: "//", indent: 4, casing: "snake" },
  { id: "scala", name: "scala", short: "scala", category: "code", extensions: [".scala"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "lua", name: "lua", short: "lua", category: "code", extensions: [".lua"], commentPrefix: "--", indent: 2, casing: "snake" },
  { id: "haskell", name: "haskell", short: "hs", category: "code", extensions: [".hs"], commentPrefix: "--", indent: 2, casing: "camel" },
  { id: "sql", name: "sql", short: "sql", category: "data", extensions: [".sql"], commentPrefix: "--", indent: 2, casing: "snake" },
  { id: "bash", name: "bash", short: "sh", category: "shell", extensions: [".sh"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "html", name: "html", short: "html", category: "data", extensions: [".html", ".htm"], commentPrefix: "<!--", indent: 2, casing: "snake" },
  { id: "css", name: "css", short: "css", category: "data", extensions: [".css"], commentPrefix: "/*", indent: 2, casing: "snake" },
  { id: "yaml", name: "yaml", short: "yml", category: "data", extensions: [".yml", ".yaml"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "graphql", name: "graphql", short: "gql", category: "data", extensions: [".graphql", ".gql"], commentPrefix: "#", indent: 2, casing: "camel" },
  { id: "regex", name: "regex", short: "re", category: "code", extensions: [".re"], commentPrefix: "//", indent: 0, casing: "snake" },
  { id: "cli", name: "cli", short: "cli", category: "shell", extensions: [".sh"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "json", name: "json", short: "json", category: "data", extensions: [".json"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "r", name: "r", short: "r", category: "code", extensions: [".R", ".r"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "julia", name: "julia", short: "jl", category: "code", extensions: [".jl"], commentPrefix: "#", indent: 4, casing: "snake" },
  { id: "ocaml", name: "ocaml", short: "ml", category: "code", extensions: [".ml", ".mli"], commentPrefix: "(*", indent: 2, casing: "snake" },
  { id: "fsharp", name: "f#", short: "fs", category: "code", extensions: [".fs", ".fsx"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "clojure", name: "clojure", short: "clj", category: "code", extensions: [".clj", ".cljs"], commentPrefix: ";", indent: 2, casing: "snake" },
  { id: "perl", name: "perl", short: "pl", category: "code", extensions: [".pl", ".pm"], commentPrefix: "#", indent: 4, casing: "snake" },
  { id: "groovy", name: "groovy", short: "groovy", category: "code", extensions: [".groovy", ".gradle"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "solidity", name: "solidity", short: "sol", category: "code", extensions: [".sol"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "dockerfile", name: "dockerfile", short: "dockerfile", category: "data", extensions: [".dockerfile", "Dockerfile"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "terraform", name: "terraform", short: "tf", category: "data", extensions: [".tf", ".hcl"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "toml", name: "toml", short: "toml", category: "data", extensions: [".toml"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "powershell", name: "powershell", short: "ps1", category: "shell", extensions: [".ps1", ".psm1"], commentPrefix: "#", indent: 4, casing: "pascal" },
];

export const LANGUAGE_MAP: Record<LanguageId, LanguageMeta> = Object.fromEntries(
  LANGUAGES.map((l) => [l.id, l])
) as Record<LanguageId, LanguageMeta>;

export const CORE_CODE_LANGUAGES: LanguageId[] = LANGUAGES.filter(
  (l) => l.category === "code"
).map((l) => l.id);

export const NON_CORE_LANGUAGES: LanguageId[] = LANGUAGES.filter(
  (l) => l.category !== "code"
).map((l) => l.id);

export function isCoreCodeLanguage(value: string | null | undefined): boolean {
  if (!value || !(value in LANGUAGE_MAP)) return false;
  return LANGUAGE_MAP[value as LanguageId].category === "code";
}

export function coreCodeLanguagesSql(alias = ""): string {
  const p = alias ? `${alias}.` : "";
  return `${p}language NOT IN (${NON_CORE_LANGUAGES.map((l) => `'${l}'`).join(", ")})`;
}

export function isValidLanguage(value: string | null | undefined): value is LanguageId {
  return Boolean(value && value in LANGUAGE_MAP);
}
