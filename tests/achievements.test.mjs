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

const langs = await loadModule("src/lib/languages.ts");
const gam = await loadModule("src/lib/gamification.ts");

test("CORE_CODE_LANGUAGES excludes shell and data/config languages", () => {
  assert.equal(langs.isCoreCodeLanguage("typescript"), true);
  assert.equal(langs.isCoreCodeLanguage("python"), true);
  assert.equal(langs.isCoreCodeLanguage("rust"), true);
  assert.equal(langs.isCoreCodeLanguage("cli"), false);
  assert.equal(langs.isCoreCodeLanguage("bash"), false);
  assert.equal(langs.isCoreCodeLanguage("powershell"), false);
  assert.equal(langs.isCoreCodeLanguage("yaml"), false);
  assert.equal(langs.isCoreCodeLanguage("sql"), false);
  assert.equal(langs.isCoreCodeLanguage("toml"), false);
  assert.equal(langs.isCoreCodeLanguage("dockerfile"), false);
  assert.equal(langs.CORE_CODE_LANGUAGES.length + langs.NON_CORE_LANGUAGES.length, langs.LANGUAGES.length);
  assert.equal(langs.CORE_CODE_LANGUAGES.length, 28);
  assert.match(langs.coreCodeLanguagesSql("r"), /r\.language NOT IN \(/);
  assert.match(langs.coreCodeLanguagesSql("r"), /'cli'/);
});

test("computeAchievements unlocks all new achievement categories", () => {
  const all = gam.computeAchievements({
    username: "tester",
    totalTests: 1000,
    bestWpm: 225,
    maxAccuracy: 100,
    totalTimeSec: 1500 * 60,
    distinctLanguages: 40,
    githubTests: 50,
    perfectRuns: 25,
    maxConsistency: 96,
    longestStreak: 100,
    dailyTests: 30,
  });
  const byId = new Map(all.map((a) => [a.id, a]));
  assert.ok(gam.ALL_ACHIEVEMENT_DEFS.length >= 42);
  for (const id of [
    "runs_100",
    "runs_250",
    "runs_500",
    "runs_1000",
    "speed_120",
    "speed_150",
    "speed_180",
    "speed_220",
    "perfect_5",
    "perfect_25",
    "cons_90",
    "cons_95",
    "polyglot_10",
    "polyglot_20",
    "polyglot_40",
    "github_10",
    "github_50",
    "marathon_60",
    "marathon_300",
    "marathon_1440",
    "streak_3",
    "streak_7",
    "streak_30",
    "streak_100",
    "daily_1",
    "daily_7",
    "daily_30",
  ]) {
    assert.equal(byId.get(id)?.unlocked, true, `expected ${id} to be unlocked`);
  }
});

test("computeAchievements keeps new achievements locked when stats are low", () => {
  const all = gam.computeAchievements({
    username: "newbie",
    totalTests: 1,
    bestWpm: 45,
    maxAccuracy: 95,
    totalTimeSec: 60,
    distinctLanguages: 1,
    githubTests: 0,
  });
  const byId = new Map(all.map((a) => [a.id, a]));
  assert.equal(byId.get("first_run")?.unlocked, true);
  assert.equal(byId.get("runs_100")?.unlocked, false);
  assert.equal(byId.get("speed_120")?.unlocked, false);
  assert.equal(byId.get("perfect_5")?.unlocked, false);
  assert.equal(byId.get("cons_90")?.unlocked, false);
  assert.equal(byId.get("streak_3")?.unlocked, false);
  assert.equal(byId.get("daily_1")?.unlocked, false);
});
