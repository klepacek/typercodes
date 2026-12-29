import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

const result = await build({
  entryPoints: ["src/lib/gamification.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const g = await import(
  `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text, "utf8").toString("base64")}`
);

test("typing tiers extend past 100 wpm with contiguous ranges", () => {
  const ids = g.TYPING_TIERS.map((t) => t.id);
  assert.deepEqual(ids.slice(-5), ["mythical", "legend", "immortal", "godlike", "transcendent"]);
  for (let i = 0; i < g.TYPING_TIERS.length - 1; i++) {
    assert.equal(g.TYPING_TIERS[i].nextWpm, g.TYPING_TIERS[i + 1].minWpm);
  }
  assert.equal(g.TYPING_TIERS.at(-1).nextWpm, null);
});

test("getTypingTier resolves new high-speed ranks", () => {
  assert.equal(g.getTypingTier(99.9).id, "architect");
  assert.equal(g.getTypingTier(100).id, "mythical");
  assert.equal(g.getTypingTier(115).id, "legend");
  assert.equal(g.getTypingTier(130).id, "immortal");
  assert.equal(g.getTypingTier(150).id, "godlike");
  assert.equal(g.getTypingTier(175).id, "transcendent");
  assert.equal(g.getNextTierId("transcendent"), null);
  assert.equal(g.getNextTierId("godlike"), "transcendent");
  assert.equal(g.isValidTierId("legend"), true);
});
