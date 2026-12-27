import type { LanguageId } from "./types";

export interface LanguageMeta {
  id: LanguageId;
  name: string;
  short: string;
  extensions: string[];
  commentPrefix: string;
  indent: number;
  casing: "camel" | "snake" | "pascal";
}

export const LANGUAGES: LanguageMeta[] = [
  { id: "typescript", name: "typescript", short: "ts", extensions: [".ts", ".tsx"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "javascript", name: "javascript", short: "js", extensions: [".js", ".mjs"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "python", name: "python", short: "py", extensions: [".py"], commentPrefix: "#", indent: 4, casing: "snake" },
  { id: "rust", name: "rust", short: "rs", extensions: [".rs"], commentPrefix: "//", indent: 4, casing: "snake" },
  { id: "go", name: "go", short: "go", extensions: [".go"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "c", name: "c", short: "c", extensions: [".c", ".h"], commentPrefix: "//", indent: 2, casing: "snake" },
  { id: "cpp", name: "c++", short: "cpp", extensions: [".cpp", ".hpp", ".cc", ".h"], commentPrefix: "//", indent: 2, casing: "snake" },
  { id: "java", name: "java", short: "java", extensions: [".java"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "csharp", name: "c#", short: "cs", extensions: [".cs"], commentPrefix: "//", indent: 4, casing: "pascal" },
  { id: "php", name: "php", short: "php", extensions: [".php"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "ruby", name: "ruby", short: "rb", extensions: [".rb"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "swift", name: "swift", short: "swift", extensions: [".swift"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "kotlin", name: "kotlin", short: "kt", extensions: [".kt"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "dart", name: "dart", short: "dart", extensions: [".dart"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "elixir", name: "elixir", short: "ex", extensions: [".ex", ".exs"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "zig", name: "zig", short: "zig", extensions: [".zig"], commentPrefix: "//", indent: 4, casing: "snake" },
  { id: "scala", name: "scala", short: "scala", extensions: [".scala"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "lua", name: "lua", short: "lua", extensions: [".lua"], commentPrefix: "--", indent: 2, casing: "snake" },
  { id: "haskell", name: "haskell", short: "hs", extensions: [".hs"], commentPrefix: "--", indent: 2, casing: "camel" },
  { id: "sql", name: "sql", short: "sql", extensions: [".sql"], commentPrefix: "--", indent: 2, casing: "snake" },
  { id: "bash", name: "bash", short: "sh", extensions: [".sh"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "html", name: "html", short: "html", extensions: [".html", ".htm"], commentPrefix: "<!--", indent: 2, casing: "snake" },
  { id: "css", name: "css", short: "css", extensions: [".css"], commentPrefix: "/*", indent: 2, casing: "snake" },
  { id: "yaml", name: "yaml", short: "yml", extensions: [".yml", ".yaml"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "graphql", name: "graphql", short: "gql", extensions: [".graphql", ".gql"], commentPrefix: "#", indent: 2, casing: "camel" },
  { id: "regex", name: "regex", short: "re", extensions: [".re"], commentPrefix: "//", indent: 0, casing: "snake" },
  { id: "cli", name: "cli", short: "cli", extensions: [".sh"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "json", name: "json", short: "json", extensions: [".json"], commentPrefix: "//", indent: 2, casing: "camel" },
  { id: "r", name: "r", short: "r", extensions: [".R", ".r"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "julia", name: "julia", short: "jl", extensions: [".jl"], commentPrefix: "#", indent: 4, casing: "snake" },
  { id: "ocaml", name: "ocaml", short: "ml", extensions: [".ml", ".mli"], commentPrefix: "(*", indent: 2, casing: "snake" },
  { id: "fsharp", name: "f#", short: "fs", extensions: [".fs", ".fsx"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "clojure", name: "clojure", short: "clj", extensions: [".clj", ".cljs"], commentPrefix: ";", indent: 2, casing: "snake" },
  { id: "perl", name: "perl", short: "pl", extensions: [".pl", ".pm"], commentPrefix: "#", indent: 4, casing: "snake" },
  { id: "groovy", name: "groovy", short: "groovy", extensions: [".groovy", ".gradle"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "solidity", name: "solidity", short: "sol", extensions: [".sol"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "dockerfile", name: "dockerfile", short: "dockerfile", extensions: [".dockerfile", "Dockerfile"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "terraform", name: "terraform", short: "tf", extensions: [".tf", ".hcl"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "toml", name: "toml", short: "toml", extensions: [".toml"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "powershell", name: "powershell", short: "ps1", extensions: [".ps1", ".psm1"], commentPrefix: "#", indent: 4, casing: "pascal" },
];

export const LANGUAGE_MAP: Record<LanguageId, LanguageMeta> = Object.fromEntries(
  LANGUAGES.map((l) => [l.id, l])
) as Record<LanguageId, LanguageMeta>;

export function isValidLanguage(value: string | null | undefined): value is LanguageId {
  return Boolean(value && value in LANGUAGE_MAP);
}
