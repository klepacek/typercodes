<div align="center">
  <img src="public/logo.png" width="76" alt="typer.codes logo" />
  <h1>typer.codes</h1>
  <p>A minimalist, keyboard-first typing test built for developers.</p>
  <p>
    <a href="https://typer.codes"><img src="https://img.shields.io/badge/live-typer.codes-e2b714?style=flat-square&labelColor=2c2e31" alt="Live at typer.codes" /></a>
    <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-v2.32.0-d1d0c5?style=flat-square&labelColor=2c2e31" alt="Version v2.32.0" /></a>
    <img src="https://img.shields.io/badge/languages-40-d1d0c5?style=flat-square&labelColor=2c2e31" alt="40 languages" />
    <img src="https://img.shields.io/badge/runtime-Cloudflare%20Workers%20%2B%20D1-d1d0c5?style=flat-square&labelColor=2c2e31" alt="Cloudflare Workers and D1" />
    <a href="https://github.com/klepacek/typercodes/actions/workflows/ci.yml"><img src="https://github.com/klepacek/typercodes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-d1d0c5?style=flat-square&labelColor=2c2e31" alt="MIT License" /></a>
  </p>
  <p>
    <a href="https://typer.codes">Live Site</a> ·
    <a href="#features">Features</a> ·
    <a href="#local-development">Local Setup</a> ·
    <a href="#self-hosting-cloudflare-workers--d1">Self-Hosting</a> ·
    <a href="CONTRIBUTING.md">Contributing</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>
</div>

<p align="center">
  <img src="docs/screenshot.png" alt="typer.codes typing interface in serika dark theme" width="100%" />
</p>

## Why typer.codes?

Typing common English words doesn't train the characters that actually slow developers down: `=>`, `{}`, `::`, `[]`, indentation, `snake_case`, and `camelCase`. **typer.codes** keeps Monkeytype's calm, distraction-free experience while replacing word lists with fresh procedural code and real open-source GitHub files.

No account is required to start typing.

## Features

- **Compositional procedural generator** — Crypto-seeded procedural code across **40 languages** and 20 realistic engineering domains with 8 dynamic shapes, anti-repeat fingerprinting, official monochrome language icons, and fully working `@ comments`, `# types`, and `{} symbols` toggles.
- **Live GitHub mode** — Pulls real public source files directly from open-source repositories (or your own `owner/repo` / blob URL). Automatically strips license/copyright headers, block comments, triple-quoted docstrings, and multi-line comment runs, collapses extra blank lines, enforces flush-left line 1 starts, and respects the `@ comments` toggle.
- **Syntax DNA & weak-symbol drills** — Tracks per-symbol and bigram accuracy/latency after every run, highlights problem keys, and lets you generate targeted drills with one click.
- **Test modes** — `time` (15/30/60/120 or custom), `lines` (6/12/24/40 or custom), `snippet`, `github`, `daily`, `zen`, and `custom`.
- **Live multiplayer races** — Create shareable race rooms coordinated by SQLite-backed Cloudflare Durable Objects (`RaceRoomDO`) with hibernatable WebSockets, 60 ms live cursor sync, automatic reconnect, and HTTP polling fallback.
- **Accounts, leaderboards & progression** — All-time, weekly XP, and daily leaderboards; public profiles (`/u/<username>`) with dynamic social cards, heatmaps, personal bests, typing speed ranks (`Novice` → `Godlike`), 15 achievements, and interactive avatar cropping/uploading.
- **Keyboard-first UX** — Smooth GPU-accelerated caret (no layout thrash), 9 switchable coding fonts with optional ligatures, **22 themes + live 8-color custom theme builder** (`serika dark` default), **16 synthesized Web Audio sound packs**, `esc` command palette, custom portal UI controls (zero native browser selects/sliders/pickers), inline mistake review, and client-side `1200×630` PNG result cards.
- **Hardened security** — PBKDF2-SHA256 password hashing, SHA-256 session digests in HTTP-only cookies, stealth `404` admin panel protected by Cloudflare Access Zero Trust + optional TOTP 2FA, Turnstile bot verification, persistent D1 rate limiting, WAF edge rules, strict CSRF Origin/Fetch Metadata checks, per-request CSP nonces, SSRF-locked GitHub imports, and single-use hashed email verification/reset tokens via Resend.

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
- **Edge Runtime & DB:** Cloudflare Workers (via [`@vinext/cloudflare`](https://github.com/cloudflare/vinext)) + Cloudflare D1 (with local Node.js / `node:sqlite` fallback)
- **Email & Auth:** Web Crypto PBKDF2-SHA256, optional GitHub OAuth, [Resend](https://resend.com) for password reset emails
- **Audio & Graphics:** Synthesized Web Audio API sound packs, HTML5 Canvas avatar cropper & share cards

## Project Structure

```text
typercodes/
├── .github/                  # CI workflow, issue & PR templates
├── docs/                     # README screenshot assets
├── migrations/               # Ordered D1 / SQLite SQL migrations
├── public/                   # Logo, favicons, PWA icon, OpenGraph image
└── src/
    ├── app/                  # Next.js App Router pages & API route handlers
    │   ├── api/              # Auth, snippets, results, leaderboard, race, admin
    │   ├── about/            # Stats histogram, docs, credits
    │   ├── changelog/        # Release notes page
    │   ├── leaderboard/      # All-time / weekly XP / daily leaderboards
    │   ├── race/             # Live Durable Object WebSocket race lobby & rooms
    │   ├── settings/         # Collapsible Monkeytype-style settings
    │   └── u/[username]/     # Public developer profiles & metadata
    ├── components/           # Typing engine, Results, Header, Modals, Admin UI
    ├── lib/
    │   ├── auth/             # Web Crypto hashing, sessions, CSRF, rate limits
    │   ├── db/               # D1 + local SQLite abstraction & migrations
    │   ├── generator/        # Procedural language packs, tokenizer, GitHub fetcher
    │   └── moderation/       # Username, bio & avatar validation filter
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

Open [http://localhost:3000](http://localhost:3000). The SQLite database is created and migrated automatically in `./data/typercodes.db`.

### Option B — Cloudflare Workers runtime (`vinext` + local D1)

```bash
cp .env.example .dev.vars
# Fill in SESSION_SECRET and ADMIN_PASSWORD inside .dev.vars
npm run build:vinext
npm run start:vinext
```

## Self-Hosting (Cloudflare Workers + D1)

1. Create a D1 database and update the `database_id` and `SITE_URL` in `wrangler.jsonc`:
   ```bash
   npx wrangler d1 create typercodes-db
   npx wrangler d1 execute typercodes-db --remote --file=migrations/0001_initial.sql
   npx wrangler d1 execute typercodes-db --remote --file=migrations/0002_profiles_moderation.sql
   npx wrangler d1 execute typercodes-db --remote --file=migrations/0003_admin_overrides.sql
   npx wrangler d1 execute typercodes-db --remote --file=migrations/0004_security_and_resets.sql
   ```
2. Configure Worker secrets (never commit these to git):
   ```bash
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put ADMIN_USERNAME
   npx wrangler secret put ADMIN_EMAIL
   npx wrangler secret put ADMIN_PASSWORD
   ```
3. Build and deploy:
   ```bash
   npm run typecheck
   npm run build:vinext
   npm run deploy:vinext
   ```

### Environment Variables & Secrets

| Variable | Required | Description |
| --- | --- | --- |
| `SESSION_SECRET` | Yes | Random hex secret (min 32 chars) for cryptographic tokens |
| `ADMIN_USERNAME` | Yes | Initial admin username seeded on first startup |
| `ADMIN_EMAIL` | Yes | Initial admin email seeded on first startup |
| `ADMIN_PASSWORD` | Yes | Initial admin password (min 8 chars) |
| `ADMIN_ALLOWED_USERNAMES` | No | Comma-separated allowlist restricting `/admin` access at env level |
| `SITE_URL` | No | Canonical base URL (defaults to `https://typer.codes`) |
| `GITHUB_TOKEN` | No | Read-only public GitHub token (raises API limit from 60 → 5,000 req/hr) |
| `GITHUB_CLIENT_ID` | No | GitHub OAuth app client ID for "Continue with GitHub" |
| `GITHUB_CLIENT_SECRET` | No | GitHub OAuth app client secret |
| `APP_URL` | No | OAuth / password-reset callback base URL |
| `RESEND_API_KEY` | No | Resend API key for live forgot-password emails |
| `EMAIL_FROM` | No | Sender address (defaults to `typer.codes <noreply@typer.codes>`) |
| `DATABASE_PATH` | No | Local SQLite path for Node dev mode (defaults to `./data/typercodes.db`) |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server with local SQLite |
| `npm run dev:vinext` | Start Vite / `vinext` dev server (Workers runtime) |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run build` | Next.js production build |
| `npm run build:vinext` | Cloudflare Workers production build (`dist/`) |
| `npm run start:vinext` | Run built Worker locally with Wrangler |
| `npm run deploy:vinext` | Deploy built Worker to Cloudflare Workers |

## Contributing

Contributions are welcome — especially new procedural language archetypes, snippet quality improvements, themes, and bug fixes. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Security

Please report security vulnerabilities responsibly rather than opening a public issue. See [SECURITY.md](SECURITY.md) for details and current security controls.

## Credits

Inspired by [Monkeytype](https://monkeytype.com) by Miodec and the open-source typing community. Built and maintained by [Vojtech Klepacek](https://github.com/klepacek).

## License

Released under the [MIT License](LICENSE).
