# Changelog

All notable changes to **typer.codes** are documented here. See also the live changelog at [typer.codes/changelog](https://typer.codes/changelog).

## [v2.1.0] — 2026-12-25

### Added
- Privacy-friendly analytics (`analytics_events`) tracking daily hashed unique visitors, page views, tests started vs completed, referrers, countries, devices, and browsers (zero cookies or raw IPs stored).
- Guest completed runs are now saved anonymously (`user_id = NULL`) for accurate stats and admin analytics while staying excluded from ranked leaderboards.
- Upgraded Admin Panel Overview with traffic & gameplay KPIs, interactive 14-day trend chart, referrers, countries, devices/browsers, modes/sources breakdown, and recent completed runs feed.
- Added **High Contrast** readability toggle (Settings → Appearance and `Esc` command palette) and a **High Contrast Dark** theme (`sub: #9ea3ae` on `#111214`).

## [v2.0.2] — 2026-12-25

### Added
- GitHub snippet cleaner strips license/copyright/SPDX headers, block comments, triple-quoted docstrings, and multi-line comment runs, collapses extra blank lines, and respects the `@ comments` toggle.
- Added Changelog modal (accessible by clicking the version number in the footer) and standalone `/changelog` page.

### Fixed
- Fixed GitHub snippets starting with stray leading spaces on line 1 by enforcing a flush-left line invariant.
- Fixed `Shift + Enter` in zen mode clearing typed text instead of opening the results screen (added `stopPropagation`, non-empty check, and 350ms results shortcut guard).
- Fixed modal dark backdrops getting clipped inside the page container instead of spanning the full viewport.

## [v2.0.0] — 2026-12-25

### Added
- Public launch on `https://typer.codes` with canonical `www` → apex 301 redirect.
- New theme-adaptive `t=c` logo, favicons, PWA icon, and OpenGraph social card.
- Unified solid Monkeytype-style user tags for ranks, roles, and custom labels across leaderboards, profiles, and admin.
- Forgot-password recovery flow powered by Resend with admin one-time reset link fallback.
- Single-email registration with password visibility toggles, results screen keyboard shortcuts (`enter`, `shift + enter`, `c`), and shareable profile links with dynamic OG metadata.

### Security
- Stealth `404` responses on `/admin` and admin APIs for unauthorized visitors.
- Optional `ADMIN_ALLOWED_USERNAMES` Worker-level allowlist and shorter 7-day max admin sessions.
- Persistent D1-backed sliding-window rate limiting, stricter CSRF Origin/Referer/Fetch Metadata checks, CSP/HSTS/`no-store` headers, and OAuth hardening.
- Hashed single-use password reset tokens and automatic session revocation on password change/reset.

### Fixed
- Fixed stale DB column migration guard during hot reloads and added `safeJson` client response handling.

## [v1.2.0] — 2026-12-25

### Added
- Expanded to 28 programming languages with 185+ procedural snippet archetypes across 20 domains and anti-repeat tracking.
- Interactive profile picture cropper/uploader, typing speed ranks, 15 achievements, and username/bio moderation filter.
- Redesigned leaderboard, collapsible settings, about stats histogram, `esc` command palette, and centered support modal.

### Fixed
- Fixed `Tab + Enter` quick restart tooltip animation and Rules of Hooks render error in `TypingTest`.

## [v1.0.0] — 2026-12-25

### Added
- Core coding typing engine with smooth caret, live GitHub mode, Syntax DNA symbol tracking, and weak-symbol drills.
- Live SSE multiplayer code races, 13 themes, 16 Web Audio sound packs, and Cloudflare Workers + D1 backend.
