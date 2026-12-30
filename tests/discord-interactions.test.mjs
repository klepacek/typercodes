import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadModule() {
  const result = await build({
    entryPoints: ["src/lib/discordInteractions.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const di = await loadModule();

function toHex(buf) {
  return Buffer.from(buf).toString("hex");
}

test("verifyDiscordSignature validates genuine Ed25519 signatures and rejects tampering", async () => {
  const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const rawPub = await crypto.subtle.exportKey("raw", pair.publicKey);
  const publicKeyHex = toHex(rawPub);

  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({ type: 1 });
  const msg = new TextEncoder().encode(`${timestamp}${body}`);
  const sig = await crypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, msg);
  const signatureHex = toHex(sig);

  assert.equal(
    await di.verifyDiscordSignature({ publicKeyHex, signatureHex, timestamp, body }),
    true
  );

  // Tampered body
  assert.equal(
    await di.verifyDiscordSignature({
      publicKeyHex,
      signatureHex,
      timestamp,
      body: JSON.stringify({ type: 2 }),
    }),
    false
  );

  // Wrong timestamp
  assert.equal(
    await di.verifyDiscordSignature({
      publicKeyHex,
      signatureHex,
      timestamp: String(Number(timestamp) + 1),
      body,
    }),
    false
  );

  // Malformed / missing values
  assert.equal(
    await di.verifyDiscordSignature({ publicKeyHex: "bad", signatureHex, timestamp, body }),
    false
  );
  assert.equal(
    await di.verifyDiscordSignature({ publicKeyHex, signatureHex: "", timestamp, body }),
    false
  );
});

test("DISCORD_SLASH_COMMANDS defines the 11 expected unique commands", () => {
  const names = di.DISCORD_SLASH_COMMANDS.map((c) => c.name);
  assert.deepEqual(names, [
    "profile",
    "leaderboard",
    "daily",
    "race",
    "stats",
    "link",
    "giveaway",
    "compare",
    "ranks",
    "recent",
    "challenge",
  ]);
  assert.equal(new Set(names).size, 11);
  for (const cmd of di.DISCORD_SLASH_COMMANDS) {
    assert.ok(cmd.description.length > 5 && cmd.description.length <= 100);
  }
});
