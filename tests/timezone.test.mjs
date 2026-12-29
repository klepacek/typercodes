import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadTimezone() {
  const result = await build({
    entryPoints: ["src/lib/timezone.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const tz = await loadTimezone();

test("parseTzOffsetMinutes parses valid offsets, clamps bounds, and handles invalid input", () => {
  assert.equal(tz.parseTzOffsetMinutes(60), 60);
  assert.equal(tz.parseTzOffsetMinutes("-300"), -300);
  assert.equal(tz.parseTzOffsetMinutes(0), 0);
  assert.equal(tz.parseTzOffsetMinutes(9999), 840);
  assert.equal(tz.parseTzOffsetMinutes(-9999), -720);
  assert.equal(tz.parseTzOffsetMinutes("not-a-number"), 0);
  assert.equal(tz.parseTzOffsetMinutes(null), 0);
  assert.equal(tz.parseTzOffsetMinutes(undefined), 0);
  assert.equal(tz.parseTzOffsetMinutes(""), 0);
  assert.equal(tz.parseTzOffsetMinutes(60.9), 60);
});

test("toSqliteOffsetModifier produces strictly formatted SQLite modifiers", () => {
  assert.equal(tz.toSqliteOffsetModifier(60), "+60 minutes");
  assert.equal(tz.toSqliteOffsetModifier(-300), "-300 minutes");
  assert.equal(tz.toSqliteOffsetModifier(0), "+0 minutes");
  assert.equal(tz.toSqliteOffsetModifier(1000), "+840 minutes");
  assert.equal(tz.toSqliteOffsetModifier(-1000), "-720 minutes");
});

test("dayStringForOffset shifts across UTC midnight boundaries", () => {
  const lateUtc = new Date("2026-12-29T23:30:00.000Z");
  assert.equal(tz.dayStringForOffset(lateUtc, 0), "2026-12-29");
  assert.equal(tz.dayStringForOffset(lateUtc, 60), "2026-12-30"); // CET
  assert.equal(tz.dayStringForOffset(lateUtc, -300), "2026-12-29"); // EST

  const earlyUtc = new Date("2026-12-30T02:30:00.000Z");
  assert.equal(tz.dayStringForOffset(earlyUtc, 0), "2026-12-30");
  assert.equal(tz.dayStringForOffset(earlyUtc, -300), "2026-12-29"); // EST
  assert.equal(tz.dayStringForOffset(earlyUtc, 540), "2026-12-30"); // JST
});

test("resolveValidatedLocalDate allows [-1, +1] days around server UTC and rejects bad inputs", () => {
  const now = new Date("2026-12-29T12:00:00.000Z");
  assert.equal(tz.resolveValidatedLocalDate("2026-12-28", now), "2026-12-28");
  assert.equal(tz.resolveValidatedLocalDate("2026-12-29", now), "2026-12-29");
  assert.equal(tz.resolveValidatedLocalDate("2026-12-30", now), "2026-12-30");

  // Out of bounds (±2 days) falls back to server UTC
  assert.equal(tz.resolveValidatedLocalDate("2026-12-27", now), "2026-12-29");
  assert.equal(tz.resolveValidatedLocalDate("2026-12-31", now), "2026-12-29");

  // Invalid format or impossible calendar date falls back to server UTC
  assert.equal(tz.resolveValidatedLocalDate("2026-02-31", now), "2026-12-29");
  assert.equal(tz.resolveValidatedLocalDate("not-a-date", now), "2026-12-29");
  assert.equal(tz.resolveValidatedLocalDate(null, now), "2026-12-29");
});
