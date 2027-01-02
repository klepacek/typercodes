import type { SnippetResponse } from "../types";
import { buildProceduralModule, type GenerateOptions } from "./ast";
import { composeProceduralCode } from "./composer";
import { emitWeakSequenceDrill } from "./drill";
import { emitCodeWithMeta } from "./emitters";
import { applyCodeModifiers } from "./modifiers";
import { enforceExactLineCount } from "./packs/shared";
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
    const preferComposer = modRng.chance(0.25);
    const composed = preferComposer ? composeProceduralCode(options.language, mod) : null;
    const result = composed ?? emitCodeWithMeta(options.language, mod);
    code = applyCodeModifiers(result.code, options.language, mod, modRng);
    archetype = result.archetype;
  }

  if (options.strictLineCount && typeof options.targetLines === "number") {
    code = enforceExactLineCount(code, options.targetLines, (pass) => {
      const subSeed = (mod.seed ^ Math.imul(pass, 0x85ebca6b)) >>> 0;
      const subMod = buildProceduralModule({ ...options, seed: subSeed, daily: false });
      const subRng = createRng(subSeed ^ 0xc2b2ae35);
      if (subMod.weakSymbols.length > 0) {
        const extraDrill = emitWeakSequenceDrill(options.language, subMod);
        return applyCodeModifiers(extraDrill.code, options.language, subMod, subRng);
      }
      const extraResult =
        (subRng.chance(0.25) ? composeProceduralCode(options.language, subMod) : null) ??
        emitCodeWithMeta(options.language, subMod);
      return applyCodeModifiers(extraResult.code, options.language, subMod, subRng);
    });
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
