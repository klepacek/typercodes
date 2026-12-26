#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const bump = args[0];
const titleArg = args.slice(1).join(" ").trim();

if (!bump || bump === "--help" || bump === "-h") {
  console.log('Usage: node scripts/bump-version.mjs <patch|minor|major> ["short release title"]');
  process.exit(bump ? 0 : 1);
}

if (!["patch", "minor", "major"].includes(bump)) {
  console.error(`Invalid bump type "${bump}". Expected one of: patch, minor, major.`);
  process.exit(1);
}

const root = process.cwd();
const pkgPath = path.join(root, "package.json");
const changelogTsPath = path.join(root, "src", "lib", "changelog.ts");
const changelogMdPath = path.join(root, "CHANGELOG.md");

const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
if (!match) {
  console.error(`Invalid semver version in package.json: "${pkg.version}"`);
  process.exit(1);
}

let major = Number(match[1]);
let minor = Number(match[2]);
let patch = Number(match[3]);

if (bump === "major") {
  major += 1;
  minor = 0;
  patch = 0;
} else if (bump === "minor") {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}

const nextVersion = `${major}.${minor}.${patch}`;
const nextTag = `v${nextVersion}`;
const title = titleArg || `release ${nextTag}`;
const now = new Date();
const isoDate = now.toISOString().slice(0, 10);
const shortDate = now.toLocaleDateString("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

// 1. Update package.json
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");

// 2. Prepend stub entry to src/lib/changelog.ts
const tsSrc = fs.readFileSync(changelogTsPath, "utf8");
const tsMarker = "export const CHANGELOG_ENTRIES: ChangelogEntry[] = [\n";
const tsIdx = tsSrc.indexOf(tsMarker);
if (tsIdx === -1) {
  console.error("Could not find CHANGELOG_ENTRIES marker in src/lib/changelog.ts");
  process.exit(1);
}
const escapedTitle = title.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
const defaultKind = bump === "patch" ? "fix" : "feat";
const tsEntry = `  {
    version: "${nextTag}",
    date: "${shortDate}",
    title: "${escapedTitle}",
    changes: [
      {
        kind: "${defaultKind}",
        text: "Describe changes here.",
      },
    ],
  },
`;
const nextTs = tsSrc.slice(0, tsIdx + tsMarker.length) + tsEntry + tsSrc.slice(tsIdx + tsMarker.length);
fs.writeFileSync(changelogTsPath, nextTs, "utf8");

// 3. Prepend stub entry to CHANGELOG.md
const mdSrc = fs.readFileSync(changelogMdPath, "utf8");
const firstHeadingIdx = mdSrc.indexOf("\n## [");
const mdSectionHeader = bump === "patch" ? "### Fixed" : "### Added";
const mdEntry = `\n## [${nextTag}] — ${isoDate}\n\n${mdSectionHeader}\n- ${title}.\n`;
const nextMd =
  firstHeadingIdx === -1
    ? `${mdSrc.trimEnd()}\n${mdEntry}`
    : mdSrc.slice(0, firstHeadingIdx) + mdEntry + mdSrc.slice(firstHeadingIdx);
fs.writeFileSync(changelogMdPath, nextMd, "utf8");

console.log(`Bumped version: v${match[0]} -> ${nextTag} ("${title}")`);
console.log("Updated: package.json, src/lib/changelog.ts, CHANGELOG.md");
