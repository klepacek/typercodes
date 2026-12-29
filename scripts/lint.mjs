#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

const FORBIDDEN_PATTERNS = [
  { name: "window.confirm", re: /\bwindow\.confirm\s*\(/ },
  { name: "window.alert", re: /\bwindow\.alert\s*\(/ },
  { name: "window.prompt", re: /\bwindow\.prompt\s*\(/ },
  { name: "shadow-2xl", re: /\bshadow-2xl\b/ },
  { name: "transition-all", re: /\btransition-all\b/ },
];

const PATTERN_SKIP_FILES = new Set([
  path.join(SRC_DIR, "lib", "changelog.ts"),
]);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, out);
    } else if (/\.(ts|tsx|js|jsx|mjs|css)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

let failed = false;

// 1. Run TypeScript typecheck
console.log("[lint] running tsc --noEmit...");
try {
  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["tsc", "--noEmit"],
    { stdio: "inherit", cwd: ROOT }
  );
} catch {
  failed = true;
}

// 2. Check forbidden patterns across src/
console.log("[lint] scanning src/ for forbidden UI/CSS patterns...");
const files = walk(SRC_DIR);
const violations = [];
for (const file of files) {
  if (PATTERN_SKIP_FILES.has(file)) continue;
  const content = readFileSync(file, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.re.test(line)) {
        violations.push(`${path.relative(ROOT, file)}:${idx + 1} (${pat.name})`);
      }
    }
  });
}

if (violations.length > 0) {
  console.error("[lint] forbidden patterns found:");
  for (const v of violations) console.error(`  - ${v}`);
  failed = true;
} else {
  console.log(`[lint] scanned ${files.length} files — no forbidden patterns.`);
}

// 3. Verify changelog commit SHAs exist in git history (skip gracefully on shallow clones)
let isShallow = false;
try {
  isShallow =
    execFileSync("git", ["rev-parse", "--is-shallow-repository"], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim() === "true";
} catch {
  isShallow = true;
}

if (isShallow) {
  console.log("[lint] shallow git clone detected — skipping changelog SHA verification.");
} else {
  console.log("[lint] verifying changelog commit SHAs...");
  const changelogSrc = readFileSync(path.join(SRC_DIR, "lib", "changelog.ts"), "utf8");
  const shaRe = /commit:\s*"([0-9a-f]{7,40})"/g;
  const shas = new Set();
  let match;
  while ((match = shaRe.exec(changelogSrc)) !== null) {
    shas.add(match[1]);
  }
  const missing = [];
  for (const sha of shas) {
    try {
      execFileSync("git", ["cat-file", "-e", `${sha}^{commit}`], {
        cwd: ROOT,
        stdio: "ignore",
      });
    } catch {
      missing.push(sha);
    }
  }
  if (missing.length > 0) {
    console.error("[lint] changelog references unknown commit SHA(s):");
    for (const sha of missing) console.error(`  - ${sha}`);
    failed = true;
  } else {
    console.log(`[lint] verified ${shas.size} unique changelog commit SHA(s).`);
  }
}

if (failed) {
  process.exit(1);
}
console.log("[lint] all checks passed.");
