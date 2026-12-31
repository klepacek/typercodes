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

const pt = await loadModule("src/lib/partnerThemes.ts");
const themes = await loadModule("src/lib/themes.ts");

test("normalizePartnerSlug and isValidPartnerSlug handle prefixes and invalid chars", () => {
  assert.equal(pt.normalizePartnerSlug("Midnight Signal!"), "midnight-signal");
  assert.equal(pt.normalizePartnerSlug("partner-my_Theme--2027"), "my-theme-2027");
  assert.equal(pt.normalizePartnerSlug("  ---  "), "");
  assert.equal(pt.isValidPartnerSlug("midnight-signal"), true);
  assert.equal(pt.isValidPartnerSlug("ab"), true);
  assert.equal(pt.isValidPartnerSlug("a"), false);
  assert.equal(pt.isValidPartnerSlug("-bad"), false);
  assert.equal(pt.isValidPartnerSlug("bad-"), false);
});

test("sanitizePartnerUrl accepts only https URLs", () => {
  assert.equal(pt.sanitizePartnerUrl("https://youtube.com/@creator"), "https://youtube.com/@creator");
  assert.equal(pt.sanitizePartnerUrl("http://insecure.example"), "");
  assert.equal(pt.sanitizePartnerUrl("javascript:alert(1)"), "");
  assert.equal(pt.sanitizePartnerUrl("data:text/html,hi"), "");
  assert.equal(pt.sanitizePartnerUrl(""), "");
});

test("sanitizePartnerColors enforces valid 6-digit hex across all 16 tokens", () => {
  const sanitized = pt.sanitizePartnerColors({
    bg: "#112233",
    main: "not-a-color",
    text: "#FFFFFF",
  });
  assert.equal(sanitized.bg, "#112233");
  assert.equal(sanitized.main, pt.PARTNER_THEME_DEFAULT_COLORS.main);
  assert.equal(sanitized.text, "#ffffff");
  assert.equal(Object.keys(sanitized).length, 16);
});

test("auditThemeContrast passes good dark/light palettes and flags low-contrast ones", () => {
  const goodDark = pt.auditThemeContrast(pt.PARTNER_THEME_DEFAULT_COLORS);
  assert.equal(goodDark.fails, 0);
  assert.ok(goodDark.score >= 80);

  const badPalette = {
    ...pt.PARTNER_THEME_DEFAULT_COLORS,
    bg: "#333333",
    bgAlt: "#333333",
    text: "#444444",
    main: "#3a3a3a",
    caret: "#3a3a3a",
    error: "#3f3f3f",
  };
  const badAudit = pt.auditThemeContrast(badPalette);
  assert.ok(badAudit.fails >= 4);
  assert.ok(badAudit.score < 60);

  assert.ok(pt.getContrastRatio("#000000", "#ffffff") > 20.9);
  assert.equal(Number(pt.getContrastRatio("#123456", "#123456").toFixed(2)), 1);
});

test("deriveSyntaxFromCore generates valid 6-digit hex tokens for dark and light backgrounds", () => {
  const darkSyntax = pt.deriveSyntaxFromCore({
    bg: "#1a1b26",
    bgAlt: "#16161e",
    main: "#7aa2f7",
    text: "#c0caf5",
    sub: "#565f89",
    error: "#f7768e",
  });
  const lightSyntax = pt.deriveSyntaxFromCore({
    bg: "#f5f5f0",
    bgAlt: "#eaeae2",
    main: "#0f766e",
    text: "#1e293b",
    sub: "#64748b",
    error: "#b91c1c",
  });
  for (const val of Object.values(darkSyntax)) {
    assert.match(val, /^#[0-9a-f]{6}$/);
  }
  for (const val of Object.values(lightSyntax)) {
    assert.match(val, /^#[0-9a-f]{6}$/);
  }
});

test("partnerThemeToDefinition integrates with theme lookup helpers", () => {
  const def = pt.partnerThemeToDefinition({
    slug: "neon-coder",
    name: "Neon Coder",
    creatorLabel: "CreatorX",
    creatorUrl: "https://example.com/creator",
    description: "Partner theme",
    isLight: false,
    colors: pt.PARTNER_THEME_DEFAULT_COLORS,
  });
  assert.equal(def.id, "partner-neon-coder");
  assert.equal(def.name, "neon coder");
  assert.equal(def.partner.creatorLabel, "CreatorX");

  assert.equal(pt.canPartnerEditStatus("draft"), true);
  assert.equal(pt.canPartnerEditStatus("changes_requested"), true);
  assert.equal(pt.canPartnerEditStatus("submitted"), false);
  assert.equal(pt.canPartnerEditStatus("published"), false);

  const visible = themes.getVisibleThemes(null, [def]);
  assert.ok(visible.some((t) => t.id === "partner-neon-coder"));
  assert.equal(themes.findThemeById("partner-neon-coder", [def])?.name, "neon coder");
  assert.equal(themes.isThemeAccessible("partner-neon-coder", null, [def]), true);
  assert.equal(
    themes.resolveAccessibleThemeId("partner-neon-coder", null, "typer-dark", [def]),
    "partner-neon-coder"
  );
  assert.equal(
    themes.resolveAccessibleThemeId("partner-missing", null, "typer-dark", [def]),
    "typer-dark"
  );
});

test("suggestTokenColors returns 6 valid unique hex suggestions for every token", () => {
  for (const token of pt.THEME_COLOR_TOKENS) {
    const darkSuggestions = pt.suggestTokenColors(token.key, pt.PARTNER_THEME_DEFAULT_COLORS);
    assert.equal(darkSuggestions.length, 6, `dark suggestions count for ${token.key}`);
    const darkHexes = new Set(darkSuggestions.map((s) => s.hex));
    assert.equal(darkHexes.size, 6, `dark suggestions unique for ${token.key}`);
    for (const s of darkSuggestions) {
      assert.match(s.hex, /^#[0-9a-f]{6}$/);
    }

    const lightBase = pt.suggestHarmoniousPalette("warm-light");
    const lightSuggestions = pt.suggestTokenColors(token.key, lightBase);
    assert.equal(lightSuggestions.length, 6, `light suggestions count for ${token.key}`);
    const lightHexes = new Set(lightSuggestions.map((s) => s.hex));
    assert.equal(lightHexes.size, 6, `light suggestions unique for ${token.key}`);
    for (const s of lightSuggestions) {
      assert.match(s.hex, /^#[0-9a-f]{6}$/);
    }
  }
});

test("suggestHarmoniousPalette moods all pass WCAG contrast audit with zero fails", () => {
  assert.ok(pt.PALETTE_MOODS.length >= 6);
  for (const mood of pt.PALETTE_MOODS) {
    const palette = pt.suggestHarmoniousPalette(mood.id);
    assert.equal(Object.keys(palette).length, 16);
    const audit = pt.auditThemeContrast(palette);
    assert.equal(audit.fails, 0, `${mood.id} should have 0 contrast fails, got ${audit.fails}`);
  }
});
