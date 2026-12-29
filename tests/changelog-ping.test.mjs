import test from "node:test";
import assert from "node:assert/strict";
import { shouldPingChangelog } from "../scripts/post-discord-changelog.mjs";

test("does not ping @changelog pings on patch releases", () => {
  assert.equal(shouldPingChangelog({ version: "v2.31.1" }), false);
  assert.equal(shouldPingChangelog({ version: "2.31.12" }), false);
});

test("pings @changelog pings on minor and major releases", () => {
  assert.equal(shouldPingChangelog({ version: "v2.31.0" }), true);
  assert.equal(shouldPingChangelog({ version: "v3.0.0" }), true);
});

test("respects explicit entry.ping overrides", () => {
  assert.equal(shouldPingChangelog({ version: "v2.32.0", ping: false }), false);
  assert.equal(shouldPingChangelog({ version: "v2.31.2", ping: true }), true);
});

test("CLI override takes precedence over version and entry.ping", () => {
  assert.equal(shouldPingChangelog({ version: "v2.31.1", ping: false }, true), true);
  assert.equal(shouldPingChangelog({ version: "v3.0.0", ping: true }, false), false);
});
