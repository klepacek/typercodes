import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadUnsubscribe() {
  const result = await build({
    entryPoints: ["src/lib/unsubscribe.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
    external: ["cloudflare:workers"],
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const unsub = await loadUnsubscribe();
const SECRET = "test-unsubscribe-secret-key-1234567890";

test("createStreakUnsubscribeToken and verifyStreakUnsubscribeToken round-trip", async () => {
  const token = await unsub.createStreakUnsubscribeToken("user-abc-123", SECRET, 3600);
  assert.equal(token.split(".").length, 2);

  const res = await unsub.verifyStreakUnsubscribeToken(token, SECRET);
  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.userId, "user-abc-123");
  }
});

test("verifyStreakUnsubscribeToken rejects expired, tampered, and wrong-secret tokens", async () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const token = await unsub.createStreakUnsubscribeToken("user-xyz", SECRET, 60);

  // Expired
  const expired = await unsub.verifyStreakUnsubscribeToken(token, SECRET, nowSec + 120);
  assert.equal(expired.valid, false);

  // Wrong secret
  const wrongSecret = await unsub.verifyStreakUnsubscribeToken(token, "other-secret-key-999999");
  assert.equal(wrongSecret.valid, false);

  // Tampered payload
  const [payload, sig] = token.split(".");
  const tamperedPayload = payload.slice(0, -1) + (payload.endsWith("a") ? "b" : "a");
  const badPayload = await unsub.verifyStreakUnsubscribeToken(`${tamperedPayload}.${sig}`, SECRET);
  assert.equal(badPayload.valid, false);

  // Tampered signature
  const tamperedSig = sig.slice(0, -1) + (sig.endsWith("a") ? "b" : "a");
  const badSig = await unsub.verifyStreakUnsubscribeToken(`${payload}.${tamperedSig}`, SECRET);
  assert.equal(badSig.valid, false);

  // Missing / malformed
  assert.equal((await unsub.verifyStreakUnsubscribeToken("", SECRET)).valid, false);
  assert.equal((await unsub.verifyStreakUnsubscribeToken("not-a-token", SECRET)).valid, false);
});

test("URL builders construct clean encoded page and one-click API URLs", () => {
  const pageUrl = unsub.buildStreakUnsubscribeUrl("https://typer.codes///", "abc.def+1");
  assert.equal(pageUrl, "https://typer.codes/unsubscribe/streak?token=abc.def%2B1");

  const oneClickUrl = unsub.buildStreakOneClickUnsubscribeUrl("https://typer.codes/", "abc.def+1");
  assert.equal(oneClickUrl, "https://typer.codes/api/unsubscribe/streak?token=abc.def%2B1");
});
