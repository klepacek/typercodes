import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadModule(entryPoint) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const genMod = await loadModule("src/lib/generator/index.ts");
const funboxMod = await loadModule("src/lib/funboxes.ts");
const langMod = await loadModule("src/lib/languages.ts");

test("strict lines mode hits exact line count for 6, 12, 24, and 40 lines", () => {
  for (const targetLines of [6, 12, 24, 40]) {
    for (const language of ["typescript", "python", "rust", "go"]) {
      const snippet = genMod.generateProceduralSnippet({
        language,
        targetLines,
        strictLineCount: true,
        includeComments: true,
        seed: 1000 + targetLines,
      });
      const actualLines = snippet.code.split("\n").length;
      assert.equal(
        actualLines,
        targetLines,
        `${language} strict lines(${targetLines}) returned ${actualLines}`
      );
    }
  }
});

test("drill slowest includes each of top 3 weak pairs at least 3 times", () => {
  const weakSymbols = ["=>", "::", "!="];
  for (const language of ["typescript", "python", "rust"]) {
    const snippet = genMod.generateProceduralSnippet({
      language,
      targetLines: 12,
      weakSymbols,
      seed: 4242,
    });
    for (const sym of weakSymbols) {
      const count = snippet.code.split(sym).length - 1;
      assert.ok(
        count >= 3,
        `${language} drill should contain '${sym}' at least 3 times, got ${count}`
      );
    }
  }
});

test("language metadata tags core vs beta tiers cleanly", () => {
  assert.ok(Array.isArray(langMod.LANGUAGES) && langMod.LANGUAGES.length > 0);
  const core = langMod.LANGUAGES.filter((l) => l.tier === "core");
  const beta = langMod.LANGUAGES.filter((l) => l.tier === "beta");
  assert.ok(core.length >= 4, "Expected at least 4 core languages");
  assert.ok(beta.length >= 1, "Expected beta-tiered languages");
});

test("funbox conflict exclusivity blocks incompatible stacking cleanly", () => {
  let active = [];
  active = funboxMod.toggleFunboxWithRules(active, "all_caps");
  assert.deepEqual(active, ["all_caps"]);

  // Conflicting casing funbox cannot stack with all_caps
  assert.ok(
    funboxMod.getFunboxConflict("random_case", active) !== null,
    "random_case should conflict with all_caps"
  );

  // Non-conflicting visual funbox stacks cleanly
  assert.equal(funboxMod.getFunboxConflict("crt", active), null);
  active = funboxMod.toggleFunboxWithRules(active, "crt");
  assert.deepEqual(active, ["all_caps", "crt"]);
});
