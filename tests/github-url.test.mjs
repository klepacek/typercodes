import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

async function loadGithubHelpers() {
  const stubDbPlugin = {
    name: "stub-db",
    setup(b) {
      b.onResolve({ filter: /^\.\.\/db$/ }, () => ({
        path: "stub-db",
        namespace: "stub-db",
      }));
      b.onLoad({ filter: /.*/, namespace: "stub-db" }, () => ({
        contents: `
          export async function getDb() { throw new Error("stub"); }
          export async function getSiteSettings() { return {}; }
          export function rowToGithubSource(r) { return r; }
        `,
        loader: "js",
      }));
    },
  };

  const result = await build({
    entryPoints: ["src/lib/generator/github.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
    plugins: [stubDbPlugin],
  });
  const code = result.outputFiles[0].text;
  const url = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(url);
}

const { parseCustomGithubUrl, normalizeIndentToFourSpaces } = await loadGithubHelpers();

test("parseCustomGithubUrl parses shorthand owner/repo", () => {
  const parsed = parseCustomGithubUrl("encode/httpx");
  assert.ok(parsed);
  assert.equal(parsed.kind, "repo");
  assert.equal(parsed.repo, "encode/httpx");
  assert.equal(parsed.htmlUrl, "https://github.com/encode/httpx");
});

test("parseCustomGithubUrl parses raw.githubusercontent.com file URLs", () => {
  const parsed = parseCustomGithubUrl(
    "https://raw.githubusercontent.com/encode/httpx/main/httpx/_client.py"
  );
  assert.ok(parsed);
  assert.equal(parsed.kind, "file");
  assert.equal(parsed.repo, "encode/httpx");
  assert.equal(parsed.branch, "main");
  assert.equal(parsed.filePath, "httpx/_client.py");
});

test("parseCustomGithubUrl rejects non-HTTPS, credentials, ports, and unsafe hosts", () => {
  assert.equal(parseCustomGithubUrl("http://github.com/encode/httpx"), null);
  assert.equal(parseCustomGithubUrl("https://evil.example/encode/httpx"), null);
  assert.equal(parseCustomGithubUrl("https://user:pass@github.com/encode/httpx"), null);
  assert.equal(parseCustomGithubUrl("https://github.com:8443/encode/httpx"), null);
  assert.equal(
    parseCustomGithubUrl("https://raw.githubusercontent.com/encode/httpx/main/../../etc/passwd"),
    null
  );
});

test("normalizeIndentToFourSpaces expands 2-space indentation to 4 spaces", () => {
  const out = normalizeIndentToFourSpaces(["fn main() {", "  let x = 1;", "    let y = 2;", "}"]);
  assert.deepEqual(out, ["fn main() {", "    let x = 1;", "        let y = 2;", "}"]);
});
