export interface Rng {
  next: () => number;
  int: (min: number, max: number) => number;
  chance: (prob: number) => boolean;
  pick: <T>(arr: readonly T[]) => T;
  pickN: <T>(arr: readonly T[], n: number) => T[];
  shuffle: <T>(arr: readonly T[]) => T[];
}

export function cryptoSeed(): number {
  try {
    const cryptoObj = globalThis.crypto;
    if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      cryptoObj.getRandomValues(buf);
      return buf[0]! >>> 0;
    }
  } catch {
    // fall through to Math.random + timestamp mix
  }
  return ((Math.floor(Math.random() * 0xffffffff)) ^ (Date.now() >>> 0)) >>> 0;
}

export function createRng(seed?: number): Rng {
  let state = (seed !== undefined ? seed : cryptoSeed()) >>> 0;

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number) => {
    if (max <= min) return min;
    return min + Math.floor(next() * (max - min + 1));
  };

  const chance = (prob: number) => next() < prob;

  const pick = <T,>(arr: readonly T[]): T => {
    return arr[Math.floor(next() * arr.length)]!;
  };

  const shuffle = <T,>(arr: readonly T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  };

  const pickN = <T,>(arr: readonly T[], n: number): T[] => {
    return shuffle(arr).slice(0, Math.min(n, arr.length));
  };

  return { next, int, chance, pick, pickN, shuffle };
}

export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function dailySeed(language: string, dateStr?: string): { seed: number; date: string } {
  const date = dateStr || new Date().toISOString().slice(0, 10);
  return { seed: hashStringToSeed(`typer.codes:${date}:${language}`), date };
}
