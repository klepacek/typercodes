#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const APP_ICON_PATH = path.join(ROOT, "src", "app", "icon.svg");
const BRANDING_DIR = path.join(PUBLIC_DIR, "branding");

const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const PALETTE = {
  bg: "#22242a",
  bgAlt: "#191b20",
  main: "#a78bfa",
  sub: "#73798c",
  subAlt: "#303340",
  text: "#eceef5",
  error: "#f06575",
  lightBg: "#f2f1f8",
  lightSurface: "#e6e4f0",
  lightText: "#191b20",
  lightMain: "#7c3aed",
};

/** Exact {t.c} keyboard mark geometry matching src/components/BrandLogo.tsx */
function markPathsSvg(color) {
  return `
    <rect x="2.5" y="2.5" width="59" height="37" rx="10" stroke="${color}" stroke-width="3.6" fill="none" />
    <path d="M15.8 9.2H14.5Q12.2 9.2 12.2 11.6V15.4Q12.2 17.5 10.2 17.8Q12.2 18.1 12.2 20.2V24.0Q12.2 26.4 14.5 26.4H15.8" stroke="${color}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    <path d="M22.2 10.4V22.4Q22.2 25.0 24.8 25.0H25.8" stroke="${color}" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    <path d="M19.0 14.8H25.6" stroke="${color}" stroke-width="3.1" stroke-linecap="round" fill="none" />
    <circle cx="30.8" cy="23.6" r="1.9" fill="${color}" />
    <path d="M44.6 16.4A5.1 5.1 0 1 0 44.6 23.0" stroke="${color}" stroke-width="3.3" stroke-linecap="round" fill="none" />
    <path d="M48.2 9.2H49.5Q51.8 9.2 51.8 11.6V15.4Q51.8 17.5 53.8 17.8Q51.8 18.1 51.8 20.2V24.0Q51.8 26.4 49.5 26.4H48.2" stroke="${color}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    <path d="M10.4 32.2H14.0" stroke="${color}" stroke-width="3.0" stroke-linecap="round" fill="none" />
    <path d="M19.0 32.2H29.4" stroke="${color}" stroke-width="3.0" stroke-linecap="round" fill="none" />
    <path d="M34.6 32.2H45.0" stroke="${color}" stroke-width="3.0" stroke-linecap="round" fill="none" />
    <circle cx="51.8" cy="32.2" r="1.8" fill="${color}" />
  `.trim();
}

function squareIconSvg({ bg = PALETTE.bg, color = PALETTE.main, border = PALETTE.subAlt, radius = 14 } = {}) {
  const bgRect = bg
    ? `<rect x="0" y="0" width="64" height="64" rx="${radius}" fill="${bg}" />${
        border ? `<rect x="1" y="1" width="62" height="62" rx="${Math.max(1, radius - 1)}" fill="none" stroke="${border}" stroke-width="1.5" />` : ""
      }`
    : "";
  // Scale 64x42 mark to 50x32.8 centered at (32, 32) -> translate(7, 15.6) scale(0.78125)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  ${bgRect}
  <g transform="translate(7, 15.59) scale(0.78125)">
    ${markPathsSvg(color)}
  </g>
</svg>
`;
}

function wordmarkSvg({ bg = PALETTE.bg, markColor = PALETTE.main, textColor = PALETTE.text, transparent = false } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180" fill="none">
  ${transparent ? "" : `<rect width="600" height="180" rx="20" fill="${bg}" />`}
  <g transform="translate(46, 52) scale(1.81)">
    ${markPathsSvg(markColor)}
  </g>
  <text x="184" y="109" fill="${textColor}" font-family="'Lexend Deca', 'Inter', system-ui, -apple-system, sans-serif" font-weight="600" font-size="60" letter-spacing="-1.6">typer.codes</text>
</svg>
`;
}

function bannerHtml({ width, height, title, subtitle, compact = false, showCodeSnippet = true }) {
  const safeAreaStyle = compact
    ? "max-width: 1120px; padding: 0 48px;"
    : "max-width: 1080px; padding: 0 56px;";
  const fontScale = width >= 2000 ? 1.55 : width <= 1000 ? 0.85 : 1;
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: ${PALETTE.bg};
      color: ${PALETTE.text};
      font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    .grid-bg {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(to right, rgba(102, 112, 124, 0.08) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(102, 112, 124, 0.08) 1px, transparent 1px);
      background-size: ${Math.round(48 * fontScale)}px ${Math.round(48 * fontScale)}px;
    }
    .top-bar {
      position: absolute;
      top: 0; left: 0; right: 0;
      height: ${Math.max(4, Math.round(5 * fontScale))}px;
      background: linear-gradient(90deg, ${PALETTE.main}, rgba(88,201,165,0.25), transparent);
    }
    .shell {
      position: relative;
      z-index: 2;
      width: 100%;
      ${safeAreaStyle}
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: ${Math.round(40 * fontScale)}px;
    }
    .left {
      display: flex;
      flex-direction: column;
      gap: ${Math.round(18 * fontScale)}px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: ${Math.round(20 * fontScale)}px;
    }
    .wordmark {
      font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
      font-size: ${Math.round(52 * fontScale)}px;
      font-weight: 650;
      letter-spacing: -0.03em;
      color: ${PALETTE.text};
      line-height: 1;
    }
    .subtitle {
      font-size: ${Math.round(21 * fontScale)}px;
      color: ${PALETTE.sub};
      letter-spacing: -0.01em;
    }
    .subtitle span {
      color: ${PALETTE.main};
    }
    .meta-row {
      display: flex;
      align-items: center;
      gap: ${Math.round(12 * fontScale)}px;
      margin-top: ${Math.round(4 * fontScale)}px;
    }
    .tag {
      background: ${PALETTE.bgAlt};
      border: 1px solid ${PALETTE.subAlt};
      color: ${PALETTE.text};
      padding: ${Math.round(7 * fontScale)}px ${Math.round(14 * fontScale)}px;
      border-radius: ${Math.round(8 * fontScale)}px;
      font-size: ${Math.round(14 * fontScale)}px;
    }
    .code-card {
      background: ${PALETTE.bgAlt};
      border: 1px solid ${PALETTE.subAlt};
      border-radius: ${Math.round(14 * fontScale)}px;
      padding: ${Math.round(22 * fontScale)}px ${Math.round(26 * fontScale)}px;
      font-size: ${Math.round(17 * fontScale)}px;
      line-height: 1.65;
      color: ${PALETTE.sub};
      white-space: pre;
      min-width: ${Math.round(370 * fontScale)}px;
    }
    .kw { color: ${PALETTE.main}; }
    .ty { color: #7eb6e6; }
    .tx { color: ${PALETTE.text}; }
    .st { color: #a7cf8c; }
    .caret {
      display: inline-block;
      width: ${Math.max(2, Math.round(2.5 * fontScale))}px;
      height: 1.15em;
      background: ${PALETTE.main};
      vertical-align: text-bottom;
      margin-left: 1px;
    }
  </style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="top-bar"></div>
  <div class="shell">
    <div class="left">
      <div class="brand">
        <svg width="${Math.round(86 * fontScale)}" height="${Math.round(56 * fontScale)}" viewBox="0 0 64 42" fill="none">
          ${markPathsSvg(PALETTE.main)}
        </svg>
        <div class="wordmark">${title}</div>
      </div>
      <div class="subtitle">${subtitle}</div>
      <div class="meta-row">
        <div class="tag">40 languages</div>
        <div class="tag">1v1 live races</div>
        <div class="tag">syntax dna</div>
      </div>
    </div>
    ${
      showCodeSnippet
        ? `<div class="code-card"><span class="kw">async fn</span> <span class="tx">benchmark</span>() {<br/>  <span class="kw">let</span> mode = <span class="st">"40_langs"</span>;<br/>  <span class="kw">let</span> pace: <span class="ty">Wpm</span> = <span class="tx">134</span>;<span class="caret"></span><br/>  <span class="kw">return</span> <span class="tx">pace</span>;<br/>}</div>`
        : ""
    }
  </div>
</body>
</html>`;
}

function renderHtmlPng(tmpDir, name, html, outPath, width, height) {
  const htmlPath = path.join(tmpDir, `${name}.html`);
  writeFileSync(htmlPath, html, "utf8");
  execFileSync(
    CHROME_PATH,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--default-background-color=00000000",
      `--window-size=${width},${height}`,
      `--screenshot=${outPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: "ignore" }
  );
}

function renderSvgPng(tmpDir, name, svgMarkup, outPath, width, height) {
  const html = `<!doctype html><html><head><style>*{margin:0;padding:0;}html,body{width:${width}px;height:${height}px;background:transparent;overflow:hidden;display:flex;align-items:center;justify-content:center;}svg{width:100%;height:100%;display:block;}</style></head><body>${svgMarkup}</body></html>`;
  renderHtmlPng(tmpDir, name, html, outPath, width, height);
}

function buildIcoFromPngs(pngBuffers) {
  const count = pngBuffers.length;
  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + count * entrySize;
  const parts = [];

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = ICO
  header.writeUInt16LE(count, 4);
  parts.push(header);

  const entries = [];
  for (const { size, data } of pngBuffers) {
    const entry = Buffer.alloc(entrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // colors
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  parts.push(...entries);
  for (const { data } of pngBuffers) parts.push(data);
  return Buffer.concat(parts);
}

async function main() {
  mkdirSync(BRANDING_DIR, { recursive: true });
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), "typercodes-brand-"));

  try {
    // 1. SVGs
    const primaryIconSvg = squareIconSvg({
      bg: PALETTE.bg,
      color: PALETTE.main,
      border: PALETTE.subAlt,
      radius: 14,
    });
    writeFileSync(path.join(PUBLIC_DIR, "icon.svg"), primaryIconSvg, "utf8");
    writeFileSync(APP_ICON_PATH, primaryIconSvg, "utf8");

    const logoMarkDarkSvg = squareIconSvg({ bg: PALETTE.bg, color: PALETTE.main, border: PALETTE.subAlt, radius: 14 });
    const logoMarkLightSvg = squareIconSvg({ bg: PALETTE.lightBg, color: PALETTE.lightMain, border: "#cfd7df", radius: 14 });
    const logoMarkMonoWhiteSvg = squareIconSvg({ bg: "", color: "#ffffff", border: "", radius: 0 });
    const logoMarkMonoBlackSvg = squareIconSvg({ bg: "", color: "#111315", border: "", radius: 0 });
    const wmDarkSvg = wordmarkSvg({ bg: PALETTE.bg, markColor: PALETTE.main, textColor: PALETTE.text });
    const wmLightSvg = wordmarkSvg({ bg: PALETTE.lightBg, markColor: PALETTE.lightMain, textColor: PALETTE.lightText });

    writeFileSync(path.join(BRANDING_DIR, "logo-mark-dark.svg"), logoMarkDarkSvg, "utf8");
    writeFileSync(path.join(BRANDING_DIR, "logo-mark-light.svg"), logoMarkLightSvg, "utf8");
    writeFileSync(path.join(BRANDING_DIR, "logo-mark-mono-white.svg"), logoMarkMonoWhiteSvg, "utf8");
    writeFileSync(path.join(BRANDING_DIR, "logo-mark-mono-black.svg"), logoMarkMonoBlackSvg, "utf8");
    writeFileSync(path.join(BRANDING_DIR, "wordmark-dark.svg"), wmDarkSvg, "utf8");
    writeFileSync(path.join(BRANDING_DIR, "wordmark-light.svg"), wmLightSvg, "utf8");

    // 2. Favicons & App Icons
    const iconSizes = [
      { size: 16, name: "tmp-16.png", dir: tmpDir },
      { size: 32, name: "favicon-32x32.png", dir: PUBLIC_DIR },
      { size: 48, name: "favicon-48x48.png", dir: PUBLIC_DIR },
      { size: 96, name: "favicon-96x96.png", dir: PUBLIC_DIR },
      { size: 180, name: "apple-touch-icon.png", dir: PUBLIC_DIR },
      { size: 192, name: "favicon-192x192.png", dir: PUBLIC_DIR },
      { size: 512, name: "icon-512.png", dir: PUBLIC_DIR },
      { size: 1024, name: "logo.png", dir: PUBLIC_DIR },
    ];
    for (const item of iconSizes) {
      const target = path.join(item.dir, item.name);
      renderSvgPng(tmpDir, `icon-${item.size}`, primaryIconSvg, target, item.size, item.size);
    }

    // Build multi-resolution favicon.ico (16, 32, 48)
    const ico = buildIcoFromPngs([
      { size: 16, data: readFileSync(path.join(tmpDir, "tmp-16.png")) },
      { size: 32, data: readFileSync(path.join(PUBLIC_DIR, "favicon-32x32.png")) },
      { size: 48, data: readFileSync(path.join(PUBLIC_DIR, "favicon-48x48.png")) },
    ]);
    writeFileSync(path.join(PUBLIC_DIR, "favicon.ico"), ico);

    // 3. Branding pack PNGs
    renderSvgPng(tmpDir, "brand-mark-dark", logoMarkDarkSvg, path.join(BRANDING_DIR, "logo-mark-dark.png"), 512, 512);
    renderSvgPng(tmpDir, "brand-mark-light", logoMarkLightSvg, path.join(BRANDING_DIR, "logo-mark-light.png"), 512, 512);
    renderSvgPng(tmpDir, "avatar-square", primaryIconSvg, path.join(BRANDING_DIR, "avatar-square.png"), 1024, 1024);
    renderSvgPng(tmpDir, "wm-dark", wmDarkSvg, path.join(BRANDING_DIR, "wordmark-dark.png"), 1200, 360);
    renderSvgPng(tmpDir, "wm-light", wmLightSvg, path.join(BRANDING_DIR, "wordmark-light.png"), 1200, 360);

    // Social & OG banners
    const ogHtml = bannerHtml({
      width: 1200,
      height: 630,
      title: "typer.codes",
      subtitle: "minimalist typing test for <span>developers</span>",
    });
    renderHtmlPng(tmpDir, "og-image", ogHtml, path.join(PUBLIC_DIR, "og-image.png"), 1200, 630);
    writeFileSync(path.join(BRANDING_DIR, "og-card.png"), readFileSync(path.join(PUBLIC_DIR, "og-image.png")));

    renderHtmlPng(
      tmpDir,
      "banner-x",
      bannerHtml({
        width: 1500,
        height: 500,
        title: "typer.codes",
        subtitle: "practice real syntax across <span>40 languages</span>",
      }),
      path.join(BRANDING_DIR, "banner-x.png"),
      1500,
      500
    );

    renderHtmlPng(
      tmpDir,
      "banner-github",
      bannerHtml({
        width: 1280,
        height: 640,
        title: "typer.codes",
        subtitle: "open source typing benchmark built for <span>coders</span>",
      }),
      path.join(BRANDING_DIR, "banner-github.png"),
      1280,
      640
    );

    renderHtmlPng(
      tmpDir,
      "banner-discord",
      bannerHtml({
        width: 960,
        height: 540,
        title: "typer.codes",
        subtitle: "daily code sprints &amp; <span>1v1 live races</span>",
        showCodeSnippet: false,
      }),
      path.join(BRANDING_DIR, "banner-discord.png"),
      960,
      540
    );

    renderHtmlPng(
      tmpDir,
      "banner-youtube",
      bannerHtml({
        width: 2560,
        height: 1440,
        title: "typer.codes",
        subtitle: "minimalist coding speed benchmark <span>for developers</span>",
        compact: true,
      }),
      path.join(BRANDING_DIR, "banner-youtube.png"),
      2560,
      1440
    );

    // 4. BRANDING.md guide
    const brandingMd = `# typer.codes branding pack

## core colors (typer dark)
| token | hex | role |
| --- | --- | --- |
| \`--bg\` | \`#22242a\` | main canvas background |
| \`--bg-alt\` | \`#191b20\` | recessed surface and cards |
| \`--main\` | \`#a78bfa\` | primary brand violet accent and caret |
| \`--sub\` | \`#66707c\` | muted metadata and untyped text |
| \`--sub-alt\` | \`#31363c\` | hairlines and secondary controls |
| \`--text\` | \`#e6eaef\` | primary foreground ink |
| \`--error\` | \`#e06370\` | typo highlight |

## typography
* brand display: **Lexend Deca** (weight 600, tight tracking)
* code & UI default: **JetBrains Mono** (weight 400)

## asset inventory (\`public/branding/\`)
* \`logo-mark-dark.svg\` / \`logo-mark-dark.png\` (512x512)
* \`logo-mark-light.svg\` / \`logo-mark-light.png\` (512x512)
* \`logo-mark-mono-white.svg\` / \`logo-mark-mono-black.svg\`
* \`wordmark-dark.svg\` / \`wordmark-dark.png\` (1200x360)
* \`wordmark-light.svg\` / \`wordmark-light.png\` (1200x360)
* \`avatar-square.png\` (1024x1024)
* \`banner-x.png\` (1500x500)
* \`banner-github.png\` (1280x640)
* \`banner-discord.png\` (960x540)
* \`banner-youtube.png\` (2560x1440)
* \`og-card.png\` (1200x630)

## bio copy
* **short**: Minimalist typing test for developers across 40 languages, real GitHub code, Syntax DNA drills, and live 1v1 races.
* **handle**: \`@typercodes\` / \`https://typer.codes\`
`;
    writeFileSync(path.join(BRANDING_DIR, "BRANDING.md"), brandingMd, "utf8");
    console.log("Generated favicons, og-image.png, and public/branding/* successfully.");
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
