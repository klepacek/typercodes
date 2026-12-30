// Pure-TypeScript 1200x630 OpenGraph PNG renderer for Cloudflare Workers & Node.
// Zero native or WASM dependencies — uses Web CompressionStream/DecompressionStream.
// Renders real JetBrains Mono (500 & 700) via pre-baked Signed Distance Field (SDF) atlases,
// exact rounded-rect clipping, Bayer 4x4 ordered dithering, and exact vector BrandLogo.

import {
  ATLAS_BASELINE_RATIO,
  ATLAS_CAP_TOP_RATIO,
  ATLAS_CELL_H,
  ATLAS_CELL_W,
  ATLAS_DRAW_X_RATIO,
  ATLAS_FIRST_CHAR,
  ATLAS_FONT_PX,
  ATLAS_GLYPH_COUNT,
  ATLAS_SPREAD,
  getOgFontAtlases,
  measureOgText,
} from "./ogFontAtlas";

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

interface FontAtlases {
  regular: Uint8Array;
  bold: Uint8Array;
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
  private readonly atlases: FontAtlases;

  constructor(atlases: FontAtlases) {
    this.atlases = atlases;
  }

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
    const corners = [0, vx * w, vy * h, vx * w + vy * h];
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

  /**
   * Renders genuine JetBrains Mono (500 or 700) using bilinear SDF sampling.
   * `y` is the top of the capital letter box (matching normal CSS box alignment).
   */
  drawText(
    text: string,
    x: number,
    y: number,
    fontSize: number,
    c: Rgba,
    opts?: { bold?: boolean; tracking?: number }
  ) {
    if (!text) return;
    const atlas = opts?.bold ? this.atlases.bold : this.atlases.regular;
    const tracking = opts?.tracking ?? 0;
    const scale = fontSize / ATLAS_FONT_PX;
    const advance = measureOgText("A", fontSize, tracking) + tracking * fontSize;
    const baseAlpha = c.a / 255;

    // Subtle optical weight boost at very small sizes (<18px) so thin strokes stay crisp
    const bias = fontSize < 18 ? 0.08 : 0;

    // Position cell so cap-top aligns cleanly at `y` and glyph left edge aligns at `x`
    const cellOffsetX = -ATLAS_DRAW_X_RATIO * fontSize;
    const cellOffsetY = -ATLAS_CAP_TOP_RATIO * fontSize;
    const dstW = ATLAS_CELL_W * scale;
    const dstH = ATLAS_CELL_H * scale;
    const cellStride = ATLAS_CELL_W * ATLAS_CELL_H;

    let cursorX = x;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      const gi = code - ATLAS_FIRST_CHAR;
      if (gi > 0 && gi < ATLAS_GLYPH_COUNT) {
        const gBase = gi * cellStride;
        const drawX = cursorX + cellOffsetX;
        const drawY = y + cellOffsetY;
        const x0 = Math.max(0, Math.floor(drawX));
        const y0 = Math.max(0, Math.floor(drawY));
        const x1 = Math.min(W, Math.ceil(drawX + dstW));
        const y1 = Math.min(H, Math.ceil(drawY + dstH));

        for (let py = y0; py < y1; py++) {
          const gy = (py + 0.5 - drawY) / scale - 0.5;
          if (gy < 0 || gy >= ATLAS_CELL_H - 1) continue;
          const iy0 = Math.floor(gy);
          const fy = gy - iy0;
          const row0 = gBase + iy0 * ATLAS_CELL_W;
          const row1 = row0 + ATLAS_CELL_W;

          for (let px = x0; px < x1; px++) {
            const gx = (px + 0.5 - drawX) / scale - 0.5;
            if (gx < 0 || gx >= ATLAS_CELL_W - 1) continue;
            const ix0 = Math.floor(gx);
            const fx = gx - ix0;

            const s00 = atlas[row0 + ix0]!;
            const s10 = atlas[row0 + ix0 + 1]!;
            const s01 = atlas[row1 + ix0]!;
            const s11 = atlas[row1 + ix0 + 1]!;
            const top = s00 + (s10 - s00) * fx;
            const bot = s01 + (s11 - s01) * fx;
            const sdf = top + (bot - top) * fy;
            if (sdf <= 10) continue;

            const distPx = ((sdf - 128) / 127) * ATLAS_SPREAD * scale;
            const cov = Math.max(0, Math.min(1, distPx + 0.5 + bias));
            if (cov > 0.005) {
              this.blendAlpha(px, py, c.r, c.g, c.b, baseAlpha * cov);
            }
          }
        }
      }
      cursorX += advance;
    }
  }

  /**
   * Draws the exact optically centered vector {t.c} keyboard logo matching BrandLogo.tsx
   * (64x42 viewBox scaled by `scale`).
   */
  drawBrandMark(x: number, y: number, scale: number, accent: Rgba) {
    const px = (vx: number) => x + vx * scale;
    const py = (vy: number) => y + vy * scale;

    this.strokeRoundedRect(px(2.5), py(2.5), 59 * scale, 37 * scale, 10 * scale, 3.6 * scale, accent);

    const braceW = 3.1 * scale;
    this.drawSegment(px(15.8), py(9.2), px(14.5), py(9.2), braceW, accent);
    this.drawQuadBezier(px(14.5), py(9.2), px(12.2), py(9.2), px(12.2), py(11.6), braceW, accent, 6);
    this.drawSegment(px(12.2), py(11.6), px(12.2), py(15.4), braceW, accent);
    this.drawQuadBezier(px(12.2), py(15.4), px(12.2), py(17.5), px(10.2), py(17.8), braceW, accent, 6);
    this.drawQuadBezier(px(10.2), py(17.8), px(12.2), py(18.1), px(12.2), py(20.2), braceW, accent, 6);
    this.drawSegment(px(12.2), py(20.2), px(12.2), py(24.0), braceW, accent);
    this.drawQuadBezier(px(12.2), py(24.0), px(12.2), py(26.4), px(14.5), py(26.4), braceW, accent, 6);
    this.drawSegment(px(14.5), py(26.4), px(15.8), py(26.4), braceW, accent);

    this.drawSegment(px(22.2), py(10.4), px(22.2), py(22.4), 3.3 * scale, accent);
    this.drawQuadBezier(px(22.2), py(22.4), px(22.2), py(25.0), px(24.8), py(25.0), 3.3 * scale, accent, 6);
    this.drawSegment(px(24.8), py(25.0), px(25.8), py(25.0), 3.3 * scale, accent);
    this.drawSegment(px(19.0), py(14.8), px(25.6), py(14.8), 3.1 * scale, accent);

    this.drawCircle(px(30.8), py(23.6), 1.9 * scale, accent);
    this.drawEllipseArc(px(40.1), py(19.7), 5.1 * scale, 5.1 * scale, 41, 319, 3.3 * scale, accent);

    this.drawSegment(px(48.2), py(9.2), px(49.5), py(9.2), braceW, accent);
    this.drawQuadBezier(px(49.5), py(9.2), px(51.8), py(9.2), px(51.8), py(11.6), braceW, accent, 6);
    this.drawSegment(px(51.8), py(11.6), px(51.8), py(15.4), braceW, accent);
    this.drawQuadBezier(px(51.8), py(15.4), px(51.8), py(17.5), px(53.8), py(17.8), braceW, accent, 6);
    this.drawQuadBezier(px(53.8), py(17.8), px(51.8), py(18.1), px(51.8), py(20.2), braceW, accent, 6);
    this.drawSegment(px(51.8), py(20.2), px(51.8), py(24.0), braceW, accent);
    this.drawQuadBezier(px(51.8), py(24.0), px(51.8), py(26.4), px(49.5), py(26.4), braceW, accent, 6);
    this.drawSegment(px(49.5), py(26.4), px(48.2), py(26.4), braceW, accent);

    const rowW = 3.0 * scale;
    this.drawSegment(px(10.4), py(32.2), px(14.0), py(32.2), rowW, accent);
    this.drawSegment(px(19.0), py(32.2), px(29.4), py(32.2), rowW, accent);
    this.drawSegment(px(34.6), py(32.2), px(45.0), py(32.2), rowW, accent);
    this.drawCircle(px(51.8), py(32.2), 1.8 * scale, accent);
  }

  /**
   * Renders crisp, restrained banners (always called inside setClipRoundedRect).
   * Zero muddy brown washes or cluttered overlays.
   */
  drawBanner(preset: string, x: number, y: number, w: number, h: number, accent: Rgba) {
    const bounds = { x, y, w, h };
    const base = rgbColor("#242629");
    this.fillRect(x, y, w, h, base);

    if (preset === "horizon") {
      this.drawRadialGlow(x + w * 0.5, y + h + 8, w * 0.48, 95, accent, 0.2, bounds);
      this.drawHorizontalGradient(x, y + h - 2, w, 2, [
        withAlpha(accent, 0.05),
        withAlpha(accent, 0.72),
        withAlpha(accent, 0.05),
      ]);
    } else if (preset === "accent") {
      this.drawLinearGradient(x, y, w, h, 115, [
        withAlpha(accent, 0.14),
        withAlpha(accent, 0.04),
        withAlpha(accent, 0),
      ]);
      this.drawHorizontalGradient(x, y + h - 2, w, 2, [
        withAlpha(accent, 0.55),
        withAlpha(accent, 0.14),
        withAlpha(accent, 0),
      ]);
    } else if (preset === "dots") {
      const spacing = 18;
      for (let py = y + 14; py < y + h - 6; py += spacing) {
        for (let px = x + 14; px < x + w - 6; px += spacing) {
          const d = Math.hypot((px - (x + w * 0.65)) / (w * 0.52), (py - (y + h * 0.5)) / (h * 1.1));
          const mask = Math.max(0.12, Math.min(1, 1.0 - d * 0.85));
          this.drawCircle(px, py, 1.35, withAlpha(accent, 0.36 * mask));
        }
      }
      this.fillRect(x, y + h - 1, w, 1, withAlpha(BORDER, 1));
    } else if (preset === "grid") {
      const minor = 24;
      const major = 72;
      for (let gx = x; gx <= x + w; gx += minor) {
        const isMajor = (gx - x) % major === 0;
        this.fillRect(gx, y, 1, h, withAlpha(accent, isMajor ? 0.14 : 0.05));
      }
      for (let gy = y; gy <= y + h; gy += minor) {
        const isMajor = (gy - y) % major === 0;
        this.fillRect(x, gy, w, 1, withAlpha(accent, isMajor ? 0.14 : 0.05));
      }
      this.fillRect(x, y + h - 1, w, 1, withAlpha(accent, 0.25));
    } else if (preset === "code") {
      // Clean dark editor header with two razor-sharp real JetBrains Mono lines
      // placed squarely in the open middle-right gap (well clear of both logo and pill).
      this.fillRect(x, y, w, h, rgbColor("#232528"));
      const codeX = x + 412;
      const line1Y = y + Math.round(h / 2 - 20);
      const line2Y = y + Math.round(h / 2 + 7);
      // Left gutter accent bar
      this.fillRect(codeX - 16, line1Y - 2, 2, 42, withAlpha(accent, 0.55));
      this.drawText("const pace = measure(stream);", codeX, line1Y, 15, withAlpha(TEXT, 0.42), {
        bold: false,
      });
      this.drawText("fn main() -> Result<Wpm>", codeX, line2Y, 15, withAlpha(accent, 0.48), {
        bold: false,
      });
      this.drawHorizontalGradient(x, y + h - 2, w, 2, [
        withAlpha(accent, 0.35),
        withAlpha(accent, 0.12),
        withAlpha(accent, 0.35),
      ]);
    } else {
      // Clean default ("none")
      this.fillRect(x, y, w, h, rgbColor("#25272a"));
      this.fillRect(x, y + h - 1, w, 1, BORDER);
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

const OUTER_BG = rgbColor("#0a0909");
const CARD_BG = rgbColor("#100f0f");
const TILE_BG = rgbColor("#1c1b1a");
const TEXT = rgbColor("#cecdc3");
const SUB = rgbColor("#878580");
const MUTED = rgbColor("#6f6e69");
const BORDER = rgbColor("#282726");
const DARK_TEXT = rgbColor("#100f0f");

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
const CARD_R = 20;

const CAP_HEIGHT_RATIO = ATLAS_BASELINE_RATIO - ATLAS_CAP_TOP_RATIO; // ~0.73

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
  const radius = opts.radius ?? 9;
  const textW = measureOgText(label, fontSize, 0.02);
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

  const capH = fontSize * CAP_HEIGHT_RATIO;
  const tx = px + (pw - textW) / 2;
  const ty = py + (height - capH) / 2;
  c.drawText(label, tx, ty, fontSize, opts.textColor, { bold: true, tracking: 0.02 });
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
  const atlases = await getOgFontAtlases();
  const accent = parseHex(opts.accentHex || "", rgbColor("#da702c"));
  const c = new Canvas(atlases);

  c.fill(OUTER_BG);

  c.fillRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, CARD_BG);
  c.setClipRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);

  const bannerH = 136;
  const bannerPreset = opts.bannerPreset && opts.bannerPreset !== "none" ? opts.bannerPreset : "none";
  c.drawBanner(bannerPreset, CARD_X, CARD_Y, CARD_W, bannerH, accent);
  if (bannerPreset === "none") {
    c.fillRect(CARD_X, CARD_Y + bannerH, CARD_W, 1, BORDER);
  }

  c.clearClip();
  c.strokeRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, 1.5, BORDER);

  const padX = 52;
  const headerCenterY = CARD_Y + bannerH / 2;
  const logoScale = 1.08;
  const logoH = 42 * logoScale;
  const logoW = 64 * logoScale;
  c.drawBrandMark(CARD_X + padX, headerCenterY - logoH / 2, logoScale, accent);

  const wordmarkSize = 28;
  c.drawText(
    "typer.codes",
    CARD_X + padX + logoW + 18,
    headerCenterY - (wordmarkSize * CAP_HEIGHT_RATIO) / 2,
    wordmarkSize,
    TEXT,
    { bold: true, tracking: 0 }
  );

  const rankText = sanitizeAscii(opts.isChampion ? `#1 ${opts.rankLabel}` : opts.rankLabel, 18);
  drawBadgePill(c, rankText, CARD_X + CARD_W - padX, headerCenterY, {
    fontSize: 16,
    height: 38,
    padX: 18,
    radius: 9,
    gradient: opts.isChampion ? RGB_STOPS : undefined,
    fill: opts.isChampion ? undefined : accent,
    textColor: DARK_TEXT,
  });

  // Username & bio
  const safeUser = sanitizeAscii(opts.username, 22);
  c.drawText(safeUser, CARD_X + padX, CARD_Y + bannerH + 46, 52, TEXT, { bold: true });

  const sub = sanitizeAscii(opts.subtitle || "coding typing profile on typer.codes", 58);
  c.drawText(sub, CARD_X + padX, CARD_Y + bannerH + 114, 20, SUB, { bold: false });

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
  const tileY = CARD_Y + bannerH + 172;
  const tileH = 128;

  stats.forEach((item, i) => {
    const tx = CARD_X + padX + i * (tileW + tileGap);
    c.fillRoundedRect(tx, tileY, tileW, tileH, 12, TILE_BG);
    c.strokeRoundedRect(tx, tileY, tileW, tileH, 12, 1, BORDER);
    c.drawText(item.label, tx + 24, tileY + 26, 13, MUTED, { bold: true, tracking: 0.06 });
    c.drawText(item.val, tx + 24, tileY + 60, 44, item.col, { bold: true });
  });

  // Footer
  const footerY = CARD_Y + CARD_H - 42;
  c.drawText(`typer.codes/u/${sanitizeAscii(opts.username, 28)}`, CARD_X + padX, footerY, 15, MUTED, {
    bold: false,
  });
  const rightTag = "developer typing benchmark";
  const rightW = measureOgText(rightTag, 15);
  c.drawText(rightTag, CARD_X + CARD_W - padX - rightW, footerY, 15, MUTED, { bold: false });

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
  const atlases = await getOgFontAtlases();
  const accent = parseHex(opts.accentHex || "", rgbColor("#da702c"));
  const c = new Canvas(atlases);

  c.fill(OUTER_BG);

  c.fillRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, CARD_BG);
  c.setClipRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);

  const bannerH = 110;
  c.drawBanner("accent", CARD_X, CARD_Y, CARD_W, bannerH, accent);
  c.drawHorizontalGradient(CARD_X, CARD_Y, CARD_W, 3, [
    withAlpha(accent, 0.9),
    withAlpha(accent, 0.35),
    withAlpha(accent, 0.08),
  ]);

  c.clearClip();
  c.strokeRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, 1.5, BORDER);

  const padX = 52;
  const headerCenterY = CARD_Y + bannerH / 2;
  const logoScale = 1.0;
  const logoW = 64 * logoScale;
  const logoH = 42 * logoScale;
  c.drawBrandMark(CARD_X + padX, headerCenterY - logoH / 2, logoScale, accent);

  const wordmarkSize = 26;
  c.drawText(
    "typer.codes",
    CARD_X + padX + logoW + 16,
    headerCenterY - (wordmarkSize * CAP_HEIGHT_RATIO) / 2,
    wordmarkSize,
    TEXT,
    { bold: true }
  );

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
        radius: 8,
        fill: isPrimary ? accent : TILE_BG,
        stroke: isPrimary ? undefined : BORDER,
        textColor: isPrimary ? DARK_TEXT : TEXT,
      });
      bx = leftEdge - 10;
    }
  }

  const meta = sanitizeAscii(`${opts.languageName}  /  ${opts.modeLabel}`, 48);
  c.drawText(meta, CARD_X + padX, CARD_Y + bannerH + 34, 19, SUB, { bold: false });

  const heroY = CARD_Y + bannerH + 86;
  c.drawText("WPM", CARD_X + padX, heroY, 15, MUTED, { bold: true, tracking: 0.06 });
  c.drawText(String(Math.round(opts.wpm)), CARD_X + padX, heroY + 34, 96, accent, { bold: true });

  const accX = CARD_X + Math.round(CARD_W * 0.5);
  const accVal = Math.max(0, Math.min(100, Number(opts.accuracy) || 0));
  c.drawText("ACCURACY", accX, heroY, 15, MUTED, { bold: true, tracking: 0.06 });
  c.drawText(`${Math.round(accVal)}%`, accX, heroY + 34, 96, TEXT, { bold: true });

  const barX = CARD_X + padX;
  const barY = heroY + 150;
  const barW = CARD_W - padX * 2;
  const barH = 10;
  c.fillRoundedRect(barX, barY, barW, barH, 5, TILE_BG);
  const fillW = Math.max(10, Math.round((accVal / 100) * barW));
  c.fillRoundedRect(barX, barY, fillW, barH, 5, accent);

  const metrics = [
    { label: "RAW", val: String(Math.round(opts.rawWpm)), col: TEXT },
    { label: "CONSISTENCY", val: `${Math.round(opts.consistency)}%`, col: TEXT },
    { label: "TIME", val: `${opts.durationSec.toFixed(1)}s`, col: TEXT },
    { label: "PLAYER", val: sanitizeAscii(opts.username, 14), col: accent },
  ];
  const tileGap = 16;
  const tileW = Math.floor((barW - tileGap * (metrics.length - 1)) / metrics.length);
  const tileY = barY + 34;
  const tileH = 90;
  metrics.forEach((m, i) => {
    const tx = barX + i * (tileW + tileGap);
    c.fillRoundedRect(tx, tileY, tileW, tileH, 12, TILE_BG);
    c.strokeRoundedRect(tx, tileY, tileW, tileH, 12, 1, BORDER);
    c.drawText(m.label, tx + 20, tileY + 20, 12, MUTED, { bold: true, tracking: 0.06 });
    c.drawText(m.val, tx + 20, tileY + 46, 26, m.col, { bold: true });
  });

  const footerY = CARD_Y + CARD_H - 36;
  c.drawText("typer.codes", CARD_X + padX, footerY, 14, MUTED, { bold: false });
  const rText = "beat this run";
  c.drawText(rText, CARD_X + CARD_W - padX - measureOgText(rText, 14), footerY, 14, MUTED, {
    bold: false,
  });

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
  const atlases = await getOgFontAtlases();
  const accent = rgbColor("#da702c");
  const c = new Canvas(atlases);

  c.fill(OUTER_BG);

  c.fillRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, CARD_BG);
  c.setClipRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R);

  const bannerH = 110;
  c.drawBanner("horizon", CARD_X, CARD_Y, CARD_W, bannerH, accent);
  c.drawHorizontalGradient(CARD_X, CARD_Y, CARD_W, 4, RGB_STOPS);

  c.clearClip();
  c.strokeRoundedRect(CARD_X, CARD_Y, CARD_W, CARD_H, CARD_R, 1.5, BORDER);

  const padX = 52;
  const headerCenterY = CARD_Y + bannerH / 2;
  const logoScale = 1.0;
  const logoW = 64 * logoScale;
  const logoH = 42 * logoScale;
  c.drawBrandMark(CARD_X + padX, headerCenterY - logoH / 2, logoScale, accent);

  const wordmarkSize = 26;
  c.drawText(
    "typer.codes",
    CARD_X + padX + logoW + 16,
    headerCenterY - (wordmarkSize * CAP_HEIGHT_RATIO) / 2,
    wordmarkSize,
    TEXT,
    { bold: true }
  );

  drawBadgePill(c, "1V1 CHALLENGE", CARD_X + CARD_W - padX, headerCenterY, {
    fontSize: 13,
    height: 36,
    padX: 18,
    radius: 8,
    gradient: RGB_STOPS,
    textColor: DARK_TEXT,
  });

  const headline = sanitizeAscii(`${opts.creatorName} challenged you`, 30);
  c.drawText(headline, CARD_X + padX, CARD_Y + bannerH + 40, 38, TEXT, { bold: true });

  c.drawText(
    sanitizeAscii(`${opts.languageName}  /  ${opts.modeLabel}`, 44),
    CARD_X + padX,
    CARD_Y + bannerH + 96,
    19,
    SUB,
    { bold: false }
  );

  const bodyY = CARD_Y + bannerH + 144;
  const bodyH = 190;
  const innerW = CARD_W - padX * 2;
  const leftW = Math.round(innerW * 0.62);
  const rightX = CARD_X + padX + leftW + 20;
  const rightW = innerW - leftW - 20;

  c.fillRoundedRect(CARD_X + padX, bodyY, leftW, bodyH, 14, TILE_BG);
  c.strokeRoundedRect(CARD_X + padX, bodyY, leftW, bodyH, 14, 1, BORDER);
  c.drawText("TARGET TO BEAT", CARD_X + padX + 32, bodyY + 30, 14, MUTED, {
    bold: true,
    tracking: 0.06,
  });
  c.drawText(`${Math.round(opts.targetWpm)} WPM`, CARD_X + padX + 32, bodyY + 72, 72, accent, {
    bold: true,
  });

  const miniH = Math.floor((bodyH - 16) / 2);
  c.fillRoundedRect(rightX, bodyY, rightW, miniH, 12, TILE_BG);
  c.strokeRoundedRect(rightX, bodyY, rightW, miniH, 12, 1, BORDER);
  c.drawText("ACCURACY", rightX + 24, bodyY + 18, 12, MUTED, { bold: true, tracking: 0.06 });
  c.drawText(`${opts.accuracy.toFixed(1)}%`, rightX + 24, bodyY + 42, 30, TEXT, { bold: true });

  c.fillRoundedRect(rightX, bodyY + miniH + 16, rightW, miniH, 12, TILE_BG);
  c.strokeRoundedRect(rightX, bodyY + miniH + 16, rightW, miniH, 12, 1, BORDER);
  c.drawText("TIME", rightX + 24, bodyY + miniH + 16 + 18, 12, MUTED, { bold: true, tracking: 0.06 });
  c.drawText(`${opts.durationSec.toFixed(1)}s`, rightX + 24, bodyY + miniH + 16 + 42, 30, TEXT, {
    bold: true,
  });

  const footerY = CARD_Y + CARD_H - 40;
  c.drawText("Type the exact same snippet on typer.codes", CARD_X + padX, footerY, 15, MUTED, {
    bold: false,
  });

  return encodePng(c);
}
