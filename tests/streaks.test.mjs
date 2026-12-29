import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadStreaks() {
  const result = await build({
    entryPoints: ["src/lib/streaks.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const streaks = await loadStreaks();

test("resolveEffectiveStreak handles active, atRisk, and lapsed states", () => {
  const now = new Date("2026-12-29T12:00:00.000Z");
  const today = streaks.resolveEffectiveStreak(5, 8, "2026-12-29", now);
  assert.equal(today.current, 5);
  assert.equal(today.activeToday, true);
  assert.equal(today.atRisk, false);

  const yesterday = streaks.resolveEffectiveStreak(5, 8, "2026-12-28", now);
  assert.equal(yesterday.current, 5);
  assert.equal(yesterday.activeToday, false);
  assert.equal(yesterday.atRisk, true);

  const lapsed = streaks.resolveEffectiveStreak(5, 8, "2026-12-26", now);
  assert.equal(lapsed.current, 0);
  assert.equal(lapsed.longest, 8);
  assert.equal(lapsed.atRisk, false);
});

test("nextStreakState increments, holds on same day, and resets after gap", () => {
  const now = new Date("2026-12-29T12:00:00.000Z");
  assert.deepEqual(streaks.nextStreakState(4, 4, "2026-12-28", now), {
    current: 5,
    longest: 5,
    lastDay: "2026-12-29",
  });
  assert.deepEqual(streaks.nextStreakState(4, 6, "2026-12-29", now), {
    current: 4,
    longest: 6,
    lastDay: "2026-12-29",
  });
  assert.deepEqual(streaks.nextStreakState(4, 6, "2026-12-20", now), {
    current: 1,
    longest: 6,
    lastDay: "2026-12-29",
  });
});

test("getNextStreakMilestone finds next target and clamps progress", () => {
  assert.deepEqual(streaks.getNextStreakMilestone(0), {
    target: 3,
    remaining: 3,
    progress: 0,
  });
  assert.deepEqual(streaks.getNextStreakMilestone(3), {
    target: 7,
    remaining: 4,
    progress: 3 / 7,
  });
  assert.equal(streaks.getNextStreakMilestone(365), null);
});

test("getStreakResetCountdown formats time until next UTC midnight", () => {
  assert.equal(
    streaks.getStreakResetCountdown(new Date("2026-12-29T14:35:00.000Z")),
    "9h 25m"
  );
  assert.equal(
    streaks.getStreakResetCountdown(new Date("2026-12-29T23:45:00.000Z")),
    "15m"
  );
});

test("getRecentStreakDays returns 7 UTC days ending today", () => {
  const now = new Date("2026-12-29T12:00:00.000Z");
  const days = streaks.getRecentStreakDays(
    { "2026-12-29": 2, "2026-12-27": 1 },
    now,
    7
  );
  assert.equal(days.length, 7);
  assert.equal(days[0].date, "2026-12-23");
  assert.equal(days[6].date, "2026-12-29");
  assert.equal(days[6].isToday, true);
  assert.equal(days[6].active, true);
  assert.equal(days[5].active, false);
  assert.equal(days[4].active, true);
});
