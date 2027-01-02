import type { SoundOnErrorMode, SoundPack } from "./types";

export type KeySoundKind = "ok" | "space" | "enter" | "backspace" | "err";

interface SamplePackConfig {
  dir: string;
  count: number;
  rate?: number;
  lowpass?: number;
  gainBoost?: number;
}

/**
 * Sample packs sourced from Monkeytype (GPL-3.0):
 * https://github.com/monkeytypegame/monkeytype/tree/master/frontend/static/sounds
 *
 * Every mechanical/switch pack plays real recorded WAV samples with subtle
 * acoustic pitch/filter tuning so zero switch packs sound synthetic.
 */
const SAMPLE_PACKS: Partial<Record<SoundPack, SamplePackConfig>> = {
  // Direct 1:1 Monkeytype packs
  click: { dir: "click1", count: 3 },
  beep: { dir: "click2", count: 3 },
  pop: { dir: "click3", count: 3 },
  nk_creams: { dir: "click4", count: 6 },
  typewriter: { dir: "click5", count: 6 },
  osu: { dir: "click6", count: 3 },
  hitmarker: { dir: "click7", count: 3 },
  fist_fight: { dir: "click14", count: 8 },
  rubber_keys: { dir: "click15", count: 5 },
  akko_lavender: { dir: "click17", count: 10 },
  cherry_black_abs: { dir: "click18", count: 10 },
  cherry_black: { dir: "click19", count: 10 },
  cherry_blue_abs: { dir: "click20", count: 10 },
  cherry_blue: { dir: "click21", count: 10 },
  cherry_brown: { dir: "click22", count: 10 },
  box_white: { dir: "click23", count: 10 },
  razer_green: { dir: "click24", count: 10 },
  tealios: { dir: "click25", count: 10 },
  trust_gxt: { dir: "click26", count: 10 },

  // Curated typer.codes acoustic variants backed by real recordings
  thock: { dir: "click4", count: 6, rate: 0.8, lowpass: 2400, gainBoost: 1.15 },
  creamy: { dir: "click17", count: 10, rate: 0.92, lowpass: 3600, gainBoost: 1.1 },
  boba_u4t: { dir: "click22", count: 10, rate: 0.83, lowpass: 2900, gainBoost: 1.12 },
  holy_panda: { dir: "click22", count: 10, rate: 1.05, lowpass: 5200, gainBoost: 1.08 },
  topre: { dir: "click15", count: 5, rate: 0.96, lowpass: 3200, gainBoost: 1.05 },
  soft: { dir: "click15", count: 5, rate: 0.88, lowpass: 1900, gainBoost: 0.72 },
  mechanical: { dir: "click19", count: 10, rate: 1.0, gainBoost: 1.0 },
  tactile: { dir: "click22", count: 10, rate: 1.0, gainBoost: 1.0 },
};

const ERROR_SAMPLE_PACKS: Partial<Record<SoundOnErrorMode, { dir: string; count: number }>> = {
  damage: { dir: "error1", count: 1 },
  triangle: { dir: "error2", count: 1 },
  square: { dir: "error3", count: 1 },
  missed_punch: { dir: "error4", count: 2 },
};

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0];
const WHOLETONE_HZ = [261.63, 293.66, 329.63, 369.99, 415.3, 466.16];

let audioCtx: AudioContext | null = null;
let masterBus: AudioNode | null = null;
let visibilityListenerAttached = false;
let scaleIdx = 0;

const bufferCache = new Map<string, AudioBuffer[]>();
const inflightCache = new Map<string, Promise<AudioBuffer[]>>();
const lastIdxMap = new Map<string, number>();

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (audioCtx && audioCtx.state === "closed") {
    audioCtx = null;
    masterBus = null;
    bufferCache.clear();
    inflightCache.clear();
  }
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();

    // Shared warm mastering chain so fast 180+ WPM typing never clips
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.085;

    compressor.connect(audioCtx.destination);
    masterBus = compressor;
  }
  if (!visibilityListenerAttached && typeof document !== "undefined") {
    visibilityListenerAttached = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && audioCtx && (audioCtx.state as string) !== "running") {
        void audioCtx.resume().catch(() => undefined);
      }
    });
  }
  if ((audioCtx.state as string) !== "running") {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function makeOutputNode(ctx: AudioContext, spread = 0.08): AudioNode {
  const target = masterBus ?? ctx.destination;
  if (spread <= 0 || typeof ctx.createStereoPanner !== "function") return target;
  const panner = ctx.createStereoPanner();
  panner.pan.value = (Math.random() * 2 - 1) * spread;
  panner.connect(target);
  return panner;
}

function makeOwnedOutputNode(ctx: AudioContext, spread = 0.08): { node: AudioNode; owned: boolean } {
  const target = masterBus ?? ctx.destination;
  if (spread <= 0 || typeof ctx.createStereoPanner !== "function") {
    return { node: target, owned: false };
  }
  const panner = ctx.createStereoPanner();
  panner.pan.value = (Math.random() * 2 - 1) * spread;
  panner.connect(target);
  return { node: panner, owned: true };
}

function triggerSoftTone(
  ctx: AudioContext,
  dest: AudioNode,
  start: number,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  duration: number,
  gainLevel: number,
  lowpassFreq?: number,
  attackSec = 0.003
) {
  if (gainLevel <= 0.0005) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freqStart), start);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainLevel, start + attackSec);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  let lp: BiquadFilterNode | null = null;
  osc.connect(env);
  if (lowpassFreq) {
    lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(lowpassFreq, start);
    lp.Q.value = 0.7;
    env.connect(lp);
    lp.connect(dest);
  } else {
    env.connect(dest);
  }

  osc.onended = () => {
    try {
      osc.disconnect();
      env.disconnect();
      lp?.disconnect();
    } catch {
      // ignore disconnect errors
    }
  };
  osc.start(start);
  osc.stop(start + duration + 0.01);
}

function loadSampleUrls(key: string, urls: string[]): Promise<AudioBuffer[]> {
  const cached = bufferCache.get(key);
  if (cached && cached.length > 0) return Promise.resolve(cached);

  const existing = inflightCache.get(key);
  if (existing) return existing;

  const ctx = getCtx();
  if (!ctx) return Promise.resolve([]);

  const promise = Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        return await ctx.decodeAudioData(arr);
      } catch {
        return null;
      }
    })
  )
    .then((decoded) => {
      const valid = decoded.filter((b): b is AudioBuffer => b !== null);
      if (valid.length > 0) {
        bufferCache.set(key, valid);
      }
      return valid;
    })
    .finally(() => {
      inflightCache.delete(key);
    });

  inflightCache.set(key, promise);
  return promise;
}

function loadDir(dir: string, count: number): Promise<AudioBuffer[]> {
  const urls = Array.from({ length: count }, (_, i) => `/sounds/${dir}/${i + 1}.wav`);
  return loadSampleUrls(dir, urls);
}

function pickBuffer(key: string, buffers: AudioBuffer[]): AudioBuffer | null {
  if (buffers.length === 0) return null;
  if (buffers.length === 1) return buffers[0]!;
  const prev = lastIdxMap.get(key) ?? -1;
  let idx = Math.floor(Math.random() * buffers.length);
  if (idx === prev) {
    idx = (idx + 1 + Math.floor(Math.random() * (buffers.length - 1))) % buffers.length;
  }
  lastIdxMap.set(key, idx);
  return buffers[idx]!;
}

function playDecodedBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  options: {
    volume: number;
    rate?: number;
    lowpass?: number;
    panSpread?: number;
  }
) {
  const queuedAt = performance.now();
  const startNow = () => {
    if ((ctx.state as string) === "closed") return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (options.rate && options.rate !== 1) {
      src.playbackRate.setValueAtTime(Math.max(0.25, Math.min(4, options.rate)), ctx.currentTime);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(1.4, Math.max(0.001, options.volume)), ctx.currentTime);

    const dest = makeOwnedOutputNode(ctx, options.panSpread ?? 0.08);
    let lp: BiquadFilterNode | null = null;
    if (options.lowpass) {
      lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(options.lowpass, ctx.currentTime);
      lp.Q.value = 0.7;
      src.connect(lp);
      lp.connect(gain);
    } else {
      src.connect(gain);
    }
    gain.connect(dest.node);
    src.onended = () => {
      try {
        src.disconnect();
        lp?.disconnect();
        gain.disconnect();
        if (dest.owned) dest.node.disconnect();
      } catch {
        // ignore disconnect errors
      }
    };
    src.start();
  };

  if ((ctx.state as string) !== "running") {
    void ctx
      .resume()
      .then(() => {
        if (performance.now() - queuedAt < 300) {
          startNow();
        }
      })
      .catch(() => undefined);
    return;
  }
  startNow();
}

function playSampleDir(
  dir: string,
  count: number,
  options: {
    volume: number;
    rate?: number;
    lowpass?: number;
    panSpread?: number;
    awaitIfCold?: boolean;
  }
) {
  const ctx = getCtx();
  if (!ctx) return;

  const cached = bufferCache.get(dir);
  if (cached && cached.length > 0) {
    const buf = pickBuffer(dir, cached);
    if (buf) playDecodedBuffer(ctx, buf, options);
    return;
  }

  const p = loadDir(dir, count);
  if (options.awaitIfCold) {
    void p.then((buffers) => {
      const buf = pickBuffer(dir, buffers);
      if (buf) playDecodedBuffer(ctx, buf, options);
    });
  }
}

/**
 * Warm the active sound pack & error sound buffers in RAM before the first keystroke.
 */
export function preloadSoundPack(pack: SoundPack, errorMode: SoundOnErrorMode = "off"): void {
  if (typeof window === "undefined") return;
  const sampleCfg = SAMPLE_PACKS[pack];
  if (sampleCfg) {
    void loadDir(sampleCfg.dir, sampleCfg.count);
  }
  const errCfg = ERROR_SAMPLE_PACKS[errorMode];
  if (errCfg) {
    void loadDir(errCfg.dir, errCfg.count);
  }
}

export function playKeySound(
  pack: SoundPack,
  kind: KeySoundKind = "ok",
  volume = 0.4,
  errorMode: SoundOnErrorMode = "off"
): void {
  if (volume <= 0) return;

  // Error cue handling — play error overlay (if enabled) AND still play the active keystroke pack sound
  if (kind === "err") {
    if (errorMode !== "off") {
      const errSample = ERROR_SAMPLE_PACKS[errorMode];
      if (errSample) {
        playSampleDir(errSample.dir, errSample.count, {
          volume: Math.min(1.0, volume * 0.65),
          rate: 1 + (Math.random() - 0.5) * 0.03,
          panSpread: 0.04,
          awaitIfCold: true,
        });
      } else {
        const ctx = getCtx();
        if (ctx) {
          const now = ctx.currentTime;
          const dest = makeOutputNode(ctx, 0.04);
          const vol = Math.min(0.4, Math.max(0.01, volume * 0.35));
          const wave: OscillatorType =
            errorMode === "triangle" || errorMode === "square" ? errorMode : "sine";
          triggerSoftTone(ctx, dest, now, wave, 260, 190, 0.055, vol * 0.5, 950, 0.002);
        }
      }
    }
    if (pack === "off") return;
  }

  if (pack === "off") return;

  // Real recorded Monkeytype sample packs (zero-latency cached AudioBuffers)
  const sampleCfg = SAMPLE_PACKS[pack];
  if (sampleCfg) {
    const kindRate =
      kind === "space"
        ? 0.91
        : kind === "enter"
        ? 0.87
        : kind === "backspace"
        ? 0.94
        : 1.0;
    const jitter = 1 + (Math.random() - 0.5) * 0.03;
    const finalVol = Math.min(1.3, volume * (sampleCfg.gainBoost ?? 1.0));
    playSampleDir(sampleCfg.dir, sampleCfg.count, {
      volume: finalVol,
      rate: (sampleCfg.rate ?? 1.0) * kindRate * jitter,
      lowpass: sampleCfg.lowpass,
      panSpread: 0.08,
      awaitIfCold: true,
    });
    return;
  }

  // Pure Web Audio synth & musical scale packs
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dest = makeOutputNode(ctx, 0.1);
  const vol = Math.min(0.55, Math.max(0.01, volume * 0.55));
  const isEnter = kind === "enter";
  const jit = 1 + (Math.random() - 0.5) * 0.05;

  switch (pack) {
    case "pentatonic": {
      const baseHz = isEnter
        ? 523.25
        : kind === "space"
        ? 196.0
        : PENTATONIC_HZ[scaleIdx++ % PENTATONIC_HZ.length]!;
      triggerSoftTone(ctx, dest, now, "sine", baseHz, baseHz * 0.998, 0.24, vol * 0.34, 1500, 0.005);
      triggerSoftTone(ctx, dest, now, "triangle", baseHz * 2, baseHz * 1.995, 0.12, vol * 0.07, 1200, 0.004);
      return;
    }

    case "wholetone": {
      const baseHz = isEnter
        ? 523.25
        : kind === "space"
        ? 196.0
        : WHOLETONE_HZ[scaleIdx++ % WHOLETONE_HZ.length]!;
      triggerSoftTone(ctx, dest, now, "sine", baseHz, baseHz * 0.998, 0.22, vol * 0.32, 1600, 0.005);
      triggerSoftTone(ctx, dest, now, "triangle", baseHz * 2, baseHz * 1.995, 0.1, vol * 0.06, 1300, 0.004);
      return;
    }

    case "sine":
      triggerSoftTone(ctx, dest, now, "sine", (isEnter ? 310 : 420) * jit, 240, 0.042, vol * 0.35, 1600, 0.003);
      return;

    case "triangle":
      triggerSoftTone(ctx, dest, now, "triangle", (isEnter ? 290 : 410) * jit, 220, 0.038, vol * 0.32, 1500, 0.003);
      return;

    case "square":
      triggerSoftTone(ctx, dest, now, "square", (isEnter ? 230 : 330) * jit, 175, 0.032, vol * 0.14, 950, 0.003);
      return;

    case "sawtooth":
    default:
      triggerSoftTone(ctx, dest, now, "sawtooth", (isEnter ? 240 : 340) * jit, 165, 0.034, vol * 0.15, 1050, 0.003);
      return;
  }
}

export function previewKeySound(pack: SoundPack, volume = 0.4): void {
  if (pack === "off") return;
  playKeySound(pack, "ok", volume);
  if (typeof window !== "undefined") {
    window.setTimeout(() => playKeySound(pack, "space", volume * 0.92), 115);
  }
}

export function playTimeWarningTick(volume = 0.4, isFinal = false): void {
  if (volume <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;

  const cached = bufferCache.get("timeWarning");
  if (cached && cached.length > 0) {
    playDecodedBuffer(ctx, cached[0]!, {
      volume: Math.min(0.85, Math.max(0.05, volume * 0.55)),
      rate: isFinal ? 1.12 : 1.0,
      panSpread: 0,
    });
    return;
  }

  void loadSampleUrls("timeWarning", ["/sounds/timeWarning.wav"]);
  const now = ctx.currentTime;
  const dest = makeOutputNode(ctx, 0);
  const vol = Math.min(0.2, Math.max(0.01, volume * 0.18));
  triggerSoftTone(ctx, dest, now, "sine", isFinal ? 880 : 620, isFinal ? 660 : 520, isFinal ? 0.1 : 0.06, vol, 2200, 0.004);
}

/**
 * Subtle warm harmonic chime played on PB or achievement/rank/streak unlocks.
 */
export function playMilestoneChime(kind: "pb" | "unlock", volume = 0.4): void {
  if (volume <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dest = makeOutputNode(ctx, 0);
  const vol = Math.min(0.14, Math.max(0.01, volume * 0.14));
  const notes = kind === "pb" ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880.0];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.065;
    triggerSoftTone(
      ctx,
      dest,
      start,
      "sine",
      freq,
      freq * 0.998,
      kind === "pb" ? 0.44 : 0.32,
      vol * (idx === notes.length - 1 ? 1.0 : 0.72),
      2600,
      0.012
    );
  });
}
