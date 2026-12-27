import type { SnippetResponse } from "../types";
import { buildProceduralModule, type GenerateOptions } from "./ast";
import { composeProceduralCode } from "./composer";
import { emitWeakSequenceDrill } from "./drill";
import { emitCodeWithMeta } from "./emitters";
import { applyCodeModifiers } from "./modifiers";
import { createRng } from "./prng";

export function generateProceduralSnippet(options: GenerateOptions): SnippetResponse {
  const mod = buildProceduralModule(options);
  const modRng = createRng(mod.seed ^ 0x9e3779b9);

  let code: string;
  let archetype: string;

  if (mod.weakSymbols.length > 0) {
    const drill = emitWeakSequenceDrill(options.language, mod);
    code = applyCodeModifiers(drill.code, options.language, mod, modRng);
    archetype = drill.archetype;
  } else {
    const preferComposer = mod.symbolBoost || !mod.includeTypes ? modRng.chance(0.85) : modRng.chance(0.65);
    const composed = preferComposer ? composeProceduralCode(options.language, mod) : null;
    const result = composed ?? emitCodeWithMeta(options.language, mod);
    code = applyCodeModifiers(result.code, options.language, mod, modRng);
    archetype = result.archetype;
  }

  return {
    code,
    language: options.language,
    meta: {
      source: "procedural",
      seed: mod.seed,
      dailyDate: mod.dailyDate,
      domain: mod.pack.name,
      archetype,
      weakSymbols: mod.weakSymbols.length > 0 ? mod.weakSymbols : undefined,
    },
  };
}
