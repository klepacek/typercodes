import type { CSSProperties } from "react";
import { createRng } from "./generator/prng";
import type { ChaosSettings, FunboxMode, UserPreferences } from "./types";

export interface FunboxDefinition {
  id: Exclude<FunboxMode, "none">;
  label: string;
  description: string;
  conflictGroup?: string;
  conflictsWith?: Exclude<FunboxMode, "none">[];
  practiceOnly: true;
  previewStyle?: CSSProperties;
}

export const FUNBOX_DEFINITIONS: FunboxDefinition[] = [
  {
    id: "all_caps",
    label: "ALL CAPS",
    description: "Transforms every alphabetic identifier into uppercase.",
    conflictGroup: "casing",
    practiceOnly: true,
  },
  {
    id: "random_case",
    label: "rAnDoM cAsE",
    description: "Alternates random uppercase and lowercase letters across identifiers.",
    conflictGroup: "casing",
    practiceOnly: true,
  },
  {
    id: "snake_vs_camel",
    label: "spongebob case",
    description: "Staggered alternating upper and lower character rhythm.",
    conflictGroup: "casing",
    practiceOnly: true,
  },
  {
    id: "nospace",
    label: "no whitespace",
    description: "Collapses whitespace sequences into compact one-line syntax streams.",
    conflictGroup: "spacing",
    practiceOnly: true,
  },
  {
    id: "doubled",
    label: "doubled chars",
    description: "Duplicates every symbol and identifier character back to back.",
    conflictGroup: "mutation",
    practiceOnly: true,
  },
  {
    id: "plus_zero",
    label: "58008 / numbers",
    description: "Replaces words with calculator digit codes and numeric expressions.",
    conflictGroup: "mutation",
    practiceOnly: true,
  },
  {
    id: "58008",
    label: "calculator mode",
    description: "Pure numeric & arithmetic syntax drill built for number-row flow.",
    conflictGroup: "mutation",
    practiceOnly: true,
  },
  {
    id: "arrows",
    label: "arrows only",
    description: "Injects heavy ->, =>, <=, and <- arrow operator chains between tokens.",
    conflictGroup: "mutation",
    practiceOnly: true,
  },
  {
    id: "ascii_chaos",
    label: "symbol storm",
    description: "Packs extra braces, operators, and punctuation punctuation symbols.",
    conflictGroup: "mutation",
    practiceOnly: true,
  },
  {
    id: "weakspot",
    label: "weakspot focus",
    description: "Biases snippets toward your historically slowest symbols and pairs.",
    practiceOnly: true,
  },
  {
    id: "read_ahead",
    label: "read ahead",
    description: "Fades the upcoming 7 characters so you look ahead instead of reading the caret.",
    conflictGroup: "visibility",
    practiceOnly: true,
  },
  {
    id: "read_ahead_hard",
    label: "read ahead hard",
    description: "Hides the next 14 characters past the caret to force peripheral reading.",
    conflictGroup: "visibility",
    practiceOnly: true,
  },
  {
    id: "memory",
    label: "memory fade",
    description: "Fades characters shortly after you start typing so you rely on recall.",
    conflictGroup: "visibility",
    practiceOnly: true,
  },
  {
    id: "crt",
    label: "crt scanlines",
    description: "Applies vintage phosphor glow and horizontal monitor scanlines.",
    practiceOnly: true,
  },
  {
    id: "earthquake",
    label: "earthquake",
    description: "Shakes the entire code canvas gently while typing.",
    conflictGroup: "motion",
    practiceOnly: true,
  },
  {
    id: "nausea",
    label: "nausea sway",
    description: "Applies a slow woozy tilt and wave sway to the typing viewport.",
    conflictGroup: "motion",
    practiceOnly: true,
  },
  {
    id: "mirror",
    label: "mirror flip",
    description: "Horizontally mirrors the entire typing area.",
    conflictGroup: "transform",
    practiceOnly: true,
    previewStyle: { transform: "scaleX(-1)", display: "inline-block" },
  },
  {
    id: "upside_down",
    label: "upside down",
    description: "Flips the code canvas 180 degrees upside down.",
    conflictGroup: "transform",
    practiceOnly: true,
    previewStyle: { transform: "rotate(180deg)", display: "inline-block" },
  },
  {
    id: "backwards",
    label: "backwards words",
    description: "Reverses every identifier token so you type identifiers backwards.",
    conflictGroup: "transform",
    practiceOnly: true,
  },
];

export const FUNBOX_MAP: Record<Exclude<FunboxMode, "none">, FunboxDefinition> = Object.fromEntries(
  FUNBOX_DEFINITIONS.map((f) => [f.id, f])
) as Record<Exclude<FunboxMode, "none">, FunboxDefinition>;

export function resolveActiveFunboxes(
  prefs: Pick<UserPreferences, "funbox"> & { funboxes?: FunboxMode[] }
): Array<Exclude<FunboxMode, "none">> {
  const list = Array.isArray(prefs.funboxes) ? prefs.funboxes : [];
  const clean = new Set<Exclude<FunboxMode, "none">>();
  for (const id of list) {
    if (id && id !== "none" && id in FUNBOX_MAP) {
      clean.add(id as Exclude<FunboxMode, "none">);
    }
  }
  if (clean.size === 0 && prefs.funbox && prefs.funbox !== "none" && prefs.funbox in FUNBOX_MAP) {
    clean.add(prefs.funbox);
  }
  return Array.from(clean);
}

export function getFunboxConflict(
  candidate: Exclude<FunboxMode, "none">,
  active: ReadonlyArray<Exclude<FunboxMode, "none">>
): Exclude<FunboxMode, "none"> | null {
  const meta = FUNBOX_MAP[candidate];
  if (!meta) return null;
  for (const act of active) {
    if (act === candidate) continue;
    const actMeta = FUNBOX_MAP[act];
    if (!actMeta) continue;
    if (meta.conflictGroup && meta.conflictGroup === actMeta.conflictGroup) {
      return act;
    }
    if (meta.conflictsWith?.includes(act) || actMeta.conflictsWith?.includes(candidate)) {
      return act;
    }
  }
  return null;
}

export function toggleFunboxWithRules(
  active: ReadonlyArray<Exclude<FunboxMode, "none">>,
  target: Exclude<FunboxMode, "none">
): Array<Exclude<FunboxMode, "none">> {
  if (active.includes(target)) {
    return active.filter((id) => id !== target);
  }
  if (getFunboxConflict(target, active)) {
    // Reject stacking conflicting modes directly
    return [...active];
  }
  return [...active, target];
}

export function isPracticeOnlyConfig(prefs: {
  funbox?: FunboxMode;
  funboxes?: FunboxMode[];
  chaosSettings?: Partial<ChaosSettings>;
}): boolean {
  const activeFb = resolveActiveFunboxes({
    funbox: prefs.funbox ?? "none",
    funboxes: prefs.funboxes ?? [],
  });
  if (activeFb.length > 0) return true;
  const c = prefs.chaosSettings;
  return Boolean(c && (c.runawayRestart || c.blurPulse || c.rainbowChaos || c.swapKeys));
}

export function applyFunboxTransformsToCode(
  rawCode: string,
  funboxes: ReadonlyArray<Exclude<FunboxMode, "none">>,
  seed = 1337
): string {
  if (funboxes.length === 0) return rawCode;
  let code = rawCode;
  const rng = createRng(seed);

  if (funboxes.includes("nospace")) {
    code = code
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .join(" ");
  }

  if (funboxes.includes("all_caps")) {
    code = code.toUpperCase();
  } else if (funboxes.includes("random_case")) {
    code = Array.from(code, (ch) =>
      /[a-zA-Z]/.test(ch) ? (rng.chance(0.5) ? ch.toUpperCase() : ch.toLowerCase()) : ch
    ).join("");
  } else if (funboxes.includes("snake_vs_camel")) {
    let idx = 0;
    code = Array.from(code, (ch) => {
      if (!/[a-zA-Z]/.test(ch)) return ch;
      idx += 1;
      return idx % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase();
    }).join("");
  }

  if (funboxes.includes("58008")) {
    code = code
      .split("\n")
      .map((line, i) => {
        if (!line.trim()) return line;
        const a = rng.int(10, 999);
        const b = rng.int(1, 99);
        const c = rng.int(100, 9999);
        return `const n${i} = (${a} + ${b}) * ${c % 17} - ${c};`;
      })
      .join("\n");
  } else if (funboxes.includes("plus_zero")) {
    code = code.replace(/[a-zA-Z]{4,}/g, (w) => {
      const sum = w.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
      return `${w[0]}${sum % 100}`;
    });
  } else if (funboxes.includes("arrows")) {
    code = code.replace(/ = /g, " => ").replace(/\.(\w+)/g, "->$1");
  } else if (funboxes.includes("ascii_chaos")) {
    code = code.replace(/;\s*$/gm, " ?? [] != {};");
  } else if (funboxes.includes("doubled")) {
    code = code
      .split("")
      .map((ch) => (ch === "\n" || ch === " " ? ch : ch + ch))
      .join("");
  }

  if (funboxes.includes("backwards")) {
    code = code.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (tok) =>
      tok.split("").reverse().join("")
    );
  }

  return code;
}
