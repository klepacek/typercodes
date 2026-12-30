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

test("getMsUntilStreakReset and isStreakUrgent only flag final 6 hours", () => {
  // 01:30 UTC has 22.5h remaining -> not urgent even when atRisk
  const earlyDay = new Date("2026-12-30T01:30:00.000Z");
  assert.equal(streaks.getMsUntilStreakReset(earlyDay, 0), 22.5 * 3600_000);
  assert.equal(streaks.isStreakUrgent(true, earlyDay, 0), false);

  // 19:30 UTC has 4.5h remaining -> urgent when atRisk
  const lateDay = new Date("2026-12-30T19:30:00.000Z");
  assert.equal(streaks.getMsUntilStreakReset(lateDay, 0), 4.5 * 3600_000);
  assert.equal(streaks.isStreakUrgent(true, lateDay, 0), true);

  // Exact 6h boundary -> urgent when atRisk
  const sixHoursLeft = new Date("2026-12-30T18:00:00.000Z");
  assert.equal(streaks.isStreakUrgent(true, sixHoursLeft, 0), true);

  // Not at risk -> never urgent even with 1h left
  const oneHourLeft = new Date("2026-12-30T23:00:00.000Z");
  assert.equal(streaks.isStreakUrgent(false, oneHourLeft, 0), false);

  // Timezone offset check: 2026-12-30T17:30:00Z is 18:30 in CET (+60) -> 5.5h left
  const cetLate = new Date("2026-12-30T17:30:00.000Z");
  assert.equal(streaks.isStreakUrgent(true, cetLate, 0), false);
  assert.equal(streaks.isStreakUrgent(true, cetLate, 60), true);
});

test("streak helpers honor positive and negative timezone offsets across midnight", () => {
  // 2026-12-29T23:30:00Z is already 2026-12-30 00:30 in CET (+60) and still 2026-12-29 18:30 in EST (-300)
  const lateUtc = new Date("2026-12-29T23:30:00.000Z");

  // CET (+60) sees lastDay=2026-12-29 as yesterday (at risk)
  const cetStreak = streaks.resolveEffectiveStreak(5, 5, "2026-12-29", lateUtc, 60);
  assert.equal(cetStreak.activeToday, false);
  assert.equal(cetStreak.atRisk, true);

  // EST (-300) sees lastDay=2026-12-29 as today (secured)
  const estStreak = streaks.resolveEffectiveStreak(5, 5, "2026-12-29", lateUtc, -300);
  assert.equal(estStreak.activeToday, true);
  assert.equal(estStreak.atRisk, false);

  // nextStreakState increments in CET (+60) to 2026-12-30, holds in EST (-300) on 2026-12-29
  assert.deepEqual(streaks.nextStreakState(5, 5, "2026-12-29", lateUtc, 60), {
    current: 6,
    longest: 6,
    lastDay: "2026-12-30",
  });
  assert.deepEqual(streaks.nextStreakState(5, 5, "2026-12-29", lateUtc, -300), {
    current: 5,
    longest: 5,
    lastDay: "2026-12-29",
  });

  // Countdown to next local midnight
  assert.equal(streaks.getStreakResetCountdown(lateUtc, 60), "23h 30m");
  assert.equal(streaks.getStreakResetCountdown(lateUtc, -300), "5h 30m");

  // Recent days strip ends on local day
  const cetDays = streaks.getRecentStreakDays({ "2026-12-30": 1 }, lateUtc, 7, 60);
  assert.equal(cetDays[6].date, "2026-12-30");
  assert.equal(cetDays[6].active, true);
  const estDays = streaks.getRecentStreakDays({ "2026-12-29": 1 }, lateUtc, 7, -300);
  assert.equal(estDays[6].date, "2026-12-29");
  assert.equal(estDays[6].active, true);
});
