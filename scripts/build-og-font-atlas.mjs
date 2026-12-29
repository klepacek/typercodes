import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const WOFF2_PATH = path.join(
  ROOT,
  "dist/client/_next/static/_vinext_fonts/jetbrains-mono-65c05fcd8b5a/jetbrains-mono-1cd702cd.woff2"
);
const OUT_PATH = path.join(ROOT, "src/lib/ogFontAtlas.ts");
const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

if (!fs.existsSync(WOFF2_PATH)) {
  console.error("Missing JetBrains Mono woff2 at:", WOFF2_PATH);
  process.exit(1);
}

// Target SDF cell dimensions (per ASCII glyph 0x20..0x7E)
const CELL_W = 32;
const CELL_H = 52;
const FONT_PX = 36;
const SPREAD = 4; // Distance field spread in output pixels
const SUPERSAMPLE = 4; // 4x supersampled alpha mask -> exact EDT -> downsample

const woff2Bytes = fs.readFileSync(WOFF2_PATH);

// Generate HTML page that renders both weights (500 and 700) and computes exact 2D EDT SDF in-browser
const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
@font-face {
  font-family: "JetBrains Mono Local";
  src: url("/font.woff2") format("woff2");
  font-weight: 100 800;
  font-style: normal;
  font-display: block;
}
body { margin: 0; font-family: "JetBrains Mono Local", monospace; }
</style>
</head>
<body>
<script>
const CELL_W = ${CELL_W};
const CELL_H = ${CELL_H};
const FONT_PX = ${FONT_PX};
const SPREAD = ${SPREAD};
const SS = ${SUPERSAMPLE};
const HI_W = CELL_W * SS;
const HI_H = CELL_H * SS;
const HI_FONT_PX = FONT_PX * SS;
const HI_SPREAD = SPREAD * SS;
const FIRST_CHAR = 32;
const LAST_CHAR = 126;
const GLYPH_COUNT = LAST_CHAR - FIRST_CHAR + 1;
const INF = 1e20;

// 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher)
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const diff = q - v[k];
    d[q] = diff * diff + f[v[k]];
  }
}

function edt2d(grid, w, h, f, d, v, z) {
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[row + x] = d[x];
  }
}

async function run() {
  await document.fonts.load('500 36px "JetBrains Mono Local"');
  await document.fonts.load('700 36px "JetBrains Mono Local"');
  await document.fonts.ready;

  const loaded = [...document.fonts].some(f => f.family.includes("JetBrains Mono Local") && f.status === "loaded");
  if (!loaded) {
    await fetch("/error", { method: "POST", body: "JetBrains Mono Local failed to load" });
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = HI_W;
  canvas.height = HI_H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const maxDim = Math.max(HI_W, HI_H);
  const fBuf = new Float64Array(maxDim);
  const dBuf = new Float64Array(maxDim);
  const vBuf = new Int32Array(maxDim);
  const zBuf = new Float64Array(maxDim + 1);
  const outerGrid = new Float64Array(HI_W * HI_H);
  const innerGrid = new Float64Array(HI_W * HI_H);

  // Measure real JetBrains Mono metrics at weight 500
  ctx.font = '500 ' + HI_FONT_PX + 'px "JetBrains Mono Local"';
  const mM = ctx.measureText("M");
  const mH = ctx.measureText("H");
  const mP = ctx.measureText("p");
  const advancePx = mH.width / SS;
  const capAscentPx = (mH.actualBoundingBoxAscent || FONT_PX * SS * 0.73) / SS;
  const descentPx = (mP.actualBoundingBoxDescent || FONT_PX * SS * 0.22) / SS;

  // Place baseline so full glyph (including descenders and tall brackets) fits comfortably with SPREAD margin
  const baselineY = Math.round((CELL_H - (capAscentPx + descentPx)) / 2 + capAscentPx);
  const drawX = Math.round((CELL_W - advancePx) / 2);

  function bakeWeight(weight) {
    const out = new Uint8Array(GLYPH_COUNT * CELL_W * CELL_H);
    ctx.font = weight + ' ' + HI_FONT_PX + 'px "JetBrains Mono Local"';
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";

    for (let gi = 0; gi < GLYPH_COUNT; gi++) {
      const ch = String.fromCharCode(FIRST_CHAR + gi);
      ctx.clearRect(0, 0, HI_W, HI_H);
      ctx.fillText(ch, drawX * SS, baselineY * SS);
      const img = ctx.getImageData(0, 0, HI_W, HI_H).data;

      let anyInk = false;
      for (let i = 0; i < HI_W * HI_H; i++) {
        const a = img[i * 4 + 3] / 255;
        if (a > 0) anyInk = true;
        if (a >= 1) {
          outerGrid[i] = 0;
          innerGrid[i] = INF;
        } else if (a <= 0) {
          outerGrid[i] = INF;
          innerGrid[i] = 0;
        } else {
          const d = 0.5 - a;
          outerGrid[i] = d > 0 ? d * d : 0;
          innerGrid[i] = d < 0 ? d * d : 0;
        }
      }

      const dstBase = gi * CELL_W * CELL_H;
      if (!anyInk) {
        continue; // all zeros = far outside
      }

      edt2d(outerGrid, HI_W, HI_H, fBuf, dBuf, vBuf, zBuf);
      edt2d(innerGrid, HI_W, HI_H, fBuf, dBuf, vBuf, zBuf);

      for (let y = 0; y < CELL_H; y++) {
        const sy = y * SS + SS / 2;
        for (let x = 0; x < CELL_W; x++) {
          const sx = x * SS + SS / 2;
          // Bilinear average over 2x2 center samples for crisp anti-aliased SDF
          const s00 = (Math.sqrt(innerGrid[Math.floor(sy - 0.5) * HI_W + Math.floor(sx - 0.5)]) - Math.sqrt(outerGrid[Math.floor(sy - 0.5) * HI_W + Math.floor(sx - 0.5)]));
          const s10 = (Math.sqrt(innerGrid[Math.floor(sy - 0.5) * HI_W + Math.floor(sx + 0.5)]) - Math.sqrt(outerGrid[Math.floor(sy - 0.5) * HI_W + Math.floor(sx + 0.5)]));
          const s01 = (Math.sqrt(innerGrid[Math.floor(sy + 0.5) * HI_W + Math.floor(sx - 0.5)]) - Math.sqrt(outerGrid[Math.floor(sy + 0.5) * HI_W + Math.floor(sx - 0.5)]));
          const s11 = (Math.sqrt(innerGrid[Math.floor(sy + 0.5) * HI_W + Math.floor(sx + 0.5)]) - Math.sqrt(outerGrid[Math.floor(sy + 0.5) * HI_W + Math.floor(sx + 0.5)]));
          const dist = (s00 + s10 + s01 + s11) * 0.25;
          // Signed distance: positive inside, negative outside -> edge at 128
          const norm = 128 + (dist / HI_SPREAD) * 127;
          out[dstBase + y * CELL_W + x] = Math.max(0, Math.min(255, Math.round(norm)));
        }
      }
    }
    return out;
  }

  const regular = bakeWeight(500);
  const bold = bakeWeight(700);

  function toBase64(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  await fetch("/result", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cellW: CELL_W,
      cellH: CELL_H,
      fontPx: FONT_PX,
      spread: SPREAD,
      firstChar: FIRST_CHAR,
      glyphCount: GLYPH_COUNT,
      advancePx,
      capAscentPx,
      baselineY,
      drawX,
      mWidth: mM.width / SS,
      regularB64: toBase64(regular),
      boldB64: toBase64(bold),
    }),
  });
}

run().catch(err => {
  fetch("/error", { method: "POST", body: String(err && err.stack || err) });
});
</script>
</body>
</html>`;

let doneResolve;
let doneReject;
const done = new Promise((res, rej) => {
  doneResolve = res;
  doneReject = rej;
});

const server = http.createServer((req, res) => {
  if (req.url === "/font.woff2") {
    res.writeHead(200, { "Content-Type": "font/woff2", "Cache-Control": "no-store" });
    res.end(woff2Bytes);
    return;
  }
  if (req.url === "/result" && req.method === "POST") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      res.writeHead(200);
      res.end("ok");
      doneResolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    });
    return;
  }
  if (req.url === "/error" && req.method === "POST") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      res.writeHead(200);
      res.end("ok");
      doneReject(new Error(Buffer.concat(chunks).toString("utf8")));
    });
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
});

await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;

const chrome = spawn(
  CHROME_BIN,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-gl=angle",
    url,
  ],
  { stdio: ["ignore", "ignore", "pipe"] }
);

const timer = setTimeout(() => {
  doneReject(new Error("Timed out waiting for headless Chrome SDF atlas bake"));
}, 45_000);

let payload;
try {
  payload = await done;
} finally {
  clearTimeout(timer);
  chrome.kill("SIGTERM");
  server.close();
}

const regularRaw = Buffer.from(payload.regularB64, "base64");
const boldRaw = Buffer.from(payload.boldB64, "base64");
const regularDef = zlib.deflateSync(regularRaw, { level: 9 }).toString("base64");
const boldDef = zlib.deflateSync(boldRaw, { level: 9 }).toString("base64");

const advanceRatio = payload.advancePx / payload.fontPx;
const capTopRatio = (payload.baselineY - payload.capAscentPx) / payload.fontPx;
const baselineRatio = payload.baselineY / payload.fontPx;
const drawXRatio = payload.drawX / payload.fontPx;

const ts = `// AUTO-GENERATED by scripts/build-og-font-atlas.mjs from real JetBrains Mono (500 & 700).
// Do not edit manually. Contains compressed 8-bit Signed Distance Field (SDF) ASCII atlases.

export const ATLAS_CELL_W = ${payload.cellW};
export const ATLAS_CELL_H = ${payload.cellH};
export const ATLAS_FONT_PX = ${payload.fontPx};
export const ATLAS_SPREAD = ${payload.spread};
export const ATLAS_FIRST_CHAR = ${payload.firstChar};
export const ATLAS_GLYPH_COUNT = ${payload.glyphCount};
export const ATLAS_ADVANCE_PX = ${payload.advancePx.toFixed(4)};
export const ATLAS_BASELINE_Y = ${payload.baselineY};
export const ATLAS_DRAW_X = ${payload.drawX};
export const ATLAS_CAP_ASCENT_PX = ${payload.capAscentPx.toFixed(4)};

export const ATLAS_ADVANCE_RATIO = ${advanceRatio.toFixed(6)};
export const ATLAS_CAP_TOP_RATIO = ${capTopRatio.toFixed(6)};
export const ATLAS_BASELINE_RATIO = ${baselineRatio.toFixed(6)};
export const ATLAS_DRAW_X_RATIO = ${drawXRatio.toFixed(6)};

const REGULAR_SDF_DEFLATE_B64 = "${regularDef}";
const BOLD_SDF_DEFLATE_B64 = "${boldDef}";

let cachedAtlasesPromise: Promise<{ regular: Uint8Array; bold: Uint8Array }> | null = null;

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function inflateDeflate(bytes: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate");
  const writer = ds.writable.getWriter();
  const readPromise = new Response(ds.readable).arrayBuffer();
  await writer.write(new Uint8Array(bytes));
  await writer.close();
  return new Uint8Array(await readPromise);
}

export function getOgFontAtlases(): Promise<{ regular: Uint8Array; bold: Uint8Array }> {
  if (!cachedAtlasesPromise) {
    cachedAtlasesPromise = Promise.all([
      inflateDeflate(base64ToBytes(REGULAR_SDF_DEFLATE_B64)),
      inflateDeflate(base64ToBytes(BOLD_SDF_DEFLATE_B64)),
    ]).then(([regular, bold]) => ({ regular, bold }));
  }
  return cachedAtlasesPromise;
}

export function measureOgText(text: string, fontSize: number, tracking = 0): number {
  if (!text) return 0;
  const adv = fontSize * ATLAS_ADVANCE_RATIO;
  const extra = tracking * fontSize;
  return text.length * adv + Math.max(0, text.length - 1) * extra;
}
`;

fs.writeFileSync(OUT_PATH, ts, "utf8");
console.log(
  `Wrote ${OUT_PATH}: regular=${(regularDef.length / 1024).toFixed(1)}KB b64, bold=${(boldDef.length / 1024).toFixed(1)}KB b64, advRatio=${advanceRatio.toFixed(4)}, baselineY=${payload.baselineY}, capAscent=${payload.capAscentPx.toFixed(2)}`
);
