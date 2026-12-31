export type ChangelogKind = "feat" | "impr" | "fix" | "security" | "nerd";

export interface ChangelogChange {
  kind: ChangelogKind;
  prefix: string;
  text: string;
  commit?: string;
  author?: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  ping?: boolean;
  changes: ChangelogChange[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: "v2.49.1",
    date: "Dec 31, 2026",
    title: "Internal admin diagnostics & maintenance",
    ping: false,
    changes: [
      { kind: "impr", prefix: "chore(admin)", text: "added internal admin-only timing utilities and unit tests", commit: "6c417c2" },
      { kind: "impr", prefix: "chore(admin)", text: "added internal admin-only command palette diagnostics with preview and ranked toggle support", commit: "e9b0dfa" },
    ],
  },
  {
    version: "v2.49.0",
    date: "Dec 31, 2026",
    title: "Balanced Core Code leaderboard & 27 new achievements",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(leaderboard)", text: "categorized all 40 languages into core code (28), shell (3), and data/config (9); defaulted the global leaderboard and #1 Champion checks to core programming languages so less symbol-heavy languages like CLI, SQL, and YAML do not skew overall rankings while keeping dedicated per-language boards and an all languages toggle (also synced in typercodes-bot)", commit: "d196562" },
      { kind: "feat", prefix: "feat(achievements)", text: "added 27 new achievements (42 total) across ranked tests (100/250/500/1000), speed (120/150/180/220 wpm), perfect runs (5/25), consistency (90%/95%), languages (10/20/40), GitHub runs (10/50), time typing (60m/5h/24h), streaks (3/7/30/100d), and daily challenges (1/7/30), with show all / show less pagination on profiles", commit: "b48228a" },
    ],
  },
  {
    version: "v2.48.3",
    date: "Dec 31, 2026",
    title: "Cleaner profile hero layout & date-only leaderboard rows",
    ping: false,
    changes: [
      { kind: "impr", prefix: "impr(profile)", text: "reorganized the profile hero card into four clear rows: identity with top-right action buttons, labeled metadata and links, a deduplicated 4-stat strip (Best speed, Ranked tests, Avg accuracy, Time typing), and side-by-side XP Level and Typing Rank progress bars; renamed the streak card heading to Daily streak", commit: "324d767" },
      { kind: "impr", prefix: "impr(leaderboard)", text: "removed the time-of-day line from leaderboard rows so only the date is displayed", commit: "a72e424" },
    ],
  },
  {
    version: "v2.48.2",
    date: "Dec 31, 2026",
    title: "Close custom text, custom GitHub import & spam abuse loopholes",
    ping: false,
    changes: [
      { kind: "security", prefix: "fix(anticheat)", text: "excluded source='custom', custom GitHub imports (mode='github' subMode='custom'), and non-standard time/lines/snippet submodes from ranked runs, PBs, XP, streaks, and leaderboards; added detectRepetitiveText to flag repeated word spam and low-entropy strings plus a <5s 190+ WPM burst signal; forced pasted custom code into unranked custom mode and labeled custom GitHub imports as unranked", commit: "4e27e79" },
      { kind: "security", prefix: "fix(api)", text: "unified all ranked SQL queries across results, leaderboard, profile, public profile metadata, about stats, player search, OG cards, admin review, Discord interactions, digest cron, and db helpers onto the shared rankedResultsSql helper (and mirrored the exact filter in typercodes-bot)", commit: "b841d87" },
    ],
  },
  {
    version: "v2.48.1",
    date: "Dec 31, 2026",
    title: "Live theme creator side panel, instant 60fps updates & sample code",
    ping: false,
    changes: [
      { kind: "feat", prefix: "feat(studio)", text: "rebuilt the live Partner Theme Creator as a docked right-hand neutral dark studio side panel with collapse toggle, inline theme renaming, Save for both new and existing drafts, Pick vs Browse/Type toggle, 1-click page switcher, sample code toggle, inline color picker with drag undo snapshots, 1-click contrast Fix button, grouped 16-token color list, and Palettes tab with auto-balance syntax", commit: "186949b" },
      { kind: "fix", prefix: "fix(themes)", text: "unified full-site preview on AppContext partnerLiveEditor so navigating from Theme Studio to the homepage never snaps back to the old theme, applied DOM CSS variables synchronously with body transition disabled during live editing for 60fps updates, disabled the typing canvas blur overlay while editing, switched mode pills to data-tc-token-self, and rendered an interactive syntax/caret/error sample code block on /", commit: "a29942c" },
    ],
  },
  {
    version: "v2.48.0",
    date: "Dec 31, 2026",
    title: "Click-to-color Partner Theme Inspector & smart color suggestions",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(studio)", text: "added a live click-any-element Partner Theme Inspector overlay across every route with dashed hover outlines, automatic color-token detection, a quick token switcher for hidden tokens (caret, error, syntax), floating CustomColorPicker with 6 contrast-checked suggestions, undo history, direct Save, and upward Suggest Palette mood picker, plus direct element clicking inside the Theme Studio preview and clickable contrast audit checks", commit: "7381c3a" },
      { kind: "feat", prefix: "feat(themes)", text: "added a smart contrast-aware color and palette suggestion engine in partnerThemes.ts with ensureContrastHex, suggestTokenColors (6 unique contrast-checked options for every token), and 7 harmonious PALETTE_MOODS that all pass WCAG contrast checks with zero fails", commit: "55366bb" },
      { kind: "fix", prefix: "fix(header)", text: "prevented the post-test XP gain toast from lingering over the typing mode bar after starting or leaving a test by clearing it immediately on result close, typing start, or route navigation and giving the toast card an opaque background surface", commit: "2b5f9d8" },
    ],
  },
  {
    version: "v2.47.1",
    date: "Dec 30, 2026",
    title: "Cleaner result screen with no overlapping popups",
    ping: false,
    changes: [
      { kind: "fix", prefix: "fix(results)", text: "suppressed the bell notification popover on result screens, /r/ pages, while the XP toast is visible, and for run unlock events, replaced the large top unlock banner with compact inline chips below the icon bar, removed the duplicate bottom keytip row, and widened chart left padding", commit: "e0c0490" },
    ],
  },
  {
    version: "v2.47.0",
    date: "Dec 30, 2026",
    title: "XP levels, Monkeytype result screen & Google + GitHub login",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(xp)", text: "added Monkeytype style XP level curve (100 XP for level 1, +49 per level), D1 xp column with backfill from past runs, breakdown calculation (time typing, accuracy penalty, perfect accuracy, daily bonus, new pb, streak bonus), compact level badge beside the header profile button, animated post test XP gain bar and breakdown under the header profile, and profile card level progress bar", commit: "9172616" },
      { kind: "feat", prefix: "feat(results)", text: "redesigned ResultsView to match Monkeytype's clean layout with larger WPM/ACC hero numbers, PB crown icon, 220px borderless chart with axis labels and dashed PB line, spacious 6 column stat strip with today time typed clock and daily leaderboard rank, and bare icon action bar", commit: "ef032ba" },
      { kind: "feat", prefix: "feat(auth)", text: "added Google OAuth routes (/api/auth/google and callback) with matching security controls and rendered side by side GitHub and Google login buttons on both Sign In and Create Account", commit: "0f47fa0" },
    ],
  },
  {
    version: "v2.46.4",
    date: "Dec 30, 2026",
    title: "Sorted dark and light themes and fixed clipped active ring",
    ping: false,
    changes: [
      { kind: "fix", prefix: "fix(themes)", text: "grouped all dark themes before light themes across CORE_THEMES, seasonal/partner lists, Settings favorites, and the command palette, split the Settings theme grid into dark and light subsections under all, and added 6px horizontal/top inset padding inside AccordionGroup so the 2px active ring no longer clips on the left edge", commit: "b95bcae" },
    ],
  },
  {
    version: "v2.46.3",
    date: "Dec 30, 2026",
    title: "Restore full height typing viewport while keeping compact keymap",
    ping: false,
    changes: [
      { kind: "fix", prefix: "revert(typing)", text: "restored the full height 260px/380px code typing canvas with the soft bottom fade and previous scroll offset math while keeping the compact borderless keymap and all new keymap options", commit: "8071d70" },
    ],
  },
  {
    version: "v2.46.2",
    date: "Dec 30, 2026",
    title: "3 line typing viewport and compact Monkeytype keymap",
    ping: false,
    changes: [
      { kind: "impr", prefix: "feat(typing)", text: "locked the typing viewport to 3 crisp visible lines by default with line 2 scroll anchoring and no bottom fade clip, and rebuilt the keymap into a compact borderless Monkeytype style layout with minimal/numrow/full key sets, staggered/matrix/split styles, lowercase/uppercase/blank/dynamic legends, live held key mode, and a size slider (0.5x to 1.5x)", commit: "7bc8d5f" },
    ],
  },
  {
    version: "v2.46.1",
    date: "Dec 30, 2026",
    title: "Updated contact email, kecap creator credit & typercodes org links",
    ping: false,
    changes: [
      { kind: "impr", prefix: "refactor(brand)", text: "switched all public contact and security emails to contact@typer.codes, updated creator credits to kecap with handle reservation, and moved repository links to github.com/typercodes/typercodes", commit: "d7027be" },
    ],
  },
  {
    version: "v2.46.0",
    date: "Dec 30, 2026",
    title: "Real Monkeytype recorded audio packs, Roboto Mono scale & smoother caret",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(audio)", text: "replaced synthetic switch modeling with 146 real recorded Monkeytype WAV samples (4.75 MB across click, beep, pop, nk creams, typewriter, osu, hitmarker, fist fight, rubber keys, akko lavenders, cherry black/blue/brown abs & pbt, kailh box white, razer green, tealios v2, trust gxt, error cues, and time warning) decoded lazily into cached Web Audio buffers with zero latency playback, anti repeat rotation, acoustic pitch/filter variants for thock, creamy, boba u4t, holy panda, topre, and silent alpaca, plus explicit GPL-3.0 credit in About and README", commit: "e855e35" },
      { kind: "feat", prefix: "feat(ui)", text: "loaded Roboto Mono natively via next/font/google as the new default wider monospace font with a 32px (2rem) canvas scale, matched Monkeytype 1536px shell padding, header/footer/mode bar sizing, 0.1em liquid caret glide timing (85/100/150ms), smooth 200ms line scroll anchored on line 2, and subpixel jump free focus blur (opacity 0.25, blur 4px) with one time local migration", commit: "64b6974" },
    ],
  },
  {
    version: "v2.45.0",
    date: "Dec 30, 2026",
    title: "ASMR switch audio engine, 28 new themes, 8 new fonts & live keymap",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(audio)", text: "rebuilt the Web Audio synthesizer with physical modal modeling: pre cached pink noise, housing and keycap cavity resonators, desk mat lowpass, subtle stereo spread, soft master limiter, upstroke echoes, stabilizer ticks on Space and Enter, carriage return bell on Typewriter, plus 8 new ASMR packs (Boba U4T, Holy Panda, Tealios V2, Akko Lavenders, Topre 45g, Cherry MX Black, Kailh Box White, Felt Pentatonic) and 2 new error cues", commit: "dbe507b" },
      { kind: "feat", prefix: "feat(themes)", text: "added 28 curated dark and light themes (51 core themes total) including 8008, Botanical, Olivia, Laser, Nautilus, Modern Dolch, Hammerhead, Red Samurai, Metropolis, Bushido, Palenight, Ayu Mirage, Rose Pine Moon/Dawn, Gruvbox Light, Solarized Light, Milkshake, Modern Ink, 9009, Terrazzo, Matcha Latte, Lilac Mist, Iceberg Light, Tangerine, and Taro, plus 8 new monospace Google Fonts (17 total)", commit: "e5d5013" },
      { kind: "feat", prefix: "feat(settings)", text: "added live KeyboardKeymap (static, react, next), delete on error (letter/word), repeat snippet on restart, repeated pace ghost caret, live 2.5s burst WPM, rolling 10 test average display, auto switch dark/light system theme with pair selectors, theme grid filters, and 4 new funboxes (read ahead, backwards, doubled, upside down)", commit: "5d1054b" },
    ],
  },
  {
    version: "v2.44.5",
    date: "Dec 30, 2026",
    title: "Clearer comment highlight contrast across themes",
    ping: false,
    changes: [
      { kind: "fix", prefix: "fix(themes)", text: "widened contrast between untyped muted text and typed comments/operators in typer dark, kanagawa, everforest, stealth, nord light, citrus light, matcha blossom, and custom themes so typed comments stand out clearly", commit: "ee91f7a" },
    ],
  },
  {
    version: "v2.44.4",
    date: "Dec 30, 2026",
    title: "Live font previews in command palette",
    ping: false,
    changes: [
      { kind: "impr", prefix: "ui(palette)", text: "rendered every font row inside the command palette fonts tab in its actual typeface with an inline code sample preview and lazy Google Font loading", commit: "ca2e2cb" },
    ],
  },
  {
    version: "v2.44.3",
    date: "Dec 30, 2026",
    title: "Cleaner header and seasonal overlay",
    ping: false,
    changes: [
      { kind: "impr", prefix: "ui(seasonal)", text: "removed the header seasonal tag, top edge bar, and bottom right event notice card so active seasons only show through the logo topper and optional ambient particles", commit: "6624e28" },
    ],
  },
  {
    version: "v2.44.2",
    date: "Dec 30, 2026",
    title: "Crisp seasonal cues & smoother focus animations",
    ping: false,
    changes: [
      { kind: "impr", prefix: "ui(seasonal)", text: "removed the top seasonal gradient wash and replaced it with a solid 2px top edge bar plus a quiet clickable season tag beside the wordmark that opens the limited seasonal themes", commit: "4124253" },
      { kind: "impr", prefix: "ui(focus)", text: "upgraded focus in and focus out transitions across the typing canvas, prompt overlay, header, mode bar, restart button, and footer with asymmetric GPU curves and smooth exit dissolves" },
    ],
  },
  {
    version: "v2.44.1",
    date: "Dec 30, 2026",
    title: "Accept Space at line breaks & warm matte charcoal default theme",
    ping: false,
    changes: [
      { kind: "fix", prefix: "fix(typing)", text: "pressing Space at the end of a line now advances cleanly to the next line with auto indent instead of registering a false error (unless Strict Space is enabled), and genuine missed newlines now show visibly in red while typing across solo and race modes", commit: "6c0ecd6" },
      { kind: "impr", prefix: "ui(theme)", text: "lifted the default typer dark palette to a warmer Monkeytype inspired matte charcoal (#2b2c2f canvas, #232427 recessed surfaces, #383a3f hairlines, #e2dfd7 text, #e87a48 terracotta accent), refreshed all brand assets and favicons, and bumped OG image URLs to ?v=7" },
    ],
  },
  {
    version: "v2.44.0",
    date: "Dec 30, 2026",
    title: "New Flexoki inspired Ink & Vermilion default palette",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(theme)", text: "replaced the old cold slate and emerald palette with a warm Flexoki inspired Ink & Vermilion default theme (#100f0f canvas, #1c1b1a surfaces, #282726 hairlines, #cecdc3 ink text, #da702c vermilion accent) across the site, CSS variables, error screen, manifest, emails, OG cards, partner starter palette, web snippet pack, and Discord embed color constants", commit: "cfc3e22" },
      { kind: "impr", prefix: "ui(brand)", text: "regenerated OG preview card, GitHub banner, social preview, logo, multi size favicons, and full brand pack with flat Ink & Vermilion surfaces and zero glows or gradients, and bumped OG image URLs to ?v=6" },
    ],
  },
  {
    version: "v2.43.3",
    date: "Dec 30, 2026",
    title: "Bottom right floating toast notifications",
    changes: [
      { kind: "impr", prefix: "ui(toast)", text: "replaced inline top of page status banners in Profile, Admin, and Theme Studio with a shared auto dismissing bottom right FloatingToast so actions never shift layout at the top of the screen", commit: "9842c2d" },
    ],
  },
  {
    version: "v2.43.2",
    date: "Dec 30, 2026",
    title: "Fixed profile streak tiles & site wide unslop polish",
    changes: [
      { kind: "fix", prefix: "fix(profile)", text: "fixed the collapsed narrow day tiles in the streak card by setting full block width on the tooltip wrapper and matching tile heights across active, today, and inactive states", commit: "8c93e59" },
      { kind: "impr", prefix: "ui(unslop)", text: "completed a full site wide craft pass removing heavy shadows, blur overlays, uppercase tracked labels, negative small text tracking, and width animations across typing, results, profile, leaderboard, race, settings, changelog, about, and admin views" },
    ],
  },
  {
    version: "v2.43.1",
    date: "Dec 30, 2026",
    title: "New split profile streak card & smarter at risk warnings",
    changes: [
      { kind: "impr", prefix: "ui(profile)", text: "replaced the stretched 3 column streak card with a balanced 2 panel split layout featuring a subtle icon only reminders toggle, bold streak stat, inline milestone bar, and full width 7 day activity tiles", commit: "abce805" },
      { kind: "fix", prefix: "fix(streaks)", text: "only show red at risk warnings in the profile card and header during the final 6 hours before local midnight, showing calm reminders earlier in the day" },
    ],
  },
  {
    version: "v2.43.0",
    date: "Dec 30, 2026",
    title: "Redesigned streak card, 4 new Discord bot commands & daily drop fix",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(discord)", text: "upgraded the Discord bot to 11 slash commands with /compare (head-to-head stats), /ranks (all 17 tiers plus linked progress), /recent (last 5 runs with clickable /r/[id] links), and /challenge (instant launchable challenge links), plus branded server emojis across embeds", commit: "90433de" },
      { kind: "impr", prefix: "ui(profile)", text: "redesigned the profile streak card into a balanced 3-column layout with bold current and best numbers, a centered 7-day strip, and a clean milestone bar with reminders toggle", commit: "1d4cb29" },
      { kind: "fix", prefix: "fix(discord)", text: "moved the Daily Challenge digest cron schedule from 12:00 UTC to 00:05 UTC so @Daily Pings drops right after the daily challenge resets, and recolored remaining bugs forum and changelog info embeds to Typer Dark emerald", commit: "7d97a66" },
    ],
  },
  {
    version: "v2.42.2",
    date: "Dec 30, 2026",
    title: "Fix announcement banner refresh flicker",
    changes: [
      { kind: "fix", prefix: "fix(announcements)", text: "added clientHydrated gating in AnnouncementBanner via AppContext so dismissed announcements never flash briefly during page refresh before localStorage loads", commit: "4c777a6" },
    ],
  },
  {
    version: "v2.42.1",
    date: "Dec 30, 2026",
    title: "Cleaner first visit experience & refreshed OG cards",
    changes: [
      { kind: "impr", prefix: "ux", text: "suppressed auto-popup notification peeks and seasonal event cards during a visitor's first session so new arrivals get a clean typing arena immediately (the bell icon remains clickable anytime)", commit: "c2368c6" },
      { kind: "fix", prefix: "fix(theme)", text: "bumped OG card cache params to ?v=5 across profiles, results, challenges, and Discord embeds, refreshed docs/banner.png, docs/social-preview.png, and public/logo.png to Typer Dark, and replaced the last remaining old-theme hex values in global-error and the web snippet generator", commit: "133e20b" },
    ],
  },
  {
    version: "v2.42.0",
    date: "Dec 30, 2026",
    title: "Blue favicons, full Discord role pings, overall PB highlight & seasonal upgrade",
    ping: true,
    changes: [
      { kind: "impr", prefix: "feat(brand)", text: "switched all site favicons (SVG, PNG 32/48/96/192/512, apple-touch-icon, and multi-size favicon.ico) to sky blue #38bdf8, updated public/og-image.png to the Typer Dark card, and bumped icon cache query params", commit: "af0e54e" },
      { kind: "feat", prefix: "feat(discord)", text: "matched changelog embeds and live Discord roles (Creator, Supporter, 150+ WPM, Changelog Pings) to Typer Dark emerald #34d399, auto-pinged @Race Pings on /race, @Event Pings on /giveaway create, and @Announcement Pings + @Event Pings when a new seasonal event begins", commit: "8d2d4a7" },
      { kind: "fix", prefix: "fix(profile)", text: "updated Recent runs to highlight only the user's single biggest overall personal best with a PB badge instead of per-category PBs", commit: "33482a8" },
      { kind: "impr", prefix: "feat(seasons)", text: "added a subtle seasonal top-edge atmosphere glow, crisp canvas sprite glow on dark themes, and a dismissible per-season notice card linking straight to seasonal themes whenever a new season activates", commit: "5fab816" },
    ],
  },
  {
    version: "v2.41.0",
    date: "Dec 30, 2026",
    title: "Site-wide database, caching & runtime performance overhaul",
    ping: true,
    changes: [
      { kind: "impr", prefix: "perf(db)", text: "added composite D1 indexes for global leaderboards, per-user ranked lookups, and Discord ID resolution (migration 0024_global_perf_indexes.sql)", commit: "92cc7f6" },
      { kind: "impr", prefix: "perf(api)", text: "deduplicated SSR session checks per request with React cache(), replaced SELECT * on profile and result history routes with explicit slim columns, added edge Cache-Control headers on public profiles and leaderboards, and tuned isolate cache TTLs across settings, champion, themes, stats, and notifications", commit: "1c11e32" },
      { kind: "impr", prefix: "perf(runtime)", text: "slowed background notification polling from 2m to 5m (visible tabs only), added immutable 1-year Cache-Control headers for static icons and chunk-load recovery, updated Discord digest embeds to Typer Dark emerald, and added daily D1 pruning for expired sessions, rate limits, and 90-day-old analytics rows", commit: "3da449c" },
    ],
  },
  {
    version: "v2.40.2",
    date: "Dec 29, 2026",
    title: "Major D1 rows_read optimization for Admin Overview",
    changes: [
      { kind: "impr", prefix: "perf(d1)", text: "collapsed 11 separate full scans of analytics_events in /api/admin/overview into a single indexed query with in-memory aggregation, added a 60s isolate cache (bypassed via manual refresh) and 5m country options cache, and added D1 indexes on analytics_events(country) and test_results(is_flagged, created_at DESC)", commit: "169b660" },
    ],
  },
  {
    version: "v2.40.1",
    date: "Dec 29, 2026",
    title: "Multi-announcement banner carousel & custom-only profile banners",
    changes: [
      { kind: "feat", prefix: "feat(announcements)", text: "upgraded AnnouncementBanner to cycle through multiple active banners automatically every 7s (pauses on hover, focus, or typing), with prev/next arrows, a 1 / N counter, and instant advance when dismissing one banner", commit: "dc04d19" },
      { kind: "impr", prefix: "refactor(profile)", text: "removed all stock profile banner presets (Glow, Dots, Grid, Horizon, Code) from profiles, admin editor, profile parsing, and OG cards so profiles only show user uploaded custom banners", commit: "6b406d4" },
    ],
  },
  {
    version: "v2.40.0",
    date: "Dec 29, 2026",
    title: "New Typer Dark default theme, ranks up to 400+ WPM & X social link",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(theme)", text: "removed Serika Dark and launched our own signature default theme, Typer Dark (deep obsidian slate #111318 with Terminal Emerald #34d399), across the site, favicon, manifest, error screens, emails, OG cards, Discord embeds, and partner starter palette", commit: "0b0263b" },
      { kind: "feat", prefix: "feat(ranks)", text: "expanded typing rank tiers all the way up to 400+ WPM with Celestial (200+), Ethereal (230+), Quantum (260+), Singularity (300+), Apex (350+), and Omniscient (400+)", commit: "99d6155" },
      { kind: "feat", prefix: "feat(socials)", text: "added X (@typercodes) icon and link in the footer and About page alongside Discord, TikTok, and Instagram", commit: "17f11b4" },
      { kind: "impr", prefix: "docs(brand)", text: "re-rendered all 10 branding pack PNGs in docs/brand-pack/ with the new Typer Dark obsidian and emerald palette", commit: "f9ab0bd" },
      { kind: "nerd", prefix: "nerd", text: "bumped localStorage migration key to typercodes:typer_dark_v7 to seamlessly migrate existing Serika Dark users to Typer Dark, updated UserTag and ResultsView icon switches, and expanded tests/tiers.test.mjs and tests/partner-themes.test.mjs", commit: "0b0263b" },
    ],
  },
  {
    version: "v2.39.0",
    date: "Dec 29, 2026",
    title: "High-speed ranks, typing engine fixes, Discord giveaways & UI refresh",
    ping: true,
    changes: [
      { kind: "feat", prefix: "feat(ranks)", text: "added Legend (115+ wpm), Immortal (130+ wpm), and Transcendent (175+ wpm) past Mythical, and moved Godlike to 150+ wpm so every high speed tier has a clear milestone", commit: "30d2306" },
      { kind: "feat", prefix: "feat(discord)", text: "added /giveaway slash command (create, end, reroll, list) with live Enter Giveaway button counts persisted in D1 (migration 0022_discord_giveaways.sql), admin and Creator host checks, and crypto-random winner draws", commit: "d04d5f0" },
      { kind: "fix", prefix: "fix(engine)", text: "stopped auto-inserted indentation spaces and auto-close characters from inflating net or raw WPM, normalized CRLF input, and skipped trailing snippet spaces on Enter so pressing Enter at line end is never counted as a typo", commit: "666bc05" },
      { kind: "fix", prefix: "fix(ghost)", text: "enforced the exact time control countdown when racing time-mode ghosts, compared progress against the ghost final position, and scored winner by WPM and accuracy instead of forcing full-snippet completion", commit: "f7dbe33" },
      { kind: "fix", prefix: "fix(leaderboard)", text: "excluded custom time durations outside 15, 30, 60, and 120 seconds from global leaderboards, champion selection, Discord /leaderboard and /profile aggregates, and profile PB stats", commit: "e0bd95c" },
      { kind: "fix", prefix: "fix(results)", text: "switched the shared result /r/[id] button to new test for signed-in users, removed duplicate race this ghost buttons, and highlighted personal best runs with a PB badge in Recent runs", commit: "0839b93" },
      { kind: "impr", prefix: "ui(auth)", text: "replaced the uneven two-column auth layout with a single centered tabbed card (sign in / create account) and redesigned the maintenance page with status check and Discord links", commit: "8e0f954" },
      { kind: "impr", prefix: "docs(brand)", text: "added a full branding pack in docs/brand-pack/ with vector-rendered dark, light, and transparent logos, square icon, social banners, and platform bios", commit: "9d35aaf" },
      { kind: "nerd", prefix: "nerd", text: "tracked autoInsertedIndicesRef across TypingTest, GhostRaceView, and compileReplayTimeline, added shared computeCharStats and isStandardLeaderboardRun helpers, and extended unit tests in tests/tiers.test.mjs and tests/scoring-and-leaderboard.test.mjs", commit: "666bc05" },
    ],
  },
  {
    version: "v2.38.3",
    date: "Dec 29, 2026",
    title: "Fix vertical clipping on Manage User modal tab bar",
    changes: [
      { kind: "fix", prefix: "fix(admin)", text: "added shrink-0 and leading-normal to the Manage User modal header, tab bar, and section wrappers in AdminDashboard so the tab strip and descenders never clip vertically inside tall modals", commit: "c7fe742" },
    ],
  },
  {
    version: "v2.38.2",
    date: "Dec 29, 2026",
    title: "Instant joinable 1v1 race links from Discord /race",
    changes: [
      { kind: "feat", prefix: "feat(discord)", text: "upgraded /race to immediately spin up a live 1v1 room (supporting optional language and 6/10/14/20-line length choices), post the direct https://typer.codes/race/<CODE> link with a Join Race button, and auto-promote the first joiner to host if the caller is unlinked", commit: "ae2fdeb" },
    ],
  },
  {
    version: "v2.38.1",
    date: "Dec 29, 2026",
    title: "Add admin test streak reminder email preview action",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "added an admin-only \"send test streak email\" button in System & backups (POST /api/cron/streak-reminders with { test: true }) that sends a real preview email with a valid signed one-click unsubscribe link to the admin account without touching streak state or emailing other users", commit: "1e3514b" },
    ],
  },
  {
    version: "v2.38.0",
    date: "Dec 29, 2026",
    title: "Upgraded Discord community, serverless bot slash commands & daily digests",
    changes: [
      { kind: "feat", prefix: "feat(discord)", text: "added a serverless Discord bot interactions endpoint (/api/discord/interactions) with 6 live slash commands: /profile (defaults to your linked account), /leaderboard, /daily, /race, /stats, and /link — all styled in Serika-Dark gold with clickable link buttons and full profile privacy respect", commit: "0e7ecf4" },
      { kind: "feat", prefix: "feat(discord)", text: "added automatic Partner role syncing across the Discord bot, silent 30-minute background sync, and instant admin role grants/revokes so partnered theme creators automatically receive their hoisted Partner role", commit: "0e7ecf4" },
      { kind: "feat", prefix: "feat(discord)", text: "added automated Daily Coding Challenge drops in #daily-challenge (with yesterday's winner & @Daily Pings) and Monday Weekly Top Typists recaps in #wpm-flex via /api/cron/discord-digest and GitHub Actions", commit: "4082252" },
      { kind: "nerd", prefix: "security(discord)", text: "implemented pure Web Crypto Ed25519 request signature verification in src/lib/discordInteractions.ts, added unit tests in tests/discord-interactions.test.mjs and tests/og-role.test.mjs (53/53 passing), and upgraded the live Discord guild with a COMPETE category, custom branded emojis, layout/ping onboarding, phishing AutoMod, and a weekly Saturday race sprint event", commit: "0e7ecf4" },
    ],
  },
  {
    version: "v2.37.0",
    date: "Dec 29, 2026",
    title: "Partner Theme Studio, creator review queue & streak email opt-out",
    changes: [
      { kind: "feat", prefix: "feat(theme-studio)", text: "added the invite-only Partner Theme Studio (/theme-studio) where granted creators can design all 16 theme tokens, auto-balance syntax colors, check live WCAG contrast, clone base presets, import/export JSON, preview across an isolated typing arena/results/sandbox or the full site, and submit drafts for review", commit: "5627c33" },
      { kind: "feat", prefix: "feat(admin)", text: "added the Partner themes review tab and Partner access grant/revoke controls in the admin panel and profile admin bar, allowing reviewers to flag specific color tokens, write targeted feedback in a review thread, approve, directly tweak, publish live site-wide, unpublish, or archive creator themes", commit: "5627c33" },
      { kind: "feat", prefix: "feat(settings)", text: "added a dedicated Partner themes section in Settings and search integration in the Command Palette displaying creator credit and optional https:// attribution links for every published partner theme", commit: "5627c33" },
      { kind: "feat", prefix: "feat(email)", text: "added signed one-click unsubscribe links to streak reminder emails (/unsubscribe/streak) with RFC-8058 List-Unsubscribe headers so players can opt out cleanly without signing in", commit: "16da478" },
      { kind: "nerd", prefix: "feat(partner-db)", text: "added D1 migration 0021_partner_themes.sql (users.is_partner, partner_themes, partner_theme_reviews), pure WCAG 2.1 contrast auditing in src/lib/partnerThemes.ts, D1-safe uncached edge reads in getPublishedPartnerThemes(), and expanded favoriteThemes regex to support partner-<slug> IDs", commit: "c67be8d" },
      { kind: "nerd", prefix: "security(email)", text: "implemented Web Crypto HMAC-SHA256 unsubscribe tokens with timingSafeEqualStr verification, 30-day expiry, scanner-safe read-only GET validation, and unit tests in tests/partner-themes.test.mjs & tests/unsubscribe.test.mjs (50/50 passing)", commit: "16da478" },
    ],
  },
  {
    version: "v2.36.0",
    date: "Dec 29, 2026",
    title: "Real JetBrains Mono OG cards & sharper foreground profile banners",
    changes: [
      { kind: "feat", prefix: "feat(og)", text: "replaced the hand-authored vector stroke font with real JetBrains Mono (500 & 700) Signed Distance Field glyph atlases baked straight from the site's font file, making every Profile, Result, and Challenge card crisp and authentic with zero deformed text", commit: "70c66b4" },
      { kind: "impr", prefix: "impr(og)", text: "cleaned up all OG banners (horizon, accent, dots, grid, code, none) with flat deep-slate bases, removed muddy washes and background blobs, and bumped OG cache-bust keys (?v=4 profile, ?v=3 result/challenge)", commit: "70c66b4" },
      { kind: "fix", prefix: "fix(profile)", text: "moved the code banner text upfront (left-aligned with a crisp accent gutter line on a clean dark editor surface, removing diagonal stripes and left fade mask) and raised the main layout shell above SeasonalOverlay (z-10 vs z-0) so snow/particles never draw over banner text", commit: "fd02b6e" },
      { kind: "nerd", prefix: "chore(og-atlas)", text: "added scripts/build-og-font-atlas.mjs using headless Chrome + exact 2D Felzenszwalb-Huttenlocher EDT (4x supersampled, 32x52 8-bit SDF per glyph, 39.2KB/41.1KB deflate b64), deleted src/lib/ogVectorFont.ts, and cut OG render time to 30-65 ms per 1200x630 PNG", commit: "70c66b4" },
    ],
  },
  {
    version: "v2.35.1",
    date: "Dec 29, 2026",
    title: "Unify player rank tier & champion badges across all leaderboard filters",
    changes: [
      { kind: "fix", prefix: "fix(leaderboard)", text: "resolved each player's rank tier from their true overall personal best (bestWpm) and tied the rainbow #1 Overall champion badge strictly to getLeaderboardChampionUserId() across all-time, mode filters (e.g. time 30), language filters, daily, and weekly XP boards so ranks never change between tabs", commit: "21494c2" },
    ],
  },
  {
    version: "v2.35.0",
    date: "Dec 29, 2026",
    title: "Centered vector logo, studio-grade OG cards & upgraded profile banners",
    changes: [
      { kind: "fix", prefix: "fix(logo)", text: "optically centered {t.c} and balanced the bottom keyboard row symmetrically around x=32.0 in BrandLogo.tsx, and upgraded the downloadable result PNG to use the exact vector brand mark, soft header glow, area WPM chart, raw dashed line, and structured stat tiles", commit: "171a9e6" },
      { kind: "feat", prefix: "feat(og)", text: "rebuilt the pure-TypeScript 1200x630 OG PNG renderer with rounded-rect clipping (zero corner bleed), Bayer 4x4 ordered dithering (zero dark gradient banding), exact vector BrandLogo rendering, mathematically centered badges, and redesigned Profile, Result, and Challenge cards", commit: "43305f0" },
      { kind: "impr", prefix: "impr(profile)", text: "upgraded all 5 live profile banner presets (horizon, accent, dots, grid, code) with layered gradients, scanlines, radial spotlight masks, dual-scale blueprint grids, and syntax-highlighted code silhouettes, plus a subtle bottom scrim on uploaded banners", commit: "e18fa56" },
      { kind: "nerd", prefix: "feat(og-font)", text: "added zero-dependency anti-aliased vector stroke font in src/lib/ogVectorFont.ts for all printable ASCII, fixed Node/Workers CompressionStream deflate backpressure deadlock, bumped OG cache-bust query keys (?v=3 profile, ?v=2 result/challenge), and added tests/og-png.test.mjs (41/41 passing)", commit: "43305f0" },
    ],
  },
  {
    version: "v2.34.0",
    date: "Dec 29, 2026",
    title: "Site-wide local timezone support, fluid activity heatmap & reorganized admin panel",
    changes: [
      { kind: "feat", prefix: "feat(timezone)", text: "adapted streaks, daily challenge numbering and countdowns, profile heatmaps, admin analytics trend buckets, seasonal scheduling, and displayed dates across /r/[id] and /leaderboard to the viewer's local timezone", commit: "682605e" },
      { kind: "fix", prefix: "fix(profile)", text: "removed horizontal scrolling on the 53-week ActivityHeatmap with a fluid responsive grid, aligned weekday labels, clipped end-of-year month labels cleanly inside the card, and added a local hover readout", commit: "7ed20f6" },
      { kind: "impr", prefix: "refactor(admin)", text: "reorganized the admin panel into 4 balanced sidebar groups (Monitor, People, Safety, Platform) with a context header bar, URL query sync, cleaner Overview KPI hierarchy, and focused sub-tabs across Messages & banners, Flagged & audit, Site settings, and System & backups", commit: "4bd91c1" },
      { kind: "nerd", prefix: "refactor(admin)", text: "extracted AdminSidebar, AdminSettingsTab, AdminCommsTab, AdminModerationTab, AdminSourcesTab, and AdminBackupsPanel from AdminDashboard (-1,486 lines)", commit: "4bd91c1" },
      { kind: "nerd", prefix: "test(timezone)", text: "added tests/timezone.test.mjs and expanded tests/streaks.test.mjs to verify offset parsing, clamping, SQLite datetime modifiers, UTC midnight boundaries, and local countdowns (38/38 passing)", commit: "682605e" },
    ],
  },
  {
    version: "v2.33.2",
    date: "Dec 29, 2026",
    title: "Ensure missing static chunks return 404 no-store in Cloudflare production",
    changes: [
      { kind: "fix", prefix: "fix(worker)", text: "routed /_next/static/* through a lightweight env.ASSETS.fetch() fast-path in worker/index.ts by setting run_worker_first to [\"/*\"], keeping 1-year immutable caching on valid hashed assets while guaranteeing 404 no-store on missing chunks", commit: "582f57e" },
    ],
  },
  {
    version: "v2.33.1",
    date: "Dec 29, 2026",
    title: "Fix stale chunk crashes after deploys & stop caching chunk 404s",
    changes: [
      { kind: "fix", prefix: "fix(deploy)", text: "prevented missing /_next/static/* asset 404 responses from being cached immutably for 1 year by returning Cache-Control: no-store from the Worker entrypoint", commit: "71eb922" },
      { kind: "fix", prefix: "fix(recovery)", text: "upgraded chunk-load-recovery.js and added automatic single-reload recovery to error.tsx and global-error.tsx for Safari, Chromium, and Firefox dynamic import errors after new deploys", commit: "71eb922" },
      { kind: "nerd", prefix: "test(recovery)", text: "expanded tests/chunk-load-recovery.test.mjs with Safari unhandledrejection, Chromium unhandledrejection, capture-phase script error, and __tcRecoverChunkError retry-window tests", commit: "71eb922" },
    ],
  },
  {
    version: "v2.33.0",
    date: "Dec 29, 2026",
    title: "Upgraded streak system, polished profile page & UI surface fixes",
    changes: [
      { kind: "feat", prefix: "feat(streaks)", text: "added a dedicated Streak Card on profiles with current and longest streaks, UTC reset countdown when at risk, a 7-day UTC activity strip, milestone progress bar (3 to 365 days), inline reminder toggle, and upgraded Header streak tooltip with urgent at-risk color", commit: "1e92d64" },
      { kind: "impr", prefix: "impr(profile)", text: "added top language and best streak sub-labels in the hero stats, expandable show all/less toggle for Personal Bests, all/unlocked/locked filters for Achievements, and direct /r/[id] links on Recent Runs", commit: "1e92d64" },
      { kind: "fix", prefix: "fix(ui)", text: "fixed tooltips covering opened share/more menus by dismissing on click and disabling while open, added crisp surfaces and borders to CustomSelect dropdowns inside modals, aligned Upload & crop avatar into its own full-width row, and gave Discord sync buttons visible fills", commit: "69b380f" },
      { kind: "nerd", prefix: "test(streaks)", text: "added Node 20-compatible unit tests for resolveEffectiveStreak, nextStreakState, getNextStreakMilestone, getStreakResetCountdown, and getRecentStreakDays in tests/streaks.test.mjs", commit: "1e92d64" },
    ],
  },
  {
    version: "v2.32.4",
    date: "Dec 29, 2026",
    title: "Hover tooltips across controls, remove copy summary & admin-only activity indicator",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "added an admin-only live user activity indicator (active now / last active) on profiles and in Admin Users, plus an online filter tab powered by throttled background heartbeats", commit: "487c69e" },
      { kind: "impr", prefix: "impr(ui)", text: "removed the redundant copy summary option, rebound the c shortcut to copy result link (or daily card in daily mode), made the Share menu compact, and added explanatory hover tooltips across Results actions, Share items, mode bar buttons, and import repo", commit: "7d55866" },
      { kind: "nerd", prefix: "chore(db,tests)", text: "added indexed users.last_active_at auto-migration, isolate-throttled touchUserActivity helper via runInBackground, visibility-aware 2-minute notification refresh in AppContext, and unit tests in tests/activity.test.mjs", commit: "487c69e" },
    ],
  },
  {
    version: "v2.32.3",
    date: "Dec 29, 2026",
    title: "Cleaner Results share menu with clear descriptions",
    changes: [
      { kind: "impr", prefix: "impr(results)", text: "simplified the Results share menu to 4 distinct actions with short subtitles (copy link, copy daily card/copy text, challenge a friend, save image), removed the duplicate copy daily button from the action strip, unified the copy shortcut (c), and removed race your ghost since it lives inside the replay modal", commit: "601a5b3" },
    ],
  },
  {
    version: "v2.32.2",
    date: "Dec 29, 2026",
    title: "Remove featured badge and add OG tag visibility toggle",
    changes: [
      { kind: "feat", prefix: "feat(profile)", text: "added an OG tag visibility toggle in Edit Profile and Privacy settings so OG members can show or hide their OG badge across profiles, leaderboards, and player search", commit: "9b74e83" },
      { kind: "impr", prefix: "impr(profile)", text: "removed the featured badge selector from Edit Profile and its badge chip from profile headers for a cleaner layout", commit: "9b74e83" },
      { kind: "nerd", prefix: "test(profile)", text: "added showOgTag default and opt-out parsing tests for parsePrivacy in tests/og-role.test.mjs while keeping legacy featuredBadgeId JSON fields backwards-compatible", commit: "9b74e83" },
    ],
  },
  {
    version: "v2.32.1",
    date: "Dec 29, 2026",
    title: "OG role badge, Discord OG sync & early-member auto-grant",
    changes: [
      { kind: "feat", prefix: "feat(roles)", text: "added a dedicated OG badge on profiles, leaderboard rows, and player search, paired with a hoisted OG role on Discord auto-synced with typer.codes", commit: "033ee1b" },
      { kind: "feat", prefix: "feat(roles)", text: "auto-granted the OG role to all existing accounts and all new signups until February 1, 2027 UTC, with admin toggle controls on profiles and in Admin Users", commit: "033ee1b" },
      { kind: "nerd", prefix: "chore(db,tests)", text: "added users.is_og column with one-time auto-migration backfill, OG filter and CSV export support in AdminDashboard, and Node 20-compatible OG unit tests", commit: "033ee1b" },
    ],
  },
  {
    version: "v2.32.0",
    date: "Dec 29, 2026",
    title: "Durable Objects 1v1 WebSockets, 12-month heatmap, daily share cards, switch audio & repo hygiene",
    changes: [
      { kind: "feat", prefix: "feat(race)", text: "replaced D1 polling in live 1v1 races with Cloudflare Durable Objects (SQLite-backed RaceRoomDO) and hibernatable WebSockets with 60ms throttled live sync, exponential backoff reconnect, and HTTP polling fallback", commit: "cff96d7" },
      { kind: "feat", prefix: "feat(profile)", text: "upgraded the profile activity calendar to a full-width 53-week (12-month) UTC heatmap with 5-level legend, weekday/month labels, and accurate full-year D1 aggregation", commit: "bfcd08a" },
      { kind: "feat", prefix: "feat(daily)", text: "added a live UTC daily challenge number and countdown timer in daily mode plus a Wordle-style copy daily share card with a 5-block accuracy grid on the results screen", commit: "c377f09" },
      { kind: "feat", prefix: "feat(results)", text: "embedded an interactive inline replay preview directly on /r/[id] shared result pages and upgraded dynamic result OG cards with a top accent bar, NEW PB/DAILY/REPLAY badges, accuracy bar, and metric dividers", commit: "f7f331b" },
      { kind: "feat", prefix: "feat(audio)", text: "added thock, creamy, and tactile synthesized mechanical switch sound profiles plus a subtle warm harmonic chime on new PBs and milestone unlocks", commit: "f8b7fc5" },
      { kind: "impr", prefix: "impr(typing)", text: "trimmed the mode bar to 5 core modes with a portaled more popover for zen and custom, and added a quick import repo button in GitHub mode and next to repo attribution", commit: "c377f09" },
      { kind: "fix", prefix: "fix(auth,ui)", text: "removed duplicate human verification on /login by silently solving PoW when Cloudflare Turnstile is active, and made rank #1 watch/race ghost leaderboard buttons compact icon-only to match ranks #2+", commit: "bfcd08a" },
      { kind: "security", prefix: "sec(deps)", text: "resolved the medium fflate Dependabot alert via npm override (>=0.7.5, resolving to 0.8.4) and enforced Origin + session/HMAC cookie auth on WebSocket race upgrades", commit: "ddfb874" },
      { kind: "nerd", prefix: "refactor(ui)", text: "extracted CustomCodeModal, CustomAmountModal, and DailyStatusBar from TypingTest, plus AdminSystemTab, AdminSessionsTab, and AdminMessagesSection from AdminDashboard (-853 lines)", commit: "d600f1b" },
      { kind: "nerd", prefix: "chore(ci)", text: "replaced broken eslint script with zero-dependency scripts/lint.mjs (typecheck, forbidden UI/CSS scan, changelog SHA verification) and added Node 20-compatible scoring and GitHub URL unit tests", commit: "ddfb874" },
    ],
  },
  {
    version: "v2.31.1",
    date: "Dec 29, 2026",
    title: "Compact profile admin menu & smart Discord changelog pings",
    changes: [
      { kind: "impr", prefix: "impr(profile)", text: "collapsed the 4 inline profile admin buttons into a single compact Admin dropdown menu (Send message, Manage user, Add score, Admin panel) with animated popover and modal transitions", commit: "24f4500" },
      { kind: "impr", prefix: "impr(discord)", text: "updated the Discord changelog webhook so @changelog pings are only triggered for major and minor releases (x.0.0 / x.y.0), posting patch updates silently", commit: "92c290d" },
      { kind: "nerd", prefix: "test(ci)", text: "added optional entry.ping override, --ping/--no-ping CLI flags, and unit tests for shouldPingChangelog in tests/changelog-ping.test.mjs", commit: "92c290d" },
    ],
  },
  {
    version: "v2.31.0",
    date: "Dec 29, 2026",
    title: "Fluid motion, animated achievement unlocks, redesigned auth & fixes",
    changes: [
      { kind: "feat", prefix: "feat(results)", text: "upgraded achievement unlocks, rank-ups, and streak milestones with a smooth height-expanding card, diagonal accent sheen, popping icon badges, staggered entrances, and a focused celebratory particle burst when unlocked without a new PB", commit: "90774e8" },
      { kind: "feat", prefix: "feat(motion)", text: "added smooth enter/exit transitions between the typing canvas and Results view (including next test, repeat, and Enter/Shift+Enter shortcuts) plus an eased 320ms WPM and accuracy count-up", commit: "90774e8" },
      { kind: "impr", prefix: "impr(motion)", text: "made notifications, announcement banners, dropdowns, and modals flow smoothly in and out (card collapse on dismiss/clear-read, banner collapse, popover scale/glide, and double-page-enter flash fixed in template.tsx)", commit: "b38ff6a" },
      { kind: "impr", prefix: "impr(auth)", text: "redesigned sign-in, sign-up, forgot-password, and reset-password pages with flat theme-native cards, BrandLogo header, mobile tab switcher, live username/password strength/match indicators, GitHub mark, and smooth step transitions", commit: "965bed9" },
      { kind: "fix", prefix: "fix(auth)", text: "fixed the 'resend code' anti-bot challenge reuse bug during email verification by preloading and solving a fresh PoW token after step change, cleaned up Turnstile widget lifecycle, and redirected already signed-in users away from /login", commit: "965bed9" },
      { kind: "nerd", prefix: "nerd(motion)", text: "created shared useAnimatedPresence hook replacing render-phase setState in modals/drawers, added prefers-reduced-motion coverage for all new keyframes in globals.css, and replaced leftover shadow-2xl classes in TrollOverlay", commit: "b38ff6a" },
    ],
  },
  {
    version: "v2.30.0",
    date: "Dec 29, 2026",
    title: "Admin Power Update: profile controls, message manager & score editor",
    changes: [
      { kind: "feat", prefix: "feat(profile)", text: "added an inline admin action bar on every user profile (including private and banned accounts) with direct Message & Inbox manager, Quick Manage modal, + Score button, and Admin panel deep-link, plus per-row edit/flag/approve/delete controls on Recent runs", commit: "71deecc" },
      { kind: "feat", prefix: "feat(admin)", text: "added full message lifecycle controls: view sent messages across all users, filter and search, broadcast to all active users / admins / Discord-linked users, choose inbox or notification category, delete individual or bulk messages, and clear a user's inbox; users also get a 'clear read' button in their updates drawer", commit: "75259c5" },
      { kind: "feat", prefix: "feat(admin)", text: "expanded the Manage User modal to 6 tabs (profile, appearance, badges, scores, messages, mod) with email editing, streak editor/reset, privacy toggles/reset, full appearance controls (banner preset, ring, accent, keyboard, links, quote, clear banner), Discord sync/unlink, grant all / clear achievement overrides, per-language/flagged/all score wipes, reset preferences, and disable 2FA", commit: "2cc1f5f" },
      { kind: "feat", prefix: "feat(admin)", text: "added a reusable Score Editor modal allowing admins to create, edit, reassign, flag/approve, or delete test scores from profiles, Manage User, Results Explorer, and the Review Result modal", commit: "2cc1f5f" },
      { kind: "impr", prefix: "impr(system)", text: "added user_notifications and result_replays row counts plus confirmed 'purge read notifications' and 'purge orphan replays' maintenance actions in the System tab", commit: "2cc1f5f" },
      { kind: "nerd", prefix: "nerd(api)", text: "expanded GET/POST/DELETE /api/admin/messages, GET/PATCH /api/admin/users, GET/POST /api/admin/results, PATCH/DELETE /api/admin/results/[id], GET /api/profile/[username] adminMeta, and POST /api/admin/system with full audit logging and replay cleanup", commit: "327c1c5" },
      { kind: "nerd", prefix: "nerd(ui)", text: "extracted reusable portaled AdminScoreModal (z-[65]) and ProfileAdminBar (z-[60]) with capture-phase Escape handling, ConfirmDialog gating on destructive actions, and deep-link ?tab=...&user=... routing into AdminDashboard", commit: "71deecc" },
    ],
  },
  {
    version: "v2.29.0",
    date: "Dec 29, 2026",
    title: "Esc pause fix, anti-cheat tuning, seasonal confetti, admin DMs, confirm dialogs, GitHub & mobile fixes",
    changes: [
      { kind: "fix", prefix: "fix(typing)", text: "fixed Escape pause and resume behavior during active tests, prevented navigation chrome from staying hidden after Esc -> /admin, and stopped natural runs using auto-indent or auto-close from triggering 'raw wpm lower than net wpm' anti-cheat flags", commit: "f5345c9" },
      { kind: "fix", prefix: "fix(seasons)", text: "replaced CSS confetti particles with a full-viewport canvas burst portaled from the seasonal logo topper, emitting 30 real themed sprites with fountain physics and reduced-motion support", commit: "27d6bfc" },
      { kind: "fix", prefix: "fix(github)", text: "hardened custom GitHub imports by blocking private repositories and stopping Authorization headers from being sent to raw.githubusercontent.com; added /tree, /raw, and refs/heads URL support, unauthenticated rate-limit fallback, and language auto-detection", commit: "2c7d8d0" },
      { kind: "feat", prefix: "feat(admin)", text: "added direct admin-to-user messaging into the player Inbox from both the Announcements tab and the Manage User modal, and fixed the review modal ban payload", commit: "599def6" },
      { kind: "feat", prefix: "feat(ui)", text: "added theme-native portaled confirmation dialogs gating destructive actions across Admin moderation, Settings, and Profile (delete account, disconnect Discord, wipe scores, kick sessions, revoke tokens, clear history, and more)", commit: "cacd16f" },
      { kind: "fix", prefix: "fix(mobile)", text: "improved responsive layouts across Header, horizontally scrollable TypingTest toolbar pills and font scaling, mobile leaderboard watch/ghost actions, Footer spacing, and scrollable Admin/custom modals", commit: "d525843" },
      { kind: "nerd", prefix: "nerd(typing)", text: "reset isTypingActive on AppContext pathname changes and TypingTest unmount, guarded focus-resume with pausedByEscRef, subtracted activePauseMs on finish, tracked autoInsertedCharsRef in rawWpm, and relaxed anti-cheat to rawWpm + 5 < wpm && wpm >= 45", commit: "f5345c9" },
      { kind: "nerd", prefix: "nerd(seasons)", text: "extracted shared seasonal canvas drawers into src/lib/seasonalSprites.ts, split the BrandLogo Link from the wordmark Link to avoid nested interactive elements, and removed unused .tc-seasonal-burst-particle keyframes from globals.css", commit: "27d6bfc" },
      { kind: "nerd", prefix: "nerd(admin)", text: "added POST /api/admin/messages with user_notifications insertion and user.direct_message audit logging, plus allowGlobal/placeholder props on PlayerPicker and z-[70] capture-phase Escape handling on ConfirmDialog", commit: "599def6" },
    ],
  },
  {
    version: "v2.28.1",
    date: "Dec 28, 2026",
    title: "Resilient client chunk recovery",
    changes: [
      { kind: "fix", prefix: "fix(runtime)", text: "automatically reload once when Vite reports a failed dynamic-import preload so tabs holding stale client code can recover onto the active release", commit: "c39edc6" },
      { kind: "fix", prefix: "fix(runtime)", text: "guarded chunk recovery with a 30-second per-tab cooldown and avoided automatic reloads when session storage is unavailable", commit: "c39edc6" },
      { kind: "nerd", prefix: "test(ci)", text: "added unit coverage for chunk recovery and production-build verification of every Vite client manifest asset and static/dynamic import reference", commit: "c39edc6" },
    ],
  },
  {
    version: "v2.28.0",
    date: "Dec 28, 2026",
    title: "Seasonal celebrations & focus-aware typing",
    changes: [
      { kind: "feat", prefix: "feat(seasons)", text: "made the active seasonal logo accessory clickable, emitting a short-lived burst of 30 season-themed particles using the existing seasonal palette and respecting reduced-motion preferences", commit: "57532c9" },
      { kind: "feat", prefix: "feat(typing)", text: "paused active typing tests when the browser tab or window loses focus, excluding away time from elapsed-time and WPM calculations while resuming cleanly on return", commit: "57532c9" },
      { kind: "fix", prefix: "fix(typing)", text: "made Escape pause an active run while preserving the existing command/search menu behavior and configured quick-restart behavior", commit: "57532c9" },
      { kind: "nerd", prefix: "sec(ci)", text: "restricted CI, deployment, and changelog workflow token permissions; passed manual changelog input through an environment variable instead of shell interpolation", commit: "57532c9" },
      { kind: "nerd", prefix: "chore(ci)", text: "updated GitHub Actions checkout/setup-node to v7 and CodeQL actions to v4; retained compatible project dependency majors rather than accepting unvalidated major upgrades", commit: "57532c9" },
    ],
  },
  {
    version: "v2.27.3",
    date: "Dec 28, 2026",
    title: "Custom GitHub repository access",
    changes: [
      { kind: "fix", prefix: "fix(github)", text: "allow custom repository imports to use the server-side GITHUB_TOKEN for private repositories and return actionable errors for inaccessible repositories, missing files, and rate limits", commit: "805ba6f" },
      { kind: "nerd", prefix: "fix(race)", text: "corrected the multiplayer transport documentation: live rooms currently use adaptive polling and throttled progress POSTs, not persistent SSE or WebSockets", commit: "881a762" },
    ],
  },
  {
    version: "v2.27.2",
    date: "Dec 27, 2026",
    title: "Consistent supporter settings across workers",
    changes: [
      { kind: "fix", prefix: "fix(settings)", text: "read site settings directly from shared D1 on every request instead of serving stale isolate-local supporter lists", commit: "bc2780a" },
      { kind: "nerd", prefix: "fix(api)", text: "marked admin settings GET and PATCH responses no-store to prevent intermediary caching of supporter configuration", commit: "bc2780a" },
    ],
  },
  {
    version: "v2.27.1",
    date: "Dec 27, 2026",
    title: "Declutter results action bar with compact share menu",
    changes: [
      { kind: "impr", prefix: "impr(results)", text: "replaced the crowded 9-button results action strip with a balanced 4–5 button bar (next test, repeat, mistakes, optional replay, and share) and moved copy summary, copy result link, challenge a friend, race your ghost, and download png into an upward share popover menu", commit: "10d3fdf" },
      { kind: "nerd", prefix: "fix(ui)", text: "switched ReplayModal and the share popover Escape handlers to capture phase with e.preventDefault() and guarded AppContext against defaultPrevented so closing overlays never opens the command palette", commit: "10d3fdf" },
    ],
  },
  {
    version: "v2.27.0",
    date: "Dec 27, 2026",
    title: "Leaderboard replays, solo ghost racing & site-wide maintenance mode",
    changes: [
      { kind: "feat", prefix: "feat(leaderboard)", text: "added 'watch replay' playback modal for recorded personal bests with syntax highlighting, gliding caret, 0.5x–2x speed controls, mistake tick markers, and pointer scrubbing (also available on /r/<id> and your own results)", commit: "6da6997" },
      { kind: "feat", prefix: "feat(race)", text: "added 1-click 'race this ghost' solo duels at /race/ghost/<id> using the full DuelTypingCanvas, real-time opponent ghost cursor, hide-ghost toggle, countdown, and head-to-head finish comparison", commit: "6da6997" },
      { kind: "feat", prefix: "feat(admin)", text: "embedded keystroke playback directly inside the Result Review Modal for flagged runs and automatically clear replay blobs after approval unless the run is a personal best", commit: "6da6997" },
      { kind: "feat", prefix: "feat(maintenance)", text: "made maintenance mode website-wide for non-admin visitors (hiding header, footer, modals, and all public pages while keeping /login open for admin sign-in and showing admins a top bypass bar)", commit: "3aed03d" },
      { kind: "nerd", prefix: "feat(db)", text: "added bounded result_replays table (migration 0019_result_replays.sql) storing only current clean PBs per (user, language, mode, sub_mode) slot and pending flagged runs to keep Cloudflare D1 storage tiny", commit: "e3b59c1" },
      { kind: "nerd", prefix: "feat(api)", text: "added GET /api/replays/[id] with admin/privacy enforcement, exposed hasReplay on leaderboard & shared result queries, added replay pruning hooks in moderation endpoints, and returned 503 on public write APIs during maintenance", commit: "e3b59c1" },
    ],
  },
  {
    version: "v2.26.5",
    date: "Dec 27, 2026",
    title: "Instant PB celebration & animated Syntax DNA redesign",
    changes: [
      { kind: "fix", prefix: "perf(results)", text: "eliminated the ~1s delay before the 'new pb' badge and confetti fireworks appear by preloading user PBs, evaluating anti-cheat locally for instant feedback, preloading the ResultsView chunk, and moving Discord role sync into Cloudflare Workers waitUntil()", commit: "3261b80" },
      { kind: "impr", prefix: "impr(results)", text: "redesigned the Syntax DNA panel with a flat theme-native card, inline recessed token preview, uniform 5-column transition grid, hairline latency bars, and a clean symbols row", commit: "0f23401" },
      { kind: "impr", prefix: "impr(ui)", text: "added smooth expand/collapse accordion animation with inner glide, chevron rotation, fade-out preview, and staggered bar sweeps when opening Syntax DNA (respects prefers-reduced-motion)", commit: "0f23401" },
      { kind: "nerd", prefix: "feat(api)", text: "added GET /api/results?pbs=1 returning grouped ranked personal bests per language/mode/sub-mode and exported runInBackground() in src/lib/env.ts", commit: "3261b80" },
      { kind: "nerd", prefix: "fix(results)", text: "guarded PB confetti with a mount-lifetime ref so background result reconciliation never cancels or replays the burst", commit: "3261b80" },
    ],
  },
  {
    version: "v2.26.4",
    date: "Dec 27, 2026",
    title: "Security hardening & CodeQL alert fixes",
    changes: [
      { kind: "security", prefix: "security(github)", text: "hardened custom GitHub snippet URL fetching by encoding every path segment and validating raw.githubusercontent.com origin before fetch to resolve the SSRF alert", commit: "16e61e4" },
      { kind: "security", prefix: "security(validation)", text: "replaced backtracking email and slash-trimming regular expressions with linear O(n) helpers across registration, password reset, admin users, and GitHub source routes", commit: "16e61e4" },
      { kind: "security", prefix: "security(crypto)", text: "switched analytics session ID and guest race player ID generation to crypto.getRandomValues instead of Math.random()", commit: "16e61e4" },
      { kind: "nerd", prefix: "fix(generator)", text: "stripped block comments repeatedly until stable in stripComments() to resolve incomplete multi-character sanitization findings", commit: "16e61e4" },
    ],
  },
  {
    version: "v2.26.3",
    date: "Dec 27, 2026",
    title: "Anchored notification preview card",
    changes: [
      { kind: "impr", prefix: "impr(header)", text: "redesigned the unread notification preview from an inline pill into a compact two-layer card popover anchored beneath the bell icon, showing the source icon, label, timestamp, title, body preview, unread count, dismiss, view all, and mark read actions", commit: "8656e78" },
      { kind: "nerd", prefix: "feat(ui)", text: "added NotificationPopover rendered via createPortal at fixed z-40 with resize/scroll repositioning and zero-rect guard so header or main transforms never clip it", commit: "8656e78" },
    ],
  },
  {
    version: "v2.26.2",
    date: "Dec 27, 2026",
    title: "Remove tinted pill badges & middot status chips",
    changes: [
      { kind: "impr", prefix: "impr(ui)", text: "replaced tinted, ringed pill badges and middot status chips across Admin, Header, Results, Settings, and Notifications with quiet flat typography and borderless surfaces", commit: "e0efacd" },
      { kind: "impr", prefix: "impr(header)", text: "removed the ring and leading dot inside the unread notification preview and the ring on the at-risk streak pill for a calmer top bar", commit: "e0efacd" },
      { kind: "nerd", prefix: "impr(admin)", text: "switched sidebar counts, seasonal status, schedule active indicator, moderation severity labels, repeat-flag counts, and the Result Review Modal risk banner from ringed pills to plain tabular text and a left accent border", commit: "e0efacd" },
      { kind: "nerd", prefix: "impr(settings)", text: "matched unselected seasonal theme cards to the standard flat hover ring and replaced middot labels in Results, Settings, and NotificationDrawer", commit: "e0efacd" },
    ],
  },
  {
    version: "v2.26.1",
    date: "Dec 27, 2026",
    title: "Discard incomplete AFK tests instead of flagging them",
    changes: [
      { kind: "fix", prefix: "fix(anticheat)", text: "stopped flagging incomplete/AFK runs (fewer than 5 typed characters or under 2s) as cheats — they are now cleanly discarded without entering your history or the admin moderation queue", commit: "f1d1354" },
      { kind: "impr", prefix: "impr(results)", text: "replaced the red anti-cheat warning on incomplete runs with a quiet muted 'test not saved' notice and suppressed PB badges/confetti", commit: "f1d1354" },
      { kind: "nerd", prefix: "fix(admin)", text: "fixed the Result Review Modal badge to read 'manual flag' instead of 'manual risk'", commit: "f1d1354" },
      { kind: "nerd", prefix: "refactor(scoring)", text: "extracted getIncompleteTestReason() shared between TypingTest and POST /api/results so incomplete tests are short-circuited before persistence or anti-cheat scoring", commit: "f1d1354" },
    ],
  },
  {
    version: "v2.26.0",
    date: "Dec 27, 2026",
    title: "Multi-signal anti-cheat flagging & interactive admin review modal",
    changes: [
      { kind: "feat", prefix: "feat(anticheat)", text: "upgraded anti-cheat from single-reason checks to weighted multi-signal scoring (high/medium/low severity) covering CPM/raw mismatches, timed duration forgery, untrusted synthetic keystrokes, multi-char bursts, robotic cadence/consistency, timeline spikes/flatlines, and historical outlier jumps", commit: "8200f69" },
      { kind: "feat", prefix: "feat(admin)", text: "added an interactive Result Review Modal with keyboard queue navigation (←/→/Esc), risk signal breakdown, expected-WPM and baseline delta comparisons, recent clean runs, custom flag reason editor with presets, approve & notify, and 2-step delete & ban", commit: "613780d" },
      { kind: "feat", prefix: "feat(admin)", text: "upgraded Moderation queue with KPI summary strip, severity and user/guest filters, repeat-flag badges, quick delete guest flagged button, custom manual flag reason dialog in Results Explorer, and readable audit log details", commit: "613780d" },
      { kind: "nerd", prefix: "feat(api)", text: "added GET /api/admin/results/[id] for full review context, expanded bulk moderation to support flagging, sent automatic review-approval Inbox notifications + Discord role sync, and invalidated champion cache on every moderation mutation", commit: "d6125ec" },
      { kind: "nerd", prefix: "impr(results)", text: "added parseFlagReason() so the player-facing flagged notice displays clean text without internal severity bracket prefixes", commit: "8200f69" },
    ],
  },
  {
    version: "v2.25.0",
    date: "Dec 27, 2026",
    title: "Automatic seasonal schedule in Admin settings",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "added an optional Auto-Schedule toggle in Admin → Site Settings → Seasonal Events with recurring MM-DD date windows per season, per-season on/off switches, and a one-click reset to recommended calendar", commit: "0725404" },
      { kind: "feat", prefix: "feat(seasons)", text: "added year-wrapping date-window resolution (e.g. 12-30 to 01-04 for New Year's) with holiday priority rules and a pre-populated annual schedule", commit: "2e96b17" },
      { kind: "nerd", prefix: "refactor(seasons)", text: "wired resolveEffectiveSeason() across themes, ambient overlay, logo topper, PB confetti, snippet generator, Settings, and Command Palette so scheduled transitions update seamlessly", commit: "2e96b17" },
      { kind: "nerd", prefix: "feat(api)", text: "deep-merged seasonal schedule patches and sanitized MM-DD bounds in PATCH /api/admin/settings", commit: "2e96b17" },
    ],
  },
  {
    version: "v2.24.1",
    date: "Dec 27, 2026",
    title: "Calmer sparse seasonal effects with center-safe masking",
    changes: [
      { kind: "impr", prefix: "impr(seasonal)", text: "cut ambient element counts by ~70% across every season (5–7 subtle elements instead of 16–22, max 1 quiet firework burst at a time) and slowed drift speed and opacity", commit: "a70113a" },
      { kind: "fix", prefix: "fix(seasonal)", text: "locked summer ocean wave rotation to 0 so waves stay horizontal instead of tilting sideways", commit: "a70113a" },
      { kind: "nerd", prefix: "impr(seasonal)", text: "added pickEdgeX peripheral spawning (80% outer edges) and a radial CSS mask around the center typing buffer so seasonal art never distracts from code", commit: "a70113a" },
    ],
  },
  {
    version: "v2.24.0",
    date: "Dec 27, 2026",
    title: "Upgraded Esc command palette with fuzzy search, modes, fonts & filters",
    changes: [
      { kind: "feat", prefix: "feat(search)", text: "added ranked fuzzy matching with word-boundary bonuses, multi-token AND queries, keyword boosting, and inline match highlighting", commit: "bd6ff98" },
      { kind: "feat", prefix: "feat(palette)", text: "redesigned Esc / Cmd+K search to open instantly with grouped sections, recent commands, quick filter tabs (all, modes, languages, themes, fonts, players), and inline prefixes (@player, l:lang, t:theme, m:mode, f:font)", commit: "0052525" },
      { kind: "feat", prefix: "feat(palette)", text: "added test mode switching (time, lines, snippet, github, daily, zen, custom), font family switching with live previews, restart test, and quick toggles for types, symbol boost, live HUD, Syntax DNA, and seasonal effects", commit: "0052525" },
      { kind: "impr", prefix: "style(palette)", text: "added keyboard auto-scroll (↑↓, Home/End, PageUp/PageDown), Tab category cycling, calm left-accent selection rows, spinner & clear button, and a keyboard shortcut footer with match count", commit: "0052525" },
      { kind: "nerd", prefix: "fix(palette)", text: "restored custom themes and seasonal fallbacks via resolveAccessibleThemeId + applyUserThemeToDom and reset font previews cleanly on close", commit: "0052525" },
    ],
  },
  {
    version: "v2.23.0",
    date: "Dec 27, 2026",
    title: "Seasonal logo toppers, themed canvas art, effects toggle & site-wide unslop",
    changes: [
      { kind: "feat", prefix: "feat(seasonal)", text: "replaced the header seasonal pill with hand-crafted SVG logo toppers perched on {t.c} (Santa hat, witch hat, party hat, sun, sakura blossom, twin hearts)", commit: "53f7eb1" },
      { kind: "feat", prefix: "feat(seasonal)", text: "replaced generic ambient dots with real themed canvas art per season — crystalline snowflakes, drifting ghosts & flapping bats, floating hearts, 5-petal sakura flowers, bursting mini fireworks, and suns & ocean waves", commit: "1c3514e" },
      { kind: "feat", prefix: "feat(settings)", text: "added a seasonal effects toggle under hide elements so players can disable on-screen seasonal animations at any time", commit: "1c3514e" },
      { kind: "impr", prefix: "style(unslop)", text: "removed transition-all, hover scaling, uppercase tracked labels, and italic quotes across the app for crisper typography and feedback", commit: "92a86fc" },
      { kind: "impr", prefix: "style(unslop)", text: "unified hairline borders, soft neutral shadows, icon stroke weights, and calm lowercase copy across About, Support, Race, Results, Profile, Settings, and shared result pages", commit: "43d7093" },
      { kind: "nerd", prefix: "refactor(admin)", text: "updated headerBadge control copy to seasonal logo topper and removed the obsolete custom header pill label field", commit: "53f7eb1" },
    ],
  },
  {
    version: "v2.22.0",
    date: "Dec 27, 2026",
    title: "Seasonal site events, 16 limited themes & admin controls",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "added a Seasonal Events control panel in Site Settings with one-click switches for Christmas, New Year's, Halloween, Summer, Spring, and Valentine's, plus per-feature toggles, limited theme previews, and custom header pill labels", commit: "9cbb97b" },
      { kind: "feat", prefix: "feat(seasons)", text: "added 16 exclusive limited seasonal themes (dark & light) unlocked across Settings, Command Palette, and random theme rotation only while their season is active", commit: "cdd7949" },
      { kind: "feat", prefix: "feat(seasonal)", text: "added subtle seasonal ambient background effects (snow, stardust, embers, fireflies, sakura petals, rose hearts) that auto-pause while typing and honor prefers-reduced-motion", commit: "a58c6b3" },
      { kind: "feat", prefix: "feat(seasonal)", text: "added a clickable header seasonal pill, festive PB confetti palettes, and optional seasonal procedural code vocabulary across all 40 languages", commit: "a58c6b3" },
      { kind: "nerd", prefix: "feat(api)", text: "added sanitizeSeasonalSettings validation, D1 persistence inside site_settings, and automatic fallback to serika-dark when disabling an active season's default theme", commit: "cf73131" },
      { kind: "nerd", prefix: "refactor(layout)", text: "generated the pre-hydration theme script dynamically from getVisibleThemes(settings.seasonal) with CSP nonce preserved to eliminate flash of disabled or seasonal themes", commit: "a58c6b3" },
    ],
  },
  {
    version: "v2.21.2",
    date: "Dec 27, 2026",
    title: "Theme-native inline unread notification pill & header z-index fix",
    changes: [
      { kind: "fix", prefix: "fix(header)", text: "replaced the overlapping floating bell dropdown with a flat, lowercase inline notification pill beside the bell icon (and below the nav bar on mobile) with full preview on hover", commit: "375b7a4" },
      { kind: "impr", prefix: "style(results)", text: "aligned the result-screen unlock banner with the site's flat, lowercase, borderless pill aesthetic", commit: "f683c8d" },
      { kind: "nerd", prefix: "fix(layout)", text: "added relative z-30 to <header> so its transform stacking context can never paint behind <main> chrome", commit: "375b7a4" },
      { kind: "nerd", prefix: "refactor(header)", text: "removed the rotated caret and fixed-width floating popover in favor of CustomTooltip hover previews and responsive normal-flow mobile placement", commit: "375b7a4" },
    ],
  },
  {
    version: "v2.21.1",
    date: "Dec 27, 2026",
    title: "Compact expandable Syntax DNA & settings toggle",
    changes: [
      { kind: "impr", prefix: "impr(results)", text: "collapsed Syntax DNA into a single compact expandable summary row with inline slowest-token previews, plain-language copy, and a direct hide-in-settings link", commit: "9e3258b" },
      { kind: "feat", prefix: "feat(settings)", text: "added a show syntax dna toggle under hide elements so you can turn off the results-screen breakdown completely", commit: "d6e36a8" },
      { kind: "nerd", prefix: "refactor(prefs)", text: "added showSyntaxDna (default true) to UserPreferences with automatic localStorage and D1 persistence via parsePreferences", commit: "d6e36a8" },
      { kind: "nerd", prefix: "refactor(results)", text: "separated the drill action button from the aria-expanded disclosure button to avoid nested interactive elements and trimmed keycap padding inside the expanded panel", commit: "9e3258b" },
    ],
  },
  {
    version: "v2.21.0",
    date: "Dec 27, 2026",
    title: "Result-screen achievement unlocks & bell unread preview card",
    changes: [
      { kind: "feat", prefix: "feat(results)", text: "added an unlock announcement strip on the results screen for newly earned achievements, rank-ups, and streak milestones — never shown while typing", commit: "1e42434" },
      { kind: "feat", prefix: "feat(header)", text: "added a compact floating peek card near the bell icon displaying the latest unread notification with a +N more counter, click-to-open updates drawer, and per-item dismiss", commit: "d0c6cc3" },
      { kind: "nerd", prefix: "feat(api)", text: "returned unlockedAchievements, rankUp, and streakMilestone directly from POST /api/results by reusing the existing notification calculations with zero extra DB queries", commit: "a295705" },
      { kind: "nerd", prefix: "refactor(header)", text: "gated the bell peek card behind a client hydration flag, persisted dismissed notification keys in localStorage, hid it whenever isTypingActive or drawerOpen is true, and anchored with relative sm:static + sm:relative for clean mobile/desktop alignment", commit: "d0c6cc3" },
    ],
  },
  {
    version: "v2.20.2",
    date: "Dec 27, 2026",
    title: "Compact tactile keycap ribbon for Syntax DNA",
    changes: [
      { kind: "impr", prefix: "impr(results)", text: "replaced stretched 5-column Syntax DNA cards with a compact, content-hugging tactile keycap ribbon with bottom bevel accents and press feedback", commit: "1ce4859" },
      { kind: "nerd", prefix: "refactor(results)", text: "removed unused maxSeqLatencyMs memoization and switched sequence grid to flex-wrap to eliminate orphan rows and dead space", commit: "1ce4859" },
    ],
  },
  {
    version: "v2.20.1",
    date: "Dec 27, 2026",
    title: "Profile Share button padding & OG card spacing",
    changes: [
      { kind: "fix", prefix: "fix(profile)", text: "removed the extra trailing space inside the Share button so padding matches Card PNG and Edit profile", commit: "c50b3bd" },
      { kind: "fix", prefix: "fix(og)", text: "prevented AVG ACC and TESTS values from colliding on profile share cards", commit: "c215a51" },
      { kind: "nerd", prefix: "refactor(og)", text: "switched renderProfileOgPng to scale 6 stat values with measured dynamic column spacing and bumped profile OG cache key to ?v=2", commit: "c215a51" },
      { kind: "nerd", prefix: "chore(meta)", text: "updated private profile fallback OG image URLs to /og-image.png?v=4", commit: "c215a51" },
    ],
  },
  {
    version: "v2.20.0",
    date: "Dec 27, 2026",
    title: "Monkeytype-style changelogs with Nerd stuff & commit links",
    changes: [
      { kind: "feat", prefix: "feat(changelog)", text: "grouped every release into Features, Improvements, Fixes, Security, and Nerd stuff with clickable GitHub commit links and @klepacek attribution", commit: "d937bb6" },
      { kind: "impr", prefix: "impr(changelog)", text: "backfilled real git commit SHAs and detailed developer notes across all 50 releases from v1.0.0 onward", commit: "d937bb6" },
      { kind: "feat", prefix: "feat(discord)", text: "added Improvements, Nerd stuff, and clickable commit SHAs to Discord changelog embeds with safe 1024-char field packing", commit: "b2a4eb5" },
      { kind: "nerd", prefix: "docs(changelog)", text: "regenerated root CHANGELOG.md to mirror the live changelog format with full commit links", commit: "3edcaa0" },
      { kind: "nerd", prefix: "chore(git)", text: "switched release workflow to granular atomic commits (one per logical unit)", commit: "d937bb6" },
    ],
  },
  {
    version: "v2.19.5",
    date: "Dec 27, 2026",
    title: "Minimalist Syntax DNA results strip",
    changes: [
      { kind: "impr", prefix: "impr(results)", text: "replaced boxed Syntax DNA progress bars with a frameless hairline-divided 5-column token grid and quiet inline symbol strip", commit: "a3e0678" },
      { kind: "feat", prefix: "feat(results)", text: "made every Syntax DNA sequence token and symbol directly clickable to launch a targeted drill", commit: "a3e0678" },
      { kind: "nerd", prefix: "refactor(ui)", text: "removed redundant 100% accuracy labels, reused CustomTooltip portals on sequence tokens, and swapped the filled drill pill for a ghost link", commit: "a3e0678" },
      { kind: "nerd", prefix: "docs", text: "regenerated CHANGELOG.md and bumped package.json/README badge to v2.19.5", commit: "a3e0678" },
    ],
  },
  {
    version: "v2.19.4",
    date: "Dec 27, 2026",
    title: "Zero repeating snippets & fixed result screen flash",
    changes: [
      { kind: "fix", prefix: "fix(router)", text: "stopped the results screen from flashing back to the homepage 1 second after finishing a test", commit: "916bde8" },
      { kind: "fix", prefix: "fix(generator)", text: "rewrote composer.ts into 3 genuinely distinct shapes (sliding window, kv parser, retry runner) and prevented identical back-to-back fallthrough", commit: "916bde8" },
      { kind: "feat", prefix: "feat(languages)", text: "added 24 new idiomatic archetypes (2 each) across all 12 newer languages in packs/extended.ts", commit: "916bde8" },
      { kind: "impr", prefix: "impr(generator)", text: "balanced composer share to ~25% so curated language packs carry ~75% of runs with zero consecutive archetype repeats", commit: "916bde8" },
      { kind: "nerd", prefix: "refactor(ui)", text: "keyed PageTransition on pathname.startsWith('/r/') ? '/' : pathname so vinext replaceState never remounts TypingTest", commit: "916bde8" },
      { kind: "nerd", prefix: "perf(generator)", text: "keyed recentArchetypes in sessionStorage per language (18-item window), raised API excludeArch cap to 24, and hardened pickArchetype wrap-around", commit: "916bde8" },
      { kind: "nerd", prefix: "test(generator)", text: "verified 0 consecutive archetype repeats and 0 comment leaks across 600 runs covering all 40 languages", commit: "916bde8" },
    ],
  },
  {
    version: "v2.19.3",
    date: "Dec 27, 2026",
    title: "Rewritten changelogs, full-width Discord embeds & input focus fix",
    changes: [
      { kind: "fix", prefix: "fix(ui)", text: "fixed the clipped inner focus outline cutting across the custom duration input suffix and sibling controls", commit: "668b4ad" },
      { kind: "impr", prefix: "impr(changelog)", text: "rewrote all 48 releases with clearer headings and color-coded badges on /changelog and the footer modal", commit: "668b4ad" },
      { kind: "impr", prefix: "impr(discord)", text: "removed squishing right-side thumbnails and reorganized #welcome, #announcements, #bugs-and-issues, and #changelog into full-width embeds", commit: "668b4ad" },
      { kind: "nerd", prefix: "fix(css)", text: "applied no-focus-ring to inner inputs/buttons inside overflow-hidden wrappers and added outer focus-within:ring-1", commit: "668b4ad" },
      { kind: "nerd", prefix: "chore(discord)", text: "updated post-discord-changelog.mjs to emit Discord embed fields instead of squeezed description blocks", commit: "668b4ad" },
    ],
  },
  {
    version: "v2.19.2",
    date: "Dec 27, 2026",
    title: "Result ID in URL on test completion",
    changes: [
      { kind: "feat", prefix: "feat(results)", text: "updated the address bar to /r/<resultId> automatically when finishing a saved, unflagged test and restored / on restart", commit: "2d8336b" },
      { kind: "fix", prefix: "fix(results)", text: "allowed signed-in owners with private profiles to refresh their own /r/<resultId> URL without exposing it publicly", commit: "2d8336b" },
      { kind: "impr", prefix: "impr(results)", text: "added monochrome language icons to shared /r/[id] pages", commit: "2d8336b" },
      { kind: "nerd", prefix: "fix(race)", text: "added monotonic runSeqRef guard so immediate restarts ignore stale in-flight POST /api/results responses", commit: "2d8336b" },
      { kind: "nerd", prefix: "refactor(header)", text: "updated handleGoHome to restore / and emit typercodes:home-reset from /r/<id> result views", commit: "2d8336b" },
    ],
  },
  {
    version: "v2.19.1",
    date: "Dec 27, 2026",
    title: "Google Search favicons, 40-language OG card & metadata sync",
    changes: [
      { kind: "fix", prefix: "fix(seo)", text: "generated transparent multi-size favicons (32, 48, 96, 180, 192, 512px) and a 3-size favicon.ico (16/32/48) for Google Search", commit: "eeffa00" },
      { kind: "fix", prefix: "fix(og)", text: "re-rendered the 1200x630 OpenGraph card to display 40 languages and live 1v1 races", commit: "eeffa00" },
      { kind: "fix", prefix: "fix(theme)", text: "added all 8 v2.17 themes to the inline pre-hydration script so colors never flash on reload", commit: "eeffa00" },
      { kind: "nerd", prefix: "chore(seo)", text: "added alternates.canonical, bumped icon (?v=6) and OG (?v=4) cache keys, and updated manifest.ts icons", commit: "eeffa00" },
      { kind: "nerd", prefix: "docs", text: "synced README.md (proxy.ts, 22 themes, security hardening) and root CHANGELOG.md", commit: "eeffa00" },
    ],
  },
  {
    version: "v2.19.0",
    date: "Dec 27, 2026",
    title: "Compositional code generator, working modifiers & tooltips",
    changes: [
      { kind: "feat", prefix: "feat(generator)", text: "added compositional procedural synthesis across 30 languages with crypto-seeded PRNG and expanded parameter/threshold entropy", commit: "cb97e0e" },
      { kind: "fix", prefix: "fix(modifiers)", text: "made @ comments, # types, and {} symbols strictly functional via string-aware comment stripping, type omission, and symbol boosting", commit: "cb97e0e" },
      { kind: "feat", prefix: "feat(ui)", text: "added instant CustomTooltip hover explanations to @ comments, # types, {} symbols, and () auto-close", commit: "cb97e0e" },
      { kind: "nerd", prefix: "perf(generator)", text: "added cryptoSeed() using globalThis.crypto.getRandomValues and fingerprint de-duplication with up to 4 automatic re-rolls", commit: "cb97e0e" },
      { kind: "nerd", prefix: "fix(packs)", text: "replaced hardcoded comments[0] in packs/python.ts with randomized fn.comment and fixed TS return object type-stripping edge case", commit: "cb97e0e" },
    ],
  },
  {
    version: "v2.18.0",
    date: "Dec 27, 2026",
    title: "Official monochrome language icons & 40 languages",
    changes: [
      { kind: "feat", prefix: "feat(ui)", text: "replaced generic </> and globe badges with official monochrome SVG language icons across profiles, canvas, palette, settings, leaderboard, race lobby, and about", commit: "6934a7c" },
      { kind: "feat", prefix: "feat(languages)", text: "expanded from 28 to 40 languages adding R, Julia, OCaml, F#, Clojure, Perl, Groovy, Solidity, Dockerfile, Terraform, TOML, and PowerShell", commit: "6934a7c" },
      { kind: "nerd", prefix: "feat(icons)", text: "added LanguageIcon.tsx with 35 simple-icons silhouettes + 5 geometric marks (zero runtime npm dependency)", commit: "6934a7c" },
      { kind: "nerd", prefix: "feat(generator)", text: "added packs/extended.ts, tokenizer comment rules (#, ;, (* *)), drill prefixes, GitHub source seeds, and MobileSymbolBar presets", commit: "6934a7c" },
      { kind: "nerd", prefix: "impr(ui)", text: "extended CustomSelectOption with optional icon nodes for searchable language dropdowns", commit: "6934a7c" },
    ],
  },
  {
    version: "v2.17.0",
    date: "Dec 27, 2026",
    title: "9 coding fonts, 22 themes, custom controls & tag tooltips",
    changes: [
      { kind: "feat", prefix: "feat(fonts)", text: "added 9 switchable coding fonts (JetBrains Mono, Fira Code, IBM Plex Mono, Roboto Mono, Source Code Pro, Inconsolata, Space Mono, Ubuntu Mono, System Mono) plus ligatures toggle", commit: "75fe45c" },
      { kind: "feat", prefix: "feat(themes)", text: "added 8 new themes (22 total), live 8-color custom theme builder, favorite themes, and random theme shuffling", commit: "75fe45c" },
      { kind: "feat", prefix: "feat(settings)", text: "added typed-text effects (keep/fade/hide/dots), show all lines, canvas width presets, speed units, decimal precision, strict space, and countdown warnings", commit: "75fe45c" },
      { kind: "feat", prefix: "feat(settings)", text: "added 'hide elements' section (key tips, out-of-focus warning, Caps Lock pill, PB confetti)", commit: "75fe45c" },
      { kind: "impr", prefix: "impr(settings)", text: "restyled the settings quick-jump navbar as a full-width rounded bar with icons", commit: "74bf483" },
      { kind: "impr", prefix: "impr(ui)", text: "replaced all native number, range, and color inputs with CustomNumberInput, CustomSlider, and CustomColorPicker", commit: "5340145" },
      { kind: "feat", prefix: "feat(ui)", text: "added instant portal hover tooltips explaining every rank, role, champion, and streak tag", commit: "2d0238c" },
      { kind: "fix", prefix: "fix(favicon)", text: "updated favicon to bold transparent tc monogram (?v=5)", commit: "b0c253e" },
      { kind: "nerd", prefix: "refactor(ui)", text: "introduced describeUserTag helper in gamification.ts and portal-rendered CustomTooltip component", commit: "2d0238c" },
      { kind: "nerd", prefix: "refactor(settings)", text: "eliminated remaining native HTML form controls across Settings, TypingTest, and AdminDashboard", commit: "5340145" },
    ],
  },
  {
    version: "v2.16.0",
    date: "Dec 27, 2026",
    title: "Admin 2FA, Turnstile, WAF, Zero Trust & CSP nonces",
    changes: [
      { kind: "security", prefix: "sec(auth)", text: "added optional TOTP two-factor authentication with QR enrollment and single-use recovery codes for admin accounts", commit: "0c039a2" },
      { kind: "security", prefix: "sec(edge)", text: "enabled Cloudflare Turnstile on signup, WAF custom rules, edge rate limits, and Zero Trust Access in front of /admin", commit: "0c039a2" },
      { kind: "security", prefix: "sec(csp)", text: "migrated to per-request 128-bit CSP script nonces, removing 'unsafe-inline' from script-src", commit: "0c039a2" },
      { kind: "nerd", prefix: "refactor(next)", text: "migrated src/middleware.ts to Next.js 16 src/proxy.ts convention forwarding x-nonce into RootLayout", commit: "0c039a2" },
      { kind: "nerd", prefix: "ci(security)", text: "added .github/dependabot.yml, .github/workflows/codeql.yml, and migrations/0018_admin_totp.sql", commit: "0c039a2" },
    ],
  },
  {
    version: "v2.15.2",
    date: "Dec 27, 2026",
    title: "Platform security hardening & safer integrations",
    changes: [
      { kind: "security", prefix: "sec(http)", text: "tightened CSRF Origin/Fetch Metadata checks, COOP/HSTS headers, and private no-store caching on sensitive endpoints", commit: "3e0fb1c" },
      { kind: "security", prefix: "sec(auth)", text: "equalized unknown-user login timing, enforced constant-time token checks, and invalidated session cache on password resets", commit: "3e0fb1c" },
      { kind: "security", prefix: "sec(race)", text: "hardened live race rooms with CSRF checks, HMAC-signed HttpOnly guest cookies, and participant caps", commit: "3e0fb1c" },
      { kind: "security", prefix: "sec(github)", text: "locked down custom GitHub snippet fetching with strict path regexes, redirect blocking, and 200 KB streaming caps", commit: "3e0fb1c" },
      { kind: "nerd", prefix: "sec(exports)", text: "added CSV formula-injection escaping on account exports and rate limits across Discord sync, avatars, and results", commit: "3e0fb1c" },
    ],
  },
  {
    version: "v2.15.1",
    date: "Dec 27, 2026",
    title: "Smart IDE auto-close skip-over & backtick tracking",
    changes: [
      { kind: "feat", prefix: "feat(typing)", text: "upgraded auto-close pairs with a delimiter stack to type through or skip closed ), }, ], and quotes with zero error penalty", commit: "0fe8c8f" },
      { kind: "feat", prefix: "feat(dna)", text: "added backtick/template-literal (${, }`) tracking and category latency summaries (braces, arrows, quotes)", commit: "0fe8c8f" },
      { kind: "fix", prefix: "fix(dna)", text: "capped per-keystroke latency samples at 1500ms so pauses don't skew symbol averages", commit: "0fe8c8f" },
      { kind: "nerd", prefix: "impr(ui)", text: "added quick () auto-close toggle to Pill 1 modifier bar and cleaned TS/JS != drill templates", commit: "0fe8c8f" },
    ],
  },
  {
    version: "v2.15.0",
    date: "Dec 27, 2026",
    title: "Syntax DNA slowest sequences, line-shape realism & mobile symbol row",
    changes: [
      { kind: "feat", prefix: "feat(dna)", text: "tracks bracket clusters, multi-char operators (=>, ->, !=, </, :=, ::, &&, ?.) and shift jumps with one-click drills", commit: "3977894" },
      { kind: "feat", prefix: "feat(generator)", text: "added mixed line-shape rhythm combining short guard lines with longer compound identifiers", commit: "3977894" },
      { kind: "impr", prefix: "impr(github)", text: "GitHub mode now extracts complete single functions/methods normalized to 4-space indentation", commit: "3977894" },
      { kind: "feat", prefix: "feat(race)", text: "added persistent 'hide opponent' toggle for ghost cursors and progress bars in duels", commit: "3977894" },
      { kind: "impr", prefix: "impr(mobile)", text: "upgraded MobileSymbolBar with language-aware operators and next-character highlighting", commit: "3977894" },
      { kind: "nerd", prefix: "refactor(dna)", text: "added getSlowestSequences and getSymbolCategoryStats helpers in src/lib/scoring.ts", commit: "3977894" },
    ],
  },
  {
    version: "v2.14.4",
    date: "Dec 27, 2026",
    title: "Crisper 1500×300 banners & exact 5:1 crop",
    changes: [
      { kind: "fix", prefix: "fix(profile)", text: "matched profile banner header and cropper preview to exact 5:1 aspect ratio", commit: "2c4d3e7" },
      { kind: "fix", prefix: "fix(profile)", text: "clamped pan/zoom edges (including wheel zoom) so users can't crop outside image bounds", commit: "2c4d3e7" },
      { kind: "impr", prefix: "impr(profile)", text: "upgraded banner exports to 1500×300 WebP (~225 KB) with 10 uploads/hour rate limiting", commit: "2c4d3e7" },
      { kind: "nerd", prefix: "sec(api)", text: "enforced D1-backed hourly rate limit on banner uploads inside /api/profile/me", commit: "2c4d3e7" },
    ],
  },
  {
    version: "v2.14.3",
    date: "Dec 27, 2026",
    title: "Silent background Discord role auto-sync",
    changes: [
      { kind: "feat", prefix: "feat(discord)", text: "added silent background bulk sync keeping everyone's WPM tier, Champion, and Supporter roles up to date", commit: "bac63d1" },
      { kind: "feat", prefix: "feat(discord)", text: "triggered instant role sync hooks on ranked PBs, #1 overtakes, supporter edits, and admin moderation actions", commit: "bac63d1" },
      { kind: "nerd", prefix: "ci(discord)", text: "added /api/cron/discord-roles with smart diff skipping and scheduled GitHub Action runner", commit: "bac63d1" },
    ],
  },
  {
    version: "v2.14.2",
    date: "Dec 27, 2026",
    title: "Logo & test icon reset from results screen",
    changes: [
      { kind: "fix", prefix: "fix(header)", text: "clicking the top-left typer.codes logo or keyboard icon from results immediately starts a fresh test", commit: "2fe5899" },
      { kind: "nerd", prefix: "fix(typing)", text: "dispatched typercodes:home-reset custom window event handled inside TypingTest", commit: "2fe5899" },
    ],
  },
  {
    version: "v2.14.1",
    date: "Dec 27, 2026",
    title: "Button hover contrast fix & 30s default timer",
    changes: [
      { kind: "fix", prefix: "fix(css)", text: "fixed invisible dark-on-dark hover text on secondary buttons (Discord, Profile, Settings, Admin)", commit: "a3c5a04" },
      { kind: "fix", prefix: "fix(typing)", text: "restored default timed test duration to 30s across desktop and mobile", commit: "a3c5a04" },
      { kind: "nerd", prefix: "fix(css)", text: "resolved Tailwind v4 utility override conflict on .tc-mt-btn hover backgrounds", commit: "a3c5a04" },
    ],
  },
  {
    version: "v2.14.0",
    date: "Dec 27, 2026",
    title: "Discord linking, auto role sync & cleaner footer",
    changes: [
      { kind: "feat", prefix: "feat(discord)", text: "added Discord OAuth2 linking with automatic WPM tier (60+ to 150+), #1 Champion, Supporter, and Creator role sync", commit: "d96b520" },
      { kind: "impr", prefix: "impr(footer)", text: "added Discord invite icon and trimmed redundant navigation links from footer", commit: "d96b520" },
      { kind: "nerd", prefix: "ci(discord)", text: "added discord-changelog.yml workflow and scripts/post-discord-changelog.mjs webhook poster", commit: "d09d64e" },
    ],
  },
  {
    version: "v2.13.5",
    date: "Dec 27, 2026",
    title: "TikTok & Instagram social links",
    changes: [
      { kind: "feat", prefix: "feat(ui)", text: "added monochrome @typer.codes TikTok and Instagram links to the footer and About contact grid", commit: "c3d0096" },
      { kind: "nerd", prefix: "feat(icons)", text: "added inline SVG SocialIcons.tsx marks avoiding external icon bundle weight", commit: "c3d0096" },
    ],
  },
  {
    version: "v2.13.4",
    date: "Dec 27, 2026",
    title: "Ad-blocker-resilient analytics & TikTok tracking",
    changes: [
      { kind: "fix", prefix: "fix(analytics)", text: "moved telemetry beacon to /api/pulse so content blockers stop dropping visitor and test events", commit: "fa0c3d9" },
      { kind: "feat", prefix: "feat(analytics)", text: "added TikTok in-app browser detection and TikTok/YouTube referrer normalization", commit: "fa0c3d9" },
      { kind: "impr", prefix: "impr(mobile)", text: "defaulted first-time mobile visitors to 15s time mode for quicker completions", commit: "fa0c3d9" },
      { kind: "nerd", prefix: "chore(api)", text: "kept /api/analytics/event as a compatibility alias forwarding to /api/pulse", commit: "fa0c3d9" },
    ],
  },
  {
    version: "v2.13.3",
    date: "Dec 26, 2026",
    title: "Transparent favicons",
    changes: [
      { kind: "fix", prefix: "fix(branding)", text: "removed dark square background from SVG, PNG, and ICO favicons while keeping iOS touch icon opaque", commit: "9fa261d" },
      { kind: "nerd", prefix: "chore(assets)", text: "added public/icon.svg and bumped cache-busting query string to ?v=4", commit: "9fa261d" },
    ],
  },
  {
    version: "v2.13.2",
    date: "Dec 26, 2026",
    title: "Exclude custom & zen modes from rank & leaderboards",
    changes: [
      { kind: "fix", prefix: "fix(ranking)", text: "excluded custom and zen runs from leaderboards, #1 detection, PBs, XP, achievements, streaks, and WPM histogram", commit: "c347628" },
      { kind: "nerd", prefix: "fix(sql)", text: "added mode NOT IN ('custom', 'zen') filter across /api/results, leaderboard, profile, and About queries", commit: "c347628" },
    ],
  },
  {
    version: "v2.13.1",
    date: "Dec 26, 2026",
    title: "Grouped admin session manager",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "grouped active sessions by user with avatars, role tags, parsed browser/OS/device labels, filters, and one-click revoke", commit: "e9ebb80" },
      { kind: "security", prefix: "sec(auth)", text: "invalidated edge isolate session cache immediately on session revocation", commit: "e9ebb80" },
      { kind: "nerd", prefix: "feat(admin)", text: "added user-agent parser utility and timeline view toggle keeping current admin device protected", commit: "e9ebb80" },
    ],
  },
  {
    version: "v2.13.0",
    date: "Dec 26, 2026",
    title: "Upgraded trolling toolkit & 100% custom UI controls",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "added searchable PlayerPicker and 5 new troll effects: flashbang, bouncing DVD logo, blur pulse, rainbow chaos, and fake lag", commit: "873bf6b" },
      { kind: "fix", prefix: "fix(troll)", text: "fixed forced all_caps/nospace funbox trolls and tuned earthquake/nausea/tiny/giant/runaway intensities", commit: "873bf6b" },
      { kind: "feat", prefix: "feat(ui)", text: "replaced native selects, checkboxes, and browser prompts with themed CustomSelect, CustomCheckbox, and modal dialogs", commit: "873bf6b" },
      { kind: "nerd", prefix: "refactor(ui)", text: "centralized portal positioning and keyboard navigation across CustomSelect and PlayerPicker", commit: "873bf6b" },
    ],
  },
  {
    version: "v2.12.0",
    date: "Dec 26, 2026",
    title: "Instant modals, route prefetching & edge caching",
    changes: [
      { kind: "impr", prefix: "perf(ui)", text: "made Updates drawer, Command Palette, Support, and Changelog modals open synchronously with zero chunk delay", commit: "ec37a95" },
      { kind: "impr", prefix: "perf(nav)", text: "added idle/hover prefetching and client SWR caches on Leaderboard and Profile", commit: "ec37a95" },
      { kind: "nerd", prefix: "perf(cache)", text: "added bounded isolate caches for sessions (15s), notifications (15s), leaderboards (20s), and settings (5m) with write invalidation", commit: "ec37a95" },
    ],
  },
  {
    version: "v2.11.3",
    date: "Dec 26, 2026",
    title: "Smoother animations across the app",
    changes: [
      { kind: "impr", prefix: "impr(motion)", text: "tuned global easing curves across buttons, inputs, modals, accordions, and theme transitions", commit: "a6c6ba8" },
      { kind: "impr", prefix: "impr(motion)", text: "added smooth drawer exit slide, focus-mode glides, snippet cross-fades, and staggered result reveals", commit: "a6c6ba8" },
      { kind: "nerd", prefix: "impr(a11y)", text: "guarded motion utilities behind prefers-reduced-motion media queries in globals.css", commit: "a6c6ba8" },
    ],
  },
  {
    version: "v2.11.2",
    date: "Dec 26, 2026",
    title: "Exit race button & room cleanup",
    changes: [
      { kind: "feat", prefix: "feat(race)", text: "added Exit button to live races that transfers host status to the next player and cleans up empty rooms", commit: "96ff02b" },
      { kind: "nerd", prefix: "feat(api)", text: "added atomic room departure and host promotion logic in /api/race/[code]", commit: "96ff02b" },
    ],
  },
  {
    version: "v2.11.1",
    date: "Dec 26, 2026",
    title: "Full red flagged rows & wider site layout",
    changes: [
      { kind: "impr", prefix: "impr(ui)", text: "highlighted entire flagged rows in red across profile history, admin tables, and results banner", commit: "09a486f" },
      { kind: "impr", prefix: "impr(layout)", text: "widened global container shell to 1536px for roomier desktop proportions", commit: "09a486f" },
      { kind: "nerd", prefix: "refactor(layout)", text: "aligned max-width containers across TypingTest, duels, Leaderboard, Profile, Settings, About, and Admin", commit: "09a486f" },
    ],
  },
  {
    version: "v2.11.0",
    date: "Dec 26, 2026",
    title: "Personal inbox & frameless 1v1 duels",
    changes: [
      { kind: "feat", prefix: "feat(inbox)", text: "added automatic alerts for #1 overtakes, challenge results, rank-ups, achievements, and streak milestones", commit: "e893b3a" },
      { kind: "feat", prefix: "feat(duels)", text: "rebuilt live races and challenges around frameless DuelTypingCanvas with live opponent ghost cursors", commit: "e893b3a" },
      { kind: "nerd", prefix: "feat(db)", text: "added user_notifications table and GET/PATCH/DELETE /api/notifications endpoints", commit: "e893b3a" },
    ],
  },
  {
    version: "v2.10.1",
    date: "Dec 26, 2026",
    title: "Avatars & tags in player search",
    changes: [
      { kind: "impr", prefix: "impr(search)", text: "added player avatars (with GitHub fallback), roles, #1 RGB champion badge, and custom tags to search results", commit: "9f9018a" },
      { kind: "nerd", prefix: "refactor(ui)", text: "shared UserTag and inferCustomTagIcon rendering between CommandPalette and Leaderboard search", commit: "9f9018a" },
    ],
  },
  {
    version: "v2.10.0",
    date: "Dec 26, 2026",
    title: "Notification tabs, player search & anti-bot signup",
    changes: [
      { kind: "feat", prefix: "feat(ui)", text: "split updates drawer into Inbox, Announcements, and Notifications with tags and unread counters", commit: "adbdd67" },
      { kind: "feat", prefix: "feat(search)", text: "added live player search in header, command palette, and leaderboard sidebar respecting privacy", commit: "adbdd67" },
      { kind: "security", prefix: "sec(auth)", text: "added SHA-256 Proof-of-Work challenge, honeypot, dwell check, and disposable email blocking on signup", commit: "adbdd67" },
      { kind: "nerd", prefix: "feat(api)", text: "added /api/players/search endpoint and replay-protected anti-bot verifier in src/lib/auth/antibot.ts", commit: "adbdd67" },
    ],
  },
  {
    version: "v2.9.1",
    date: "Dec 26, 2026",
    title: "Persistent live race rooms across isolates",
    changes: [
      { kind: "fix", prefix: "fix(race)", text: "fixed 'room not found' errors when friends joined newly created rooms across Worker isolates", commit: "0c5db3c" },
      { kind: "nerd", prefix: "feat(db)", text: "migrated race state from in-memory Maps to D1 race_rooms and race_participants tables with adaptive polling", commit: "0c5db3c" },
    ],
  },
  {
    version: "v2.9.0",
    date: "Dec 26, 2026",
    title: "Admin supporters manager & removed collections",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "added Supporters list editor and configurable Donation URL wired live to /about and Support modal", commit: "6d543a8" },
      { kind: "fix", prefix: "fix(cleanup)", text: "removed snippet collections routes, nav links, and UI", commit: "6d543a8" },
      { kind: "nerd", prefix: "chore(db)", text: "dropped snippet_collections and collection_items tables to streamline schema", commit: "6d543a8" },
    ],
  },
  {
    version: "v2.8.1",
    date: "Dec 26, 2026",
    title: "Redesigned OG banner & GitHub icons",
    changes: [
      { kind: "impr", prefix: "impr(og)", text: "redesigned 1200x630 Serika Dark social preview card with live coding mockup (?v=3)", commit: "019a094" },
      { kind: "impr", prefix: "impr(ui)", text: "swapped arrow icons for GitHub Octocat marks on profile links and footer", commit: "019a094" },
      { kind: "nerd", prefix: "chore(assets)", text: "added standalone GithubIcon component and bumped OG image query string", commit: "019a094" },
    ],
  },
  {
    version: "v2.8.0",
    date: "Dec 26, 2026",
    title: "Custom banners & clearer profile actions",
    changes: [
      { kind: "feat", prefix: "feat(profile)", text: "added custom profile banner uploads with interactive cropping and auto-compression", commit: "88c9cc5" },
      { kind: "impr", prefix: "impr(profile)", text: "underlined external links, turned Share/Card PNG/Edit into pill buttons, and sorted unlocked achievements first", commit: "88c9cc5" },
      { kind: "nerd", prefix: "feat(db)", text: "stored banners in separate user_banners table to keep non-profile user queries lightweight", commit: "88c9cc5" },
    ],
  },
  {
    version: "v2.7.0",
    date: "Dec 26, 2026",
    title: "Dynamic OG cards, streaks, Syntax DNA charts & challenges",
    changes: [
      { kind: "feat", prefix: "feat(og)", text: "added dynamic 1200x630 PNG share cards for profiles, results, and head-to-head challenges", commit: "561bc3c" },
      { kind: "feat", prefix: "feat(streaks)", text: "added daily typing streaks across header, leaderboards, and profiles with optional email reminders", commit: "561bc3c" },
      { kind: "feat", prefix: "feat(dna)", text: "added interactive per-symbol accuracy/latency trend charts and improvement deltas", commit: "561bc3c" },
      { kind: "feat", prefix: "feat(challenge)", text: "added shareable /challenge/[slug] links with deterministic snippet replay and ghost pace bar", commit: "561bc3c" },
      { kind: "nerd", prefix: "feat(og)", text: "implemented pure-TypeScript bitmap PNG renderer in src/lib/ogPng.ts (zero native/WASM image deps)", commit: "561bc3c" },
    ],
  },
  {
    version: "v2.6.1",
    date: "Dec 26, 2026",
    title: "Smooth profile edit toggle",
    changes: [
      { kind: "fix", prefix: "fix(profile)", text: "stopped Edit profile / Close editor button from jumping horizontally and animated drawer smoothly", commit: "5a74c58" },
      { kind: "nerd", prefix: "impr(css)", text: "layered overlapping grid labels for stable width and used CSS grid-template-rows accordion transition", commit: "5a74c58" },
    ],
  },
  {
    version: "v2.6.0",
    date: "Dec 26, 2026",
    title: "Profile customization, #1 RGB badge & quiet errors",
    changes: [
      { kind: "feat", prefix: "feat(profile)", text: "added 6 banner presets, accent colors, 4 avatar rings, keyboard, favorite language, quote, and featured badge", commit: "1177266" },
      { kind: "feat", prefix: "feat(leaderboard)", text: "added smooth RGB cycling level badge for the #1 ranked player", commit: "1177266" },
      { kind: "fix", prefix: "fix(audio)", text: "turned error sounds off by default with one-time migration for existing browsers", commit: "1177266" },
      { kind: "nerd", prefix: "feat(css)", text: "added animated RGB gradient keyframe utility and live preview state inside Edit profile tabs", commit: "1177266" },
    ],
  },
  {
    version: "v2.5.0",
    date: "Dec 26, 2026",
    title: "Profile privacy, email codes & reorganized admin",
    changes: [
      { kind: "feat", prefix: "feat(privacy)", text: "added per-section profile visibility toggles enforced across profile API, OG metadata, and leaderboards", commit: "ad3be17" },
      { kind: "feat", prefix: "feat(auth)", text: "added 2-step 6-digit email verification codes via Resend during registration", commit: "ad3be17" },
      { kind: "feat", prefix: "feat(admin)", text: "reorganized admin panel into grouped sidebar workspace with bulk actions and prank presets", commit: "ad3be17" },
      { kind: "fix", prefix: "fix(db)", text: "removed run playback recordings and dropped test_recordings table", commit: "ad3be17" },
      { kind: "nerd", prefix: "sec(auth)", text: "stored SHA-256 hashed verification codes with 15m TTL, attempt caps, and 45s resend cooldown", commit: "ad3be17" },
    ],
  },
  {
    version: "v2.4.0",
    date: "Dec 26, 2026",
    title: "Performance overhaul & pro admin tools",
    changes: [
      { kind: "impr", prefix: "perf(db)", text: "eliminated ~2s D1 cold-start DDL overhead and added isolate caches, edge headers, and query indexes", commit: "4ad9d12" },
      { kind: "impr", prefix: "perf(typing)", text: "memoized non-active code lines and removed per-char CSS transitions for snappier typing", commit: "4ad9d12" },
      { kind: "feat", prefix: "feat(admin)", text: "added System tab with DB latency metrics, cleanup actions, Results Explorer, and JSON backups", commit: "4ad9d12" },
      { kind: "nerd", prefix: "perf(bundle)", text: "lazy-loaded ResultsView and closed-by-default global modals via DeferredModals", commit: "4ad9d12" },
    ],
  },
  {
    version: "v2.3.1",
    date: "Dec 26, 2026",
    title: "Lower achievement thresholds & unslop profile",
    changes: [
      { kind: "impr", prefix: "impr(ranks)", text: "rebalanced speed tier brackets (0-115+ wpm) and achievement targets for real code typing", commit: "a20720d" },
      { kind: "impr", prefix: "impr(profile)", text: "refined 7×12 calendar activity heatmap, hairline personal bests, monospace keycaps, and progress bars", commit: "a20720d" },
      { kind: "nerd", prefix: "perf(ui)", text: "switched profile rank bar animation to GPU scaleX transform", commit: "a20720d" },
    ],
  },
  {
    version: "v2.3.0",
    date: "Dec 26, 2026",
    title: "Run replay recordings & strict SemVer versioning",
    changes: [
      { kind: "feat", prefix: "feat(admin)", text: "added delta-encoded keystroke recordings and interactive Run Replay modal (retired in v2.5.0)", commit: "5c7e906" },
      { kind: "impr", prefix: "chore(version)", text: "adopted strict MAJOR.MINOR.PATCH SemVer derived from CHANGELOG_ENTRIES", commit: "5c7e906" },
      { kind: "nerd", prefix: "chore(scripts)", text: "added scripts/bump-version.mjs with npm run version:patch|minor|major helpers", commit: "5c7e906" },
    ],
  },
  {
    version: "v2.2.1",
    date: "Dec 26, 2026",
    title: "About credits/supporters & unified analytics bars",
    changes: [
      { kind: "impr", prefix: "impr(about)", text: "simplified credits section and moved supporters into a flat multi-column grid", commit: "1b2626d" },
      { kind: "impr", prefix: "impr(admin)", text: "unified analytics bar charts and displayed full country names instead of ISO codes", commit: "2fb8b9e" },
      { kind: "nerd", prefix: "refactor(admin)", text: "normalized country formatting via Intl.DisplayNames", commit: "2fb8b9e" },
    ],
  },
  {
    version: "v2.2.0",
    date: "Dec 26, 2026",
    title: "Mobile optimization & analytics v2",
    changes: [
      { kind: "fix", prefix: "fix(mobile)", text: "fixed Android Gboard, iOS Safari, and Reddit WebView input handling and focus zoom", commit: "1d3a6e8" },
      { kind: "feat", prefix: "feat(mobile)", text: "added compact responsive header, scaled font, quick symbol bar, and reachable restart button", commit: "1d3a6e8" },
      { kind: "feat", prefix: "feat(analytics)", text: "added unique daily visitors, bounce rate, conversion funnel, hourly/daily trends, filters, and CSV export", commit: "1d3a6e8" },
      { kind: "nerd", prefix: "refactor(input)", text: "unified mobile IME/Unidentified keystrokes through a single textarea with smart-quote normalization", commit: "1d3a6e8" },
    ],
  },
  {
    version: "v2.1.2",
    date: "Dec 25, 2026",
    title: "{t.c} brand mark & supporter credits",
    changes: [
      { kind: "feat", prefix: "feat(branding)", text: "rolled out the {t.c} keyboard-frame logo across header, favicons, OG image, and PNG result cards", commit: "31cd692" },
      { kind: "feat", prefix: "feat(about)", text: "added Pacewoven playtester credit and supporter acknowledgements", commit: "31cd692" },
      { kind: "nerd", prefix: "chore(assets)", text: "regenerated apple-touch-icon.png, icon-512.png, and og-image.png assets", commit: "31cd692" },
    ],
  },
  {
    version: "v2.1.1",
    date: "Dec 25, 2026",
    title: "Instant 0ms test restarts & GitHub prefetch",
    changes: [
      { kind: "impr", prefix: "perf(typing)", text: "moved procedural code generation to client-side synchronous execution for instant 0ms restarts", commit: "689f740" },
      { kind: "impr", prefix: "perf(github)", text: "added background prefetching so consecutive GitHub mode tests load instantly", commit: "689f740" },
      { kind: "nerd", prefix: "perf(ui)", text: "eliminated loading spinner roundtrip on procedural restart via local generateProceduralSnippet call", commit: "689f740" },
    ],
  },
  {
    version: "v2.1.0",
    date: "Dec 25, 2026",
    title: "Live analytics, guest stats & high contrast",
    changes: [
      { kind: "feat", prefix: "feat(analytics)", text: "added privacy-safe daily visitor, page view, test start/completion, and referrer tracking", commit: "74d3ef6" },
      { kind: "feat", prefix: "feat(stats)", text: "persisted anonymous guest runs for accurate global stats while excluding them from leaderboards", commit: "74d3ef6" },
      { kind: "feat", prefix: "feat(theme)", text: "added High Contrast toggle and High Contrast Dark theme for sharper untyped code", commit: "74d3ef6" },
      { kind: "nerd", prefix: "docs(repo)", text: "polished README, LICENSE, CONTRIBUTING, SECURITY, and GitHub templates", commit: "0b4780c" },
    ],
  },
  {
    version: "v2.0.1",
    date: "Dec 25, 2026",
    title: "GitHub snippet cleaner, zen mode & modal fixes",
    changes: [
      { kind: "feat", prefix: "feat(github)", text: "stripped license headers, block comments, docstrings, and stray leading spaces from GitHub mode", commit: "da84bb2" },
      { kind: "feat", prefix: "feat(changelog)", text: "added footer changelog modal and standalone /changelog route", commit: "9becb35" },
      { kind: "fix", prefix: "fix(typing)", text: "fixed Shift + Enter in zen mode opening results instead of clearing typed text", commit: "9becb35" },
      { kind: "fix", prefix: "fix(ui)", text: "fixed modal backdrops clipping inside the page container instead of filling the viewport", commit: "9becb35" },
      { kind: "nerd", prefix: "chore(domain)", text: "configured canonical www→apex redirect, custom domains, and reserved creator handle klepacek", commit: "d443e21" },
      { kind: "nerd", prefix: "chore(seo)", text: "switched share URLs to typer.codes and finalized launch metadata", commit: "6fdb0e1" },
    ],
  },
  {
    version: "v2.0.0",
    date: "Dec 25, 2026",
    title: "Public launch on typer.codes",
    changes: [
      { kind: "feat", prefix: "feat(branding)", text: "shipped theme-adaptive t=c mark, favicons, PWA manifest, and OpenGraph social card", commit: "79beb8e" },
      { kind: "feat", prefix: "feat(tags)", text: "unified solid Monkeytype-style tags for ranks, roles, and custom labels", commit: "79beb8e" },
      { kind: "feat", prefix: "feat(auth)", text: "added Resend forgot-password flow, single-email signup, and password visibility toggles", commit: "79beb8e" },
      { kind: "security", prefix: "sec(admin)", text: "returned stealth 404 to unauthorized admin requests, added D1 rate limits, CSRF checks, and CSP/HSTS headers", commit: "79beb8e" },
      { kind: "nerd", prefix: "fix(db)", text: "fixed stale column migration guard on HMR and added safeJson wrapper", commit: "d081a73" },
      { kind: "nerd", prefix: "fix(typing)", text: "moved liveCorrectChars useMemo above early return to satisfy Rules of Hooks", commit: "202d4ef" },
      { kind: "nerd", prefix: "feat(domains)", text: "bound typer.codes and www.typer.codes custom domains on Cloudflare Workers", commit: "51644e0" },
    ],
  },
  {
    version: "v1.1.0",
    date: "Dec 25, 2026",
    title: "28 languages, profiles & Monkeytype-style polish",
    changes: [
      { kind: "feat", prefix: "feat(languages)", text: "expanded to 28 programming languages with 185+ procedural archetypes across 20 domains", commit: "7a3de0a" },
      { kind: "feat", prefix: "feat(profile)", text: "added avatar cropper/uploader, typing speed ranks, 15 achievements, and moderation filter", commit: "b465fc1" },
      { kind: "impr", prefix: "impr(ui)", text: "redesigned leaderboard, settings, About histogram, Esc command palette, and centered Support card", commit: "bf988ed" },
      { kind: "fix", prefix: "fix(typing)", text: "smoothed Tab + Enter restart crossfade and centered restart tooltip", commit: "c8bc9e9" },
      { kind: "nerd", prefix: "feat(admin)", text: "added moderation suite and vojtikk creator profile setup", commit: "4c8470c" },
      { kind: "nerd", prefix: "fix(about)", text: "aligned WPM histogram labels on CSS grid and clarified caption", commit: "2ef3cc3" },
      { kind: "nerd", prefix: "feat(ui)", text: "built centered Monkeytype-style Support overlay modal", commit: "95ea490" },
    ],
  },
  {
    version: "v1.0.0",
    date: "Dec 25, 2026",
    title: "Initial release",
    changes: [
      { kind: "feat", prefix: "feat(engine)", text: "core coding typing engine with smooth caret, live GitHub mode, Syntax DNA, and weak-symbol drills", commit: "9b866f4" },
      { kind: "feat", prefix: "feat(multiplayer)", text: "live SSE code races, 13 themes, 16 synthesized Web Audio sound packs, and pace caret", commit: "f724c38" },
      { kind: "impr", prefix: "impr(theme)", text: "matched Monkeytype Serika Dark palette, 30px code font, 3-pill modifier bar, and focus mode", commit: "f186f80" },
      { kind: "nerd", prefix: "feat(infra)", text: "deployed Next.js App Router on Cloudflare Workers + D1 via vinext with local SQLite fallback", commit: "78fac7b" },
      { kind: "nerd", prefix: "impr(typing)", text: "added liquid caret glide, disabled ligatures, word-safe wrapping, and Tab restart highlight", commit: "cd0fdc9" },
      { kind: "nerd", prefix: "fix(auth)", text: "hid unconfigured GitHub OAuth and read secrets from Workers runtime env", commit: "219b0d5" },
      { kind: "nerd", prefix: "impr(ui)", text: "boosted typed comment contrast across all themes and layered tc-* CSS rules", commit: "0c522c8" },
    ],
  },
];

export const APP_VERSION = CHANGELOG_ENTRIES[0]!.version;
