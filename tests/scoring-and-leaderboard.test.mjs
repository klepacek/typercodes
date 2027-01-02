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
