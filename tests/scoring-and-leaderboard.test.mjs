import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function importTs(entryPoint) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text, "utf8").toString("base64")}`
  );
}

const scoring = await importTs("src/lib/scoring.ts");
const replay = await importTs("src/lib/replay.ts");

test("computeCharStats excludes auto-inserted indentation indices", () => {
  const target = "def f():\n    x = 1";
  const typed = "def f():\n    x = 1";
  const auto = new Set([9, 10, 11, 12]);
  const withAuto = scoring.computeCharStats(typed, target, auto);
  const withoutAuto = scoring.computeCharStats(typed, target);
  assert.equal(withoutAuto.correct, 18);
  assert.equal(withAuto.correct, 14);
  assert.equal(withAuto.incorrect, 0);
  assert.equal(withAuto.extra, 0);
  assert.equal(withAuto.missed, 0);
});

test("isStandardLeaderboardRun filters custom time durations", () => {
  assert.equal(scoring.isStandardLeaderboardRun("time", "15"), true);
  assert.equal(scoring.isStandardLeaderboardRun("time", "30"), true);
  assert.equal(scoring.isStandardLeaderboardRun("time", "60"), true);
  assert.equal(scoring.isStandardLeaderboardRun("time", "120"), true);
  assert.equal(scoring.isStandardLeaderboardRun("time", "5"), false);
  assert.equal(scoring.isStandardLeaderboardRun("time", "10"), false);
  assert.equal(scoring.isStandardLeaderboardRun("time", "45"), false);
  assert.equal(scoring.isStandardLeaderboardRun("custom", "custom"), false);
  assert.equal(scoring.isStandardLeaderboardRun("zen", "zen"), false);
  assert.equal(scoring.isStandardLeaderboardRun("lines", "12"), true);
  assert.equal(scoring.isStandardLeaderboardRun("lines", "10"), false);
  assert.equal(scoring.isStandardLeaderboardRun("daily", "daily"), true);
});

test("isLeaderboardEligible enforces minimum 10 minutes typed", () => {
  assert.equal(scoring.MIN_LEADERBOARD_TIME_SEC, 600);
  assert.equal(scoring.isLeaderboardEligible(0), false);
  assert.equal(scoring.isLeaderboardEligible(599), false);
  assert.equal(scoring.isLeaderboardEligible(599.9), false);
  assert.equal(scoring.isLeaderboardEligible(600), true);
  assert.equal(scoring.isLeaderboardEligible(3600), true);
  assert.equal(scoring.formatExactSpeed(73.184, "wpm"), "73.18");
});

test("compileReplayTimeline excludes auto-indent spaces from keystrokes and correctChars", () => {
  const target = "a:\n    b";
  const frames = [
    [100, "a"],
    [100, ":"],
    [100, "\n    "],
    [100, "b"],
  ];
  const compiled = replay.compileReplayTimeline(target, frames);
  const last = compiled.steps.at(-1);
  assert.equal(last.typed, target);
  assert.equal(last.keystrokes, 4); // a, :, \n, b (not the 4 auto-indent spaces)
  assert.equal(last.correctChars, 4);
  assert.equal(last.errors, 0);
});

test("evaluateAntiCheat auto-excludes key-spam without false-positive flagging", () => {
  // Real screenshot case: 7 wpm / 424 raw, 1.6% accuracy, 17/1044/0/280 chars over 30s
  const spamReport = scoring.evaluateAntiCheat({
    wpm: 7,
    rawWpm: 424,
    cpm: 34,
    accuracy: 1.6,
    consistency: 95.1,
    charsCorrect: 17,
    charsIncorrect: 1044,
    charsExtra: 0,
    charsMissed: 280,
    durationSec: 30,
    language: "python",
    mode: "time",
    subMode: "30",
    source: "procedural",
  });
  assert.equal(spamReport.outcome, "invalid");
  assert.equal(spamReport.isInvalid, true);
  assert.equal(spamReport.isFlagged, false);
});

test("evaluateAntiCheat exempts practice/funbox/custom runs and requires multi-signal for high risk", () => {
  const practiceReport = scoring.evaluateAntiCheat({
    wpm: 280,
    rawWpm: 285,
    accuracy: 98,
    charsCorrect: 400,
    charsIncorrect: 8,
    charsExtra: 0,
    charsMissed: 0,
    durationSec: 18,
    mode: "time",
    subMode: "30",
    practiceOnly: true,
  });
  assert.equal(practiceReport.outcome, "exempt");
  assert.equal(practiceReport.isFlagged, false);

  // Single timing anomaly alone caps at medium (not high risk)
  const singleSignal = scoring.evaluateAntiCheat({
    wpm: 120,
    rawWpm: 124,
    accuracy: 97,
    charsCorrect: 150,
    charsIncorrect: 5,
    charsExtra: 0,
    charsMissed: 0,
    durationSec: 15,
    mode: "time",
    subMode: "15",
    telemetry: {
      intervalSampleCount: 80,
      intervalStdDevMs: 4.5,
    },
  });
  assert.equal(singleSignal.isFlagged, true);
  assert.equal(singleSignal.severity, "medium");

  // Multiple independent categories (timing + replay/timeline consistency) elevate to high risk
  const multiSignal = scoring.evaluateAntiCheat({
    wpm: 165,
    rawWpm: 165,
    accuracy: 99,
    consistency: 99.1,
    charsCorrect: 210,
    charsIncorrect: 2,
    charsExtra: 0,
    charsMissed: 0,
    durationSec: 15,
    mode: "time",
    subMode: "15",
    telemetry: {
      intervalSampleCount: 80,
      intervalStdDevMs: 3.5,
      intervalMeanMs: 22,
    },
    timeline: Array.from({ length: 12 }, (_, idx) => ({
      sec: idx + 1,
      wpm: 165,
      raw: 165,
      errors: 0,
    })),
  });
  assert.equal(multiSignal.isFlagged, true);
  assert.equal(multiSignal.severity, "high");
  assert.ok(new Set(multiSignal.signals.map((s) => s.category)).size >= 2);
});

test("resolveLeaderboardEligibility respects admin include/exclude overrides", () => {
  assert.equal(scoring.normalizeLeaderboardOverride("include"), "include");
  assert.equal(scoring.normalizeLeaderboardOverride("exclude"), "exclude");
  assert.equal(scoring.normalizeLeaderboardOverride("invalid"), "auto");
  assert.equal(scoring.normalizeLeaderboardOverride(undefined), "auto");

  // Auto enforces 10-minute minimum
  assert.equal(scoring.resolveLeaderboardEligibility(45, "auto"), false);
  assert.equal(scoring.resolveLeaderboardEligibility(600, "auto"), true);

  // Admin force-include overrides short typing time
  assert.equal(scoring.resolveLeaderboardEligibility(0, "include"), true);
  assert.equal(scoring.resolveLeaderboardEligibility(45, "include"), true);

  // Admin exclude blocks even veteran accounts
  assert.equal(scoring.resolveLeaderboardEligibility(3600, "exclude"), false);
  assert.equal(scoring.resolveLeaderboardEligibility(45, "exclude"), false);
});
