import type { SoundOnErrorMode, SoundPack } from "./types";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playNoiseBurst(
  ctx: AudioContext,
  now: number,
  duration: number,
  filterType: BiquadFilterType,
  filterFreq: number,
  vol: number,
  decayPow = 1.5
) {
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, decayPow);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(vol, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
}

function playOsc(
  ctx: AudioContext,
  now: number,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  duration: number,
  vol: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.004);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.008);
}

export function playKeySound(
  pack: SoundPack,
  kind: "ok" | "err" | "enter",
  volume = 0.4,
  errorSound: SoundOnErrorMode = "off"
): void {
  if (volume <= 0) return;

  if (kind === "err") {
    if (errorSound === "off") return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.32, Math.max(0.01, volume * 0.24));

    if (errorSound === "damage") {
      playOsc(ctx, now, "sawtooth", 160, 72, 0.09, vol * 0.8);
      playNoiseBurst(ctx, now, 0.055, "lowpass", 900, vol * 0.7, 2);
      return;
    }
    if (errorSound === "square") {
      playOsc(ctx, now, "square", 190, 95, 0.065, vol * 0.55);
      return;
    }
    // beep
    playOsc(ctx, now, "sine", 260, 155, 0.075, vol * 0.9);
    return;
  }

  if (pack === "off") return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.min(0.3, Math.max(0.01, volume * 0.22));
  const jitter = (Math.random() - 0.5) * 40;
  const isEnter = kind === "enter";

  switch (pack) {
    case "click":
      playNoiseBurst(ctx, now, 0.012, "highpass", isEnter ? 2400 : 3200, vol * 0.95, 2.2);
      playOsc(ctx, now, "triangle", isEnter ? 420 : 620 + jitter, 140, 0.018, vol * 0.35);
      return;

    case "beep":
      playOsc(ctx, now, "sine", isEnter ? 540 : 690 + jitter, isEnter ? 480 : 660, 0.035, vol * 0.45);
      return;

    case "pop":
      playOsc(ctx, now, "sine", isEnter ? 240 : 360 + jitter, isEnter ? 480 : 620, 0.028, vol * 0.6);
      return;

    case "nk_creams":
      // Deep thocky linear switch
      playOsc(ctx, now, "sine", isEnter ? 135 : 190 + jitter * 0.4, 72, 0.048, vol * 0.95);
      playNoiseBurst(ctx, now, 0.022, "bandpass", isEnter ? 900 : 1250, vol * 0.55, 1.8);
      return;

    case "typewriter":
      playNoiseBurst(ctx, now, 0.026, "highpass", isEnter ? 1050 : 1850, vol * 1.1, 2.0);
      playOsc(ctx, now, "triangle", isEnter ? 280 : 420 + jitter, 110, 0.02, vol * 0.35);
      return;

    case "osu":
      playOsc(ctx, now, "triangle", isEnter ? 340 : 520 + jitter, 140, 0.026, vol * 0.7);
      playNoiseBurst(ctx, now, 0.01, "highpass", 4200, vol * 0.6, 2.5);
      return;

    case "hitmarker":
      playNoiseBurst(ctx, now, 0.016, "bandpass", 3600, vol * 1.0, 2.4);
      playOsc(ctx, now, "square", isEnter ? 1400 : 1950 + jitter, 980, 0.014, vol * 0.25);
      return;

    case "sine":
      playOsc(ctx, now, "sine", isEnter ? 320 : 440 + jitter, 220, 0.04, vol * 0.55);
      return;

    case "sawtooth":
      playOsc(ctx, now, "sawtooth", isEnter ? 260 : 380 + jitter, 140, 0.032, vol * 0.28);
      return;

    case "square":
      playOsc(ctx, now, "square", isEnter ? 240 : 360 + jitter, 160, 0.028, vol * 0.22);
      return;

    case "triangle":
      playOsc(ctx, now, "triangle", isEnter ? 300 : 440 + jitter, 210, 0.034, vol * 0.55);
      return;

    case "cherry_brown":
      // Subtle tactile bump
      playOsc(ctx, now, "triangle", isEnter ? 175 : 230 + jitter * 0.5, 88, 0.036, vol * 0.72);
      playNoiseBurst(ctx, now, 0.018, "bandpass", isEnter ? 1400 : 1900, vol * 0.6, 1.8);
      return;

    case "cherry_blue":
      // Crisp click-jacket snap
      playOsc(ctx, now, "square", isEnter ? 240 : 360 + jitter, 120, 0.026, vol * 0.42);
      playNoiseBurst(ctx, now, 0.014, "highpass", isEnter ? 2800 : 3800, vol * 1.0, 2.3);
      return;

    case "thock": {
      // Deep resonant PBT/gasket-mount thock with damped housing body
      const base = isEnter ? 115 : 158 + jitter * 0.35;
      playOsc(ctx, now, "sine", base, 58, 0.062, vol * 1.1);
      playOsc(ctx, now, "triangle", base * 2.0, 92, 0.036, vol * 0.32);
      playNoiseBurst(ctx, now, 0.026, "lowpass", isEnter ? 680 : 940 + jitter * 2, vol * 0.72, 2.1);
      return;
    }

    case "creamy": {
      // Smooth, rounded marbled switch profile (warm mid body + silky transient)
      const base = isEnter ? 185 : 255 + jitter * 0.45;
      playOsc(ctx, now, "sine", base, 118, 0.045, vol * 0.78);
      playNoiseBurst(ctx, now, 0.024, "bandpass", isEnter ? 1320 : 1780 + jitter * 3, vol * 0.58, 1.9);
      playNoiseBurst(ctx, now + 0.004, 0.014, "lowpass", 2400, vol * 0.34, 2.4);
      return;
    }

    case "tactile": {
      // Two-stage tactile event: crisp mid-travel bump + snappy bottom-out
      const bump = isEnter ? 220 : 300 + jitter * 0.5;
      playNoiseBurst(ctx, now, 0.01, "bandpass", isEnter ? 2100 : 2850, vol * 0.72, 2.5);
      playOsc(ctx, now, "triangle", bump, 155, 0.02, vol * 0.5);
      playOsc(ctx, now + 0.011, "sine", bump * 0.78, 86, 0.038, vol * 0.85);
      playNoiseBurst(ctx, now + 0.011, 0.018, "bandpass", isEnter ? 1200 : 1650, vol * 0.62, 2.0);
      return;
    }

    case "mechanical":
      playOsc(ctx, now, "square", isEnter ? 190 : 280 + jitter, 95, 0.032, vol * 0.55);
      playNoiseBurst(ctx, now, 0.015, "bandpass", isEnter ? 1800 : 2600, vol * 0.75, 1.5);
      return;

    case "soft":
    default:
      playOsc(ctx, now, "sine", isEnter ? 210 : 320 + jitter * 0.6, 140, 0.035, vol * 0.55);
      return;
  }
}

export function previewKeySound(pack: SoundPack, volume = 0.4): void {
  if (pack === "off") return;
  playKeySound(pack, "ok", volume);
}

export function playTimeWarningTick(volume = 0.4, isFinal = false): void {
  if (volume <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const vol = Math.min(0.24, Math.max(0.01, volume * 0.22));
  playOsc(ctx, now, "sine", isFinal ? 880 : 620, isFinal ? 660 : 520, isFinal ? 0.09 : 0.055, vol);
}

/**
 * Subtle warm harmonic chime played on PB or achievement/rank/streak unlocks.
 */
export function playMilestoneChime(kind: "pb" | "unlock", volume = 0.4): void {
  if (volume <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const vol = Math.min(0.16, Math.max(0.01, volume * 0.16));
  const notes = kind === "pb" ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880.0];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol * (idx === notes.length - 1 ? 1.0 : 0.72), start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (kind === "pb" ? 0.42 : 0.3));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + (kind === "pb" ? 0.45 : 0.34));
  });
}
