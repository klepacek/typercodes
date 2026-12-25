import type { SnippetResponse } from "../types";
import { buildProceduralModule, type GenerateOptions } from "./ast";
import { emitCode } from "./emitters";

export function generateProceduralSnippet(options: GenerateOptions): SnippetResponse {
  const mod = buildProceduralModule(options);
  const code = emitCode(options.language, mod);
  return {
    code,
    language: options.language,
    meta: {
      source: "procedural",
      seed: mod.seed,
      dailyDate: mod.dailyDate,
      domain: mod.pack.name,
      weakSymbols: mod.weakSymbols.length > 0 ? mod.weakSymbols : undefined,
    },
  };
}
