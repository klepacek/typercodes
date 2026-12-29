import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const clientRoot = path.join(projectRoot, "dist", "client");
const manifestPath = path.join(clientRoot, ".vite", "manifest.json");
const recoveryScriptPath = path.join(clientRoot, "chunk-load-recovery.js");

await access(recoveryScriptPath).catch(() => {
  throw new Error("Missing chunk recovery script in dist/client");
});

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const entries = Object.entries(manifest);

assert.ok(entries.length > 0, "Vite client manifest must not be empty");

async function assertAssetExists(assetPath, source, kind) {
  assert.equal(typeof assetPath, "string", `${source}: ${kind} must be a path`);

  const absolutePath = path.resolve(clientRoot, assetPath);
  const relativePath = path.relative(clientRoot, absolutePath);

  assert.ok(
    relativePath !== "" &&
      relativePath !== ".." &&
      !relativePath.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relativePath),
    `${source}: ${kind} escapes the client output directory: ${assetPath}`
  );

  await access(absolutePath).catch(() => {
    throw new Error(
      `${source}: missing ${kind} asset "${assetPath}" in dist/client`
    );
  });
}

let checkedAssets = 0;
let checkedImports = 0;

for (const [key, entry] of entries) {
  assert.ok(entry && typeof entry === "object", `Invalid manifest entry: ${key}`);
  await assertAssetExists(entry.file, key, "file");
  checkedAssets += 1;

  for (const field of ["imports", "dynamicImports"]) {
    const references = entry[field] ?? [];
    assert.ok(Array.isArray(references), `${key}: ${field} must be an array`);

    for (const reference of references) {
      assert.ok(
        Object.hasOwn(manifest, reference),
        `${key}: unresolved ${field} reference "${reference}"`
      );
      checkedImports += 1;
    }
  }

  for (const field of ["css", "assets"]) {
    const assets = entry[field] ?? [];
    assert.ok(Array.isArray(assets), `${key}: ${field} must be an array`);

    for (const asset of assets) {
      await assertAssetExists(asset, key, field);
      checkedAssets += 1;
    }
  }
}

console.log(
  `Verified ${checkedAssets} client assets and ${checkedImports} static/dynamic import references across ${entries.length} manifest entries.`
);
