import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadOgPng() {
  const result = await build({
    entryPoints: ["src/lib/ogPng.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const og = await loadOgPng();

function assertValidPng1200x630(bytes) {
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 5000);
  // PNG signature
  assert.deepEqual(
    Array.from(bytes.subarray(0, 8)),
    [137, 80, 78, 71, 13, 10, 26, 10]
  );
  // IHDR width/height
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(view.getUint32(16, false), 1200);
  assert.equal(view.getUint32(20, false), 630);
}

test("renderProfileOgPng renders valid 1200x630 PNGs for all banner presets", async () => {
  for (const preset of ["none", "horizon", "accent", "dots", "grid", "code"]) {
    const png = await og.renderProfileOgPng({
      username: "klepacek",
      rankLabel: "Architect",
      isChampion: preset === "code",
      bestWpm: 88,
      avgAcc: 93.6,
      tests: 292,
      streak: 18,
      bannerPreset: preset,
      subtitle: "full-stack developer & information technology student",
    });
    assertValidPng1200x630(png);
  }
});

test("renderResultOgPng renders valid 1200x630 PNG with badges", async () => {
  const png = await og.renderResultOgPng({
    username: "klepacek",
    languageName: "TypeScript",
    modeLabel: "time 30",
    wpm: 112,
    rawWpm: 118,
    accuracy: 97.4,
    consistency: 86,
    durationSec: 30,
    isPb: true,
    isDaily: true,
    hasReplay: true,
  });
  assertValidPng1200x630(png);
});

test("renderChallengeOgPng renders valid 1200x630 PNG", async () => {
  const png = await og.renderChallengeOgPng({
    creatorName: "klepacek",
    languageName: "Rust",
    targetWpm: 104,
    accuracy: 96.2,
    durationSec: 30,
    modeLabel: "time 30",
  });
  assertValidPng1200x630(png);
});
