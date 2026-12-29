// Pure-TypeScript 1200x630 OpenGraph PNG renderer for Cloudflare Workers & Node.
// Zero native or WASM dependencies — uses Web CompressionStream("deflate").

const W = 1200;
const H = 630;

// Compact 5x7 uppercase/lowercase/symbol bitmap glyphs (each string is 5 cols x 7 rows, packed as 7 row numbers 0..31)
const FONT_5X7: Record<string, number[]> = {
  " ": [0, 0, 0, 0, 0, 0, 0],
  "!": [4, 4, 4, 4, 4, 0, 4],
  '"': [10, 10, 10, 0, 0, 0, 0],
  "#": [10, 10, 31, 10, 31, 10, 10],
  "$": [4, 15, 20, 14, 5, 30, 4],
  "%": [24, 25, 2, 4, 8, 19, 3],
  "&": [12, 18, 20, 8, 21, 18, 13],
  "'": [4, 4, 8, 0, 0, 0, 0],
  "(": [2, 4, 8, 8, 8, 4, 2],
  ")": [8, 4, 2, 2, 2, 4, 8],
  "*": [0, 4, 21, 14, 21, 4, 0],
  "+": [0, 4, 4, 31, 4, 4, 0],
  ",": [0, 0, 0, 0, 12, 4, 8],
  "-": [0, 0, 0, 31, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 12, 12],
  "/": [0, 1, 2, 4, 8, 16, 0],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [31, 2, 4, 6, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  ":": [0, 12, 12, 0, 12, 12, 0],
  ";": [0, 12, 12, 0, 12, 4, 8],
  "<": [2, 4, 8, 16, 8, 4, 2],
  "=": [0, 0, 31, 0, 31, 0, 0],
  ">": [8, 4, 2, 1, 2, 4, 8],
  "?": [14, 17, 1, 2, 4, 0, 4],
  "@": [14, 17, 1, 13, 21, 21, 14],
  "A": [14, 17, 17, 31, 17, 17, 17],
  "B": [30, 17, 17, 30, 17, 17, 30],
  "C": [14, 17, 16, 16, 16, 17, 14],
  "D": [28, 18, 17, 17, 17, 18, 28],
  "E": [31, 16, 16, 30, 16, 16, 31],
  "F": [31, 16, 16, 30, 16, 16, 16],
  "G": [14, 17, 16, 23, 17, 17, 15],
  "H": [17, 17, 17, 31, 17, 17, 17],
  "I": [14, 4, 4, 4, 4, 4, 14],
  "J": [7, 2, 2, 2, 2, 18, 12],
  "K": [17, 18, 20, 24, 20, 18, 17],
  "L": [16, 16, 16, 16, 16, 16, 31],
  "M": [17, 27, 21, 21, 17, 17, 17],
  "N": [17, 25, 21, 19, 17, 17, 17],
  "O": [14, 17, 17, 17, 17, 17, 14],
  "P": [30, 17, 17, 30, 16, 16, 16],
  "Q": [14, 17, 17, 17, 21, 18, 13],
  "R": [30, 17, 17, 30, 20, 18, 17],
  "S": [15, 16, 16, 14, 1, 1, 30],
  "T": [31, 4, 4, 4, 4, 4, 4],
  "U": [17, 17, 17, 17, 17, 17, 14],
  "V": [17, 17, 17, 17, 17, 10, 4],
  "W": [17, 17, 17, 21, 21, 27, 17],
  "X": [17, 17, 10, 4, 10, 17, 17],
  "Y": [17, 17, 10, 4, 4, 4, 4],
  "Z": [31, 1, 2, 4, 8, 16, 31],
  "[": [14, 8, 8, 8, 8, 8, 14],
  "\\": [0, 16, 8, 4, 2, 1, 0],
  "]": [14, 2, 2, 2, 2, 2, 14],
  "^": [4, 10, 17, 0, 0, 0, 0],
  "_": [0, 0, 0, 0, 0, 0, 31],
  "`": [8, 4, 2, 0, 0, 0, 0],
  "a": [0, 0, 14, 1, 15, 17, 15],
  "b": [16, 16, 22, 25, 17, 17, 30],
  "c": [0, 0, 14, 16, 16, 17, 14],
  "d": [1, 1, 13, 19, 17, 17, 15],
  "e": [0, 0, 14, 17, 31, 16, 14],
  "f": [6, 9, 8, 28, 8, 8, 8],
  "g": [0, 15, 17, 17, 15, 1, 14],
  "h": [16, 16, 22, 25, 17, 17, 17],
  "i": [4, 0, 12, 4, 4, 4, 14],
  "j": [2, 0, 6, 2, 2, 18, 12],
  "k": [16, 16, 18, 20, 24, 20, 18],
  "l": [12, 4, 4, 4, 4, 4, 14],
  "m": [0, 0, 26, 21, 21, 17, 17],
  "n": [0, 0, 22, 25, 17, 17, 17],
  "o": [0, 0, 14, 17, 17, 17, 14],
  "p": [0, 0, 30, 17, 30, 16, 16],
  "q": [0, 0, 13, 19, 15, 1, 1],
  "r": [0, 0, 22, 25, 16, 16, 16],
  "s": [0, 0, 14, 16, 14, 1, 30],
  "t": [8, 8, 28, 8, 8, 9, 6],
  "u": [0, 0, 17, 17, 17, 19, 13],
  "v": [0, 0, 17, 17, 17, 10, 4],
  "w": [0, 0, 17, 17, 21, 21, 10],
  "x": [0, 0, 17, 10, 4, 10, 17],
  "y": [0, 0, 17, 17, 15, 1, 14],
  "z": [0, 0, 31, 2, 4, 8, 31],
  "{": [2, 4, 4, 8, 4, 4, 2],
  "|": [4, 4, 4, 4, 4, 4, 4],
  "}": [8, 4, 4, 2, 4, 4, 8],
  "~": [0, 0, 8, 21, 2, 0, 0],
};

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseHex(hex: string, fallback: Rgba): Rgba {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!m) return fallback;
  const n = parseInt(m[1]!, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 255 };
}

function withAlpha(c: Rgba, alpha01: number): Rgba {
  return { r: c.r, g: c.g, b: c.b, a: Math.round(Math.max(0, Math.min(1, alpha01)) * 255) };
}

function rgbColor(hex: string): Rgba {
  return parseHex(hex, { r: 226, g: 183, b: 20, a: 255 });
}

class Canvas {
  readonly data = new Uint8Array(W * H * 4);

  blend(x: number, y: number, c: Rgba) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= W || iy < 0 || iy >= H || c.a <= 0) return;
    const idx = (iy * W + ix) * 4;
    const sa = c.a / 255;
    if (sa >= 1) {
      this.data[idx] = c.r;
      this.data[idx + 1] = c.g;
      this.data[idx + 2] = c.b;
      this.data[idx + 3] = 255;
      return;
    }
    const inv = 1 - sa;
    this.data[idx] = Math.round(c.r * sa + this.data[idx]! * inv);
    this.data[idx + 1] = Math.round(c.g * sa + this.data[idx + 1]! * inv);
    this.data[idx + 2] = Math.round(c.b * sa + this.data[idx + 2]! * inv);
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
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.blend(px, py, c);
      }
    }
  }

  fillRoundedRect(x: number, y: number, w: number, h: number, r: number, c: Rgba) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const cx = Math.max(x + rad, Math.min(px + 0.5, x + w - rad));
        const cy = Math.max(y + rad, Math.min(py + 0.5, y + h - rad));
        const dx = px + 0.5 - cx;
        const dy = py + 0.5 - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= rad - 0.5) {
          this.blend(px, py, c);
        } else if (dist < rad + 0.5) {
          this.blend(px, py, withAlpha(c, (c.a / 255) * (rad + 0.5 - dist)));
        }
      }
    }
  }

  strokeRoundedRect(x: number, y: number, w: number, h: number, r: number, thickness: number, c: Rgba) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    const half = thickness / 2;
    const x0 = Math.max(0, Math.floor(x - half - 1));
    const y0 = Math.max(0, Math.floor(y - half - 1));
    const x1 = Math.min(W, Math.ceil(x + w + half + 1));
    const y1 = Math.min(H, Math.ceil(y + h + half + 1));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const qx = Math.abs(px + 0.5 - (x + w / 2)) - (w / 2 - rad);
        const qy = Math.abs(py + 0.5 - (y + h / 2)) - (h / 2 - rad);
        const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
        const inside = Math.min(Math.max(qx, qy), 0);
        const sdf = out + inside - rad;
        const d = Math.abs(sdf) - half;
        if (d <= -0.5) {
          this.blend(px, py, c);
        } else if (d < 0.5) {
          this.blend(px, py, withAlpha(c, (c.a / 255) * (0.5 - d)));
        }
      }
    }
  }

  drawHorizontalGradient(x: number, y: number, w: number, h: number, stops: Rgba[]) {
    if (stops.length < 2) return;
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    for (let px = x0; px < x1; px++) {
      const t = Math.max(0, Math.min(1, (px - x) / Math.max(1, w)));
      const seg = t * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(seg));
      const f = seg - i;
      const a = stops[i]!;
      const b = stops[i + 1]!;
      const c: Rgba = {
        r: Math.round(a.r + (b.r - a.r) * f),
        g: Math.round(a.g + (b.g - a.g) * f),
        b: Math.round(a.b + (b.b - a.b) * f),
        a: Math.round(a.a + (b.a - a.a) * f),
      };
      for (let py = y0; py < y1; py++) {
        this.blend(px, py, c);
      }
    }
  }

  drawCircle(cx: number, cy: number, r: number, c: Rgba) {
    const x0 = Math.max(0, Math.floor(cx - r - 1));
    const y0 = Math.max(0, Math.floor(cy - r - 1));
    const x1 = Math.min(W, Math.ceil(cx + r + 1));
    const y1 = Math.min(H, Math.ceil(cy + r + 1));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const dist = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
        if (dist <= r - 0.5) this.blend(px, py, c);
        else if (dist < r + 0.5) this.blend(px, py, withAlpha(c, (c.a / 255) * (r + 0.5 - dist)));
      }
    }
  }

  drawBanner(preset: string, x: number, y: number, w: number, h: number, accent: Rgba) {
    if (preset === "dots") {
      this.fillRect(x, y, w, h, withAlpha(accent, 0.06));
      for (let py = y + 12; py < y + h; py += 20) {
        for (let px = x + 12; px < x + w; px += 20) {
          this.drawCircle(px, py, 2, withAlpha(accent, 0.3));
        }
      }
    } else if (preset === "grid") {
      this.fillRect(x, y, w, h, withAlpha(accent, 0.05));
      for (let px = x; px < x + w; px += 28) {
        this.fillRect(px, y, 1, h, withAlpha(accent, 0.16));
      }
      for (let py = y; py < y + h; py += 28) {
        this.fillRect(x, py, w, 1, withAlpha(accent, 0.16));
      }
    } else if (preset === "code") {
      this.fillRect(x, y, w, h, withAlpha(accent, 0.06));
      for (let i = -h; i < w; i += 22) {
        for (let d = 0; d < h; d += 2) {
          this.fillRect(x + i + d, y + d, 2, 2, withAlpha(accent, 0.1));
        }
      }
    } else if (preset === "horizon" || preset === "accent") {
      this.drawHorizontalGradient(x, y, w, h, [
        withAlpha(accent, 0.28),
        withAlpha(accent, 0.08),
        withAlpha(accent, 0.02),
      ]);
    }
  }

  measureText(text: string, scale: number, tracking = 1): number {
    if (!text) return 0;
    return text.length * (5 * scale + tracking * scale) - tracking * scale;
  }

  drawText(text: string, x: number, y: number, scale: number, c: Rgba, tracking = 1) {
    let cursor = Math.round(x);
    const step = (5 + tracking) * scale;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      const glyph = FONT_5X7[ch] ?? FONT_5X7[ch.toUpperCase()] ?? FONT_5X7[" "]!;
      for (let row = 0; row < 7; row++) {
        const bits = glyph[row]!;
        for (let col = 0; col < 5; col++) {
          if ((bits >> (4 - col)) & 1) {
            this.fillRect(cursor + col * scale, y + row * scale, scale, scale, c);
          }
        }
      }
      cursor += step;
    }
  }

  drawBrandMark(x: number, y: number, accent: Rgba) {
    this.strokeRoundedRect(x, y, 64, 42, 11, 4, accent);
    this.drawText("{t.c}", x + 9, y + 10, 2, accent, 0.5);
    this.fillRect(x + 12, y + 31, 6, 3, accent);
    this.fillRect(x + 22, y + 31, 13, 3, accent);
    this.fillRect(x + 40, y + 31, 10, 3, accent);
    this.drawCircle(x + 54, y + 32.5, 2, accent);
  }
}

function sanitizeAscii(input: string, maxLen: number): string {
  const cleaned = (input || "")
    .replace(/[^\x20-\x7e]/g, "")
    .trim();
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
  await writer.write(new Uint8Array(raw));
  await writer.close();
  const res = new Response(cs.readable);
  return new Uint8Array(await res.arrayBuffer());
}

async function encodePng(canvas: Canvas): Promise<Uint8Array> {
  const stride = W * 4;
  const raw = new Uint8Array(H * (1 + stride));
  for (let y = 0; y < H; y++) {
    const dst = y * (1 + stride);
    raw[dst] = 0; // filter: None
    raw.set(canvas.data.subarray(y * stride, (y + 1) * stride), dst + 1);
  }
  const compressed = await zlibDeflate(raw);

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrData = new Uint8Array(13);
  writeU32(ihdrData, 0, W);
  writeU32(ihdrData, 4, H);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // color type RGBA
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const ihdr = pngChunk("IHDR", ihdrData);
  const idat = pngChunk("IDAT", compressed);
  const iend = pngChunk("IEND", new Uint8Array(0));

  const out = new Uint8Array(signature.length + ihdr.length + idat.length + iend.length);
  let p = 0;
  out.set(signature, p); p += signature.length;
  out.set(ihdr, p); p += ihdr.length;
  out.set(idat, p); p += idat.length;
  out.set(iend, p);
  return out;
}

const BG = rgbColor("#323437");
const BG_ALT = rgbColor("#2c2e31");
const TEXT = rgbColor("#d1d0c5");
const SUB = rgbColor("#646669");
const SUB_ALT = rgbColor("#45474a");
const DARK_TEXT = rgbColor("#111214");

const RGB_STOPS = [
  rgbColor("#ff5f6d"),
  rgbColor("#ffc371"),
  rgbColor("#56f09f"),
  rgbColor("#4facfe"),
  rgbColor("#c471ed"),
];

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
  c.fill(BG);
  c.fillRoundedRect(54, 54, W - 108, H - 108, 24, BG_ALT);
  c.strokeRoundedRect(54, 54, W - 108, H - 108, 24, 2, SUB_ALT);

  if (opts.bannerPreset && opts.bannerPreset !== "none") {
    c.drawBanner(opts.bannerPreset, 56, 56, W - 112, 118, accent);
    c.fillRect(56, 174, W - 112, 1, SUB_ALT);
  }

  c.drawBrandMark(104, 96, accent);
  c.drawText("typer.codes", 188, 102, 4, TEXT, 1);

  const safeUser = sanitizeAscii(opts.username, 22);
  c.drawText(safeUser, 104, 220, 7, TEXT, 1);

  // Rank badge
  const rankText = sanitizeAscii(opts.isChampion ? `#1 ${opts.rankLabel}` : opts.rankLabel, 18);
  const badgeW = c.measureText(rankText, 3, 1) + 34;
  const badgeX = Math.min(W - 104 - badgeW, 104 + c.measureText(safeUser, 7, 1) + 28);
  const badgeY = 224;
  if (opts.isChampion) {
    c.drawHorizontalGradient(badgeX, badgeY, badgeW, 40, RGB_STOPS);
    c.drawText(rankText, badgeX + 17, badgeY + 10, 3, DARK_TEXT, 1);
  } else {
    c.fillRoundedRect(badgeX, badgeY, badgeW, 40, 8, accent);
    c.drawText(rankText, badgeX + 17, badgeY + 10, 3, DARK_TEXT, 1);
  }

  const sub = sanitizeAscii(opts.subtitle || "coding typing profile on typer.codes", 52);
  c.drawText(sub, 104, 294, 3, SUB, 1);

  // Stats strip with measured dynamic column spacing so wide values (e.g. 100.0%) never collide
  const statsY = 376;
  const valScale = 6;
  const cols = [
    { label: "BEST WPM", val: String(Math.round(opts.bestWpm)), col: accent },
    { label: "AVG ACC", val: `${opts.avgAcc.toFixed(1)}%`, col: TEXT },
    { label: "TESTS", val: String(opts.tests), col: TEXT },
    { label: "STREAK", val: `${opts.streak}d`, col: opts.streak > 0 ? accent : TEXT },
  ];
  const colWidths = cols.map((item) =>
    Math.max(c.measureText(item.label, 3, 1), c.measureText(item.val, valScale, 1))
  );
  const totalW = colWidths.reduce((sum, w) => sum + w, 0);
  const innerW = W - 208; // 104px left + 104px right padding
  const gap = Math.max(36, Math.floor((innerW - totalW) / Math.max(1, cols.length - 1)));
  let cx = 104;
  cols.forEach((item, i) => {
    c.drawText(item.label, cx, statsY, 3, SUB, 1);
    c.drawText(item.val, cx, statsY + 36, valScale, item.col, 1);
    cx += colWidths[i]! + gap;
  });

  // Footer rule
  c.fillRect(104, 520, W - 208, 2, SUB_ALT);
  c.drawText(`typer.codes/u/${sanitizeAscii(opts.username, 28)}`, 104, 538, 2, SUB, 1);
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
  c.fill(BG);
  c.fillRoundedRect(54, 54, W - 108, H - 108, 24, BG_ALT);
  c.strokeRoundedRect(54, 54, W - 108, H - 108, 24, 2, SUB_ALT);
  // 6px top accent bar
  c.fillRect(56, 56, W - 112, 6, accent);

  c.drawBrandMark(104, 96, accent);
  c.drawText("typer.codes", 188, 102, 4, TEXT, 1);

  // Right-aligned badge (NEW PB / DAILY / REPLAY)
  const badges: string[] = [];
  if (opts.isPb) badges.push("NEW PB");
  if (opts.isDaily) badges.push("DAILY");
  if (opts.hasReplay) badges.push("REPLAY");
  if (badges.length > 0) {
    let bx = W - 104;
    for (let i = badges.length - 1; i >= 0; i--) {
      const label = badges[i]!;
      const bw = c.measureText(label, 2, 1) + 26;
      bx -= bw;
      const isPrimary = label === "NEW PB" || label === "DAILY";
      c.fillRoundedRect(bx, 101, bw, 32, 7, isPrimary ? accent : BG);
      if (!isPrimary) {
        c.strokeRoundedRect(bx, 101, bw, 32, 7, 1.5, SUB_ALT);
      }
      c.drawText(label, bx + 13, 110, 2, isPrimary ? DARK_TEXT : TEXT, 1);
      bx -= 12;
    }
  }

  const meta = sanitizeAscii(`${opts.languageName}  |  ${opts.modeLabel}`, 48);
  c.drawText(meta, 104, 172, 3, SUB, 1);

  // Hero WPM & Accuracy
  c.drawText("WPM", 104, 232, 4, SUB, 1);
  c.drawText(String(Math.round(opts.wpm)), 104, 274, 15, accent, 1);

  c.drawText("ACCURACY", 560, 232, 4, SUB, 1);
  const accVal = Math.max(0, Math.min(100, Number(opts.accuracy) || 0));
  c.drawText(`${Math.round(accVal)}%`, 560, 274, 15, TEXT, 1);

  // Visual accuracy bar
  const barX = 104;
  const barY = 404;
  const barW = W - 208;
  const barH = 10;
  c.fillRoundedRect(barX, barY, barW, barH, 5, BG);
  const fillW = Math.max(10, Math.round((accVal / 100) * barW));
  c.fillRoundedRect(barX, barY, fillW, barH, 5, accent);

  // Secondary metrics row with vertical dividers
  const rowY = 446;
  c.fillRect(104, rowY - 16, W - 208, 2, SUB_ALT);
  const metrics = [
    { label: "RAW", val: String(Math.round(opts.rawWpm)), col: TEXT },
    { label: "CONS", val: `${Math.round(opts.consistency)}%`, col: TEXT },
    { label: "TIME", val: `${opts.durationSec.toFixed(1)}s`, col: TEXT },
    { label: "BY", val: sanitizeAscii(opts.username, 18), col: accent },
  ];
  const cellW = Math.floor((W - 208) / metrics.length);
  metrics.forEach((m, i) => {
    const mx = 104 + i * cellW;
    if (i > 0) {
      c.fillRect(mx - 14, rowY - 2, 2, 46, SUB_ALT);
    }
    c.drawText(m.label, mx, rowY, 2, SUB, 1);
    c.drawText(m.val, mx, rowY + 22, 3, m.col, 1);
  });

  c.drawText("try beating this run on typer.codes", 104, 530, 2, SUB, 1);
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
  c.fill(BG);
  c.fillRoundedRect(54, 54, W - 108, H - 108, 24, BG_ALT);
  c.strokeRoundedRect(54, 54, W - 108, H - 108, 24, 2, SUB_ALT);
  c.drawHorizontalGradient(56, 56, W - 112, 8, RGB_STOPS);

  c.drawBrandMark(104, 96, accent);
  c.drawText("HEAD-TO-HEAD CHALLENGE", 188, 106, 3, accent, 1);

  const headline = sanitizeAscii(`${opts.creatorName} challenged you`, 30);
  c.drawText(headline, 104, 198, 5, TEXT, 1);

  c.drawText(
    sanitizeAscii(`${opts.languageName}  |  ${opts.modeLabel}`, 44),
    104,
    252,
    3,
    SUB,
    1
  );

  c.drawText("TARGET TO BEAT", 104, 326, 3, SUB, 1);
  c.drawText(`${Math.round(opts.targetWpm)} WPM`, 104, 362, 11, accent, 1);

  c.drawText(`ACC ${opts.accuracy.toFixed(1)}%`, 660, 368, 4, TEXT, 1);
  c.drawText(`TIME ${opts.durationSec.toFixed(1)}s`, 660, 418, 4, TEXT, 1);

  c.fillRect(104, 496, W - 208, 2, SUB_ALT);
  c.drawText("type the exact same snippet on typer.codes", 104, 520, 3, SUB, 1);
  return encodePng(c);
}
