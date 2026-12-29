import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadScoring() {
  const result = await build({
    entryPoints: ["src/lib/scoring.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const scoring = await loadScoring();

test("calcWpm, calcRawWpm, calcCpm, and calcAccuracy compute expected metrics", () => {
  assert.equal(scoring.calcWpm(250, 60), 50);
  assert.equal(scoring.calcRawWpm(300, 60), 60);
  assert.equal(scoring.calcCpm(250, 60), 250);
  assert.equal(scoring.calcAccuracy(95, 100), 95);
  assert.equal(scoring.calcAccuracy(0, 0), 100);
});

test("calcConsistency stays bounded and high for steady pace", () => {
  assert.equal(scoring.calcConsistency([60, 60, 60, 60]), 100);
  const uneven = scoring.calcConsistency([20, 80, 20, 80]);
  assert.ok(uneven >= 0 && uneven < 70, `expected uneven consistency < 70, got ${uneven}`);
});

test("getIncompleteTestReason rejects short or tiny runs", () => {
  assert.equal(
    scoring.getIncompleteTestReason({
      durationSec: 15,
      charsCorrect: 1,
      charsIncorrect: 0,
      charsExtra: 0,
    }),
    "too few characters typed"
  );
  assert.equal(
    scoring.getIncompleteTestReason({
      durationSec: 1.2,
      charsCorrect: 12,
      charsIncorrect: 0,
      charsExtra: 0,
    }),
    "test too short"
  );
  assert.equal(
    scoring.getIncompleteTestReason({
      durationSec: 15,
      charsCorrect: 40,
      charsIncorrect: 2,
      charsExtra: 0,
    }),
    null
  );
});

test("evaluateAntiCheat accepts clean human runs and allows slight raw<net tolerance", () => {
  const clean = scoring.evaluateAntiCheat({
    wpm: 80,
    rawWpm: 77,
    cpm: 400,
    accuracy: 96,
    consistency: 82,
    durationSec: 30,
    charsCorrect: 200,
    charsIncorrect: 8,
    charsExtra: 0,
    mode: "time",
    subMode: "30",
    telemetry: {
      untrustedEvents: 0,
      maxBurstChars: 2,
      pasteAttempts: 0,
      intervalSampleCount: 100,
      intervalStdDevMs: 42,
    },
  });
  assert.equal(clean.isFlagged, false);
});

test("evaluateAntiCheat flags impossible speed and tampered wpm", () => {
  const fast = scoring.evaluateAntiCheat({
    wpm: 310,
    rawWpm: 340,
    cpm: 1550,
    accuracy: 100,
    consistency: 99,
    durationSec: 15,
    charsCorrect: 388,
    charsIncorrect: 0,
    charsExtra: 0,
    mode: "time",
    subMode: "15",
  });
  assert.equal(fast.isFlagged, true);

  const mismatch = scoring.evaluateAntiCheat({
    wpm: 150,
    rawWpm: 155,
    cpm: 750,
    accuracy: 100,
    consistency: 90,
    durationSec: 30,
    charsCorrect: 50,
    charsIncorrect: 0,
    charsExtra: 0,
    mode: "time",
    subMode: "30",
  });
  assert.equal(mismatch.isFlagged, true);
});
