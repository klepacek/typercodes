# Contributing to typer.codes

Thanks for your interest in contributing to **typer.codes**! Bug fixes, realistic code snippet archetypes, new themes, and UX polish are all welcome.

## Getting Started

1. Fork the repository and create a branch from `main`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local` and set `SESSION_SECRET` and `ADMIN_PASSWORD`.
4. Start the local dev server:
   ```bash
   npm run dev
   ```
   A local SQLite database is created and migrated automatically at `./data/typercodes.db`.

## Where Things Live

- **Add or improve procedural code snippets:** `src/lib/generator/packs/` (organized by language family: `python.ts`, `jsts.ts`, `systems.ts`, `web.ts`, `app_langs.ts`, `data_ops.ts`, `shared.ts`). Keep snippets idiomatic, varied, and readable (aim for <= 80 characters per line).
- **Add a new language:** Register metadata in `src/lib/languages.ts`, add its `LanguageId` in `src/lib/types.ts`, add a generator pack under `src/lib/generator/packs/`, and wire it into `src/lib/generator/index.ts`.
- **Add a theme:** Add palette tokens in `src/lib/themes.ts` (and mirror in the inline hydration map in `src/app/layout.tsx` to prevent flash of unstyled content).
- **Database changes:** Update both `src/lib/db/schema.ts` and a new ordered file under `migrations/`, and bump `SCHEMA_MIGRATION_VERSION` in `src/lib/db/index.ts`.

## Design & Compatibility Rules

- **Stay palette-native:** Use CSS custom properties (`var(--bg)`, `var(--bg-alt)`, `var(--main)`, `var(--text)`, `var(--sub)`, `var(--sub-alt)`, `var(--error)`) rather than hardcoded hex colors so every component adapts across all 13 themes.
- **Cloudflare Workers compatible:** Avoid adding Node-only imports to code that runs in Workers or Client Components. Use Web Crypto and standard `fetch`.
- **Keyboard-first:** Keep interactions smooth without layout shift or intrusive visual clutter during typing.

## Versioning (SemVer)

This project follows strict `MAJOR.MINOR.PATCH` Semantic Versioning:
- **patch** (`npm run version:patch "short title"`): bug fixes, copy/UI tweaks, and small performance improvements.
- **minor** (`npm run version:minor "short title"`): new features, modes, analytics metrics, or admin tools.
- **major** (`npm run version:major "short title"`): breaking changes or major redesigns.

The bump script updates `package.json`, `src/lib/changelog.ts`, and `CHANGELOG.md` together. `APP_VERSION` is derived directly from the first entry in `CHANGELOG_ENTRIES`.

## Before Opening a Pull Request

Run both checks and make sure they pass:

```bash
npm run typecheck
npm run build:vinext
```

If you modified UI or typing behavior, describe what you tested in the PR description (browser, theme, mode, or language).
