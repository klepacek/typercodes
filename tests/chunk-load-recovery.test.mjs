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
    window,
    dispatch(type = "vite:preloadError", extra = {}) {
      let prevented = false;
      listeners.get(type)({
        ...extra,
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

test("recovers from Safari unhandledrejection dynamic import failure", () => {
  const harness = createHarness();

  const prevented = harness.dispatch("unhandledrejection", {
    reason: new TypeError("Importing a module script failed."),
  });
  assert.equal(prevented, true);
  assert.equal(harness.reloadCount, 1);
});

test("recovers from Chromium unhandledrejection dynamic import failure", () => {
  const harness = createHarness();

  const prevented = harness.dispatch("unhandledrejection", {
    reason: new TypeError(
      "Failed to fetch dynamically imported module: https://typer.codes/_next/static/chunks/old.js"
    ),
  });
  assert.equal(prevented, true);
  assert.equal(harness.reloadCount, 1);
});

test("recovers from capture-phase static chunk script error", () => {
  const harness = createHarness();

  harness.dispatch("error", {
    target: {
      tagName: "SCRIPT",
      src: "https://typer.codes/_next/static/chunks/CceSDMcy.js",
    },
  });
  assert.equal(harness.reloadCount, 1);
});

test("window.__tcRecoverChunkError ignores unrelated errors and respects retry window", () => {
  const harness = createHarness();

  assert.equal(
    harness.window.__tcRecoverChunkError(new Error("Cannot read properties of undefined")),
    false
  );
  assert.equal(harness.reloadCount, 0);

  assert.equal(
    harness.window.__tcRecoverChunkError(new TypeError("Importing a module script failed.")),
    true
  );
  assert.equal(harness.reloadCount, 1);

  assert.equal(
    harness.window.__tcRecoverChunkError(new TypeError("Importing a module script failed.")),
    false
  );
  assert.equal(harness.reloadCount, 1);
});
