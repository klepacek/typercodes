import type { SoundPack } from "./types";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

export function playKeySound(pack: SoundPack, kind: "ok" | "err" | "enter", volume = 0.4): void {
  if (pack === "off" || volume <= 0) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);

  const vol = Math.min(0.3, Math.max(0.01, volume * 0.22));

  if (kind === "err") {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.065);
    gain.gain.setValueAtTime(vol * 1.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.075);
    return;
  }

  if (pack === "mechanical") {
    const osc = ctx.createOscillator();
    osc.type = "square";
    const base = kind === "enter" ? 190 : 280 + Math.random() * 55;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.032);
    gain.gain.setValueAtTime(vol * 0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.042);

    // Subtle crisp click burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.015);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = kind === "enter" ? 1800 : 2600;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.8, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    return;
  }

  if (pack === "typewriter") {
    const bufferSize = Math.floor(ctx.sampleRate * 0.025);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = kind === "enter" ? 1100 : 1900;
    gain.gain.setValueAtTime(vol * 1.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    noise.connect(filter);
    filter.connect(gain);
    noise.start(now);
    return;
  }

  // Soft pack
  const osc = ctx.createOscillator();
  osc.type = "sine";
  const base = kind === "enter" ? 210 : 320 + Math.random() * 40;
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.035);
  gain.gain.setValueAtTime(vol * 0.55, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
  osc.connect(gain);
  osc.start(now);
  osc.stop(now + 0.045);
}
