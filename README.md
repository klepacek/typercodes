<div align="center">
  <a href="https://typer.codes">
    <img src="docs/banner.png" alt="typer.codes — minimalist typing test for developers" width="100%" />
  </a>
  <br /><br />
  <p>
    <a href="https://typer.codes"><img src="https://img.shields.io/badge/live-typer.codes-e2b714?style=flat-square&labelColor=232528" alt="Live at typer.codes" /></a>
    <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-v2.38.2-d1d0c5?style=flat-square&labelColor=232528" alt="Version v2.38.2" /></a>
    <img src="https://img.shields.io/badge/languages-40-d1d0c5?style=flat-square&labelColor=232528" alt="40 languages" />
    <a href="https://discord.gg/tvscv9AXXz"><img src="https://img.shields.io/badge/discord-join%20server-5865f2?style=flat-square&labelColor=232528" alt="Discord Community" /></a>
    <a href="https://github.com/klepacek/typercodes/actions/workflows/ci.yml"><img src="https://github.com/klepacek/typercodes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-d1d0c5?style=flat-square&labelColor=232528" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://typer.codes">Live Site</a> ·
    <a href="https://discord.gg/tvscv9AXXz">Discord</a> ·
    <a href="#highlights">Highlights</a> ·
    <a href="#local-development">Local Setup</a> ·
    <a href="#self-hosting-cloudflare-workers--d1">Self-Hosting</a> ·
    <a href="CONTRIBUTING.md">Contributing</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>
</div>

<p align="center">
  <img src="docs/screenshot.png" alt="typer.codes live interface in serika dark theme" width="100%" />
</p>

## Why typer.codes?

Typing common English words doesn't train the characters that actually slow developers down: `=>`, `{}`, `::`, `[]`, indentation, `snake_case`, and `camelCase`. **typer.codes** takes inspiration from [Monkeytype](https://monkeytype.com)'s calm, distraction-free experience and focuses it specifically on real code — fresh procedural snippets and real open-source GitHub files across 40 languages.

No account is required to start typing.

## Highlights

- **Procedural code generator (40 languages)** — Crypto-seeded snippets across 20 engineering domains with anti-repeat fingerprinting, official monochrome language icons, and working `@ comments`, `# types`, `{} symbols`, and `()` auto-close toggles.
- **Live GitHub mode** — Pulls real public source files from curated open-source repositories (or any valid `owner/repo` / blob URL) with license/header stripping, clean indentation normalization, and SSRF protection.
- **Syntax DNA & weak-symbol drills** — Breaks down per-symbol and bigram speed/accuracy after every run so you can drill the exact tokens slowing you down.
- **Keystroke replays & solo ghost racing** — Watch verified leaderboard runs keystroke by keystroke or race any `#1` ghost cursor solo in one click.
- **Live 1v1 WebSocket races** — Real-time multiplayer rooms powered by SQLite-backed Cloudflare Durable Objects (`RaceRoomDO`) with hibernatable WebSockets, automatic host handoff, and instant Discord `/race` room links.
- **Partner Theme Studio & customization** — 22 core themes, seasonal limited themes, a live custom color builder, and an invite-only `/theme-studio` for creators with live WCAG 2.1 contrast auditing, admin token-flagging review queue, and attribution links.
- **Serverless Discord bot & auto-synced roles** — Slash commands (`/profile`, `/leaderboard`, `/daily`, `/race`, `/stats`, `/link`) running directly on Cloudflare Workers with Web Crypto Ed25519 verification, daily/weekly digest crons, and background syncing for WPM tiers, `OG`, `#1 Champion`, `Supporter`, `Partner`, and `Creator` roles.
- **Profiles, local timezones & crisp OG cards** — All-time / mode / daily / weekly XP leaderboards, fluid 53-week local-timezone heatmaps, streak tracking with signed one-click email opt-out, achievements, and pure-TypeScript `1200×630` PNG share cards rendered with real `JetBrains Mono` SDF glyph atlases.
- **Keyboard-first UI & hardened security** — Smooth GPU caret, 9 coding fonts, 16 synthesized Web Audio sound packs, `esc` command palette, custom portal controls (zero native browser dialogs/selects/sliders), PBKDF2-SHA256 passwords, HTTP-only SHA-256 sessions, optional TOTP 2FA, Turnstile verification, persistent D1 rate limiting, per-request CSP nonces, and strict CSRF checks.

## Supported Languages (40)

`typescript` · `javascript` · `python` · `rust` · `go` · `c` · `c++` · `java` · `c#` · `php` · `ruby` · `swift` · `kotlin` · `dart` · `elixir` · `zig` · `scala` · `lua` · `haskell` · `r` · `julia` · `ocaml` · `f#` · `clojure` · `perl` · `groovy` · `solidity` · `sql` · `bash` · `powershell` · `html` · `css` · `yaml` · `toml` · `dockerfile` · `terraform` · `graphql` · `regex` · `cli` · `json`

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `tab + enter` | Restart test (or highlight restart button with `tab`) |
| `esc` | Open command palette (swaps with `tab` when quick restart is `esc`) |
| `cmd/ctrl + k` | Toggle command palette from anywhere |
| `alt/ctrl + backspace` | Delete previous identifier/token |
| `shift + enter` | Finish test in `zen` mode / repeat test on results screen |
| `enter` | Start next test on results screen |
| `c` | Copy result summary on results screen |

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React + TypeScript + Tailwind CSS v4
- **Edge Runtime & Storage:** Cloudflare Workers (via [`@vinext/cloudflare`](https://github.com/cloudflare/vinext)), D1 SQLite (with local `node:sqlite` fallback), and Durable Objects (`RaceRoomDO`) with hibernatable WebSockets
- **Auth, Email & Bot:** Web Crypto PBKDF2-SHA256 + Ed25519 Discord Interactions + HMAC-SHA256 signed unsubscribe tokens, optional GitHub/Discord OAuth, [Resend](https://resend.com) for transactional & streak emails
- **Audio & Graphics:** Synthesized Web Audio API sound packs, HTML5 Canvas avatar cropper, and pure-TS `JetBrains Mono` SDF PNG renderer (`src/lib/ogPng.ts`)

## Project Structure

```text
typercodes/
├── .github/                  # CI, Cloudflare deploy, CodeQL, Discord changelog & cron workflows
├── docs/                     # README banner, social preview & live screenshot
├── migrations/               # Ordered D1 / SQLite SQL migrations (0001..0021)
├── public/                   # Brand logo, favicons, chunk-load recovery & OG image
├── scripts/                  # Lint runner, font atlas builder, version bump & Discord changelog poster
├── tests/                    # Node unit tests (esbuild-bundled TS modules)
├── worker/                   # Cloudflare Worker entrypoint & RaceRoomDO Durable Object
└── src/
    ├── app/                  # App Router pages & API route handlers
    │   ├── api/              # Auth, snippets, results, leaderboard, race, partner-themes, discord, cron, admin
    │   ├── about/            # Stats histogram, docs & credits
    │   ├── changelog/        # Release notes page
    │   ├── leaderboard/      # All-time / mode / daily / weekly XP leaderboards
    │   ├── race/             # Live Durable Object 1v1 race lobby & ghost mode
    │   ├── settings/         # Collapsible settings & partner theme browser
    │   ├── theme-studio/     # Invite-only Partner Theme Studio
    │   ├── unsubscribe/      # One-click signed streak email opt-out page
    │   └── u/[username]/     # Public developer profiles & OG metadata
    ├── components/           # Typing engine, Results, ThemeStudio, Header, Modals & Admin UI
    ├── lib/                  # Auth, DB, generator, themes, streaks, timezone, Discord, OG PNG renderer
    └── proxy.ts              # Canonical redirect, per-request CSP nonces, HSTS & security headers
```

## Local Development

### Option A — Next.js + local SQLite (fastest to start)

```bash
git clone https://github.com/klepacek/typercodes.git
cd typercodes
npm install
cp .env.example .env.local
# Fill in SESSION_SECRET and ADMIN_PASSWORD inside .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The local SQLite database is created and migrated automatically in `./data/typercodes.db`.

### Option B — Cloudflare Workers runtime (`vinext` + local D1)

```bash
cp .env.example .dev.vars
# Fill in SESSION_SECRET and ADMIN_PASSWORD inside .dev.vars
npm run build:vinext
npm run start:vinext
```

## Self-Hosting (Cloudflare Workers + D1)

1. Create a D1 database, update `database_id` and `SITE_URL` in `wrangler.jsonc`, and apply all migrations in order:
   ```bash
   npx wrangler d1 create typercodes-db
   for f in migrations/*.sql; do
     npx wrangler d1 execute typercodes-db --remote --file="$f" --yes
   done
   ```
2. Configure Worker secrets (never commit these to git):
   ```bash
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put ADMIN_USERNAME
   npx wrangler secret put ADMIN_EMAIL
   npx wrangler secret put ADMIN_PASSWORD
   ```
3. Verify and deploy:
   ```bash
   node scripts/lint.mjs
   npm test
   npm run build:vinext
   npm run deploy:vinext
   ```

### Environment Variables & Secrets

| Variable | Required | Description |
| --- | --- | --- |
| `SESSION_SECRET` | Yes | Random hex secret (min 32 chars) for sessions, race cookies & unsubscribe tokens |
| `ADMIN_USERNAME` | Yes | Initial admin username seeded on first startup |
| `ADMIN_EMAIL` | Yes | Initial admin email seeded on first startup |
| `ADMIN_PASSWORD` | Yes | Initial admin password (min 8 chars) |
| `ADMIN_ALLOWED_USERNAMES` | No | Comma-separated allowlist restricting `/admin` access at env level |
| `CRON_SECRET` | No | Bearer secret protecting scheduled Discord sync, digest & streak reminder endpoints |
| `SITE_URL` | No | Canonical base URL (defaults to `https://typer.codes`) |
| `GITHUB_TOKEN` | No | Read-only public GitHub token (raises API limit from 60 → 5,000 req/hr) |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | No | GitHub OAuth credentials |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | No | Discord OAuth credentials for account linking |
| `DISCORD_BOT_TOKEN` / `DISCORD_GUILD_ID` | No | Discord bot token & guild ID for role sync and digests |
| `DISCORD_PUBLIC_KEY` | No | Discord app Ed25519 public key (in `wrangler.jsonc` `vars` for `/api/discord/interactions`) |
| `RESEND_API_KEY` / `EMAIL_FROM` | No | Resend API key & sender address for verification, reset & streak emails |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET` | No | Cloudflare Turnstile bot protection keys |
| `DATABASE_PATH` | No | Local SQLite path for Node dev mode (defaults to `./data/typercodes.db`) |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server with local SQLite |
| `npm run dev:vinext` | Start Vite / `vinext` dev server (Workers runtime) |
| `node scripts/lint.mjs` | Typecheck, scan UI/CSS rules & verify changelog commit SHAs |
| `npm test` | Run unit tests (`tests/*.test.mjs`) |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run build:vinext` | Build Cloudflare Workers production bundle (`dist/`) |
| `npm run start:vinext` | Run built Worker locally with Wrangler |
| `npm run deploy:vinext` | Deploy built Worker to Cloudflare Workers |

## Community

Join the [typer.codes Discord](https://discord.gg/tvscv9AXXz) for daily challenge drops, live 1v1 code races, keyboard/setup talk, theme showcases, and bug reports. Link your account on your profile to auto-sync your WPM tier, `OG`, `Partner`, and `#1 Champion` roles.

## Contributing & Security

- **Contributing:** See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.
- **Security:** Please report vulnerabilities responsibly rather than opening a public issue — see [SECURITY.md](SECURITY.md).

## Credits

Inspired by [Monkeytype](https://monkeytype.com) by Jack (Miodec) and the open-source typing community. Mechanical switch, error, and countdown audio packs under `public/sounds/` are sourced from [monkeytypegame/monkeytype](https://github.com/monkeytypegame/monkeytype/tree/master/frontend/static/sounds) (GPL-3.0). Built and maintained by [Vojtěch Klepáček](https://github.com/klepacek).

## License

Released under the [MIT License](LICENSE).
