# Changelog

All notable changes to **typer.codes** are documented here. See also the live changelog at [typer.codes/changelog](https://typer.codes/changelog).

This project follows strict [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`):
- **PATCH** (`x.x.+1`): bug fixes, copy/UI tweaks, and small improvements
- **MINOR** (`x.+1.0`): new features, modes, analytics metrics, or tools
- **MAJOR** (`+1.0.0`): breaking changes or major architectural/visual overhauls

## [v2.19.5] — Dec 27, 2026
*Minimalist Syntax DNA results strip*

### New
- **Frameless Syntax DNA** — Replaced the heavy progress-bar box with a clean hairline-divided grid of clickable sequence tokens and a quiet inline symbol strip.

## [v2.19.4] — Dec 27, 2026
*Zero repeating snippets & fixed result screen flash*

### New
- **24 new archetypes** — Expanded all 12 newer languages with 2 extra idiomatic patterns each.
- **Per-language memory** — Remembers your last 18 archetypes per language so switching back stays fresh.

### Fixes
- **Result screen flash** — Fixed the page remounting when finishing a test updates the URL to /r/<id>.
- **No repeated skeletons** — Replaced identical composed templates with distinct shapes mixed evenly across all 257+ curated archetypes.

## [v2.19.3] — Dec 27, 2026
*Cleaner changelogs, Discord embeds & input polish*

### New
- **Readable changelogs** — Rewrote every release note into short, scannable summaries with color-coded badges.
- **Full-width Discord embeds** — Removed cramped thumbnails and reorganized welcome, announcement, guide, and changelog embeds.

### Fixes
- **Input focus outline** — Fixed the clipped focus ring cutting across the duration input and custom controls.

## [v2.19.2] — Dec 27, 2026
*Shareable result URLs on finish*

### New
- **Result ID in URL** — Finishing a saved test updates the address bar to /r/<id> and resets cleanly on restart.
- **Language icons on results** — Added monochrome language icons to shared result pages.

### Fixes
- **Private result refresh** — Owners can refresh their own private result link without exposing it publicly.

## [v2.19.1] — Dec 27, 2026
*Google favicons, preview card & docs sync*

### Fixes
- **Transparent favicons** — Generated crisp multi-size favicons (up to 512px) and a 3-size favicon.ico for Google Search.
- **OG preview & metadata** — Updated the social preview card, search descriptions, and canonical URL for 40 languages.
- **Zero-flash themes** — Added all newer themes to the pre-load script so colors never flash on reload.

## [v2.19.0] — Dec 27, 2026
*Compositional code generator & working toggles*

### New
- **Truly varied code** — Added a crypto-seeded compositional generator across 30 languages with 8 dynamic shapes.
- **Stronger anti-repeat** — Expanded history memory and snippet fingerprinting so consecutive runs stay fresh.
- **Modifier tooltips** — Added instant hover tooltips explaining @ comments, # types, {} symbols, and () auto-close.

### Fixes
- **Working modifiers** — Comments, types, and symbols toggles now visibly reshape every generated snippet.

## [v2.18.0] — Dec 27, 2026
*Language icons & 40 languages*

### New
- **Official language icons** — Replaced generic </> badges with monochrome SVG language logos across the entire site.
- **12 new languages** — Added R, Julia, OCaml, F#, Clojure, Perl, Groovy, Solidity, Dockerfile, Terraform, TOML, and PowerShell.

## [v2.17.0] — Dec 27, 2026
*Fonts, 22 themes & custom theme builder*

### New
- **9 coding fonts** — Switch between popular monospace fonts and toggle code ligatures.
- **22 themes + builder** — Added 8 new themes, favorites, random theme mode, and a live 8-color custom theme editor.
- **Deep customization** — Added typed-text effects, speed units, decimal precision, strict space, and countdown warnings.
- **Hide elements** — Toggle key tips, out-of-focus warning, Caps Lock pill, and PB confetti.

## [v2.16.0] — Dec 27, 2026
*Admin 2FA, bot protection & CSP nonces*

### Security
- **Admin TOTP 2FA** — Added optional authenticator app 2FA with QR setup and recovery codes.
- **Edge protection** — Enabled Turnstile on signup, WAF rules, edge rate limiting, and Zero Trust on admin.
- **Strict CSP nonces** — Moved to per-request script nonces and removed unsafe-inline scripts.
- **Repo hardening** — Turned on Dependabot, CodeQL, secret scanning, and branch protection.

## [v2.15.2] — Dec 27, 2026
*Platform security hardening*

### Security
- **Tighter CSRF & headers** — Hardened origin checks, security headers, and private caching on account routes.
- **Safer auth flows** — Added constant-time checks, instant cache clearing, and verified-email OAuth linking.
- **Protected races** — Secured live race rooms with signed guest cookies, caps, and rate limits.
- **Hardened GitHub fetch** — Locked down custom repo lookups with path validation, size caps, and redirect blocking.
- **Export & input safety** — Escaped CSV exports and added rate limits across sensitive endpoints.

## [v2.15.1] — Dec 27, 2026
*Smart auto-close & backtick tracking*

### New
- **IDE auto-close stack** — Type through or skip editor-closed brackets and quotes with zero error penalty.
- **Template literals** — Syntax DNA now tracks backticks and groups latency by braces, arrows, and quotes.

### Fixes
- **Cleaner averages** — Capped pause spikes at 1.5s so breaks don't skew symbol latency.

## [v2.15.0] — Dec 27, 2026
*Syntax DNA drills & realistic code rhythm*

### New
- **Slowest sequences** — Tracks your top 10 slowest operators and brackets with one-click targeted drills.
- **Line-shape realism** — Blends short guard lines with longer expressions across major languages.
- **Cleaner GitHub code** — Extracts single complete functions normalized to 4-space indentation.
- **Hide opponent toggle** — Option to hide opponent ghost cursors and progress bars during 1v1 duels.
- **Smarter mobile bar** — Language-aware quick symbols that highlight your next expected character.

## [v2.14.4] — Dec 27, 2026
*Sharper profile banners & exact cropping*

### New
- **Higher-res WebP** — Upgraded banners to crisp 1500×300 WebP with hourly upload rate limits.

### Fixes
- **Exact 5:1 preview** — Matched the cropper preview to the exact aspect ratio shown on profiles.
- **Clamped edges** — Prevented panning or zooming outside the image bounds.

## [v2.14.3] — Dec 27, 2026
*Automatic Discord role sync*

### New
- **Background sync** — Automatically keeps everyone's WPM tier, Champion, and Supporter roles up to date.
- **Instant updates** — Syncs roles right after PBs, #1 overtakes, and admin moderation actions.

## [v2.14.2] — Dec 27, 2026
*Logo resets from results screen*

### Fixes
- **Home button fix** — Clicking the top-left logo on the results screen now starts a fresh test.

## [v2.14.1] — Dec 27, 2026
*Button hover fix & 30s default*

### Fixes
- **Hover contrast** — Fixed dark-on-dark hover text on secondary Discord, profile, and admin buttons.
- **Default timer** — Restored the default timed test duration to 30 seconds on all devices.

## [v2.14.0] — Dec 27, 2026
*Discord linking & cleaner footer*

### New
- **Discord OAuth2** — Link your Discord account to claim WPM tier, Champion, and Supporter roles.
- **Cleaner footer** — Added the Discord invite and trimmed redundant links.
- **Community server** — Set up styled channels, onboarding roles, and automated GitHub feeds.

## [v2.13.5] — Dec 27, 2026
*TikTok & Instagram links*

### New
- **Social links** — Added @typer.codes TikTok and Instagram icons to the footer and About page.

## [v2.13.4] — Dec 27, 2026
*More accurate analytics & mobile speed*

### New
- **TikTok & YouTube tracking** — Added in-app browser detection and cleaner referrer labels in analytics.
- **Faster mobile default** — First-time mobile visitors start on 15s timed tests for quicker runs.

### Fixes
- **Resilient telemetry** — Moved the privacy-safe beacon to /api/pulse so fewer events get blocked.

## [v2.13.3] — Dec 26, 2026
*Transparent favicons*

### Fixes
- **Removed dark box** — Made SVG, PNG, and ICO favicons transparent while keeping iOS icons opaque.

## [v2.13.2] — Dec 26, 2026
*Unranked custom & zen modes*

### Fixes
- **Fair leaderboards** — Excluded custom and zen runs from rankings, PBs, XP, achievements, and streaks.

## [v2.13.1] — Dec 26, 2026
*Grouped admin session manager*

### New
- **Organized sessions** — Grouped active sessions by user with device/browser parsing, filters, and one-click revoke.

### Security
- **Instant revocation** — Revoking a session immediately clears the edge cache so access ends right away.

## [v2.13.0] — Dec 26, 2026
*Upgraded trolling tools & custom UI controls*

### New
- **Better troll menu** — Added searchable PlayerPicker and 5 new effects like flashbang, DVD logo, and fake lag.
- **Custom UI everywhere** — Replaced all native dropdowns, checkboxes, and browser prompts with themed controls.

### Fixes
- **Stronger effects** — Fixed forced funbox trolls and tuned intensity across existing pranks.

## [v2.12.0] — Dec 26, 2026
*Instant modals, prefetching & edge cache*

### New
- **Zero-delay modals** — Drawer, palette, support, and changelog modals now open instantaneously.
- **Fast tab switching** — Added route prefetching and stale-while-revalidate caches for leaderboards and profiles.
- **Edge caching** — Cached sessions, notifications, leaderboards, and settings to cut latency and DB reads.

## [v2.11.3] — Dec 26, 2026
*Smoother animations across the app*

### New
- **Refined motion** — Tuned easing curves across buttons, modals, accordions, and theme changes.
- **Flowing transitions** — Added smooth drawer exits, snippet cross-fades, and staggered result reveals.

## [v2.11.2] — Dec 26, 2026
*Exit race button*

### New
- **Clean race exits** — Leaving a live race transfers host status and cleans up empty rooms automatically.

## [v2.11.1] — Dec 26, 2026
*Full red flagged rows & wider layout*

### New
- **Obvious flagged runs** — Highlighted entire flagged rows in red across history, admin tables, and results.
- **Wider layout** — Expanded page width across desktop screens for a roomier typing workspace.

## [v2.11.0] — Dec 26, 2026
*Personal inbox & frameless 1v1 duels*

### New
- **Automatic inbox** — Sends automatic alerts for #1 overtakes, challenge results, rank-ups, and achievements.
- **Frameless 1v1 UI** — Rebuilt races and challenges to match the main typing canvas with live opponent ghost cursors.

## [v2.10.1] — Dec 26, 2026
*Avatars & tags in player search*

### New
- **Richer search** — Player search results now show avatars, roles, rank badges, and custom tags.

## [v2.10.0] — Dec 26, 2026
*Notification tabs, player search & anti-bot*

### New
- **3-tab drawer** — Split updates into Inbox, Announcements, and Notifications with tags and unread counts.
- **Player search** — Find players from the header, command palette, or leaderboard sidebar.

### Security
- **Signup bot shield** — Added proof-of-work checks, honeypots, dwell timing, and disposable email blocking.

## [v2.9.1] — Dec 26, 2026
*Fixed live race room discovery*

### Fixes
- **Persistent race rooms** — Stored race rooms in D1 so friends always find newly created rooms immediately.

## [v2.9.0] — Dec 26, 2026
*Supporters manager & removed collections*

### New
- **Supporters editor** — Manage supporters and donation link directly from Admin Site Settings.

### Fixes
- **Removed collections** — Dropped snippet collections pages and tables to keep the app focused.

## [v2.8.1] — Dec 26, 2026
*New social preview & GitHub icons*

### Fixes
- **Redesigned OG card** — Built a crisp 1200×630 Serika Dark social preview card.
- **GitHub icons** — Swapped arrow icons for GitHub Octocat marks on profile links and footer.

## [v2.8.0] — Dec 26, 2026
*Custom banners & clearer profile actions*

### New
- **Custom banners** — Upload and crop your own profile banner with automatic size compression.

### Fixes
- **Clearer buttons** — Underlined external links and turned Share, Card PNG, and Edit into distinct pill buttons.
- **Cleaner achievements** — Removed filters and always sorted completed achievements to the top.

## [v2.7.0] — Dec 26, 2026
*OG cards, streaks & head-to-head challenges*

### New
- **Dynamic share cards** — Generated 1200×630 PNG preview cards for profiles, results, and challenges.
- **Daily streaks** — Added streak counters in the header, profiles, and leaderboards with optional reminders.
- **Syntax DNA charts** — Added per-symbol accuracy and latency trend charts after tests.
- **Friend challenges** — Share a deterministic link to challenge anyone on the exact same snippet.
- **Starter collections** — Introduced curated snippet packs (later retired in v2.9.0).

## [v2.6.1] — Dec 26, 2026
*Smooth profile editor toggle*

### Fixes
- **No layout jump** — Fixed Edit profile / Close editor button shifting and animated the drawer smoothly.

## [v2.6.0] — Dec 26, 2026
*Profile customization & #1 RGB badge*

### New
- **Custom profiles** — Added banner presets, accent colors, avatar rings, keyboard, quote, and featured badge.
- **Champion RGB tag** — The #1 leaderboard player gets a cycling RGB level badge.

### Fixes
- **Quiet errors default** — Turned error sounds off by default (still toggleable in Settings).

## [v2.5.0] — Dec 26, 2026
*Profile privacy, email codes & admin layout*

### New
- **Privacy controls** — Toggle visibility for profile, stats, history, achievements, GitHub, and leaderboards.
- **Email verification** — Added 6-digit verification codes via Resend when creating accounts.
- **Organized admin** — Grouped admin tools into clear sections with bulk actions and prank presets.

### Fixes
- **Removed playback** — Dropped run replay recordings to keep the database fast and lean.

## [v2.4.0] — Dec 26, 2026
*Performance overhaul & admin system tools*

### New
- **Faster loads** — Removed cold-start DDL overhead and added isolate caching plus database indexes.
- **Snappier typing** — Memoized untouched lines, removed per-char transitions, and lazy-loaded heavy views.
- **System tab** — Added DB latency metrics, cleanup tools, Results Explorer, and JSON backups.

## [v2.3.1] — Dec 26, 2026
*Rebalanced ranks & cleaner profiles*

### Fixes
- **Realistic thresholds** — Lowered rank and achievement targets to match real coding typing speeds.
- **Profile polish** — Refined heatmap, personal bests list, weak-symbol keycaps, and progress bars.

## [v2.3.0] — Dec 26, 2026
*Run replay & strict SemVer versioning*

### New
- **Keystroke replay** — Added delta-encoded run recordings and an admin replay modal (retired in v2.5.0).
- **SemVer releases** — Switched to strict MAJOR.MINOR.PATCH versioning with helper bump scripts.

## [v2.2.1] — Dec 26, 2026
*About credits & analytics polish*

### Fixes
- **Simpler credits** — Streamlined the credits and moved supporters into a clean multi-column list.
- **Cleaner charts** — Unified analytics bars and replaced country codes with full names.

## [v2.2.0] — Dec 26, 2026
*Mobile typing support & analytics v2*

### New
- **Mobile layout** — Added compact header, scaled font, quick symbol bar, and easy restart button.
- **Deeper analytics** — Added unique visitors, bounce rate, conversion funnel, and hourly/daily trends.
- **Admin filters** — Filter overview stats by date, device, country, language, and export CSV.

### Fixes
- **Mobile keyboards** — Fixed Android Gboard, iOS Safari, and Reddit WebView input handling and zoom.

## [v2.1.2] — Dec 25, 2026
*New {t.c} brand mark*

### New
- **{t.c} logo** — Updated the logo, favicons, app icons, OG image, and result card mark.
- **Supporter credits** — Added early supporters and playtesters to the About page.

## [v2.1.1] — Dec 25, 2026
*Instant 0ms restarts*

### Fixes
- **Client-side gen** — Moved procedural generation to the browser for instant restarts and prefetched GitHub mode.

## [v2.1.0] — Dec 25, 2026
*Live analytics & High Contrast theme*

### New
- **Privacy-safe analytics** — Tracks visitors, views, starts/completions, and referrers without cookies or stored IPs.
- **Guest run metrics** — Counts anonymous runs in global stats while keeping leaderboards account-only.
- **Expanded overview** — Added 14-day trend charts, traffic breakdowns, and a live recent runs feed.
- **High contrast** — Added a High Contrast toggle and High Contrast Dark theme for easier reading.

## [v2.0.1] — Dec 25, 2026
*GitHub cleaner, zen mode & modal fixes*

### New
- **Cleaner GitHub code** — Strips license headers, block comments, and docstrings, respecting @ comments.
- **Changelog views** — Added the footer changelog modal and standalone /changelog page.

### Fixes
- **Flush-left starts** — Removed stray leading spaces on line 1 of GitHub snippets.
- **Zen Shift+Enter** — Shift + Enter now finishes zen mode and opens your results instead of clearing text.
- **Modal backdrops** — Fixed dark overlays getting clipped instead of filling the viewport.

## [v2.0.0] — Dec 25, 2026
*Public launch on typer.codes*

### New
- **Brand launch** — Shipped the theme-adaptive t=c mark, favicons, PWA icon, and social card.
- **Unified user tags** — Added solid rank, role, and custom tags across profiles and leaderboards.
- **Account essentials** — Added password resets via Resend, visibility toggles, shortcuts, and shareable profiles.

### Fixes
- **Reliability fixes** — Hardened dev DB migrations and JSON response parsing.

### Security
- **Launch security** — Added stealth 404 admin routes, D1 rate limits, CSRF checks, and CSP/HSTS headers.

## [v1.1.0] — Dec 25, 2026
*28 languages, profiles & polish*

### New
- **28 languages** — Expanded to 28 languages with procedural snippets across 20 domains.
- **Profiles & ranks** — Added avatar cropping, typing speed ranks, achievements, and content moderation.
- **Core pages** — Redesigned leaderboard, settings, About histogram, Esc palette, and support modal.

### Fixes
- **Restart tooltip** — Fixed Tab + Enter tooltip animation and a minor React hook warning.

## [v1.0.0] — Dec 25, 2026
*Initial release*

### New
- **Typing engine** — Built the coding typing test with smooth caret, GitHub mode, and Syntax DNA drills.
- **Multiplayer & themes** — Shipped live SSE code races, 13 themes, 16 sound packs, and Cloudflare Workers + D1.
