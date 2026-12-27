import type { LanguageId } from "../types";
import type { ProceduralModule } from "./ast";
import { emitPythonPack } from "./packs/python";
import {
  emitCssPack,
  emitGraphqlPack,
  emitHtmlPack,
  emitJsonPack,
  emitYamlPack,
} from "./packs/web";
import { emitJavaScriptPack, emitTypeScriptPack } from "./packs/jsts";
import {
  emitCPack,
  emitCppPack,
  emitGoPack,
  emitRustPack,
  emitZigPack,
} from "./packs/systems";
import {
  emitCSharpPack,
  emitDartPack,
  emitElixirPack,
  emitHaskellPack,
  emitJavaPack,
  emitKotlinPack,
  emitLuaPack,
  emitPhpPack,
  emitRubyPack,
  emitScalaPack,
  emitSwiftPack,
} from "./packs/app_langs";
import {
  emitBashPack,
  emitCliPack,
  emitRegexPack,
  emitSqlPack,
} from "./packs/data_ops";
import {
  emitClojurePack,
  emitDockerfilePack,
  emitFSharpPack,
  emitGroovyPack,
  emitJuliaPack,
  emitOCamlPack,
  emitPerlPack,
  emitPowerShellPack,
  emitRPack,
  emitSolidityPack,
  emitTerraformPack,
  emitTomlPack,
} from "./packs/extended";
import { clampToTargetLines, mapType, type ArchetypeResult } from "./packs/shared";

export { clampToTargetLines, mapType, type ArchetypeResult };

export function emitCodeWithMeta(language: LanguageId, mod: ProceduralModule): ArchetypeResult {
  switch (language) {
    case "typescript": return emitTypeScriptPack(mod);
    case "javascript": return emitJavaScriptPack(mod);
    case "python": return emitPythonPack(mod);
    case "rust": return emitRustPack(mod);
    case "go": return emitGoPack(mod);
    case "c": return emitCPack(mod);
    case "cpp": return emitCppPack(mod);
    case "java": return emitJavaPack(mod);
    case "csharp": return emitCSharpPack(mod);
    case "php": return emitPhpPack(mod);
    case "ruby": return emitRubyPack(mod);
    case "swift": return emitSwiftPack(mod);
    case "kotlin": return emitKotlinPack(mod);
    case "dart": return emitDartPack(mod);
    case "elixir": return emitElixirPack(mod);
    case "zig": return emitZigPack(mod);
    case "scala": return emitScalaPack(mod);
    case "lua": return emitLuaPack(mod);
    case "haskell": return emitHaskellPack(mod);
    case "sql": return emitSqlPack(mod);
    case "bash": return emitBashPack(mod);
    case "html": return emitHtmlPack(mod);
    case "css": return emitCssPack(mod);
    case "yaml": return emitYamlPack(mod);
    case "graphql": return emitGraphqlPack(mod);
    case "regex": return emitRegexPack(mod);
    case "cli": return emitCliPack(mod);
    case "json": return emitJsonPack(mod);
    case "r": return emitRPack(mod);
    case "julia": return emitJuliaPack(mod);
    case "ocaml": return emitOCamlPack(mod);
    case "fsharp": return emitFSharpPack(mod);
    case "clojure": return emitClojurePack(mod);
    case "perl": return emitPerlPack(mod);
    case "groovy": return emitGroovyPack(mod);
    case "solidity": return emitSolidityPack(mod);
    case "dockerfile": return emitDockerfilePack(mod);
    case "terraform": return emitTerraformPack(mod);
    case "toml": return emitTomlPack(mod);
    case "powershell": return emitPowerShellPack(mod);
  }
}

export function emitCode(language: LanguageId, mod: ProceduralModule): string {
  return emitCodeWithMeta(language, mod).code;
}
