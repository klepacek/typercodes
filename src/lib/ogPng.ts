// Pure-TypeScript 1200x630 OpenGraph PNG renderer for Cloudflare Workers & Node.
// Zero native or WASM dependencies — uses Web CompressionStream("deflate").
// Features: exact rounded-rect clipping, Bayer 4x4 dithering (zero gradient banding),
// anti-aliased vector stroke typography, exact vector BrandLogo, and layered banners.

import { getGlyphPrimitives, getGlyphScale, getGlyphStep, measureVectorText } from "./ogVectorFont";

const W = 1200;
const H = 630;

// 4x4 Bayer matrix normalized to [-0.5, +0.5] to eliminate dark-on-dark gradient banding
const BAYER_4X4 = [
  [0 / 16 - 0.5, 8 / 16 - 0.5, 2 / 16 - 0.5, 10 / 16 - 0.5],
  [12 / 16 - 0.5, 4 / 16 - 0.5, 14 / 16 - 0.5, 6 / 16 - 0.5],
  [3 / 16 - 0.5, 11 / 16 - 0.5, 1 / 16 - 0.5, 9 / 16 - 0.5],
  [15 / 16 - 0.5, 7 / 16 - 0.5, 13 / 16 - 0.5, 5 / 16 - 0.5],
];

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface ClipRect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

function parseHex(hex: string, fallback: Rgba): Rgba {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!m) return fallback;
  const n = parseInt(m[1]!, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 255 };
}

function withAlpha(c: Rgba, alpha01: number): Rgba {
  return {
    r: c.r,
    g: c.g,
    b: c.b,
    a: Math.round(Math.max(0, Math.min(1, alpha01)) * 255),
  };
}

function rgbColor(hex: string): Rgba {
  return parseHex(hex, { r: 226, g: 183, b: 20, a: 255 });
}

function roundedRectSdf(px: number, py: number, x: number, y: number, w: number, h: number, r: number): number {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  const qx = Math.abs(px - (x + w / 2)) - (w / 2 - rad);
  const qy = Math.abs(py - (y + h / 2)) - (h / 2 - rad);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
}

class Canvas {
  readonly data = new Uint8Array(W * H * 4);
  private clip: ClipRect | null = null;

  setClipRoundedRect(x: number, y: number, w: number, h: number, r: number) {
    this.clip = { x, y, w, h, r };
  }

  clearClip() {
    this.clip = null;
  }

  blendAlpha(ix: number, iy: number, r: number, g: number, b: number, sa: number) {
    if (ix < 0 || ix >= W || iy < 0 || iy >= H || sa <= 0.001) return;
    let eff = sa;
    if (this.clip) {
      const sdf = roundedRectSdf(
        ix + 0.5,
        iy + 0.5,
        this.clip.x,
        this.clip.y,
        this.clip.w,
        this.clip.h,
        this.clip.r
      );
      if (sdf >= 0.5) return;
      if (sdf > -0.5) eff *= 0.5 - sdf;
      if (eff <= 0.001) return;
    }
    const idx = (iy * W + ix) * 4;
    if (eff >= 0.999) {
      this.data[idx] = r;
      this.data[idx + 1] = g;
      this.data[idx + 2] = b;
      this.data[idx + 3] = 255;
      return;
    }
    const inv = 1 - eff;
    this.data[idx] = Math.round(r * eff + this.data[idx]! * inv);
    this.data[idx + 1] = Math.round(g * eff + this.data[idx + 1]! * inv);
    this.data[idx + 2] = Math.round(b * eff + this.data[idx + 2]! * inv);
    this.data[idx + 3] = 255;
  }

  blend(x: number, y: number, c: Rgba) {
    this.blendAlpha(Math.round(x), Math.round(y), c.r, c.g, c.b, c.a / 255);
  }

  fill(c: Rgba) {
    for (let i = 0; i < W * H * 4; i += 4) {
      this.data[i] = c.r;
      this.data[i + 1] = c.g;
      this.data[i + 2] = c.b;
      this.data[i + 3] = 255;
    }
  }

  fillRect(x: number, y: number, w: number, h: number, c: Rgba) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    const sa = c.a / 255;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.blendAlpha(px, py, c.r, c.g, c.b, sa);
      }
    }
  }

  fillRoundedRect(x: number, y: number, w: number, h: number, r: number, c: Rgba) {
    const x0 = Math.max(0, Math.floor(x - 1));
    const y0 = Math.max(0, Math.floor(y - 1));
    const x1 = Math.min(W, Math.ceil(x + w + 1));
    const y1 = Math.min(H, Math.ceil(y + h + 1));
    const sa = c.a / 255;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const sdf = roundedRectSdf(px + 0.5, py + 0.5, x, y, w, h, r);
        if (sdf <= -0.5) {
          this.blendAlpha(px, py, c.r, c.g, c.b, sa);
        } else if (sdf < 0.5) {
          this.blendAlpha(px, py, c.r, c.g, c.b, sa * (0.5 - sdf));
        }
      }
    }
  }

  strokeRoundedRect(x: number, y: number, w: number, h: number, r: number, thickness: number, c: Rgba) {
    const half = thickness / 2;
    const x0 = Math.max(0, Math.floor(x - half - 1));
    const y0 = Math.max(0, Math.floor(y - half - 1));
    const x1 = Math.min(W, Math.ceil(x + w + half + 1));
    const y1 = Math.min(H, Math.ceil(y + h + half + 1));
    const sa = c.a / 255;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const sdf = roundedRectSdf(px + 0.5, py + 0.5, x, y, w, h, r);
        const d = Math.abs(sdf) - half;
        if (d <= -0.5) {
          this.blendAlpha(px, py, c.r, c.g, c.b, sa);
        } else if (d < 0.5) {
          this.blendAlpha(px, py, c.r, c.g, c.b, sa * (0.5 - d));
        }
      }
    }
  }

  drawCircle(cx: number, cy: number, r: number, c: Rgba) {
    const x0 = Math.max(0, Math.floor(cx - r - 1));
    const y0 = Math.max(0, Math.floor(cy - r - 1));
    const x1 = Math.min(W, Math.ceil(cx + r + 1));
    const y1 = Math.min(H, Math.ceil(cy + r + 1));
    const sa = c.a / 255;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) - r;
        if (d <= -0.5) this.blendAlpha(px, py, c.r, c.g, c.b, sa);
        else if (d < 0.5) this.blendAlpha(px, py, c.r, c.g, c.b, sa * (0.5 - d));
      }
    }
  }

  drawSegment(x1: number, y1: number, x2: number, y2: number, thickness: number, c: Rgba) {
    const half = thickness / 2;
    const x0 = Math.max(0, Math.floor(Math.min(x1, x2) - half - 1));
    const y0 = Math.max(0, Math.floor(Math.min(y1, y2) - half - 1));
    const xm = Math.min(W, Math.ceil(Math.max(x1, x2) + half + 1));
    const ym = Math.min(H, Math.ceil(Math.max(y1, y2) + half + 1));
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    const sa = c.a / 255;

    for (let py = y0; py < ym; py++) {
      for (let px = x0; px < xm; px++) {
        const rx = px + 0.5 - x1;
        const ry = py + 0.5 - y1;
        const t = lenSq > 0 ? Math.max(0, Math.min(1, (rx * dx + ry * dy) / lenSq)) : 0;
        const d = Math.hypot(rx - dx * t, ry - dy * t) - half;
        if (d <= -0.5) this.blendAlpha(px, py, c.r, c.g, c.b, sa);
        else if (d < 0.5) this.blendAlpha(px, py, c.r, c.g, c.b, sa * (0.5 - d));
      }
    }
  }

  drawQuadBezier(
    x1: number,
    y1: number,
    cx: number,
    cy: number,
    x2: number,
    y2: number,
    thickness: number,
    c: Rgba,
    steps = 8
  ) {
    let px = x1;
    let py = y1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const nx = mt * mt * x1 + 2 * mt * t * cx + t * t * x2;
      const ny = mt * mt * y1 + 2 * mt * t * cy + t * t * y2;
      this.drawSegment(px, py, nx, ny, thickness, c);
      px = nx;
      py = ny;
    }
  }

  drawEllipseArc(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    startDeg: number,
    endDeg: number,
    thickness: number,
    c: Rgba
  ) {
    const span = Math.abs(endDeg - startDeg);
    const steps = Math.max(8, Math.ceil((span / 360) * 28));
    let px = cx + Math.cos((startDeg * Math.PI) / 180) * rx;
    let py = cy + Math.sin((startDeg * Math.PI) / 180) * ry;
    for (let i = 1; i <= steps; i++) {
      const deg = startDeg + ((endDeg - startDeg) * i) / steps;
      const rad = (deg * Math.PI) / 180;
      const nx = cx + Math.cos(rad) * rx;
      const ny = cy + Math.sin(rad) * ry;
      this.drawSegment(px, py, nx, ny, thickness, c);
      px = nx;
      py = ny;
    }
  }

  drawHorizontalGradient(x: number, y: number, w: number, h: number, stops: Rgba[]) {
    if (stops.length < 2) return;
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      const bRow = BAYER_4X4[py & 3]!;
      for (let px = x0; px < x1; px++) {
        const t = Math.max(0, Math.min(1, (px - x) / Math.max(1, w)));
        const seg = t * (stops.length - 1);
        const i = Math.min(stops.length - 2, Math.floor(seg));
        const f = seg - i;
        const a = stops[i]!;
        const b = stops[i + 1]!;
        const dither = bRow[px & 3]! * 0.9;
        const r = Math.max(0, Math.min(255, Math.round(a.r + (b.r - a.r) * f + dither)));
        const g = Math.max(0, Math.min(255, Math.round(a.g + (b.g - a.g) * f + dither)));
        const bl = Math.max(0, Math.min(255, Math.round(a.b + (b.b - a.b) * f + dither)));
        const sa = (a.a + (b.a - a.a) * f) / 255;
        this.blendAlpha(px, py, r, g, bl, sa);
      }
    }
  }

  drawLinearGradient(
    x: number,
    y: number,
    w: number,
    h: number,
    angleDeg: number,
    stops: Rgba[]
  ) {
    if (stops.length < 2) return;
    const rad = (angleDeg * Math.PI) / 180;
    const vx = Math.cos(rad);
    const vy = Math.sin(rad);
    const corners = [
      vx * 0 + vy * 0,
      vx * w + vy * 0,
      vx * 0 + vy * h,
      vx * w + vy * h,
    ];
    const minP = Math.min(...corners);
    const maxP = Math.max(...corners);
    const span = Math.max(1, maxP - minP);

    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      const bRow = BAYER_4X4[py & 3]!;
      const ly = py - y;
      for (let px = x0; px < x1; px++) {
        const lx = px - x;
        const t = Math.max(0, Math.min(1, (vx * lx + vy * ly - minP) / span));
        const seg = t * (stops.length - 1);
        const i = Math.min(stops.length - 2, Math.floor(seg));
        const f = seg - i;
        const a = stops[i]!;
        const b = stops[i + 1]!;
        const dither = bRow[px & 3]! * 0.9;
        const r = Math.max(0, Math.min(255, Math.round(a.r + (b.r - a.r) * f + dither)));
        const g = Math.max(0, Math.min(255, Math.round(a.g + (b.g - a.g) * f + dither)));
        const bl = Math.max(0, Math.min(255, Math.round(a.b + (b.b - a.b) * f + dither)));
        const sa = Math.max(0, Math.min(1, (a.a + (b.a - a.a) * f) / 255 + bRow[px & 3]! * 0.008));
        this.blendAlpha(px, py, r, g, bl, sa);
      }
    }
  }

  drawRadialGlow(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    c: Rgba,
    peakAlpha: number,
    clipBounds?: { x: number; y: number; w: number; h: number }
  ) {
    const x0 = Math.max(clipBounds ? Math.floor(clipBounds.x) : 0, Math.floor(cx - rx));
    const y0 = Math.max(clipBounds ? Math.floor(clipBounds.y) : 0, Math.floor(cy - ry));
    const x1 = Math.min(clipBounds ? Math.ceil(clipBounds.x + clipBounds.w) : W, Math.ceil(cx + rx));
    const y1 = Math.min(clipBounds ? Math.ceil(clipBounds.y + clipBounds.h) : H, Math.ceil(cy + ry));

    for (let py = y0; py < y1; py++) {
      const bRow = BAYER_4X4[py & 3]!;
      const ny = (py + 0.5 - cy) / ry;
      const ny2 = ny * ny;
      for (let px = x0; px < x1; px++) {
        const nx = (px + 0.5 - cx) / rx;
        const dist = Math.sqrt(nx * nx + ny2);
        if (dist >= 1) continue;
        // Smooth cubic falloff + Bayer ordered dithering to eliminate banding
        const t = 1 - dist;
        const falloff = t * t * (3 - 2 * t);
        const sa = Math.max(0, Math.min(1, peakAlpha * falloff + bRow[px & 3]! * 0.01));
        if (sa > 0.002) {
          this.blendAlpha(px, py, c.r, c.g, c.b, sa);
        }
      }
    }
  }

  drawRoundedGradientPill(x: number, y: number, w: number, h: number, r: number, stops: Rgba[]) {
    const prevClip = this.clip;
    this.setClipRoundedRect(x, y, w, h, r);
    this.drawHorizontalGradient(x, y, w, h, stops);
    this.clip = prevClip;
  }

  drawVectorText(
    text: string,
    x: number,
    y: number,
    fontSize: number,
    c: Rgba,
    opts?: { weight?: number; tracking?: number }
  ) {
    if (!text) return;
    const tracking = opts?.tracking ?? 0.04;
    const weight = opts?.weight ?? 0.115;
    const scale = getGlyphScale(fontSize);
    const step = getGlyphStep(fontSize, tracking);
    const stroke = Math.max(1.2, fontSize * weight);

    let cursorX = x;
    for (let i = 0; i < text.length; i++) {
      const prims = getGlyphPrimitives(text[i]!);
      for (let j = 0; j < prims.length; j++) {
        const p = prims[j]!;
        if (p.k === "L") {
          this.drawSegment(
            cursorX + p.x1 * scale,
            y + p.y1 * scale,
            cursorX + p.x2 * scale,
            y + p.y2 * scale,
            stroke,
            c
          );
        } else if (p.k === "Q") {
          this.drawQuadBezier(
            cursorX + p.x1 * scale,
            y + p.y1 * scale,
            cursorX + p.cx * scale,
            y + p.cy * scale,
            cursorX + p.x2 * scale,
            y + p.y2 * scale,
            stroke,
            c,
            7
          );
        } else if (p.k === "C") {
          this.drawCircle(
            cursorX + p.cx * scale,
            y + p.cy * scale,
            Math.max(stroke * 0.56, p.r * scale),
            c
          );
        } else if (p.k === "A") {
          this.drawEllipseArc(
            cursorX + p.cx * scale,
            y + p.cy * scale,
            p.rx * scale,
            p.ry * scale,
            p.s,
            p.e,
            stroke,
            c
          );
        }
      }
      cursorX += step;
    }
  }

  /**
   * Draws the exact optically centered vector {t.c} keyboard logo matching BrandLogo.tsx
   * (64x42 viewBox scaled by `scale`).
   */
  drawBrandMark(x: number, y: number, scale: number, accent: Rgba) {
    const px = (vx: number) => x + vx * scale;
    const py = (vy: number) => y + vy * scale;

    // Outer rounded keyboard frame
    this.strokeRoundedRect(px(2.5), py(2.5), 59 * scale, 37 * scale, 10 * scale, 3.6 * scale, accent);

    // {
    const braceW = 3.1 * scale;
    this.drawSegment(px(15.8), py(9.2), px(14.5), py(9.2), braceW, accent);
    this.drawQuadBezier(px(14.5), py(9.2), px(12.2), py(9.2), px(12.2), py(11.6), braceW, accent, 6);
    this.drawSegment(px(12.2), py(11.6), px(12.2), py(15.4), braceW, accent);
    this.drawQuadBezier(px(12.2), py(15.4), px(12.2), py(17.5), px(10.2), py(17.8), braceW, accent, 6);
    this.drawQuadBezier(px(10.2), py(17.8), px(12.2), py(18.1), px(12.2), py(20.2), braceW, accent, 6);
    this.drawSegment(px(12.2), py(20.2), px(12.2), py(24.0), braceW, accent);
    this.drawQuadBezier(px(12.2), py(24.0), px(12.2), py(26.4), px(14.5), py(26.4), braceW, accent, 6);
    this.drawSegment(px(14.5), py(26.4), px(15.8), py(26.4), braceW, accent);

    // t (matches centered BrandLogo.tsx)
    this.drawSegment(px(22.2), py(10.4), px(22.2), py(22.4), 3.3 * scale, accent);
    this.drawQuadBezier(px(22.2), py(22.4), px(22.2), py(25.0), px(24.8), py(25.0), 3.3 * scale, accent, 6);
    this.drawSegment(px(24.8), py(25.0), px(25.8), py(25.0), 3.3 * scale, accent);
    this.drawSegment(px(19.0), py(14.8), px(25.6), py(14.8), 3.1 * scale, accent);

    // . (dead-center between t and c)
    this.drawCircle(px(30.8), py(23.6), 1.9 * scale, accent);

    // c
    this.drawEllipseArc(px(40.1), py(19.7), 5.1 * scale, 5.1 * scale, 41, 319, 3.3 * scale, accent);

    // }
    this.drawSegment(px(48.2), py(9.2), px(49.5), py(9.2), braceW, accent);
    this.drawQuadBezier(px(49.5), py(9.2), px(51.8), py(9.2), px(51.8), py(11.6), braceW, accent, 6);
    this.drawSegment(px(51.8), py(11.6), px(51.8), py(15.4), braceW, accent);
    this.drawQuadBezier(px(51.8), py(15.4), px(51.8), py(17.5), px(53.8), py(17.8), braceW, accent, 6);
    this.drawQuadBezier(px(53.8), py(17.8), px(51.8), py(18.1), px(51.8), py(20.2), braceW, accent, 6);
    this.drawSegment(px(51.8), py(20.2), px(51.8), py(24.0), braceW, accent);
    this.drawQuadBezier(px(51.8), py(24.0), px(51.8), py(26.4), px(49.5), py(26.4), braceW, accent, 6);
    this.drawSegment(px(49.5), py(26.4), px(48.2), py(26.4), braceW, accent);

    // Symmetrical bottom keyboard row (span 10.4..53.6, center 32.0)
    const rowW = 3.0 * scale;
    this.drawSegment(px(10.4), py(32.2), px(14.0), py(32.2), rowW, accent);
    this.drawSegment(px(19.0), py(32.2), px(29.4), py(32.2), rowW, accent);
    this.drawSegment(px(34.6), py(32.2), px(45.0), py(32.2), rowW, accent);
    this.drawCircle(px(51.8), py(32.2), 1.8 * scale, accent);
  }

  /**
   * Renders rich, studio-grade profile banners. Always called inside setClipRoundedRect().
   */
  drawBanner(preset: string, x: number, y: number, w: number, h: number, accent: Rgba) {
    const bounds = { x, y, w, h };

    if (preset === "horizon") {
      // Smooth warm radial glow rising from the bottom-center horizon + subtle altitude lines
      this.fillRect(x, y, w, h, withAlpha(accent, 0.04));
      this.drawRadialGlow(x + w * 0.5, y + h + 18, w * 0.54, h * 1.18, accent, 0.28, bounds);
      this.drawRadialGlow(x + w * 0.18, y + h * 0.15, w * 0.26, h * 0.9, accent, 0.09, bounds);
      // Quiet horizontal scanlines
      for (let ly = y + 24; ly < y + h; ly += 24) {
        this.fillRect(x, ly, w, 1, withAlpha(accent, 0.06));
      }
      // Crisp glowing bottom horizon rim line
      this.drawHorizontalGradient(x, y + h - 2, w, 2, [
        withAlpha(accent, 0.04),
        withAlpha(accent, 0.55),
        withAlpha(accent, 0.04),
      ]);
    } else if (preset === "accent") {
      // Smooth 115-degree studio sweep + soft upper-right highlight
      this.drawLinearGradient(x, y, w, h, 115, [
        withAlpha(accent, 0.25),
        withAlpha(accent, 0.09),
        withAlpha(accent, 0.01),
      ]);
      this.drawRadialGlow(x + w * 0.85, y + h * 0.2, w * 0.35, h * 1.1, accent, 0.1, bounds);
      this.drawHorizontalGradient(x, y + h - 2, w, 2, [
        withAlpha(accent, 0.45),
        withAlpha(accent, 0.12),
        withAlpha(accent, 0.0),
      ]);
    } else if (preset === "dots") {
      // Spotlight-masked precision dot matrix over soft tinted base
      this.fillRect(x, y, w, h, withAlpha(accent, 0.04));
      this.drawRadialGlow(x + w * 0.72, y + h * 0.5, w * 0.45, h * 1.1, accent, 0.14, bounds);
      const spacing = 18;
      for (let py = y + 12; py < y + h - 6; py += spacing) {
        for (let px = x + 12; px < x + w - 6; px += spacing) {
          const dRight = Math.hypot((px - (x + w * 0.74)) / (w * 0.48), (py - (y + h * 0.5)) / (h * 1.05));
          const mask = Math.max(0.18, Math.min(1, 1.1 - dRight * 0.85));
          this.drawCircle(px, py, 1.65, withAlpha(accent, 0.34 * mask));
        }
      }
      this.fillRect(x, y + h - 1, w, 1, withAlpha(accent, 0.22));
    } else if (preset === "grid") {
      // Dual-scale blueprint grid with crisp intersection crosshairs and vignette fade
      this.fillRect(x, y, w, h, withAlpha(accent, 0.035));
      this.drawRadialGlow(x + w * 0.55, y + h * 0.5, w * 0.48, h * 1.15, accent, 0.12, bounds);
      const minor = 24;
      const major = 72;
      for (let gx = x; gx <= x + w; gx += minor) {
        const isMajor = (gx - x) % major === 0;
        this.fillRect(gx, y, 1, h, withAlpha(accent, isMajor ? 0.16 : 0.065));
      }
      for (let gy = y; gy <= y + h; gy += minor) {
        const isMajor = (gy - y) % major === 0;
        this.fillRect(x, gy, w, 1, withAlpha(accent, isMajor ? 0.16 : 0.065));
      }
      // Subtle + ticks at major intersections
      for (let gy = y + major; gy < y + h; gy += major) {
        for (let gx = x + major; gx < x + w; gx += major) {
          this.fillRect(gx - 4, gy, 9, 1, withAlpha(accent, 0.34));
          this.fillRect(gx, gy - 4, 1, 9, withAlpha(accent, 0.34));
        }
      }
      this.fillRect(x, y + h - 1, w, 1, withAlpha(accent, 0.25));
    } else if (preset === "code") {
      // Dark developer banner with soft diagonal sheen + dimmed right-aligned code lines
      this.drawLinearGradient(x, y, w, h, 125, [
        withAlpha(accent, 0.12),
        withAlpha(accent, 0.03),
        withAlpha(accent, 0.06),
      ]);
      // Subtle dimmed syntax lines placed cleanly in the open middle band (left of right pill)
      const lines = [
        { text: "const pace = measure(stream);", col: withAlpha(accent, 0.2), yOff: 26 },
        { text: "type Score = Result<Wpm, Acc>;", col: withAlpha(rgbColor("#8be9fd"), 0.14), yOff: 56 },
        { text: "fn streak() -> Days { ok() }", col: withAlpha(rgbColor("#56f09f"), 0.14), yOff: 86 },
        { text: "// minimal coding benchmark", col: withAlpha(rgbColor("#a1a3a8"), 0.12), yOff: 116 },
      ];
      lines.forEach((line) => {
        const lw = measureVectorText(line.text, 13, 0.03);
        const lx = x + w - 280 - lw;
        if (lx > x + 380) {
          this.drawVectorText(line.text, lx, y + line.yOff, 13, line.col, { weight: 0.1, tracking: 0.03 });
        }
      });
      this.drawHorizontalGradient(x, y + h - 2, w, 2, [
        withAlpha(accent, 0.28),
        withAlpha(accent, 0.08),
        withAlpha(accent, 0.28),
      ]);
    } else {
      // Default ("none"): refined subtle ambient glow so even clean profiles feel crafted
      this.drawRadialGlow(x + 150, y + h * 0.5, 420, 180, accent, 0.11, bounds);
    }
  }
}

function sanitizeAscii(input: string, maxLen: number): string {
  const cleaned = (input || "").replace(/[^\x20-\x7e]/g, "").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxLen - 3))}...`;
}

// CRC-32 table for PNG chunks
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeU32(out: Uint8Array, offset: number, val: number) {
  out[offset] = (val >>> 24) & 0xff;
  out[offset + 1] = (val >>> 16) & 0xff;
  out[offset + 2] = (val >>> 8) & 0xff;
  out[offset + 3] = val & 0xff;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  writeU32(out, 0, data.length);
  out[4] = type.charCodeAt(0);
  out[5] = type.charCodeAt(1);
  out[6] = type.charCodeAt(2);
  out[7] = type.charCodeAt(3);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  writeU32(out, 8 + data.length, crc);
  return out;
}

async function zlibDeflate(raw: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream("deflate");
  const writer = cs.writable.getWriter();
  const readPromise = new Response(cs.readable).arrayBuffer();
  await writer.write(new Uint8Array(raw));
  await writer.close();
  return new Uint8Array(await readPromise);
}

async function encodePng(canvas: Canvas): Promise<Uint8Array> {
  const stride = W * 4;
  const raw = new Uint8Array(H * (1 + stride));
  for (let y = 0; y < H; y++) {
    const dst = y * (1 + stride);
    raw[dst] = 0;
    raw.set(canvas.data.subarray(y * stride, (y + 1) * stride), dst + 1);
  }
  const compressed = await zlibDeflate(raw);

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrData = new Uint8Array(13);
  writeU32(ihdrData, 0, W);
  writeU32(ihdrData, 4, H);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const ihdr = pngChunk("IHDR", ihdrData);
  const idat = pngChunk("IDAT", compressed);
  const iend = pngChunk("IEND", new Uint8Array(0));

  const out = new Uint8Array(signature.length + ihdr.length + idat.length + iend.length);
  let p = 0;
  out.set(signature, p);
  p += signature.length;
  out.set(ihdr, p);
  p += ihdr.length;
  out.set(idat, p);
  p += idat.length;
  out.set(iend, p);
  return out;
}

const OUTER_BG = rgbColor("#222427");
const CARD_BG = rgbColor("#2c2e31");
const TILE_BG = rgbColor("#232528");
const TEXT = rgbColor("#e5e4dc");
const SUB = rgbColor("#8b8d92");
const MUTED = rgbColor("#67696e");
const BORDER = rgbColor("#3d3f43");
const DARK_TEXT = rgbColor("#16171a");

const RGB_STOPS = [
  rgbColor("#ff5f6d"),
  rgbColor("#ffc371"),
  rgbColor("#56f09f"),
  rgbColor("#4facfe"),
  rgbColor("#c471ed"),
];

const CARD_X = 52;
const CARD_Y = 52;
const CARD_W = W - CARD_X * 2; // 1096
const CARD_H = H - CARD_Y * 2; // 526
const CARD_R = 24;

function drawBadgePill(
  c: Canvas,
  label: string,
  rightX: number,
  centerY: number,
  opts: {
    fontSize?: number;
    height?: number;
    padX?: number;
    radius?: number;
    fill?: Rgba;
    stroke?: Rgba;
    gradient?: Rgba[];
    textColor: Rgba;
  }
): number {
  const fontSize = opts.fontSize ?? 16;
  const height = opts.height ?? 38;
  const padX = opts.padX ?? 18;
  const radius = opts.radius ?? 10;
  const textW = measureVectorText(label, fontSize, 0.05);
  const pw = Math.round(textW + padX * 2);
  const px = Math.round(rightX - pw);
  const py = Math.round(centerY - height / 2);

  if (opts.gradient) {
    c.drawRoundedGradientPill(px, py, pw, height, radius, opts.gradient);
  } else if (opts.fill) {
    c.fillRoundedRect(px, py, pw, height, radius, opts.fill);
  }
  if (opts.stroke) {
    c.strokeRoundedRect(px, py, pw, height, radius, 1.5, opts.stroke);
  }

  // Exact cap-height vertical centering (cap runs 0.8..13.4 in 0..14 glyph box)
  const capOffsetY = fontSize * (0.5 + 0.01);
  const tx = px + (pw - textW) / 2;
  const ty = py + height / 2 - capOffsetY;
  c.drawVectorText(label, tx, ty, fontSize, opts.textColor, { weight: 0.135, tracking: 0.05 });
  return px;
}

export async function renderProfileOgPng(opts: {
  username: string;
  rankLabel: string;
  isChampion: boolean;
  bestWpm: number;
  avgAcc: number;
  tests: number;
  streak: number;
  accentHex?: string;
  bannerPreset?: string;
  subtitle?: string;
}): Promise<Uint8Array> {
  const accent = parseHex(opts.accentHex || "", rgbColor("#e2b714"));
  const c = new Canvas();

  // Outer backdrop with gentle ambient glow
  c.fill(OUTER_BG);
  c.drawRadialGlow(W * 0.25, 40, 480, 280, accent, 0.06);

  // Main card with rounded-rect clipping for banner
  c.fillRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, CARD_BG);
  c.setClipRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);

  const bannerH = 148;
  const bannerPreset = opts.bannerPreset && opts.bannerPreset !== "none" ? opts.bannerPreset : "none";
  c.drawBanner(bannerPreset, CARD_X, CARD_Y, CARD_W, bannerH, accent);
  c.fillRect(CARD_X, CARD_Y + bannerH, CARD_W, 1, BORDER);

  c.clearClip();
  c.strokeRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, 1.5, BORDER);

  // Centered brand mark + wordmark inside banner
  const padX = 52;
  const headerCenterY = CARD_Y + bannerH / 2;
  const logoScale = 1.12;
  const logoH = 42 * logoScale;
  const logoW = 64 * logoScale;
  c.drawBrandMark(CARD_X + padX, headerCenterY - logoH / 2, logoScale, accent);
  c.drawVectorText("typer.codes", CARD_X + padX + logoW + 20, headerCenterY - 15.5, 30, TEXT, {
    weight: 0.125,
    tracking: 0.03,
  });

  // Right-aligned rank badge inside banner
  const rankText = sanitizeAscii(opts.isChampion ? `#1 ${opts.rankLabel}` : opts.rankLabel, 18);
  drawBadgePill(c, rankText, CARD_X + CARD_W - padX, headerCenterY, {
    fontSize: 17,
    height: 40,
    padX: 20,
    radius: 10,
    gradient: opts.isChampion ? RGB_STOPS : undefined,
    fill: opts.isChampion ? undefined : accent,
    textColor: DARK_TEXT,
  });

  // Username & bio
  const safeUser = sanitizeAscii(opts.username, 22);
  c.drawVectorText(safeUser, CARD_X + padX, CARD_Y + bannerH + 40, 52, TEXT, {
    weight: 0.118,
    tracking: 0.03,
  });

  const sub = sanitizeAscii(opts.subtitle || "coding typing profile on typer.codes", 58);
  c.drawVectorText(sub, CARD_X + padX, CARD_Y + bannerH + 114, 19, SUB, {
    weight: 0.1,
    tracking: 0.025,
  });

  // 4 equal stat cards
  const stats = [
    { label: "BEST WPM", val: String(Math.round(opts.bestWpm)), col: accent },
    { label: "AVG ACC", val: `${opts.avgAcc.toFixed(1)}%`, col: TEXT },
    { label: "TESTS", val: String(opts.tests), col: TEXT },
    { label: "STREAK", val: `${opts.streak}d`, col: opts.streak > 0 ? accent : TEXT },
  ];
  const tileGap = 18;
  const innerW = CARD_W - padX * 2;
  const tileW = Math.floor((innerW - tileGap * (stats.length - 1)) / stats.length);
  const tileY = CARD_Y + bannerH + 168;
  const tileH = 128;

  stats.forEach((item, i) => {
    const tx = CARD_X + padX + i * (tileW + tileGap);
    c.fillRoundedRect(tx, tileY, tileW, tileH, 14, TILE_BG);
    c.strokeRoundedRect(tx, tileY, tileW, tileH, 14, 1, BORDER);
    c.drawVectorText(item.label, tx + 24, tileY + 26, 13, MUTED, {
      weight: 0.12,
      tracking: 0.08,
    });
    c.drawVectorText(item.val, tx + 24, tileY + 58, 42, item.col, {
      weight: 0.13,
      tracking: 0.02,
    });
  });

  // Footer
  const footerY = CARD_Y + CARD_H - 42;
  c.drawVectorText(`typer.codes/u/${sanitizeAscii(opts.username, 28)}`, CARD_X + padX, footerY, 14, MUTED, {
    weight: 0.1,
    tracking: 0.03,
  });
  const rightTag = "developer typing benchmark";
  const rightW = measureVectorText(rightTag, 14, 0.03);
  c.drawVectorText(rightTag, CARD_X + CARD_W - padX - rightW, footerY, 14, MUTED, {
    weight: 0.1,
    tracking: 0.03,
  });

  return encodePng(c);
}

export async function renderResultOgPng(opts: {
  username: string;
  languageName: string;
  modeLabel: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  isPb?: boolean;
  isDaily?: boolean;
  hasReplay?: boolean;
  accentHex?: string;
}): Promise<Uint8Array> {
  const accent = parseHex(opts.accentHex || "", rgbColor("#e2b714"));
  const c = new Canvas();

  c.fill(OUTER_BG);
  c.drawRadialGlow(W * 0.2, 50, 500, 260, accent, 0.06);

  c.fillRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, CARD_BG);
  c.setClipRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);

  const bannerH = 112;
  c.drawBanner("accent", CARD_X, CARD_Y, CARD_W, bannerH, accent);
  c.drawHorizontalGradient(CARD_X, CARD_Y, CARD_W, 4, [
    withAlpha(accent, 0.95),
    withAlpha(accent, 0.4),
    withAlpha(accent, 0.08),
  ]);
  c.fillRect(CARD_X, CARD_Y + bannerH, CARD_W, 1, BORDER);

  c.clearClip();
  c.strokeRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, 1.5, BORDER);

  const padX = 52;
  const headerCenterY = CARD_Y + bannerH / 2;
  const logoScale = 1.04;
  const logoW = 64 * logoScale;
  const logoH = 42 * logoScale;
  c.drawBrandMark(CARD_X + padX, headerCenterY - logoH / 2, logoScale, accent);
  c.drawVectorText("typer.codes", CARD_X + padX + logoW + 18, headerCenterY - 14.5, 28, TEXT, {
    weight: 0.125,
    tracking: 0.03,
  });

  // Right-aligned badges
  const badges: string[] = [];
  if (opts.isPb) badges.push("NEW PB");
  if (opts.isDaily) badges.push("DAILY");
  if (opts.hasReplay) badges.push("REPLAY");
  if (badges.length > 0) {
    let bx = CARD_X + CARD_W - padX;
    for (let i = badges.length - 1; i >= 0; i--) {
      const label = badges[i]!;
      const isPrimary = label === "NEW PB" || label === "DAILY";
      const leftEdge = drawBadgePill(c, label, bx, headerCenterY, {
        fontSize: 13,
        height: 34,
        padX: 16,
        radius: 9,
        fill: isPrimary ? accent : TILE_BG,
        stroke: isPrimary ? undefined : BORDER,
        textColor: isPrimary ? DARK_TEXT : TEXT,
      });
      bx = leftEdge - 10;
    }
  }

  // Mode meta
  const meta = sanitizeAscii(`${opts.languageName}  /  ${opts.modeLabel}`, 48);
  c.drawVectorText(meta, CARD_X + padX, CARD_Y + bannerH + 34, 18, SUB, {
    weight: 0.1,
    tracking: 0.03,
  });

  // Hero WPM & Accuracy
  const heroY = CARD_Y + bannerH + 86;
  c.drawVectorText("WPM", CARD_X + padX, heroY, 15, MUTED, { weight: 0.12, tracking: 0.08 });
  c.drawVectorText(String(Math.round(opts.wpm)), CARD_X + padX, heroY + 34, 96, accent, {
    weight: 0.125,
    tracking: 0.02,
  });

  const accX = CARD_X + Math.round(CARD_W * 0.5);
  const accVal = Math.max(0, Math.min(100, Number(opts.accuracy) || 0));
  c.drawVectorText("ACCURACY", accX, heroY, 15, MUTED, { weight: 0.12, tracking: 0.08 });
  c.drawVectorText(`${Math.round(accVal)}%`, accX, heroY + 34, 96, TEXT, {
    weight: 0.125,
    tracking: 0.02,
  });

  // Smooth accuracy bar
  const barX = CARD_X + padX;
  const barY = heroY + 154;
  const barW = CARD_W - padX * 2;
  const barH = 10;
  c.fillRoundedRect(barX, barY, barW, barH, 5, TILE_BG);
  const fillW = Math.max(10, Math.round((accVal / 100) * barW));
  c.fillRoundedRect(barX, barY, fillW, barH, 5, accent);

  // Bottom 4 stat tiles
  const metrics = [
    { label: "RAW", val: String(Math.round(opts.rawWpm)), col: TEXT },
    { label: "CONSISTENCY", val: `${Math.round(opts.consistency)}%`, col: TEXT },
    { label: "TIME", val: `${opts.durationSec.toFixed(1)}s`, col: TEXT },
    { label: "PLAYER", val: sanitizeAscii(opts.username, 14), col: accent },
  ];
  const tileGap = 16;
  const tileW = Math.floor((barW - tileGap * (metrics.length - 1)) / metrics.length);
  const tileY = barY + 36;
  const tileH = 88;
  metrics.forEach((m, i) => {
    const tx = barX + i * (tileW + tileGap);
    c.fillRoundedRect(tx, tileY, tileW, tileH, 12, TILE_BG);
    c.strokeRoundedRect(tx, tileY, tileW, tileH, 12, 1, BORDER);
    c.drawVectorText(m.label, tx + 20, tileY + 20, 12, MUTED, { weight: 0.12, tracking: 0.08 });
    c.drawVectorText(m.val, tx + 20, tileY + 46, 26, m.col, { weight: 0.125, tracking: 0.02 });
  });

  // Quiet footer
  const footerY = CARD_Y + CARD_H - 36;
  c.drawVectorText("typer.codes", CARD_X + padX, footerY, 13, MUTED, { weight: 0.11, tracking: 0.03 });
  const rText = "beat this run";
  c.drawVectorText(
    rText,
    CARD_X + CARD_W - padX - measureVectorText(rText, 13, 0.03),
    footerY,
    13,
    MUTED,
    { weight: 0.1, tracking: 0.03 }
  );

  return encodePng(c);
}

export async function renderChallengeOgPng(opts: {
  creatorName: string;
  languageName: string;
  targetWpm: number;
  accuracy: number;
  durationSec: number;
  modeLabel: string;
}): Promise<Uint8Array> {
  const accent = rgbColor("#e2b714");
  const c = new Canvas();

  c.fill(OUTER_BG);
  c.drawRadialGlow(W * 0.5, 40, 560, 260, accent, 0.07);

  c.fillRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, CARD_BG);
  c.setClipRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);

  const bannerH = 112;
  c.drawBanner("horizon", CARD_X, CARD_Y, CARD_W, bannerH, accent);
  c.drawHorizontalGradient(CARD_X, CARD_Y, CARD_W, 5, RGB_STOPS);
  c.fillRect(CARD_X, CARD_Y + bannerH, CARD_W, 1, BORDER);

  c.clearClip();
  c.strokeRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, 1.5, BORDER);

  const padX = 52;
  const headerCenterY = CARD_Y + bannerH / 2;
  const logoScale = 1.04;
  const logoW = 64 * logoScale;
  const logoH = 42 * logoScale;
  c.drawBrandMark(CARD_X + padX, headerCenterY - logoH / 2, logoScale, accent);
  c.drawVectorText("typer.codes", CARD_X + padX + logoW + 18, headerCenterY - 14.5, 28, TEXT, {
    weight: 0.125,
    tracking: 0.03,
  });

  drawBadgePill(c, "1V1 CHALLENGE", CARD_X + CARD_W - padX, headerCenterY, {
    fontSize: 13,
    height: 36,
    padX: 18,
    radius: 9,
    gradient: RGB_STOPS,
    textColor: DARK_TEXT,
  });

  const headline = sanitizeAscii(`${opts.creatorName} challenged you`, 30);
  c.drawVectorText(headline, CARD_X + padX, CARD_Y + bannerH + 40, 38, TEXT, {
    weight: 0.12,
    tracking: 0.025,
  });

  c.drawVectorText(
    sanitizeAscii(`${opts.languageName}  /  ${opts.modeLabel}`, 44),
    CARD_X + padX,
    CARD_Y + bannerH + 96,
    18,
    SUB,
    { weight: 0.1, tracking: 0.03 }
  );

  // Split target hero card + stacked accuracy/time tiles
  const bodyY = CARD_Y + bannerH + 142;
  const bodyH = 190;
  const innerW = CARD_W - padX * 2;
  const leftW = Math.round(innerW * 0.62);
  const rightX = CARD_X + padX + leftW + 20;
  const rightW = innerW - leftW - 20;

  c.fillRoundedRect(CARD_X + padX, bodyY, leftW, bodyH, 16, TILE_BG);
  c.strokeRoundedRect(CARD_X + padX, bodyY, leftW, bodyH, 16, 1, BORDER);
  c.drawVectorText("TARGET TO BEAT", CARD_X + padX + 32, bodyY + 30, 14, MUTED, {
    weight: 0.12,
    tracking: 0.08,
  });
  c.drawVectorText(`${Math.round(opts.targetWpm)} WPM`, CARD_X + padX + 32, bodyY + 72, 72, accent, {
    weight: 0.13,
    tracking: 0.02,
  });

  const miniH = Math.floor((bodyH - 16) / 2);
  c.fillRoundedRect(rightX, bodyY, rightW, miniH, 14, TILE_BG);
  c.strokeRoundedRect(rightX, bodyY, rightW, miniH, 14, 1, BORDER);
  c.drawVectorText("ACCURACY", rightX + 24, bodyY + 18, 12, MUTED, { weight: 0.12, tracking: 0.08 });
  c.drawVectorText(`${opts.accuracy.toFixed(1)}%`, rightX + 24, bodyY + 42, 30, TEXT, {
    weight: 0.125,
    tracking: 0.02,
  });

  c.fillRoundedRect(rightX, bodyY + miniH + 16, rightW, miniH, 14, TILE_BG);
  c.strokeRoundedRect(rightX, bodyY + miniH + 16, rightW, miniH, 14, 1, BORDER);
  c.drawVectorText("TIME", rightX + 24, bodyY + miniH + 16 + 18, 12, MUTED, {
    weight: 0.12,
    tracking: 0.08,
  });
  c.drawVectorText(`${opts.durationSec.toFixed(1)}s`, rightX + 24, bodyY + miniH + 16 + 42, 30, TEXT, {
    weight: 0.125,
    tracking: 0.02,
  });

  // Footer
  const footerY = CARD_Y + CARD_H - 40;
  c.drawVectorText("Type the exact same snippet on typer.codes", CARD_X + padX, footerY, 15, MUTED, {
    weight: 0.1,
    tracking: 0.025,
  });

  return encodePng(c);
}
