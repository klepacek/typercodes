import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadModule(entryPoint, external = []) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
    external,
    plugins: [
      {
        name: "stub-runtime-deps",
        setup(b) {
          if (entryPoint === "src/lib/discord.ts") {
            b.onResolve({ filter: /^\.\/(db|env)$/ }, (args) => ({
              path: args.path,
              namespace: "stub",
            }));
            b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
              contents: `
                export const getDb = async () => { throw new Error("stub"); };
                export const getLeaderboardChampionUserId = async () => null;
                export const getSiteSettings = async () => ({ supporters: [] });
                export const getEnvVar = async () => "";
              `,
              loader: "js",
            }));
          }
        },
      },
    ],
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const gamification = await loadModule("src/lib/gamification.ts");
const discord = await loadModule("src/lib/discord.ts");
const db = await loadModule("src/lib/db/index.ts", ["better-sqlite3", "cloudflare:workers"]);

test("isWithinOgAutoGrantWindow enforces Feb 1, 2027 UTC cutoff", () => {
  assert.equal(gamification.OG_AUTO_GRANT_UNTIL_ISO, "2027-02-01T00:00:00.000Z");
  assert.equal(gamification.isWithinOgAutoGrantWindow(new Date("2026-12-29T12:00:00.000Z")), true);
  assert.equal(gamification.isWithinOgAutoGrantWindow(new Date("2027-01-31T23:59:59.999Z")), true);
  assert.equal(gamification.isWithinOgAutoGrantWindow(new Date("2027-02-01T00:00:00.000Z")), false);
  assert.equal(gamification.isWithinOgAutoGrantWindow(new Date("2027-02-02T00:00:00.000Z")), false);
});

test("describeUserTag returns dedicated OG tooltip copy", () => {
  const desc = gamification.describeUserTag({ label: "OG" });
  assert.equal(desc.heading, "OG");
  assert.match(desc.detail, /Feb 1, 2027/);
});

test("MANAGED_DISCORD_ROLES includes OG and Partner", () => {
  assert.ok(discord.MANAGED_DISCORD_ROLES.includes("OG"));
  assert.ok(discord.MANAGED_DISCORD_ROLES.includes("Partner"));
});

test("computeDesiredDiscordRoleNames toggles OG based on isOg flag", () => {
  const withOg = discord.computeDesiredDiscordRoleNames({
    username: "alice",
    role: "user",
    bestWpm: 95,
    isChampion: false,
    supporters: [],
    isOg: true,
  });
  assert.ok(withOg.includes("OG"));
  assert.ok(withOg.includes("80+ WPM"));

  const withoutOg = discord.computeDesiredDiscordRoleNames({
    username: "alice",
    role: "user",
    bestWpm: 95,
    isChampion: false,
    supporters: [],
    isOg: false,
  });
  assert.equal(withoutOg.includes("OG"), false);
  assert.ok(withoutOg.includes("80+ WPM"));
});

test("computeDesiredDiscordRoleNames toggles Partner based on isPartner flag", () => {
  const withPartner = discord.computeDesiredDiscordRoleNames({
    username: "creator",
    role: "user",
    bestWpm: 110,
    isChampion: false,
    supporters: [],
    isPartner: true,
  });
  assert.ok(withPartner.includes("Partner"));
  assert.ok(withPartner.includes("100+ WPM"));

  const withoutPartner = discord.computeDesiredDiscordRoleNames({
    username: "creator",
    role: "user",
    bestWpm: 110,
    isChampion: false,
    supporters: [],
    isPartner: false,
  });
  assert.equal(withoutPartner.includes("Partner"), false);
});

test("parsePrivacy defaults showOgTag to true and respects false", () => {
  assert.equal(db.parsePrivacy(null).showOgTag, true);
  assert.equal(db.parsePrivacy(JSON.stringify({ isPrivate: false })).showOgTag, true);
  assert.equal(db.parsePrivacy(JSON.stringify({ showOgTag: true })).showOgTag, true);
  assert.equal(db.parsePrivacy(JSON.stringify({ showOgTag: false })).showOgTag, false);
});
