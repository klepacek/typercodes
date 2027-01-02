import type { LanguageId, SeasonId } from "../types";
import { createRng, cryptoSeed, dailySeed, type Rng } from "./prng";
import {
  DOMAIN_PACKS,
  SEASONAL_DOMAIN_PACKS,
  type AbstractType,
  type DomainField,
  type DomainPack,
} from "./vocab";

export interface GenerateOptions {
  language: LanguageId;
  targetLines?: number;
  strictLineCount?: boolean;
  includeComments?: boolean;
  includeTypes?: boolean;
  symbolBoost?: boolean;
  weakSymbols?: string[];
  excludeArchetypes?: string[];
  excludeDomains?: string[];
  seed?: number;
  daily?: boolean;
  dailyDate?: string;
  season?: SeasonId;
}

export interface ModuleField {
  words: string[];
  type: AbstractType;
  sample: string;
}

export interface ModuleFn {
  verbWords: string[];
  targetWords: string[];
  paramWords: string[];
  paramType: AbstractType;
  collectionWords: string[];
  entityWords: string[];
  numericField: ModuleField;
  boolField: ModuleField;
  stringField: ModuleField;
  threshold: number;
  multiplier: number;
  stepLimit: number;
  statusOk: string;
  statusFallback: string;
  errorMsg: string;
  comment: string;
  includeGuard: boolean;
  includeLoop: boolean;
  includeMapLookup: boolean;
  includeBitwise: boolean;
  includeTernary: boolean;
  includeTryCatch: boolean;
  includeNestedBranch: boolean;
}

export interface ProceduralModule {
  pack: DomainPack;
  seed: number;
  dailyDate?: string;
  entityWords: string[];
  altEntityWords: string[];
  collectionWords: string[];
  fields: ModuleField[];
  functions: ModuleFn[];
  includeComments: boolean;
  includeTypes: boolean;
  symbolBoost: boolean;
  weakSymbols: string[];
  excludeArchetypes: string[];
  targetLines: number;
}

function wantsAny(weak: string[], targets: string[]): boolean {
  if (weak.length === 0) return false;
  return targets.some((t) => weak.some((w) => w.includes(t)));
}

function pickFieldOfType(rng: Rng, fields: DomainField[], type: AbstractType): ModuleField {
  const matches = fields.filter((f) => f.type === type);
  const chosen = matches.length > 0 ? rng.pick(matches) : rng.pick(fields);
  return {
    words: chosen.words,
    type: chosen.type,
    sample: rng.pick(chosen.sampleValues),
  };
}

function buildFn(
  rng: Rng,
  pack: DomainPack,
  entityWords: string[],
  collectionWords: string[],
  opts: { symbolBoost: boolean; weakSymbols: string[] }
): ModuleFn {
  const numericField = pickFieldOfType(rng, pack.fields, rng.chance(0.6) ? "int" : "float");
  const boolField = pickFieldOfType(rng, pack.fields, "bool");
  const stringField = pickFieldOfType(rng, pack.fields, "string");
  const boost = opts.symbolBoost || opts.weakSymbols.length > 0;

  const statusPool = pack.statuses.length >= 2 ? pack.statuses : ["ok", "fallback"];
  const statusOk = rng.pick(statusPool);
  const altStatuses = statusPool.filter((s) => s !== statusOk);
  const statusFallback = rng.pick(altStatuses.length > 0 ? altStatuses : statusPool);
  const threshold = rng.pick([
    rng.int(4, 48),
    rng.int(50, 240),
    rng.int(250, 950),
    rng.pick([16, 32, 64, 128, 256, 512, 1024, 2048]),
  ]);

  return {
    verbWords: rng.pick(pack.verbs),
    targetWords: rng.pick(pack.entities),
    paramWords: rng.pick([
      ["item"], ["items"], ["config"], ["input"], ["limit"], ["cursor"],
      ["entry"], ["payload"], ["batch"], ["window"], ["state"], ["record"],
      ["budget"], ["options"], ["target"], ["context"], ["snapshot"],
      ["filter"], ["bounds"], ["quota"], ["frame"], ["request"], ["policy"],
    ]),
    paramType: rng.pick(["int", "string", "float"]),
    collectionWords,
    entityWords,
    numericField,
    boolField,
    stringField,
    threshold,
    multiplier: rng.int(2, 9),
    stepLimit: rng.int(2, 16),
    statusOk,
    statusFallback,
    errorMsg: rng.pick(pack.errors),
    comment: rng.pick(pack.comments),
    includeGuard: boost || rng.chance(0.72),
    includeLoop: boost || rng.chance(0.75),
    includeMapLookup: boost || wantsAny(opts.weakSymbols, ["[", "]", "{", "}"]) || rng.chance(0.55),
    includeBitwise: wantsAny(opts.weakSymbols, ["&", "|", "^", "~", "<", ">"]) || (opts.symbolBoost && rng.chance(0.68)) || rng.chance(0.12),
    includeTernary: wantsAny(opts.weakSymbols, ["?", ":"]) || (opts.symbolBoost && rng.chance(0.75)) || rng.chance(0.32),
    includeTryCatch: rng.chance(0.35),
    includeNestedBranch: boost || rng.chance(0.45),
  };
}

export function buildProceduralModule(options: GenerateOptions): ProceduralModule {
  const dailyInfo = options.daily ? dailySeed(options.language, options.dailyDate) : null;
  const seed =
    dailyInfo?.seed ??
    (typeof options.seed === "number" && Number.isFinite(options.seed)
      ? Math.abs(Math.floor(options.seed))
      : cryptoSeed());

  const rng = createRng(seed);
  const excludeDomains = options.daily ? [] : (options.excludeDomains ?? []);
  const availablePacks = DOMAIN_PACKS.filter((p) => !excludeDomains.includes(p.name));
  const seasonalPack =
    options.season && options.season !== "none" && !options.daily
      ? SEASONAL_DOMAIN_PACKS[options.season]
      : undefined;
  const pack =
    seasonalPack && !excludeDomains.includes(seasonalPack.name) && rng.next() < 0.4
      ? seasonalPack
      : rng.pick(availablePacks.length > 0 ? availablePacks : DOMAIN_PACKS);
  const [entityWords, altEntityWords] = rng.pickN(pack.entities, 2) as [string[], string[]];
  const collectionWords = rng.pick(pack.collections);
  const targetLines = Math.max(4, Math.min(60, Math.floor(options.targetLines ?? 14)));
  const weakSymbols = (options.weakSymbols ?? []).filter((s) => typeof s === "string" && s.length > 0 && s.length <= 4).slice(0, 10);
  const symbolBoost = Boolean(options.symbolBoost);

  const fnCount = targetLines <= 8 ? 1 : targetLines <= 18 ? 1 : targetLines <= 30 ? 2 : 3;
  const functions: ModuleFn[] = [];
  const usedVerbs = new Set<string>();
  const requiredFields = new Map<string, ModuleField>();
  for (let i = 0; i < fnCount; i++) {
    let fn = buildFn(rng, pack, entityWords, collectionWords, { symbolBoost, weakSymbols });
    let tries = 0;
    while (usedVerbs.has(fn.verbWords.join("_")) && tries < 6) {
      fn = buildFn(rng, pack, entityWords, collectionWords, { symbolBoost, weakSymbols });
      tries++;
    }
    usedVerbs.add(fn.verbWords.join("_"));
    functions.push(fn);
    requiredFields.set(fn.numericField.words.join("_"), fn.numericField);
    requiredFields.set(fn.boolField.words.join("_"), fn.boolField);
    requiredFields.set(fn.stringField.words.join("_"), fn.stringField);
  }

  // Ensure every field referenced in generated functions exists in the type/struct definition
  const fields: ModuleField[] = Array.from(requiredFields.values());
  const extraPool = rng.shuffle(pack.fields);
  for (const extra of extraPool) {
    if (fields.length >= 4) break;
    const key = extra.words.join("_");
    if (!requiredFields.has(key)) {
      requiredFields.set(key, {
        words: extra.words,
        type: extra.type,
        sample: rng.pick(extra.sampleValues),
      });
      fields.push(requiredFields.get(key)!);
    }
  }

  return {
    pack,
    seed,
    dailyDate: dailyInfo?.date,
    entityWords,
    altEntityWords: altEntityWords ?? entityWords,
    collectionWords,
    fields,
    functions,
    includeComments: options.includeComments ?? true,
    includeTypes: options.includeTypes ?? true,
    symbolBoost,
    weakSymbols,
    excludeArchetypes: options.daily ? [] : (options.excludeArchetypes ?? []),
    targetLines,
  };
}
