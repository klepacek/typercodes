export interface ChangelogChange {
  kind: "feat" | "fix" | "security";
  label?: string;
  text: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  changes: ChangelogChange[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: "v2.19.5",
    date: "Dec 27, 2026",
    title: "Minimalist Syntax DNA results strip",
    changes: [
      { kind: "feat", label: "Frameless Syntax DNA", text: "Replaced the heavy progress-bar box with a clean hairline-divided grid of clickable sequence tokens and a quiet inline symbol strip." },
    ],
  },
  {
    version: "v2.19.4",
    date: "Dec 27, 2026",
    title: "Zero repeating snippets & fixed result screen flash",
    changes: [
      { kind: "fix", label: "Result screen flash", text: "Fixed the page remounting when finishing a test updates the URL to /r/<id>." },
      { kind: "fix", label: "No repeated skeletons", text: "Replaced identical composed templates with distinct shapes mixed evenly across all 257+ curated archetypes." },
      { kind: "feat", label: "24 new archetypes", text: "Expanded all 12 newer languages with 2 extra idiomatic patterns each." },
      { kind: "feat", label: "Per-language memory", text: "Remembers your last 18 archetypes per language so switching back stays fresh." },
    ],
  },
  {
    version: "v2.19.3",
    date: "Dec 27, 2026",
    title: "Cleaner changelogs, Discord embeds & input polish",
    changes: [
      { kind: "fix", label: "Input focus outline", text: "Fixed the clipped focus ring cutting across the duration input and custom controls." },
      { kind: "feat", label: "Readable changelogs", text: "Rewrote every release note into short, scannable summaries with color-coded badges." },
      { kind: "feat", label: "Full-width Discord embeds", text: "Removed cramped thumbnails and reorganized welcome, announcement, guide, and changelog embeds." },
    ],
  },
  {
    version: "v2.19.2",
    date: "Dec 27, 2026",
    title: "Shareable result URLs on finish",
    changes: [
      { kind: "feat", label: "Result ID in URL", text: "Finishing a saved test updates the address bar to /r/<id> and resets cleanly on restart." },
      { kind: "fix", label: "Private result refresh", text: "Owners can refresh their own private result link without exposing it publicly." },
      { kind: "feat", label: "Language icons on results", text: "Added monochrome language icons to shared result pages." },
    ],
  },
  {
    version: "v2.19.1",
    date: "Dec 27, 2026",
    title: "Google favicons, preview card & docs sync",
    changes: [
      { kind: "fix", label: "Transparent favicons", text: "Generated crisp multi-size favicons (up to 512px) and a 3-size favicon.ico for Google Search." },
      { kind: "fix", label: "OG preview & metadata", text: "Updated the social preview card, search descriptions, and canonical URL for 40 languages." },
      { kind: "fix", label: "Zero-flash themes", text: "Added all newer themes to the pre-load script so colors never flash on reload." },
    ],
  },
  {
    version: "v2.19.0",
    date: "Dec 27, 2026",
    title: "Compositional code generator & working toggles",
    changes: [
      { kind: "feat", label: "Truly varied code", text: "Added a crypto-seeded compositional generator across 30 languages with 8 dynamic shapes." },
      { kind: "fix", label: "Working modifiers", text: "Comments, types, and symbols toggles now visibly reshape every generated snippet." },
      { kind: "feat", label: "Stronger anti-repeat", text: "Expanded history memory and snippet fingerprinting so consecutive runs stay fresh." },
      { kind: "feat", label: "Modifier tooltips", text: "Added instant hover tooltips explaining @ comments, # types, {} symbols, and () auto-close." },
    ],
  },
  {
    version: "v2.18.0",
    date: "Dec 27, 2026",
    title: "Language icons & 40 languages",
    changes: [
      { kind: "feat", label: "Official language icons", text: "Replaced generic </> badges with monochrome SVG language logos across the entire site." },
      { kind: "feat", label: "12 new languages", text: "Added R, Julia, OCaml, F#, Clojure, Perl, Groovy, Solidity, Dockerfile, Terraform, TOML, and PowerShell." },
    ],
  },
  {
    version: "v2.17.0",
    date: "Dec 27, 2026",
    title: "Fonts, 22 themes & custom theme builder",
    changes: [
      { kind: "feat", label: "9 coding fonts", text: "Switch between popular monospace fonts and toggle code ligatures." },
      { kind: "feat", label: "22 themes + builder", text: "Added 8 new themes, favorites, random theme mode, and a live 8-color custom theme editor." },
      { kind: "feat", label: "Deep customization", text: "Added typed-text effects, speed units, decimal precision, strict space, and countdown warnings." },
      { kind: "feat", label: "Hide elements", text: "Toggle key tips, out-of-focus warning, Caps Lock pill, and PB confetti." },
    ],
  },
  {
    version: "v2.16.0",
    date: "Dec 27, 2026",
    title: "Admin 2FA, bot protection & CSP nonces",
    changes: [
      { kind: "security", label: "Admin TOTP 2FA", text: "Added optional authenticator app 2FA with QR setup and recovery codes." },
      { kind: "security", label: "Edge protection", text: "Enabled Turnstile on signup, WAF rules, edge rate limiting, and Zero Trust on admin." },
      { kind: "security", label: "Strict CSP nonces", text: "Moved to per-request script nonces and removed unsafe-inline scripts." },
      { kind: "security", label: "Repo hardening", text: "Turned on Dependabot, CodeQL, secret scanning, and branch protection." },
    ],
  },
  {
    version: "v2.15.2",
    date: "Dec 27, 2026",
    title: "Platform security hardening",
    changes: [
      { kind: "security", label: "Tighter CSRF & headers", text: "Hardened origin checks, security headers, and private caching on account routes." },
      { kind: "security", label: "Safer auth flows", text: "Added constant-time checks, instant cache clearing, and verified-email OAuth linking." },
      { kind: "security", label: "Protected races", text: "Secured live race rooms with signed guest cookies, caps, and rate limits." },
      { kind: "security", label: "Hardened GitHub fetch", text: "Locked down custom repo lookups with path validation, size caps, and redirect blocking." },
      { kind: "security", label: "Export & input safety", text: "Escaped CSV exports and added rate limits across sensitive endpoints." },
    ],
  },
  {
    version: "v2.15.1",
    date: "Dec 27, 2026",
    title: "Smart auto-close & backtick tracking",
    changes: [
      { kind: "feat", label: "IDE auto-close stack", text: "Type through or skip editor-closed brackets and quotes with zero error penalty." },
      { kind: "feat", label: "Template literals", text: "Syntax DNA now tracks backticks and groups latency by braces, arrows, and quotes." },
      { kind: "fix", label: "Cleaner averages", text: "Capped pause spikes at 1.5s so breaks don't skew symbol latency." },
    ],
  },
  {
    version: "v2.15.0",
    date: "Dec 27, 2026",
    title: "Syntax DNA drills & realistic code rhythm",
    changes: [
      { kind: "feat", label: "Slowest sequences", text: "Tracks your top 10 slowest operators and brackets with one-click targeted drills." },
      { kind: "feat", label: "Line-shape realism", text: "Blends short guard lines with longer expressions across major languages." },
      { kind: "feat", label: "Cleaner GitHub code", text: "Extracts single complete functions normalized to 4-space indentation." },
      { kind: "feat", label: "Hide opponent toggle", text: "Option to hide opponent ghost cursors and progress bars during 1v1 duels." },
      { kind: "feat", label: "Smarter mobile bar", text: "Language-aware quick symbols that highlight your next expected character." },
    ],
  },
  {
    version: "v2.14.4",
    date: "Dec 27, 2026",
    title: "Sharper profile banners & exact cropping",
    changes: [
      { kind: "fix", label: "Exact 5:1 preview", text: "Matched the cropper preview to the exact aspect ratio shown on profiles." },
      { kind: "fix", label: "Clamped edges", text: "Prevented panning or zooming outside the image bounds." },
      { kind: "feat", label: "Higher-res WebP", text: "Upgraded banners to crisp 1500×300 WebP with hourly upload rate limits." },
    ],
  },
  {
    version: "v2.14.3",
    date: "Dec 27, 2026",
    title: "Automatic Discord role sync",
    changes: [
      { kind: "feat", label: "Background sync", text: "Automatically keeps everyone's WPM tier, Champion, and Supporter roles up to date." },
      { kind: "feat", label: "Instant updates", text: "Syncs roles right after PBs, #1 overtakes, and admin moderation actions." },
    ],
  },
  {
    version: "v2.14.2",
    date: "Dec 27, 2026",
    title: "Logo resets from results screen",
    changes: [
      { kind: "fix", label: "Home button fix", text: "Clicking the top-left logo on the results screen now starts a fresh test." },
    ],
  },
  {
    version: "v2.14.1",
    date: "Dec 27, 2026",
    title: "Button hover fix & 30s default",
    changes: [
      { kind: "fix", label: "Hover contrast", text: "Fixed dark-on-dark hover text on secondary Discord, profile, and admin buttons." },
      { kind: "fix", label: "Default timer", text: "Restored the default timed test duration to 30 seconds on all devices." },
    ],
  },
  {
    version: "v2.14.0",
    date: "Dec 27, 2026",
    title: "Discord linking & cleaner footer",
    changes: [
      { kind: "feat", label: "Discord OAuth2", text: "Link your Discord account to claim WPM tier, Champion, and Supporter roles." },
      { kind: "feat", label: "Cleaner footer", text: "Added the Discord invite and trimmed redundant links." },
      { kind: "feat", label: "Community server", text: "Set up styled channels, onboarding roles, and automated GitHub feeds." },
    ],
  },
  {
    version: "v2.13.5",
    date: "Dec 27, 2026",
    title: "TikTok & Instagram links",
    changes: [
      { kind: "feat", label: "Social links", text: "Added @typer.codes TikTok and Instagram icons to the footer and About page." },
    ],
  },
  {
    version: "v2.13.4",
    date: "Dec 27, 2026",
    title: "More accurate analytics & mobile speed",
    changes: [
      { kind: "fix", label: "Resilient telemetry", text: "Moved the privacy-safe beacon to /api/pulse so fewer events get blocked." },
      { kind: "feat", label: "TikTok & YouTube tracking", text: "Added in-app browser detection and cleaner referrer labels in analytics." },
      { kind: "feat", label: "Faster mobile default", text: "First-time mobile visitors start on 15s timed tests for quicker runs." },
    ],
  },
  {
    version: "v2.13.3",
    date: "Dec 26, 2026",
    title: "Transparent favicons",
    changes: [
      { kind: "fix", label: "Removed dark box", text: "Made SVG, PNG, and ICO favicons transparent while keeping iOS icons opaque." },
    ],
  },
  {
    version: "v2.13.2",
    date: "Dec 26, 2026",
    title: "Unranked custom & zen modes",
    changes: [
      { kind: "fix", label: "Fair leaderboards", text: "Excluded custom and zen runs from rankings, PBs, XP, achievements, and streaks." },
    ],
  },
  {
    version: "v2.13.1",
    date: "Dec 26, 2026",
    title: "Grouped admin session manager",
    changes: [
      { kind: "feat", label: "Organized sessions", text: "Grouped active sessions by user with device/browser parsing, filters, and one-click revoke." },
      { kind: "security", label: "Instant revocation", text: "Revoking a session immediately clears the edge cache so access ends right away." },
    ],
  },
  {
    version: "v2.13.0",
    date: "Dec 26, 2026",
    title: "Upgraded trolling tools & custom UI controls",
    changes: [
      { kind: "feat", label: "Better troll menu", text: "Added searchable PlayerPicker and 5 new effects like flashbang, DVD logo, and fake lag." },
      { kind: "fix", label: "Stronger effects", text: "Fixed forced funbox trolls and tuned intensity across existing pranks." },
      { kind: "feat", label: "Custom UI everywhere", text: "Replaced all native dropdowns, checkboxes, and browser prompts with themed controls." },
    ],
  },
  {
    version: "v2.12.0",
    date: "Dec 26, 2026",
    title: "Instant modals, prefetching & edge cache",
    changes: [
      { kind: "feat", label: "Zero-delay modals", text: "Drawer, palette, support, and changelog modals now open instantaneously." },
      { kind: "feat", label: "Fast tab switching", text: "Added route prefetching and stale-while-revalidate caches for leaderboards and profiles." },
      { kind: "feat", label: "Edge caching", text: "Cached sessions, notifications, leaderboards, and settings to cut latency and DB reads." },
    ],
  },
  {
    version: "v2.11.3",
    date: "Dec 26, 2026",
    title: "Smoother animations across the app",
    changes: [
      { kind: "feat", label: "Refined motion", text: "Tuned easing curves across buttons, modals, accordions, and theme changes." },
      { kind: "feat", label: "Flowing transitions", text: "Added smooth drawer exits, snippet cross-fades, and staggered result reveals." },
    ],
  },
  {
    version: "v2.11.2",
    date: "Dec 26, 2026",
    title: "Exit race button",
    changes: [
      { kind: "feat", label: "Clean race exits", text: "Leaving a live race transfers host status and cleans up empty rooms automatically." },
    ],
  },
  {
    version: "v2.11.1",
    date: "Dec 26, 2026",
    title: "Full red flagged rows & wider layout",
    changes: [
      { kind: "feat", label: "Obvious flagged runs", text: "Highlighted entire flagged rows in red across history, admin tables, and results." },
      { kind: "feat", label: "Wider layout", text: "Expanded page width across desktop screens for a roomier typing workspace." },
    ],
  },
  {
    version: "v2.11.0",
    date: "Dec 26, 2026",
    title: "Personal inbox & frameless 1v1 duels",
    changes: [
      { kind: "feat", label: "Automatic inbox", text: "Sends automatic alerts for #1 overtakes, challenge results, rank-ups, and achievements." },
      { kind: "feat", label: "Frameless 1v1 UI", text: "Rebuilt races and challenges to match the main typing canvas with live opponent ghost cursors." },
    ],
  },
  {
    version: "v2.10.1",
    date: "Dec 26, 2026",
    title: "Avatars & tags in player search",
    changes: [
      { kind: "feat", label: "Richer search", text: "Player search results now show avatars, roles, rank badges, and custom tags." },
    ],
  },
  {
    version: "v2.10.0",
    date: "Dec 26, 2026",
    title: "Notification tabs, player search & anti-bot",
    changes: [
      { kind: "feat", label: "3-tab drawer", text: "Split updates into Inbox, Announcements, and Notifications with tags and unread counts." },
      { kind: "feat", label: "Player search", text: "Find players from the header, command palette, or leaderboard sidebar." },
      { kind: "security", label: "Signup bot shield", text: "Added proof-of-work checks, honeypots, dwell timing, and disposable email blocking." },
    ],
  },
  {
    version: "v2.9.1",
    date: "Dec 26, 2026",
    title: "Fixed live race room discovery",
    changes: [
      { kind: "fix", label: "Persistent race rooms", text: "Stored race rooms in D1 so friends always find newly created rooms immediately." },
    ],
  },
  {
    version: "v2.9.0",
    date: "Dec 26, 2026",
    title: "Supporters manager & removed collections",
    changes: [
      { kind: "feat", label: "Supporters editor", text: "Manage supporters and donation link directly from Admin Site Settings." },
      { kind: "fix", label: "Removed collections", text: "Dropped snippet collections pages and tables to keep the app focused." },
    ],
  },
  {
    version: "v2.8.1",
    date: "Dec 26, 2026",
    title: "New social preview & GitHub icons",
    changes: [
      { kind: "fix", label: "Redesigned OG card", text: "Built a crisp 1200×630 Serika Dark social preview card." },
      { kind: "fix", label: "GitHub icons", text: "Swapped arrow icons for GitHub Octocat marks on profile links and footer." },
    ],
  },
  {
    version: "v2.8.0",
    date: "Dec 26, 2026",
    title: "Custom banners & clearer profile actions",
    changes: [
      { kind: "feat", label: "Custom banners", text: "Upload and crop your own profile banner with automatic size compression." },
      { kind: "fix", label: "Clearer buttons", text: "Underlined external links and turned Share, Card PNG, and Edit into distinct pill buttons." },
      { kind: "fix", label: "Cleaner achievements", text: "Removed filters and always sorted completed achievements to the top." },
    ],
  },
  {
    version: "v2.7.0",
    date: "Dec 26, 2026",
    title: "OG cards, streaks & head-to-head challenges",
    changes: [
      { kind: "feat", label: "Dynamic share cards", text: "Generated 1200×630 PNG preview cards for profiles, results, and challenges." },
      { kind: "feat", label: "Daily streaks", text: "Added streak counters in the header, profiles, and leaderboards with optional reminders." },
      { kind: "feat", label: "Syntax DNA charts", text: "Added per-symbol accuracy and latency trend charts after tests." },
      { kind: "feat", label: "Friend challenges", text: "Share a deterministic link to challenge anyone on the exact same snippet." },
      { kind: "feat", label: "Starter collections", text: "Introduced curated snippet packs (later retired in v2.9.0)." },
    ],
  },
  {
    version: "v2.6.1",
    date: "Dec 26, 2026",
    title: "Smooth profile editor toggle",
    changes: [
      { kind: "fix", label: "No layout jump", text: "Fixed Edit profile / Close editor button shifting and animated the drawer smoothly." },
    ],
  },
  {
    version: "v2.6.0",
    date: "Dec 26, 2026",
    title: "Profile customization & #1 RGB badge",
    changes: [
      { kind: "feat", label: "Custom profiles", text: "Added banner presets, accent colors, avatar rings, keyboard, quote, and featured badge." },
      { kind: "feat", label: "Champion RGB tag", text: "The #1 leaderboard player gets a cycling RGB level badge." },
      { kind: "fix", label: "Quiet errors default", text: "Turned error sounds off by default (still toggleable in Settings)." },
    ],
  },
  {
    version: "v2.5.0",
    date: "Dec 26, 2026",
    title: "Profile privacy, email codes & admin layout",
    changes: [
      { kind: "feat", label: "Privacy controls", text: "Toggle visibility for profile, stats, history, achievements, GitHub, and leaderboards." },
      { kind: "feat", label: "Email verification", text: "Added 6-digit verification codes via Resend when creating accounts." },
      { kind: "feat", label: "Organized admin", text: "Grouped admin tools into clear sections with bulk actions and prank presets." },
      { kind: "fix", label: "Removed playback", text: "Dropped run replay recordings to keep the database fast and lean." },
    ],
  },
  {
    version: "v2.4.0",
    date: "Dec 26, 2026",
    title: "Performance overhaul & admin system tools",
    changes: [
      { kind: "feat", label: "Faster loads", text: "Removed cold-start DDL overhead and added isolate caching plus database indexes." },
      { kind: "feat", label: "Snappier typing", text: "Memoized untouched lines, removed per-char transitions, and lazy-loaded heavy views." },
      { kind: "feat", label: "System tab", text: "Added DB latency metrics, cleanup tools, Results Explorer, and JSON backups." },
    ],
  },
  {
    version: "v2.3.1",
    date: "Dec 26, 2026",
    title: "Rebalanced ranks & cleaner profiles",
    changes: [
      { kind: "fix", label: "Realistic thresholds", text: "Lowered rank and achievement targets to match real coding typing speeds." },
      { kind: "fix", label: "Profile polish", text: "Refined heatmap, personal bests list, weak-symbol keycaps, and progress bars." },
    ],
  },
  {
    version: "v2.3.0",
    date: "Dec 26, 2026",
    title: "Run replay & strict SemVer versioning",
    changes: [
      { kind: "feat", label: "Keystroke replay", text: "Added delta-encoded run recordings and an admin replay modal (retired in v2.5.0)." },
      { kind: "feat", label: "SemVer releases", text: "Switched to strict MAJOR.MINOR.PATCH versioning with helper bump scripts." },
    ],
  },
  {
    version: "v2.2.1",
    date: "Dec 26, 2026",
    title: "About credits & analytics polish",
    changes: [
      { kind: "fix", label: "Simpler credits", text: "Streamlined the credits and moved supporters into a clean multi-column list." },
      { kind: "fix", label: "Cleaner charts", text: "Unified analytics bars and replaced country codes with full names." },
    ],
  },
  {
    version: "v2.2.0",
    date: "Dec 26, 2026",
    title: "Mobile typing support & analytics v2",
    changes: [
      { kind: "fix", label: "Mobile keyboards", text: "Fixed Android Gboard, iOS Safari, and Reddit WebView input handling and zoom." },
      { kind: "feat", label: "Mobile layout", text: "Added compact header, scaled font, quick symbol bar, and easy restart button." },
      { kind: "feat", label: "Deeper analytics", text: "Added unique visitors, bounce rate, conversion funnel, and hourly/daily trends." },
      { kind: "feat", label: "Admin filters", text: "Filter overview stats by date, device, country, language, and export CSV." },
    ],
  },
  {
    version: "v2.1.2",
    date: "Dec 25, 2026",
    title: "New {t.c} brand mark",
    changes: [
      { kind: "feat", label: "{t.c} logo", text: "Updated the logo, favicons, app icons, OG image, and result card mark." },
      { kind: "feat", label: "Supporter credits", text: "Added early supporters and playtesters to the About page." },
    ],
  },
  {
    version: "v2.1.1",
    date: "Dec 25, 2026",
    title: "Instant 0ms restarts",
    changes: [
      { kind: "fix", label: "Client-side gen", text: "Moved procedural generation to the browser for instant restarts and prefetched GitHub mode." },
    ],
  },
  {
    version: "v2.1.0",
    date: "Dec 25, 2026",
    title: "Live analytics & High Contrast theme",
    changes: [
      { kind: "feat", label: "Privacy-safe analytics", text: "Tracks visitors, views, starts/completions, and referrers without cookies or stored IPs." },
      { kind: "feat", label: "Guest run metrics", text: "Counts anonymous runs in global stats while keeping leaderboards account-only." },
      { kind: "feat", label: "Expanded overview", text: "Added 14-day trend charts, traffic breakdowns, and a live recent runs feed." },
      { kind: "feat", label: "High contrast", text: "Added a High Contrast toggle and High Contrast Dark theme for easier reading." },
    ],
  },
  {
    version: "v2.0.1",
    date: "Dec 25, 2026",
    title: "GitHub cleaner, zen mode & modal fixes",
    changes: [
      { kind: "feat", label: "Cleaner GitHub code", text: "Strips license headers, block comments, and docstrings, respecting @ comments." },
      { kind: "feat", label: "Changelog views", text: "Added the footer changelog modal and standalone /changelog page." },
      { kind: "fix", label: "Flush-left starts", text: "Removed stray leading spaces on line 1 of GitHub snippets." },
      { kind: "fix", label: "Zen Shift+Enter", text: "Shift + Enter now finishes zen mode and opens your results instead of clearing text." },
      { kind: "fix", label: "Modal backdrops", text: "Fixed dark overlays getting clipped instead of filling the viewport." },
    ],
  },
  {
    version: "v2.0.0",
    date: "Dec 25, 2026",
    title: "Public launch on typer.codes",
    changes: [
      { kind: "feat", label: "Brand launch", text: "Shipped the theme-adaptive t=c mark, favicons, PWA icon, and social card." },
      { kind: "feat", label: "Unified user tags", text: "Added solid rank, role, and custom tags across profiles and leaderboards." },
      { kind: "feat", label: "Account essentials", text: "Added password resets via Resend, visibility toggles, shortcuts, and shareable profiles." },
      { kind: "security", label: "Launch security", text: "Added stealth 404 admin routes, D1 rate limits, CSRF checks, and CSP/HSTS headers." },
      { kind: "fix", label: "Reliability fixes", text: "Hardened dev DB migrations and JSON response parsing." },
    ],
  },
  {
    version: "v1.1.0",
    date: "Dec 25, 2026",
    title: "28 languages, profiles & polish",
    changes: [
      { kind: "feat", label: "28 languages", text: "Expanded to 28 languages with procedural snippets across 20 domains." },
      { kind: "feat", label: "Profiles & ranks", text: "Added avatar cropping, typing speed ranks, achievements, and content moderation." },
      { kind: "feat", label: "Core pages", text: "Redesigned leaderboard, settings, About histogram, Esc palette, and support modal." },
      { kind: "fix", label: "Restart tooltip", text: "Fixed Tab + Enter tooltip animation and a minor React hook warning." },
    ],
  },
  {
    version: "v1.0.0",
    date: "Dec 25, 2026",
    title: "Initial release",
    changes: [
      { kind: "feat", label: "Typing engine", text: "Built the coding typing test with smooth caret, GitHub mode, and Syntax DNA drills." },
      { kind: "feat", label: "Multiplayer & themes", text: "Shipped live SSE code races, 13 themes, 16 sound packs, and Cloudflare Workers + D1." },
    ],
  },
];

export const APP_VERSION = CHANGELOG_ENTRIES[0]!.version;
