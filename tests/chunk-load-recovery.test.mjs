import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import test from "node:test";

const recoveryScript = await readFile(
  new URL("../public/chunk-load-recovery.js", import.meta.url),
  "utf8"
);

function createHarness({ now = 100_000, storageThrows = false } = {}) {
  const listeners = new Map();
  const values = new Map();
  let reloadCount = 0;

  const sessionStorage = {
    getItem(key) {
      if (storageThrows) throw new Error("storage unavailable");
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      if (storageThrows) throw new Error("storage unavailable");
      values.set(key, value);
    },
  };

  const window = {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    sessionStorage,
    location: {
      reload() {
        reloadCount += 1;
      },
    },
  };

  runInNewContext(recoveryScript, {
    window,
    Date: { now: () => now },
  });

  return {
    dispatch() {
      let prevented = false;
      listeners.get("vite:preloadError")({
        preventDefault() {
          prevented = true;
        },
      });
      return prevented;
    },
    get reloadCount() {
      return reloadCount;
    },
    values,
  };
}

test("reloads once after a failed dynamic import", () => {
  const harness = createHarness();

  assert.equal(harness.dispatch(), true);
  assert.equal(harness.reloadCount, 1);
  assert.equal(
    harness.values.get("typercodes:chunk-reload-at"),
    "100000"
  );
});

test("does not create a reload loop during the retry window", () => {
  const harness = createHarness();

  harness.dispatch();
  assert.equal(harness.dispatch(), false);
  assert.equal(harness.reloadCount, 1);
});

test("allows a new recovery attempt after the retry window", () => {
  const harness = createHarness();

  harness.dispatch();

  const laterHarness = createHarness({ now: 131_000 });
  laterHarness.values.set(
    "typercodes:chunk-reload-at",
    harness.values.get("typercodes:chunk-reload-at")
  );

  assert.equal(laterHarness.dispatch(), true);
  assert.equal(laterHarness.reloadCount, 1);
});

test("does not reload when session storage is unavailable", () => {
  const harness = createHarness({ storageThrows: true });

  assert.equal(harness.dispatch(), false);
  assert.equal(harness.reloadCount, 0);
});
