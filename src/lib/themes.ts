import type { ActiveSeasonId, CustomThemeColors, SeasonalSettings, SeasonId } from "./types";
import { DEFAULT_CUSTOM_THEME } from "./types";
import { resolveEffectiveSeason } from "./seasons";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

export function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

export interface PartnerThemeMeta {
  slug: string;
  creatorLabel: string;
  creatorUrl: string;
  description: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  isLight?: boolean;
  season?: ActiveSeasonId;
  partner?: PartnerThemeMeta;
  bg: string;
  bgAlt: string;
  main: string;
  caret: string;
  sub: string;
  subAlt: string;
  text: string;
  error: string;
  errorExtra: string;
  // Subtle semantic syntax colors
  synKw: string;
  synType: string;
  synFn: string;
  synStr: string;
  synNum: string;
  synCmt: string;
  synOp: string;
}

export const CORE_THEMES: ThemeDefinition[] = [
  {
    id: "typer-dark",
    name: "typer dark",
    bg: "#2b2c2f",
    bgAlt: "#232427",
    main: "#e87a48",
    caret: "#e87a48",
    sub: "#676970",
    subAlt: "#383a3f",
    text: "#e2dfd7",
    error: "#e05a5a",
    errorExtra: "#7e2a33",
    synKw: "#e87a48",
    synType: "#78a9d6",
    synFn: "#e2dfd7",
    synStr: "#9ab87c",
    synNum: "#e0b060",
    synCmt: "#b5b2a8",
    synOp: "#c4c1b8",
  },
  {
    id: "high-contrast-dark",
    name: "high contrast dark",
    bg: "#111214",
    bgAlt: "#1a1c20",
    main: "#f5c518",
    caret: "#f5c518",
    sub: "#9ea3ae",
    subAlt: "#2e323a",
    text: "#ffffff",
    error: "#ff5c6c",
    errorExtra: "#6e1f29",
    synKw: "#ffd54f",
    synType: "#7dd3fc",
    synFn: "#ffffff",
    synStr: "#86efac",
    synNum: "#fdba74",
    synCmt: "#cbd5e1",
    synOp: "#e2e8f0",
  },
  {
    id: "carbon-dark",
    name: "carbon dark",
    bg: "#111215",
    bgAlt: "#191b20",
    main: "#e5b920",
    caret: "#e5b920",
    sub: "#5e6573",
    subAlt: "#262a33",
    text: "#e6e8ed",
    error: "#e05260",
    errorExtra: "#5c1f27",
    synKw: "#e5b920",
    synType: "#7ec8e3",
    synFn: "#eef0f4",
    synStr: "#98c379",
    synNum: "#e59960",
    synCmt: "#aeb4c0",
    synOp: "#a6aebc",
  },
  {
    id: "tokyo-night",
    name: "tokyo night",
    bg: "#1a1b26",
    bgAlt: "#16161e",
    main: "#7aa2f7",
    caret: "#7aa2f7",
    sub: "#565f89",
    subAlt: "#292e42",
    text: "#c0caf5",
    error: "#f7768e",
    errorExtra: "#914c54",
    synKw: "#bb9af7",
    synType: "#2ac3de",
    synFn: "#7aa2f7",
    synStr: "#9ece6a",
    synNum: "#ff9e64",
    synCmt: "#9aa5ce",
    synOp: "#89ddff",
  },
  {
    id: "gruvbox-dark",
    name: "gruvbox dark",
    bg: "#282828",
    bgAlt: "#212121",
    main: "#d79921",
    caret: "#d79921",
    sub: "#7c6f64",
    subAlt: "#3c3836",
    text: "#ebdbb2",
    error: "#fb4934",
    errorExtra: "#9d0006",
    synKw: "#fb4934",
    synType: "#fabd2f",
    synFn: "#b8bb26",
    synStr: "#b8bb26",
    synNum: "#d3869b",
    synCmt: "#c4b69c",
    synOp: "#fe8019",
  },
  {
    id: "catppuccin-mocha",
    name: "catppuccin mocha",
    bg: "#1e1e2e",
    bgAlt: "#181825",
    main: "#cba6f7",
    caret: "#f5e0dc",
    sub: "#6c7086",
    subAlt: "#313244",
    text: "#cdd6f4",
    error: "#f38ba8",
    errorExtra: "#a64d68",
    synKw: "#cba6f7",
    synType: "#f9e2af",
    synFn: "#89b4fa",
    synStr: "#a6e3a1",
    synNum: "#fab387",
    synCmt: "#a6adc8",
    synOp: "#94e2d5",
  },
  {
    id: "nord",
    name: "nord",
    bg: "#2e3440",
    bgAlt: "#272c36",
    main: "#88c0d0",
    caret: "#88c0d0",
    sub: "#616e88",
    subAlt: "#3b4252",
    text: "#d8dee9",
    error: "#bf616a",
    errorExtra: "#7c3f45",
    synKw: "#81a1c1",
    synType: "#8fbcbb",
    synFn: "#88c0d0",
    synStr: "#a3be8c",
    synNum: "#b48ead",
    synCmt: "#a8b4c9",
    synOp: "#d08770",
  },
  {
    id: "dracula",
    name: "dracula",
    bg: "#282a36",
    bgAlt: "#21222c",
    main: "#bd93f9",
    caret: "#f8f8f2",
    sub: "#6272a4",
    subAlt: "#343746",
    text: "#f8f8f2",
    error: "#ff5555",
    errorExtra: "#9c3030",
    synKw: "#ff79c6",
    synType: "#8be9fd",
    synFn: "#50fa7b",
    synStr: "#f1fa8c",
    synNum: "#bd93f9",
    synCmt: "#b4bcd8",
    synOp: "#ffb86c",
  },
  {
    id: "monokai-pro",
    name: "monokai pro",
    bg: "#2d2a2e",
    bgAlt: "#221f22",
    main: "#ffd866",
    caret: "#ffd866",
    sub: "#727072",
    subAlt: "#403e41",
    text: "#fcfcfa",
    error: "#ff6188",
    errorExtra: "#9e3a53",
    synKw: "#ff6188",
    synType: "#78dce8",
    synFn: "#a9dc76",
    synStr: "#ffd866",
    synNum: "#ab9df2",
    synCmt: "#b5b2b8",
    synOp: "#fc9867",
  },
  {
    id: "github-dark",
    name: "github dark",
    bg: "#0d1117",
    bgAlt: "#161b22",
    main: "#58a6ff",
    caret: "#58a6ff",
    sub: "#6e7681",
    subAlt: "#21262d",
    text: "#c9d1d9",
    error: "#f85149",
    errorExtra: "#8e2d29",
    synKw: "#ff7b72",
    synType: "#ffa657",
    synFn: "#d2a8ff",
    synStr: "#a5d6ff",
    synNum: "#79c0ff",
    synCmt: "#9ea7b3",
    synOp: "#c9d1d9",
  },
  {
    id: "rose-pine",
    name: "rose pine",
    bg: "#191724",
    bgAlt: "#1f1d2e",
    main: "#ebbcba",
    caret: "#ebbcba",
    sub: "#6e6a86",
    subAlt: "#26233a",
    text: "#e0def4",
    error: "#eb6f92",
    errorExtra: "#8a3e54",
    synKw: "#31748f",
    synType: "#9ccfd8",
    synFn: "#ebbcba",
    synStr: "#f6c177",
    synNum: "#c4a7e7",
    synCmt: "#b3aec9",
    synOp: "#908caa",
  },
  {
    id: "solarized-dark",
    name: "solarized dark",
    bg: "#002b36",
    bgAlt: "#073642",
    main: "#b58900",
    caret: "#b58900",
    sub: "#586e75",
    subAlt: "#0e4352",
    text: "#eee8d5",
    error: "#dc322f",
    errorExtra: "#7c1d1b",
    synKw: "#859900",
    synType: "#b58900",
    synFn: "#268bd2",
    synStr: "#2aa198",
    synNum: "#d33682",
    synCmt: "#a5b8ba",
    synOp: "#93a1a1",
  },
  {
    id: "vesper",
    name: "vesper",
    bg: "#101010",
    bgAlt: "#181818",
    main: "#ffc799",
    caret: "#ffc799",
    sub: "#5c5c5c",
    subAlt: "#232323",
    text: "#eaeaea",
    error: "#ff8080",
    errorExtra: "#8c3c3c",
    synKw: "#ffc799",
    synType: "#99ffe4",
    synFn: "#eaeaea",
    synStr: "#99ffe4",
    synNum: "#ffc799",
    synCmt: "#a8a8a8",
    synOp: "#a0a0a0",
  },
  {
    id: "paper-light",
    name: "paper light",
    isLight: true,
    bg: "#f2f0ec",
    bgAlt: "#e6e2da",
    main: "#b87a00",
    caret: "#b87a00",
    sub: "#8a857b",
    subAlt: "#d8d3c8",
    text: "#2c2b29",
    error: "#c23b42",
    errorExtra: "#e5a6aa",
    synKw: "#9e4b16",
    synType: "#1d6c78",
    synFn: "#2f5d8a",
    synStr: "#487539",
    synNum: "#874f82",
    synCmt: "#4a4843",
    synOp: "#595650",
  },
  {
    id: "one-dark",
    name: "one dark",
    bg: "#282c34",
    bgAlt: "#21252b",
    main: "#61afef",
    caret: "#61afef",
    sub: "#5c6370",
    subAlt: "#3b4048",
    text: "#abb2bf",
    error: "#e06c75",
    errorExtra: "#823840",
    synKw: "#c678dd",
    synType: "#e5c07b",
    synFn: "#61afef",
    synStr: "#98c379",
    synNum: "#d19a66",
    synCmt: "#7f848e",
    synOp: "#56b6c2",
  },
  {
    id: "kanagawa",
    name: "kanagawa",
    bg: "#1f1f28",
    bgAlt: "#16161d",
    main: "#e6c384",
    caret: "#e6c384",
    sub: "#727169",
    subAlt: "#2a2a37",
    text: "#dcd7ba",
    error: "#e82424",
    errorExtra: "#7a1f24",
    synKw: "#957fb8",
    synType: "#7aa89f",
    synFn: "#7e9cd8",
    synStr: "#98bb6c",
    synNum: "#d27e99",
    synCmt: "#ada5c2",
    synOp: "#c0a36e",
  },
  {
    id: "ayu-dark",
    name: "ayu dark",
    bg: "#0b0e14",
    bgAlt: "#11151c",
    main: "#e6b450",
    caret: "#e6b450",
    sub: "#565b66",
    subAlt: "#1c222d",
    text: "#bfbdb6",
    error: "#d95757",
    errorExtra: "#6e2729",
    synKw: "#ff8f40",
    synType: "#59c2ff",
    synFn: "#ffb454",
    synStr: "#aad94c",
    synNum: "#d2a6ff",
    synCmt: "#7c838f",
    synOp: "#f29668",
  },
  {
    id: "everforest",
    name: "everforest",
    bg: "#2d353b",
    bgAlt: "#232a2e",
    main: "#a7c080",
    caret: "#a7c080",
    sub: "#7a8478",
    subAlt: "#3d484d",
    text: "#d3c6aa",
    error: "#e67e80",
    errorExtra: "#7f3f41",
    synKw: "#e67e80",
    synType: "#dbbc7f",
    synFn: "#a7c080",
    synStr: "#83c092",
    synNum: "#d699b6",
    synCmt: "#a7b8a8",
    synOp: "#e69875",
  },
  {
    id: "matrix",
    name: "matrix",
    bg: "#000000",
    bgAlt: "#071108",
    main: "#15ff00",
    caret: "#15ff00",
    sub: "#006500",
    subAlt: "#0c220c",
    text: "#d1ffcd",
    error: "#ff3b5c",
    errorExtra: "#6b1524",
    synKw: "#15ff00",
    synType: "#4cff80",
    synFn: "#9effb5",
    synStr: "#58d675",
    synNum: "#a3ff7a",
    synCmt: "#3c8c4a",
    synOp: "#28d451",
  },
  {
    id: "stealth",
    name: "stealth",
    bg: "#010203",
    bgAlt: "#0a0c0f",
    main: "#383e42",
    caret: "#5c676e",
    sub: "#2c3135",
    subAlt: "#171a1f",
    text: "#5e676e",
    error: "#992f2f",
    errorExtra: "#4f1919",
    synKw: "#8b949e",
    synType: "#7a838c",
    synFn: "#9aa2ab",
    synStr: "#6c757d",
    synNum: "#7a8289",
    synCmt: "#565f68",
    synOp: "#687078",
  },
  {
    id: "nord-light",
    name: "nord light",
    isLight: true,
    bg: "#eceff4",
    bgAlt: "#e5e9f0",
    main: "#5e81ac",
    caret: "#5e81ac",
    sub: "#8f9bb0",
    subAlt: "#d8dee9",
    text: "#2e3440",
    error: "#bf616a",
    errorExtra: "#e6b8bc",
    synKw: "#5e81ac",
    synType: "#81a1c1",
    synFn: "#4c6d94",
    synStr: "#6c8f5e",
    synNum: "#94618e",
    synCmt: "#525f75",
    synOp: "#4c566a",
  },
  {
    id: "catppuccin-latte",
    name: "catppuccin latte",
    isLight: true,
    bg: "#eff1f5",
    bgAlt: "#e6e9ef",
    main: "#8839ef",
    caret: "#8839ef",
    sub: "#9ca0b0",
    subAlt: "#ccd0da",
    text: "#4c4f69",
    error: "#d20f39",
    errorExtra: "#f0b4c0",
    synKw: "#8839ef",
    synType: "#df8e1d",
    synFn: "#1e66f5",
    synStr: "#40a02b",
    synNum: "#fe640b",
    synCmt: "#6c6f85",
    synOp: "#179299",
  },
];

export const SEASONAL_THEMES: ThemeDefinition[] = [
  // Christmas (3)
  {
    id: "christmas-pine",
    name: "pine & gold",
    season: "christmas",
    bg: "#14201a",
    bgAlt: "#0f1914",
    main: "#e6b85c",
    caret: "#e6b85c",
    sub: "#577063",
    subAlt: "#22342b",
    text: "#e9efe9",
    error: "#e05d5d",
    errorExtra: "#632222",
    synKw: "#e05d5d",
    synType: "#e6b85c",
    synFn: "#7bc494",
    synStr: "#c6e0b8",
    synNum: "#f0a967",
    synCmt: "#8ca497",
    synOp: "#b6cbbd",
  },
  {
    id: "christmas-frost",
    name: "frostbite",
    season: "christmas",
    bg: "#151d28",
    bgAlt: "#101720",
    main: "#93d5f7",
    caret: "#93d5f7",
    sub: "#5b718a",
    subAlt: "#233042",
    text: "#edf4fa",
    error: "#f26b7a",
    errorExtra: "#69232c",
    synKw: "#93d5f7",
    synType: "#c3e4f9",
    synFn: "#e2f1fc",
    synStr: "#98d8b8",
    synNum: "#f5c47a",
    synCmt: "#92a6bd",
    synOp: "#b8d0e6",
  },
  {
    id: "christmas-cocoa",
    name: "fireside cocoa",
    season: "christmas",
    bg: "#231a18",
    bgAlt: "#1b1412",
    main: "#d95b52",
    caret: "#f0b96e",
    sub: "#745e58",
    subAlt: "#362825",
    text: "#f3e8e0",
    error: "#ff6b6b",
    errorExtra: "#732323",
    synKw: "#d95b52",
    synType: "#f0b96e",
    synFn: "#8fbf8f",
    synStr: "#e8c499",
    synNum: "#f29b6b",
    synCmt: "#ab928a",
    synOp: "#d1b8ac",
  },

  // New Year's (3)
  {
    id: "newyear-midnight",
    name: "midnight champagne",
    season: "new-year",
    bg: "#12131c",
    bgAlt: "#0c0d14",
    main: "#f2cf7e",
    caret: "#f2cf7e",
    sub: "#5b5e73",
    subAlt: "#222436",
    text: "#f4efe4",
    error: "#f06878",
    errorExtra: "#6a202a",
    synKw: "#f2cf7e",
    synType: "#d8c4ff",
    synFn: "#fff3cc",
    synStr: "#9be0c8",
    synNum: "#f5b076",
    synCmt: "#8e92a8",
    synOp: "#c9c4b8",
  },
  {
    id: "newyear-firework",
    name: "firework neon",
    season: "new-year",
    bg: "#10111a",
    bgAlt: "#0a0b12",
    main: "#e879f9",
    caret: "#67e8f9",
    sub: "#565a75",
    subAlt: "#212338",
    text: "#f2f4ff",
    error: "#fb7185",
    errorExtra: "#6e1d2b",
    synKw: "#e879f9",
    synType: "#67e8f9",
    synFn: "#fde047",
    synStr: "#86efac",
    synNum: "#fdba74",
    synCmt: "#8e94b5",
    synOp: "#c4b5fd",
  },
  {
    id: "newyear-aurora",
    name: "winter aurora",
    season: "new-year",
    bg: "#0e1a21",
    bgAlt: "#091318",
    main: "#5eead4",
    caret: "#5eead4",
    sub: "#4e6d78",
    subAlt: "#1b2e38",
    text: "#e3f5f2",
    error: "#fb7185",
    errorExtra: "#66202c",
    synKw: "#5eead4",
    synType: "#a78bfa",
    synFn: "#7dd3fc",
    synStr: "#bef264",
    synNum: "#fcd34d",
    synCmt: "#80a3af",
    synOp: "#99f6e4",
  },

  // Halloween (3)
  {
    id: "halloween-pumpkin",
    name: "jack-o'-lantern",
    season: "halloween",
    bg: "#1b161a",
    bgAlt: "#141013",
    main: "#ff8c24",
    caret: "#ff8c24",
    sub: "#6e5c68",
    subAlt: "#2f262c",
    text: "#f4e8d8",
    error: "#ff4d6d",
    errorExtra: "#6b1929",
    synKw: "#ff8c24",
    synType: "#c084fc",
    synFn: "#facc15",
    synStr: "#a3e635",
    synNum: "#fb923c",
    synCmt: "#9e8896",
    synOp: "#e2c9b0",
  },
  {
    id: "halloween-witch",
    name: "witching hour",
    season: "halloween",
    bg: "#181326",
    bgAlt: "#120e1d",
    main: "#b78bfa",
    caret: "#86efac",
    sub: "#625680",
    subAlt: "#292140",
    text: "#eee9fa",
    error: "#ff5c7c",
    errorExtra: "#6b1d2c",
    synKw: "#b78bfa",
    synType: "#86efac",
    synFn: "#f9a8d4",
    synStr: "#fde68a",
    synNum: "#fb923c",
    synCmt: "#9688b5",
    synOp: "#c4b5fd",
  },
  {
    id: "halloween-vampire",
    name: "crimson crypt",
    season: "halloween",
    bg: "#171113",
    bgAlt: "#100c0d",
    main: "#e13f52",
    caret: "#e13f52",
    sub: "#695156",
    subAlt: "#2b1f22",
    text: "#f2e6e8",
    error: "#ff6b6b",
    errorExtra: "#6b1d1d",
    synKw: "#e13f52",
    synType: "#d4a5a5",
    synFn: "#f5c2a8",
    synStr: "#b9c49d",
    synNum: "#f08a6c",
    synCmt: "#9c8086",
    synOp: "#cfb4b8",
  },

  // Summer (3)
  {
    id: "summer-sunset",
    name: "palm sunset",
    season: "summer",
    bg: "#231926",
    bgAlt: "#1a121d",
    main: "#ff9e5e",
    caret: "#ffd166",
    sub: "#745c7a",
    subAlt: "#36273b",
    text: "#fceee4",
    error: "#ff5d73",
    errorExtra: "#6e1c29",
    synKw: "#ff7e6b",
    synType: "#ffd166",
    synFn: "#5eead4",
    synStr: "#fde68a",
    synNum: "#f472b6",
    synCmt: "#a98eb0",
    synOp: "#f2c6a0",
  },
  {
    id: "summer-lagoon",
    name: "tropical lagoon",
    season: "summer",
    bg: "#102126",
    bgAlt: "#0b181c",
    main: "#2dd4bf",
    caret: "#fde047",
    sub: "#4e757e",
    subAlt: "#1c363e",
    text: "#e6f7f6",
    error: "#ff6b6b",
    errorExtra: "#6b2323",
    synKw: "#2dd4bf",
    synType: "#fde047",
    synFn: "#7dd3fc",
    synStr: "#bef264",
    synNum: "#fdba74",
    synCmt: "#7fa6b0",
    synOp: "#99f6e4",
  },
  {
    id: "summer-citrus",
    name: "citrus light",
    isLight: true,
    season: "summer",
    bg: "#fff9ec",
    bgAlt: "#f6ecd4",
    main: "#d96b00",
    caret: "#d96b00",
    sub: "#9e9278",
    subAlt: "#e6d8b8",
    text: "#3a3122",
    error: "#cf3442",
    errorExtra: "#f5c2c6",
    synKw: "#d96b00",
    synType: "#0f8a7d",
    synFn: "#2563eb",
    synStr: "#4d7c0f",
    synNum: "#c2410c",
    synCmt: "#635842",
    synOp: "#5c4d35",
  },

  // Spring (2)
  {
    id: "spring-sakura",
    name: "sakura dusk",
    season: "spring",
    bg: "#211b24",
    bgAlt: "#19141c",
    main: "#f4a7b9",
    caret: "#f4a7b9",
    sub: "#6e5d75",
    subAlt: "#332938",
    text: "#f7eef2",
    error: "#f25f70",
    errorExtra: "#6b202b",
    synKw: "#f4a7b9",
    synType: "#b6e2d3",
    synFn: "#fde2b8",
    synStr: "#c5e1a5",
    synNum: "#f7b29c",
    synCmt: "#a290a8",
    synOp: "#e3cad5",
  },
  {
    id: "spring-meadow",
    name: "matcha blossom",
    isLight: true,
    season: "spring",
    bg: "#f4f7f0",
    bgAlt: "#e7eee0",
    main: "#4c7c45",
    caret: "#c95b7a",
    sub: "#8a9984",
    subAlt: "#d2deca",
    text: "#2c3829",
    error: "#c4455d",
    errorExtra: "#ecc0c9",
    synKw: "#4c7c45",
    synType: "#c95b7a",
    synFn: "#3d6b8e",
    synStr: "#5f7f38",
    synNum: "#b5693c",
    synCmt: "#53634e",
    synOp: "#475743",
  },

  // Valentine's (2)
  {
    id: "valentines-velvet",
    name: "velvet rose",
    season: "valentines",
    bg: "#22141c",
    bgAlt: "#190e14",
    main: "#fb7185",
    caret: "#fda4af",
    sub: "#745463",
    subAlt: "#36212c",
    text: "#fcecf0",
    error: "#ff4d6d",
    errorExtra: "#6e1828",
    synKw: "#fb7185",
    synType: "#f9a8d4",
    synFn: "#fde68a",
    synStr: "#fecdd3",
    synNum: "#fda4af",
    synCmt: "#ab8798",
    synOp: "#e6b8c6",
  },
  {
    id: "valentines-blush",
    name: "rose quartz",
    isLight: true,
    season: "valentines",
    bg: "#fdf2f5",
    bgAlt: "#f7e4ea",
    main: "#be3455",
    caret: "#be3455",
    sub: "#a1808c",
    subAlt: "#e8ccd5",
    text: "#3f2630",
    error: "#b91c1c",
    errorExtra: "#f3c1c6",
    synKw: "#be3455",
    synType: "#9333ea",
    synFn: "#b45309",
    synStr: "#0f766e",
    synNum: "#c2410c",
    synCmt: "#805e6a",
    synOp: "#633c4b",
  },
];

export const THEMES: ThemeDefinition[] = [...CORE_THEMES, ...SEASONAL_THEMES];

export const THEME_MAP: Record<string, ThemeDefinition> = Object.fromEntries(
  THEMES.map((t) => [t.id, t])
);

export function getSeasonalThemesFor(season: SeasonId): ThemeDefinition[] {
  if (season === "none") return [];
  return SEASONAL_THEMES.filter((t) => t.season === season);
}

export function findThemeById(
  themeId: string,
  partnerThemes?: ThemeDefinition[]
): ThemeDefinition | undefined {
  const builtIn = THEME_MAP[themeId];
  if (builtIn) return builtIn;
  if (partnerThemes && partnerThemes.length > 0) {
    return partnerThemes.find((t) => t.id === themeId);
  }
  return undefined;
}

export function getVisibleThemes(
  seasonal?: SeasonalSettings | null,
  partnerThemes?: ThemeDefinition[]
): ThemeDefinition[] {
  const activeSeason = resolveEffectiveSeason(seasonal);
  const seasonalList =
    seasonal && activeSeason !== "none" && seasonal.limitedThemes
      ? getSeasonalThemesFor(activeSeason)
      : [];
  const partners = partnerThemes && partnerThemes.length > 0 ? partnerThemes : [];
  return [...CORE_THEMES, ...seasonalList, ...partners];
}

export function isThemeAccessible(
  themeId: string,
  seasonal?: SeasonalSettings | null,
  partnerThemes?: ThemeDefinition[]
): boolean {
  const theme = findThemeById(themeId, partnerThemes);
  if (!theme) return false;
  if (theme.partner) return true;
  if (!theme.season) return true;
  const activeSeason = resolveEffectiveSeason(seasonal);
  return Boolean(seasonal && activeSeason === theme.season && seasonal.limitedThemes);
}

export function resolveAccessibleThemeId(
  themeId: string,
  seasonal?: SeasonalSettings | null,
  fallback = "typer-dark",
  partnerThemes?: ThemeDefinition[]
): string {
  if (isThemeAccessible(themeId, seasonal, partnerThemes)) return themeId;
  if (isThemeAccessible(fallback, seasonal, partnerThemes)) return fallback;
  return "typer-dark";
}

export function applyThemeToDom(
  themeId: string,
  partnerThemes?: ThemeDefinition[]
): ThemeDefinition {
  const theme = findThemeById(themeId, partnerThemes) ?? THEMES[0]!;
  if (typeof document === "undefined") return theme;
  const root = document.documentElement;
  root.style.setProperty("--bg", theme.bg);
  root.style.setProperty("--bg-alt", theme.bgAlt);
  root.style.setProperty("--main", theme.main);
  root.style.setProperty("--caret", theme.caret);
  root.style.setProperty("--sub", theme.sub);
  root.style.setProperty("--sub-alt", theme.subAlt);
  root.style.setProperty("--text", theme.text);
  root.style.setProperty("--error", theme.error);
  root.style.setProperty("--error-extra", theme.errorExtra);
  root.style.setProperty("--syn-kw", theme.synKw);
  root.style.setProperty("--syn-type", theme.synType);
  root.style.setProperty("--syn-fn", theme.synFn);
  root.style.setProperty("--syn-str", theme.synStr);
  root.style.setProperty("--syn-num", theme.synNum);
  root.style.setProperty("--syn-cmt", theme.synCmt);
  root.style.setProperty("--syn-op", theme.synOp);
  root.dataset.theme = theme.id;
  root.dataset.scheme = theme.isLight ? "light" : "dark";
  return theme;
}

export function applyCustomThemeToDom(colors: Partial<CustomThemeColors> | undefined): void {
  if (typeof document === "undefined") return;
  const c: CustomThemeColors = {
    bg: sanitizeHexColor(colors?.bg, DEFAULT_CUSTOM_THEME.bg),
    bgAlt: sanitizeHexColor(colors?.bgAlt, DEFAULT_CUSTOM_THEME.bgAlt),
    main: sanitizeHexColor(colors?.main, DEFAULT_CUSTOM_THEME.main),
    caret: sanitizeHexColor(colors?.caret, DEFAULT_CUSTOM_THEME.caret),
    sub: sanitizeHexColor(colors?.sub, DEFAULT_CUSTOM_THEME.sub),
    subAlt: sanitizeHexColor(colors?.subAlt, DEFAULT_CUSTOM_THEME.subAlt),
    text: sanitizeHexColor(colors?.text, DEFAULT_CUSTOM_THEME.text),
    error: sanitizeHexColor(colors?.error, DEFAULT_CUSTOM_THEME.error),
  };
  const root = document.documentElement;
  root.style.setProperty("--bg", c.bg);
  root.style.setProperty("--bg-alt", c.bgAlt);
  root.style.setProperty("--main", c.main);
  root.style.setProperty("--caret", c.caret);
  root.style.setProperty("--sub", c.sub);
  root.style.setProperty("--sub-alt", c.subAlt);
  root.style.setProperty("--text", c.text);
  root.style.setProperty("--error", c.error);
  root.style.setProperty("--error-extra", c.error);
  root.style.setProperty("--syn-kw", c.main);
  root.style.setProperty("--syn-type", c.text);
  root.style.setProperty("--syn-fn", c.main);
  root.style.setProperty("--syn-str", c.text);
  root.style.setProperty("--syn-num", c.main);
  root.style.setProperty("--syn-cmt", `color-mix(in srgb, ${c.text} 72%, ${c.sub})`);
  root.style.setProperty("--syn-op", `color-mix(in srgb, ${c.text} 82%, ${c.sub})`);
  root.dataset.theme = "custom";
  root.dataset.scheme = isLightHex(c.bg) ? "light" : "dark";
}

export function applyThemeObjectToDom(theme: ThemeDefinition): ThemeDefinition {
  if (typeof document === "undefined") return theme;
  const root = document.documentElement;
  root.style.setProperty("--bg", theme.bg);
  root.style.setProperty("--bg-alt", theme.bgAlt);
  root.style.setProperty("--main", theme.main);
  root.style.setProperty("--caret", theme.caret);
  root.style.setProperty("--sub", theme.sub);
  root.style.setProperty("--sub-alt", theme.subAlt);
  root.style.setProperty("--text", theme.text);
  root.style.setProperty("--error", theme.error);
  root.style.setProperty("--error-extra", theme.errorExtra);
  root.style.setProperty("--syn-kw", theme.synKw);
  root.style.setProperty("--syn-type", theme.synType);
  root.style.setProperty("--syn-fn", theme.synFn);
  root.style.setProperty("--syn-str", theme.synStr);
  root.style.setProperty("--syn-num", theme.synNum);
  root.style.setProperty("--syn-cmt", theme.synCmt);
  root.style.setProperty("--syn-op", theme.synOp);
  root.dataset.theme = theme.id;
  root.dataset.scheme = theme.isLight ? "light" : "dark";
  return theme;
}

export function applyUserThemeToDom(
  themeId: string,
  themeMode?: "preset" | "custom",
  customTheme?: Partial<CustomThemeColors>,
  partnerThemes?: ThemeDefinition[]
): void {
  if (themeMode === "custom" && customTheme) {
    applyCustomThemeToDom(customTheme);
    return;
  }
  applyThemeToDom(themeId, partnerThemes);
}

export function getThemeCssVars(
  themeId: string,
  partnerThemes?: ThemeDefinition[]
): Record<string, string> {
  const theme = findThemeById(themeId, partnerThemes) ?? THEMES[0]!;
  return {
    "--bg": theme.bg,
    "--bg-alt": theme.bgAlt,
    "--main": theme.main,
    "--caret": theme.caret,
    "--sub": theme.sub,
    "--sub-alt": theme.subAlt,
    "--text": theme.text,
    "--error": theme.error,
    "--error-extra": theme.errorExtra,
    "--syn-kw": theme.synKw,
    "--syn-type": theme.synType,
    "--syn-fn": theme.synFn,
    "--syn-str": theme.synStr,
    "--syn-num": theme.synNum,
    "--syn-cmt": theme.synCmt,
    "--syn-op": theme.synOp,
  };
}
