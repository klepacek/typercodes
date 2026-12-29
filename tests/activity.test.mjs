import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadActivity() {
  const result = await build({
    entryPoints: ["src/lib/activity.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const { ACTIVE_WINDOW_MS, isUserRecentlyActive, formatLastActive } = await loadActivity();

test("isUserRecentlyActive respects 5-minute window and rejects invalid values", () => {
  const now = Date.parse("2026-12-29T12:00:00.000Z");
  assert.equal(ACTIVE_WINDOW_MS, 5 * 60 * 1000);
  assert.equal(isUserRecentlyActive(null, now), false);
  assert.equal(isUserRecentlyActive(undefined, now), false);
  assert.equal(isUserRecentlyActive("not-a-date", now), false);
  assert.equal(isUserRecentlyActive("2026-12-29T11:58:00.000Z", now), true);
  assert.equal(isUserRecentlyActive("2026-12-29T11:55:00.000Z", now), true);
  assert.equal(isUserRecentlyActive("2026-12-29T11:54:59.000Z", now), false);
});

test("formatLastActive returns concise relative labels", () => {
  const now = Date.parse("2026-12-29T12:00:00.000Z");
  assert.equal(formatLastActive(null, now), "never");
  assert.equal(formatLastActive("invalid", now), "never");
  assert.equal(formatLastActive("2026-12-29T11:57:00.000Z", now), "active now");
  assert.equal(formatLastActive("2026-12-29T11:45:00.000Z", now), "15m ago");
  assert.equal(formatLastActive("2026-12-29T09:00:00.000Z", now), "3h ago");
  assert.equal(formatLastActive("2026-12-27T12:00:00.000Z", now), "2d ago");
});
