<div align="center">

<img src="public/branding/banner-github.png" alt="typer.codes banner" width="100%" />

<br />
<br />

# typer.codes

**A minimalist, high-speed typing arena built specifically for programmers.**

[![Version](https://img.shields.io/badge/version-2.50.2-a78bfa?style=flat-square)](https://typer.codes)
[![Languages](https://img.shields.io/badge/languages-40+-a78bfa?style=flat-square)](https://typer.codes)
[![Themes](https://img.shields.io/badge/themes-102-a78bfa?style=flat-square)](https://typer.codes)
[![License](https://img.shields.io/badge/license-MIT-a78bfa?style=flat-square)](LICENSE)

[Play Live](https://typer.codes) · [Discord](https://discord.gg/tvscv9AXXz) · [X (@typercodes)](https://x.com/typercodes)

</div>

---

## Highlights

- **40+ Programming Languages & Real Code**: Practice procedural snippets, curated quotes, CLI commands, or import live files directly from any public GitHub repository.
- **Syntax DNA & Slowest-Pair Drills**: Tracks keystroke cadence across brackets, operators, and indentation pairs so you can drill your exact bottlenecks.
- **Replays, Ghost Racing & Live 1v1 Duels**: Watch top leaderboard runs keystroke-by-keystroke, race any run's live ghost cursor solo, or challenge others in real-time 1v1 rooms powered by Cloudflare Durable Objects.
- **102 Built-in Themes & Custom Styling**: Purple-accented `Typer Dark` default, custom hex theme editor, random theme modes, local-only custom backgrounds, and shareable preset codes.
- **40 Fonts & Mechanical Audio**: Custom font uploads, site-wide UI scaling, and mechanical keyboard sound packs with live hover-to-test preview.
- **Profiles, Friends & XP Progression**: Dedicated Account Settings, Friends system, 12-month activity heatmap in local time, compact streaks, and ranks up to 400+ WPM.
- **Anti-Cheat v2 & 10m Leaderboard Gate**: Multi-signal keystroke verification, server-side replay validation, and a 10-minute typing minimum for global leaderboard placement.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React + TypeScript + Tailwind CSS v4
- **Edge Runtime**: Cloudflare Workers (`@vinext/cloudflare`)
- **Database**: Cloudflare D1 (SQLite at the edge, migrations `0001`–`0029`)
- **Real-time**: Cloudflare Durable Objects (`worker/raceRoomDO.ts`) for WebSocket 1v1 races
- **Auth**: Email/Password + Discord, GitHub, and Google OAuth

---

## Project Structure

```text
typercodes/
├── src/
│   ├── app/
│   │   ├── account-settings/   # Dedicated account, OAuth, and danger-zone settings
│   │   ├── admin/              # Moderation, analytics insights, flagged runs, and system tools
│   │   ├── api/                # Edge API routes (runs, auth, friends, races, themes, admin)
│   │   ├── friends/            # Friends list and friend requests
│   │   ├── leaderboard/        # Global & friends leaderboards with inline replay/ghost actions
│   │   ├── profile/[username]/ # Public profiles, XP, heatmaps, and PBs
│   │   └── race/[id]/          # Live 1v1 race rooms & shared result pages
│   ├── components/             # TypingTest engine, Esc Command Palette, Sound, Profile & Admin UI
│   └── lib/                    # Scoring/Anti-Cheat v2, Themes (102), Fonts (40), Presets, Audio
├── migrations/                 # D1 SQL schema migrations (0001 through 0029)
├── public/
│   ├── branding/               # Official logos & banners
│   └── sounds/                 # Mechanical keyboard audio samples (credit: Monkeytype, GPL-3.0)
├── worker/                     # Custom Cloudflare Worker entrypoint & RaceRoom Durable Object
└── scripts/                    # Custom lint and build verification scripts
```

---

## Local Development

### Prerequisites

- Node.js 20+
- Cloudflare Wrangler CLI (`npx wrangler`)

### Environment Variables

Create `.dev.vars` (or configure secrets in Cloudflare Workers):

```env
JWT_SECRET=your_jwt_secret
ADMIN_SECRET=your_admin_secret
DISCORD_CLIENT_ID=your_discord_client_id
DISCORD_CLIENT_SECRET=your_discord_client_secret
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

### Setup & Run

```bash
npm install

# Apply D1 migrations locally
for f in migrations/*.sql; do
  npx wrangler d1 execute typercodes-db --local --yes --file="$f"
done

# Build and run locally with Wrangler
npm run build:vinext
npx wrangler dev --config dist/server/wrangler.json --port 8787 --persist-to .wrangler/state --local
```

### Verification

```bash
node scripts/lint.mjs
npm run typecheck
npm test
npm run verify:client-assets
```

---

## Credits

- **Monkeytype** ([monkeytypegame/monkeytype](https://github.com/monkeytypegame/monkeytype)) — Inspiration for minimalist typing UX patterns and mechanical keyboard audio assets under `public/sounds/` (GPL-3.0).

---

## License

MIT © [kecap](https://github.com/klepacek) · [typer.codes](https://typer.codes)
