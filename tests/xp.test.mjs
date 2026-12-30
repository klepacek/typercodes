import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateTestXp,
  formatClockDuration,
  formatOrdinalRank,
  getLevelProgress,
  xpForNextLevel,
} from "../src/lib/xp.ts";

test("xpForNextLevel scales linearly from 100 XP at level 1", () => {
  assert.equal(xpForNextLevel(1), 100);
  assert.equal(xpForNextLevel(2), 149);
  assert.equal(xpForNextLevel(3), 198);
});

test("getLevelProgress computes level, remainder, and ratio", () => {
  const l1 = getLevelProgress(0);
  assert.equal(l1.level, 1);
  assert.equal(l1.xpIntoLevel, 0);
  assert.equal(l1.xpForNext, 100);
  assert.equal(l1.progressRatio, 0);

  const l2 = getLevelProgress(100);
  assert.equal(l2.level, 2);
  assert.equal(l2.xpIntoLevel, 0);
  assert.equal(l2.xpForNext, 149);

  const mid = getLevelProgress(175);
  assert.equal(mid.level, 2);
  assert.equal(mid.xpIntoLevel, 75);
  assert.ok(mid.progressRatio > 0.5 && mid.progressRatio < 0.51);
});

test("calculateTestXp matches time typing minus accuracy penalty breakdown", () => {
  const res = calculateTestXp({ durationSec: 60, accuracy: 96 });
  assert.equal(res.total, 111);
  assert.deepEqual(res.breakdown, [
    { label: "time typing", amount: 120 },
    { label: "accuracy penalty", amount: -9 },
  ]);

  const bonus = calculateTestXp({
    durationSec: 30,
    accuracy: 100,
    isDaily: true,
    isNewPb: true,
    streakCurrent: 4,
    isFirstToday: true,
  });
  assert.equal(bonus.total, 60 + 25 + 50 + 35 + 40);
});

test("formatClockDuration and formatOrdinalRank format cleanly", () => {
  assert.equal(formatClockDuration(859), "00:14:19");
  assert.equal(formatClockDuration(0), "00:00:00");
  assert.equal(formatOrdinalRank(1), "1st");
  assert.equal(formatOrdinalRank(2), "2nd");
  assert.equal(formatOrdinalRank(3), "3rd");
  assert.equal(formatOrdinalRank(11), "11th");
  assert.equal(formatOrdinalRank(21), "21st");
});
