import type { SoundOnErrorMode, SoundPack } from "./types";

export type KeySoundKind = "ok" | "space" | "enter" | "backspace" | "err";

let audioCtx: AudioContext | null = null;
let masterBus: AudioNode | null = null;
let pinkNoiseBuf: AudioBuffer | null = null;
let whiteNoiseBuf: AudioBuffer | null = null;
let impulseBuf: AudioBuffer | null = null;
let pentatonicIdx = 0;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();

    // Shared warm mastering chain so fast 180 WPM typing never clips or sounds harsh
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.085;

    const airShelf = audioCtx.createBiquadFilter();
    airShelf.type = "highshelf";
    airShelf.frequency.value = 6200;
    airShelf.gain.value = -3.5;

    airShelf.connect(compressor);
    compressor.connect(audioCtx.destination);
    masterBus = airShelf;

    // Pre-allocate shared noise & micro-impulse buffers once (zero GC per keystroke)
    const sr = audioCtx.sampleRate;
    const len = Math.floor(sr * 0.25);

    // Pink noise (Paul Kellet -3 dB/oct filter) for warm organic wood/plastic acoustics
    pinkNoiseBuf = audioCtx.createBuffer(1, len, sr);
    const pData = pinkNoiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
      b6 = white * 0.115926;
    }

    // White noise for crisp tiny contact transients
    whiteNoiseBuf = audioCtx.createBuffer(1, len, sr);
    const wData = whiteNoiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2 - 1;
    }

    // 4ms shaped impulse for exciting resonant modal filters naturally
    const impLen = Math.max(16, Math.floor(sr * 0.0045));
    impulseBuf = audioCtx.createBuffer(1, impLen, sr);
    const iData = impulseBuf.getChannelData(0);
    for (let i = 0; i < impLen; i++) {
      const t = i / impLen;
      iData[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t) * Math.pow(1 - t, 1.8);
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function makeOutputNode(ctx: AudioContext, spread = 0.14): AudioNode {
  const target = masterBus ?? ctx.destination;
  if (spread <= 0 || typeof ctx.createStereoPanner !== "function") return target;
  const panner = ctx.createStereoPanner();
  panner.pan.value = (Math.random() * 2 - 1) * spread;
  panner.connect(target);
  return panner;
}

function triggerNoiseResonator(
  ctx: AudioContext,
  dest: AudioNode,
  buf: AudioBuffer | null,
  start: number,
  duration: number,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  gainLevel: number,
  lowpassFreq?: number,
  attackSec = 0.0012
) {
  if (!buf || gainLevel <= 0.0005) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const offset = Math.random() * Math.max(0, buf.duration - duration - 0.01);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(40, freq), start);
  filter.Q.setValueAtTime(q, start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gainLevel, start + attackSec);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  src.connect(filter);
  if (lowpassFreq) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(lowpassFreq, start);
    filter.connect(lp);
    lp.connect(env);
  } else {
    filter.connect(env);
  }
  env.connect(dest);
  src.start(start, offset, duration + 0.012);
}

function triggerSoftTone(
  ctx: AudioContext,
  dest: AudioNode,
  start: number,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  duration: number,
  vol: number,
  lowpassFreq?: number,
  attackSec = 0.0025
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(25, freqStart), start);
  if (Math.abs(freqEnd - freqStart) > 0.5) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), start + duration);
  }
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(vol, start + attackSec);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  if (lowpassFreq) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(lowpassFreq, start);
    osc.connect(lp);
    lp.connect(env);
  } else {
    osc.connect(env);
  }
  env.connect(dest);
  osc.start(start);
  osc.stop(start + duration + 0.01);
}

interface SwitchAcousticProfile {
  /** Low desk/case resonance frequency (Hz) */
  bodyFreq: number;
  bodyQ: number;
  bodyGain: number;
  bodyDur: number;
  /** Mid keycap cavity / housing resonance (Hz) */
  midFreq: number;
  midQ: number;
  midGain: number;
  midDur: number;
  /** Crisp top/stem click transient (Hz) */
  clickFreq: number;
  clickQ: number;
  clickGain: number;
  clickDur: number;
  /** Global desk-mat lowpass roll-off (Hz) */
  deskLp: number;
  /** Subtle warm sub thump (Hz, 0 disables) */
  subFreq: number;
  subGain: number;
  /** Optional tactile bump / click-jacket pre-event */
  preClickDelay?: number;
  preClickFreq?: number;
  preClickGain?: number;
  /** Subtle upstroke / top-out echo */
  upDelay?: number;
  upGain?: number;
  upFreq?: number;
}

const SWITCH_PROFILES: Partial<Record<SoundPack, SwitchAcousticProfile>> = {
  thock: {
    bodyFreq: 168, bodyQ: 3.4, bodyGain: 1.9, bodyDur: 0.068,
    midFreq: 360, midQ: 2.6, midGain: 1.15, midDur: 0.044,
    clickFreq: 1150, clickQ: 1.8, clickGain: 0.16, clickDur: 0.012,
    deskLp: 1080, subFreq: 118, subGain: 0.42,
    upDelay: 0.048, upGain: 0.24, upFreq: 260,
  },
  creamy: {
    bodyFreq: 245, bodyQ: 3.0, bodyGain: 1.65, bodyDur: 0.056,
    midFreq: 680, midQ: 3.8, midGain: 1.1, midDur: 0.036,
    clickFreq: 1680, clickQ: 2.4, clickGain: 0.22, clickDur: 0.011,
    deskLp: 2350, subFreq: 165, subGain: 0.26,
    upDelay: 0.044, upGain: 0.28, upFreq: 420,
  },
  nk_creams: {
    bodyFreq: 215, bodyQ: 3.1, bodyGain: 1.55, bodyDur: 0.052,
    midFreq: 860, midQ: 3.2, midGain: 1.05, midDur: 0.032,
    clickFreq: 2150, clickQ: 2.0, clickGain: 0.28, clickDur: 0.01,
    deskLp: 2600, subFreq: 145, subGain: 0.24,
    upDelay: 0.046, upGain: 0.26, upFreq: 520,
  },
  boba_u4t: {
    bodyFreq: 185, bodyQ: 3.8, bodyGain: 1.85, bodyDur: 0.062,
    midFreq: 440, midQ: 3.0, midGain: 1.25, midDur: 0.04,
    clickFreq: 1450, clickQ: 2.2, clickGain: 0.22, clickDur: 0.012,
    deskLp: 1450, subFreq: 132, subGain: 0.36,
    preClickDelay: 0.012, preClickFreq: 980, preClickGain: 0.2,
    upDelay: 0.052, upGain: 0.26, upFreq: 310,
  },
  holy_panda: {
    bodyFreq: 230, bodyQ: 3.3, bodyGain: 1.5, bodyDur: 0.05,
    midFreq: 690, midQ: 3.5, midGain: 1.2, midDur: 0.034,
    clickFreq: 2100, clickQ: 2.6, clickGain: 0.32, clickDur: 0.01,
    deskLp: 2500, subFreq: 155, subGain: 0.24,
    preClickDelay: 0.011, preClickFreq: 1850, preClickGain: 0.34,
    upDelay: 0.048, upGain: 0.24, upFreq: 480,
  },
  tealios: {
    bodyFreq: 295, bodyQ: 2.8, bodyGain: 1.35, bodyDur: 0.044,
    midFreq: 1120, midQ: 3.4, midGain: 1.0, midDur: 0.028,
    clickFreq: 2850, clickQ: 2.2, clickGain: 0.3, clickDur: 0.009,
    deskLp: 3600, subFreq: 175, subGain: 0.16,
    upDelay: 0.044, upGain: 0.26, upFreq: 760,
  },
  akko_lavender: {
    bodyFreq: 265, bodyQ: 3.2, bodyGain: 1.45, bodyDur: 0.048,
    midFreq: 940, midQ: 3.6, midGain: 1.05, midDur: 0.032,
    clickFreq: 2250, clickQ: 2.4, clickGain: 0.25, clickDur: 0.01,
    deskLp: 2800, subFreq: 162, subGain: 0.2,
    preClickDelay: 0.01, preClickFreq: 1600, preClickGain: 0.18,
    upDelay: 0.044, upGain: 0.24, upFreq: 620,
  },
  topre: {
    bodyFreq: 148, bodyQ: 2.6, bodyGain: 1.75, bodyDur: 0.072,
    midFreq: 390, midQ: 2.4, midGain: 1.0, midDur: 0.048,
    clickFreq: 920, clickQ: 1.6, clickGain: 0.12, clickDur: 0.014,
    deskLp: 960, subFreq: 108, subGain: 0.38,
    upDelay: 0.056, upGain: 0.34, upFreq: 235,
  },
  cherry_black: {
    bodyFreq: 192, bodyQ: 3.2, bodyGain: 1.65, bodyDur: 0.054,
    midFreq: 640, midQ: 2.8, midGain: 0.95, midDur: 0.032,
    clickFreq: 1720, clickQ: 2.0, clickGain: 0.22, clickDur: 0.01,
    deskLp: 1900, subFreq: 138, subGain: 0.3,
    upDelay: 0.05, upGain: 0.22, upFreq: 420,
  },
  cherry_brown: {
    bodyFreq: 225, bodyQ: 2.7, bodyGain: 1.35, bodyDur: 0.048,
    midFreq: 760, midQ: 2.6, midGain: 0.9, midDur: 0.03,
    clickFreq: 1850, clickQ: 2.0, clickGain: 0.22, clickDur: 0.011,
    deskLp: 2200, subFreq: 148, subGain: 0.2,
    preClickDelay: 0.01, preClickFreq: 1550, preClickGain: 0.18,
    upDelay: 0.046, upGain: 0.2, upFreq: 470,
  },
  cherry_blue: {
    bodyFreq: 320, bodyQ: 2.8, bodyGain: 1.1, bodyDur: 0.04,
    midFreq: 1380, midQ: 3.2, midGain: 0.95, midDur: 0.024,
    clickFreq: 3750, clickQ: 3.0, clickGain: 0.42, clickDur: 0.008,
    deskLp: 4600, subFreq: 180, subGain: 0.14,
    preClickDelay: 0.008, preClickFreq: 4100, preClickGain: 0.36,
    upDelay: 0.048, upGain: 0.22, upFreq: 1950,
  },
  box_white: {
    bodyFreq: 280, bodyQ: 3.0, bodyGain: 1.2, bodyDur: 0.042,
    midFreq: 1520, midQ: 3.6, midGain: 0.9, midDur: 0.022,
    clickFreq: 4350, clickQ: 3.4, clickGain: 0.44, clickDur: 0.007,
    deskLp: 5200, subFreq: 168, subGain: 0.14,
    preClickDelay: 0.007, preClickFreq: 4700, preClickGain: 0.38,
    upDelay: 0.045, upGain: 0.32, upFreq: 3600,
  },
  tactile: {
    bodyFreq: 205, bodyQ: 3.4, bodyGain: 1.6, bodyDur: 0.052,
    midFreq: 610, midQ: 3.1, midGain: 1.1, midDur: 0.032,
    clickFreq: 1980, clickQ: 2.5, clickGain: 0.28, clickDur: 0.01,
    deskLp: 2150, subFreq: 142, subGain: 0.28,
    preClickDelay: 0.011, preClickFreq: 1700, preClickGain: 0.26,
    upDelay: 0.046, upGain: 0.22, upFreq: 450,
  },
  soft: {
    bodyFreq: 142, bodyQ: 2.4, bodyGain: 1.4, bodyDur: 0.052,
    midFreq: 420, midQ: 2.0, midGain: 0.72, midDur: 0.034,
    clickFreq: 860, clickQ: 1.5, clickGain: 0.09, clickDur: 0.01,
    deskLp: 780, subFreq: 105, subGain: 0.24,
  },
  mechanical: {
    bodyFreq: 250, bodyQ: 3.0, bodyGain: 1.4, bodyDur: 0.044,
    midFreq: 1180, midQ: 3.2, midGain: 1.0, midDur: 0.026,
    clickFreq: 2700, clickQ: 2.4, clickGain: 0.32, clickDur: 0.009,
    deskLp: 3400, subFreq: 160, subGain: 0.18,
    upDelay: 0.046, upGain: 0.22, upFreq: 880,
  },
  typewriter: {
    bodyFreq: 270, bodyQ: 4.0, bodyGain: 1.45, bodyDur: 0.048,
    midFreq: 1650, midQ: 3.8, midGain: 1.25, midDur: 0.028,
    clickFreq: 3400, clickQ: 2.6, clickGain: 0.45, clickDur: 0.01,
    deskLp: 4400, subFreq: 185, subGain: 0.22,
  },
  click: {
    bodyFreq: 310, bodyQ: 2.5, bodyGain: 0.7, bodyDur: 0.022,
    midFreq: 1950, midQ: 3.0, midGain: 0.75, midDur: 0.014,
    clickFreq: 3900, clickQ: 2.4, clickGain: 0.34, clickDur: 0.007,
    deskLp: 4800, subFreq: 0, subGain: 0,
  },
};

function triggerAcousticSwitch(
  ctx: AudioContext,
  now: number,
  profile: SwitchAcousticProfile,
  kind: KeySoundKind,
  vol: number
) {
  const dest = makeOutputNode(ctx, kind === "space" ? 0.06 : 0.16);
  const keyPitch =
    kind === "space" ? 0.77 : kind === "enter" ? 0.85 : kind === "backspace" ? 0.91 : 1.0;
  const keyAmp =
    kind === "space" ? 1.08 : kind === "enter" ? 1.04 : kind === "backspace" ? 0.88 : 1.0;

  // Natural per-key humanization
  const pJit = 1 + (Math.random() - 0.5) * 0.095;
  const aJit = 1 + (Math.random() - 0.5) * 0.14;
  const pitch = keyPitch * pJit;
  const amp = vol * keyAmp * aJit;

  const impactOffset = profile.preClickDelay ? profile.preClickDelay : 0;

  // Optional pre-event tactile bump / click-jacket snap
  if (profile.preClickDelay && profile.preClickFreq && profile.preClickGain) {
    triggerNoiseResonator(
      ctx, dest, impulseBuf,
      now, 0.01, "bandpass",
      profile.preClickFreq * pitch, 2.8, amp * profile.preClickGain,
      profile.deskLp * 1.4
    );
  }

  const t = now + impactOffset;

  // Layer 1: warm pink-noise body / housing modal resonance
  triggerNoiseResonator(
    ctx, dest, pinkNoiseBuf,
    t, profile.bodyDur, "bandpass",
    profile.bodyFreq * pitch, profile.bodyQ, amp * profile.bodyGain,
    profile.deskLp
  );

  // Layer 2: mid keycap cavity resonance (gives POM/PBT/ABS character)
  triggerNoiseResonator(
    ctx, dest, pinkNoiseBuf,
    t, profile.midDur, "bandpass",
    profile.midFreq * pitch, profile.midQ, amp * profile.midGain,
    profile.deskLp * 1.25
  );

  // Layer 3: tiny micro-impulse stem-bottom-out transient
  triggerNoiseResonator(
    ctx, dest, whiteNoiseBuf,
    t, profile.clickDur, "bandpass",
    profile.clickFreq * pitch, profile.clickQ, amp * profile.clickGain * 0.45,
    profile.deskLp * 1.5, 0.0006
  );

  // Layer 4: gentle damped low sub thump for tactile desk weight
  if (profile.subFreq > 0 && profile.subGain > 0) {
    triggerSoftTone(
      ctx, dest, t, "sine",
      profile.subFreq * pitch * 1.12,
      profile.subFreq * pitch * 0.56,
      profile.bodyDur * 0.9,
      amp * profile.subGain,
      Math.min(520, profile.deskLp),
      0.0018
    );
  }

  // Stabilizer tick on space/enter for realistic large-key feel
  if (kind === "space" || kind === "enter") {
    triggerNoiseResonator(
      ctx, dest, impulseBuf,
      t + 0.006, 0.012, "bandpass",
      1280 * pJit, 3.2, amp * 0.14,
      2600
    );
  }

  // Subtle top-out / upstroke ASMR echo
  if (profile.upDelay && profile.upGain && profile.upFreq) {
    const upTime = t + profile.upDelay + (Math.random() - 0.5) * 0.008;
    triggerNoiseResonator(
      ctx, dest, pinkNoiseBuf,
      upTime, 0.026, "bandpass",
      profile.upFreq * pitch * 1.06, 2.6, amp * profile.upGain,
      profile.deskLp * 1.1, 0.0018
    );
  }
}

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

export function playKeySound(
  pack: SoundPack,
  kind: KeySoundKind,
  volume = 0.4,
  errorSound: SoundOnErrorMode = "off"
): void {
  if (volume <= 0) return;

  if (kind === "err") {
    if (errorSound === "off") return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = makeOutputNode(ctx, 0.04);
    const vol = Math.min(0.28, Math.max(0.01, volume * 0.24));

    if (errorSound === "damage") {
      triggerNoiseResonator(ctx, dest, pinkNoiseBuf, now, 0.08, "lowpass", 420, 1.8, vol * 1.8);
      triggerSoftTone(ctx, dest, now, "triangle", 145, 72, 0.09, vol * 0.65, 360);
      return;
    }
    if (errorSound === "missed_punch") {
      triggerSoftTone(ctx, dest, now, "sine", 112, 48, 0.11, vol * 1.05, 240);
      triggerNoiseResonator(ctx, dest, pinkNoiseBuf, now, 0.065, "bandpass", 280, 1.6, vol * 1.1);
      return;
    }
    if (errorSound === "triangle") {
      triggerSoftTone(ctx, dest, now, "triangle", 220, 148, 0.075, vol * 0.55, 680);
      return;
    }
    if (errorSound === "square") {
      triggerSoftTone(ctx, dest, now, "square", 175, 118, 0.065, vol * 0.25, 540);
      return;
    }
    // beep
    triggerSoftTone(ctx, dest, now, "sine", 240, 172, 0.075, vol * 0.58, 720);
    return;
  }

  if (pack === "off") return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.min(0.55, Math.max(0.015, volume * 0.55));
  const isEnter = kind === "enter";

  const profile = SWITCH_PROFILES[pack];
  if (profile) {
    triggerAcousticSwitch(ctx, now, profile, kind, vol);
    // Vintage typewriter carriage-return bell ping on Enter
    if (pack === "typewriter" && isEnter) {
      const dest = makeOutputNode(ctx, 0.05);
      triggerSoftTone(ctx, dest, now + 0.02, "sine", 2180, 2170, 0.38, vol * 0.16, 4800, 0.002);
      triggerSoftTone(ctx, dest, now + 0.02, "sine", 4360, 4340, 0.22, vol * 0.06, 6000, 0.002);
    }
    return;
  }

  const dest = makeOutputNode(ctx, 0.12);
  const jit = 1 + (Math.random() - 0.5) * 0.06;

  switch (pack) {
    case "pop": {
      // Warm organic hollow droplet / woodblock ASMR pop
      const base = (isEnter ? 220 : kind === "space" ? 195 : 290) * jit;
      triggerSoftTone(ctx, dest, now, "sine", base, base * 1.48, 0.036, vol * 0.32, 950, 0.003);
      triggerNoiseResonator(ctx, dest, pinkNoiseBuf, now, 0.02, "bandpass", base * 2.2, 4.0, vol * 0.45, 1600);
      return;
    }

    case "pentatonic": {
      // Gentle felt-piano pentatonic notes
      const baseHz = isEnter
        ? 523.25
        : kind === "space"
        ? 196.0
        : PENTATONIC_HZ[pentatonicIdx++ % PENTATONIC_HZ.length]!;
      triggerSoftTone(ctx, dest, now, "sine", baseHz, baseHz * 0.998, 0.24, vol * 0.24, 1500, 0.005);
      triggerSoftTone(ctx, dest, now, "triangle", baseHz * 2, baseHz * 1.995, 0.12, vol * 0.05, 1200, 0.004);
      triggerNoiseResonator(ctx, dest, pinkNoiseBuf, now, 0.014, "lowpass", 650, 1.5, vol * 0.22);
      return;
    }

    case "osu": {
      const f = (isEnter ? 340 : 490) * jit;
      triggerSoftTone(ctx, dest, now, "triangle", f, 160, 0.028, vol * 0.32, 2200, 0.0018);
      triggerNoiseResonator(ctx, dest, whiteNoiseBuf, now, 0.009, "bandpass", 3600 * jit, 2.2, vol * 0.24);
      return;
    }

    case "hitmarker": {
      triggerNoiseResonator(ctx, dest, whiteNoiseBuf, now, 0.016, "bandpass", 3400 * jit, 2.8, vol * 0.42);
      triggerSoftTone(ctx, dest, now, "triangle", (isEnter ? 1280 : 1780) * jit, 860, 0.016, vol * 0.16, 4200, 0.0012);
      return;
    }

    case "beep":
      triggerSoftTone(ctx, dest, now, "sine", (isEnter ? 520 : 640) * jit, (isEnter ? 470 : 610) * jit, 0.036, vol * 0.22, 1800, 0.003);
      return;

    case "sine":
      triggerSoftTone(ctx, dest, now, "sine", (isEnter ? 310 : 420) * jit, 240, 0.042, vol * 0.26, 1600, 0.003);
      return;

    case "triangle":
      triggerSoftTone(ctx, dest, now, "triangle", (isEnter ? 290 : 410) * jit, 220, 0.038, vol * 0.24, 1500, 0.003);
      return;

    case "square":
      triggerSoftTone(ctx, dest, now, "square", (isEnter ? 230 : 330) * jit, 175, 0.032, vol * 0.1, 950, 0.003);
      return;

    case "sawtooth":
    default:
      triggerSoftTone(ctx, dest, now, "sawtooth", (isEnter ? 240 : 340) * jit, 165, 0.034, vol * 0.11, 1050, 0.003);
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
