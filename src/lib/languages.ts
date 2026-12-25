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
  { id: "cpp", name: "c++", short: "cpp", extensions: [".cpp", ".hpp", ".cc", ".h"], commentPrefix: "//", indent: 2, casing: "snake" },
  { id: "java", name: "java", short: "java", extensions: [".java"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "csharp", name: "c#", short: "cs", extensions: [".cs"], commentPrefix: "//", indent: 4, casing: "pascal" },
  { id: "php", name: "php", short: "php", extensions: [".php"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "ruby", name: "ruby", short: "rb", extensions: [".rb"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "swift", name: "swift", short: "swift", extensions: [".swift"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "kotlin", name: "kotlin", short: "kt", extensions: [".kt"], commentPrefix: "//", indent: 4, casing: "camel" },
  { id: "sql", name: "sql", short: "sql", extensions: [".sql"], commentPrefix: "--", indent: 2, casing: "snake" },
  { id: "bash", name: "bash", short: "sh", extensions: [".sh"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "regex", name: "regex", short: "re", extensions: [".re"], commentPrefix: "//", indent: 0, casing: "snake" },
  { id: "cli", name: "cli", short: "cli", extensions: [".sh"], commentPrefix: "#", indent: 2, casing: "snake" },
  { id: "json", name: "json", short: "json", extensions: [".json"], commentPrefix: "//", indent: 2, casing: "camel" },
];

export const LANGUAGE_MAP: Record<LanguageId, LanguageMeta> = Object.fromEntries(
  LANGUAGES.map((l) => [l.id, l])
) as Record<LanguageId, LanguageMeta>;

export function isValidLanguage(value: string | null | undefined): value is LanguageId {
  return Boolean(value && value in LANGUAGE_MAP);
}
