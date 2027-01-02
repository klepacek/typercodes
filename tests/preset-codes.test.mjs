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

const typesMod = await loadModule("src/lib/types.ts");
const presetMod = await loadModule("src/lib/presetCodes.ts");
const themesMod = await loadModule("src/lib/themes.ts");
const fontsMod = await loadModule("src/lib/fonts.ts");

test("theme preset codes round-trip custom colors and colorful error overrides", () => {
  const custom = {
    ...typesMod.DEFAULT_CUSTOM_THEME,
    bg: "#111315",
    main: "#58c9a5",
    colorfulError: "#ff7a90",
    colorfulErrorExtra: "#632433",
  };
  const code = presetMod.encodeThemePresetCode(custom, "midnight mint");
  assert.ok(code.startsWith(presetMod.THEME_PRESET_PREFIX));

  const decoded = presetMod.decodeThemePresetCode(code);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.name, "midnight mint");
    assert.equal(decoded.colors.bg, "#111315");
    assert.equal(decoded.colors.main, "#58c9a5");
    assert.equal(decoded.colors.colorfulError, "#ff7a90");
    assert.equal(decoded.colors.colorfulErrorExtra, "#632433");
  }
});

test("theme preset decoder rejects malformed or missing colors", () => {
  const empty = presetMod.decodeThemePresetCode("   ");
  assert.equal(empty.ok, false);

  const badHex = presetMod.decodeThemePresetCode(
    JSON.stringify({ bg: "red", main: "#58c9a5", text: "#ffffff" })
  );
  assert.equal(badHex.ok, false);

  const badPrefix = presetMod.decodeThemePresetCode("tc-cfg:not-a-theme");
  assert.equal(badPrefix.ok, false);
});

test("settings preset codes encode diffs compactly and sanitize untrusted fields", () => {
  const modified = {
    ...typesMod.DEFAULT_PREFERENCES,
    theme: "tokyo-night",
    fontSize: 28,
    fontWeight: 600,
    soundPack: "creamy",
    customBackground: {
      url: "javascript:alert(1)",
      fit: "contain",
      opacity: 0.4,
      blur: 4,
    },
  };
  const code = presetMod.encodeSettingsPresetCode(modified);
  assert.ok(code.startsWith(presetMod.SETTINGS_PRESET_PREFIX));
  assert.ok(code.length < 400);

  const decoded = presetMod.decodeSettingsPresetCode(code);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.prefs.theme, "tokyo-night");
    assert.equal(decoded.prefs.fontSize, 28);
    assert.equal(decoded.prefs.fontWeight, 600);
    assert.equal(decoded.prefs.soundPack, "creamy");
    // Unsafe javascript: URL must be stripped
    assert.equal(decoded.prefs.customBackground?.url, "");
    assert.equal(decoded.prefs.customBackground?.fit, "contain");
  }
});

test("settings preset decoder accepts raw JSON objects", () => {
  const decoded = presetMod.decodeSettingsPresetCode(
    JSON.stringify({ theme: "nord", fontWeight: 400 })
  );
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.prefs.theme, "nord");
    assert.equal(decoded.prefs.fontWeight, 400);
  }
});

test("theme and font libraries have unique ids and updated typer-dark accent", () => {
  const allThemes = [...themesMod.CORE_THEMES, ...themesMod.SEASONAL_THEMES];
  const themeIds = allThemes.map((t) => t.id);
  assert.equal(new Set(themeIds).size, themeIds.length, "duplicate theme ids found");
  assert.ok(themesMod.CORE_THEMES.length >= 80, "expected expanded core theme library");

  const typerDark = themesMod.CORE_THEMES.find((t) => t.id === "typer-dark");
  assert.ok(typerDark);
  assert.equal(typerDark.main, "#a78bfa");

  const fontIds = fontsMod.CODE_FONTS.map((f) => f.id);
  assert.equal(new Set(fontIds).size, fontIds.length, "duplicate font ids found");
  assert.ok(fontsMod.CODE_FONTS.length >= 35, "expected expanded font library");
});
