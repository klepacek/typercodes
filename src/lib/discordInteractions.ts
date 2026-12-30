const encoder = new TextEncoder();

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Pure Web Crypto Ed25519 signature verifier compatible with Cloudflare Workers and Node 20+.
 */
export async function verifyDiscordSignature({
  publicKeyHex,
  signatureHex,
  timestamp,
  body,
}: {
  publicKeyHex: string;
  signatureHex: string;
  timestamp: string;
  body: string;
}): Promise<boolean> {
  if (!publicKeyHex || !signatureHex || !timestamp) return false;
  const keyBytes = hexToBytes(publicKeyHex.trim());
  const sigBytes = hexToBytes(signatureHex.trim());
  if (!keyBytes || keyBytes.length !== 32 || !sigBytes || sigBytes.length !== 64) {
    return false;
  }

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes as BufferSource,
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    const message = encoder.encode(`${timestamp}${body}`);
    return await crypto.subtle.verify(
      { name: "Ed25519" },
      key,
      sigBytes as BufferSource,
      message as BufferSource
    );
  } catch {
    return false;
  }
}

export interface DiscordCommandOptionDef {
  name: string;
  description: string;
  type: number; // 1 = SUB_COMMAND, 3 = STRING, 4 = INTEGER
  required?: boolean;
  choices?: Array<{ name: string; value: string | number }>;
  options?: DiscordCommandOptionDef[];
}

export interface DiscordSlashCommandDef {
  name: string;
  description: string;
  options?: DiscordCommandOptionDef[];
}

export const DISCORD_SLASH_COMMANDS: DiscordSlashCommandDef[] = [
  {
    name: "profile",
    description: "View a typer.codes player card (defaults to your linked account)",
    options: [
      {
        name: "username",
        description: "typer.codes username to inspect",
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: "leaderboard",
    description: "Show the top typer.codes typists",
    options: [
      {
        name: "board",
        description: "Which board to display",
        type: 3,
        required: false,
        choices: [
          { name: "All-time", value: "all-time" },
          { name: "Time 30", value: "time-30" },
          { name: "Daily", value: "daily" },
          { name: "Weekly XP", value: "weekly-xp" },
        ],
      },
      {
        name: "language",
        description: "Optional language ID filter (e.g. typescript, python, rust)",
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: "daily",
    description: "Check today's Daily Coding Challenge & top 5 runs",
  },
  {
    name: "race",
    description: "Create a live 1v1 code race room and get an instant join link",
    options: [
      {
        name: "language",
        description: "Preferred language (default: typescript)",
        type: 3,
        required: false,
      },
      {
        name: "lines",
        description: "Snippet length in lines (default: 10)",
        type: 4,
        required: false,
        choices: [
          { name: "6 lines (sprint)", value: 6 },
          { name: "10 lines (standard)", value: 10 },
          { name: "14 lines (medium)", value: 14 },
          { name: "20 lines (marathon)", value: 20 },
        ],
      },
    ],
  },
  {
    name: "stats",
    description: "Show live typer.codes platform stats",
  },
  {
    name: "link",
    description: "How to link Discord for auto-synced WPM, OG, Champion & Partner roles",
  },
  {
    name: "giveaway",
    description: "Host, list, end, or reroll typer.codes community giveaways",
    options: [
      {
        name: "create",
        description: "Start a new giveaway (admins and Creator only)",
        type: 1,
        options: [
          {
            name: "prize",
            description: "What winners receive (e.g. custom theme or 3rd party item)",
            type: 3,
            required: true,
          },
          {
            name: "duration_minutes",
            description: "How long the giveaway runs in minutes (1 to 43200)",
            type: 4,
            required: true,
          },
          {
            name: "winners",
            description: "Number of winners (default 1, max 20)",
            type: 4,
            required: false,
          },
          {
            name: "category",
            description: "Prize category",
            type: 3,
            required: false,
            choices: [
              { name: "Custom Theme", value: "custom_theme" },
              { name: "3rd Party Item", value: "third_party" },
              { name: "Special Role", value: "special_role" },
            ],
          },
          {
            name: "note",
            description: "Optional extra details or rules",
            type: 3,
            required: false,
          },
        ],
      },
      {
        name: "end",
        description: "End an active giveaway and draw winners (admins and Creator only)",
        type: 1,
        options: [
          {
            name: "id",
            description: "Giveaway ID shown on the giveaway embed",
            type: 3,
            required: true,
          },
        ],
      },
      {
        name: "reroll",
        description: "Pick fresh random winner(s) for a giveaway (admins and Creator only)",
        type: 1,
        options: [
          {
            name: "id",
            description: "Giveaway ID shown on the giveaway embed",
            type: 3,
            required: true,
          },
        ],
      },
      {
        name: "list",
        description: "List active and recent giveaways",
        type: 1,
      },
    ],
  },
  {
    name: "compare",
    description: "Compare two typer.codes players head-to-head",
    options: [
      {
        name: "user1",
        description: "First typer.codes username",
        type: 3,
        required: true,
      },
      {
        name: "user2",
        description: "Second typer.codes username",
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: "ranks",
    description: "View all typer.codes typing ranks from Novice to Omniscient",
  },
  {
    name: "recent",
    description: "Show a player's 5 most recent verified runs",
    options: [
      {
        name: "username",
        description: "typer.codes username (defaults to your linked account)",
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: "challenge",
    description: "Generate a quick typing challenge link to play or share",
    options: [
      {
        name: "language",
        description: "Language ID (default: typescript)",
        type: 3,
        required: false,
      },
      {
        name: "mode",
        description: "Challenge mode (default: Time 30)",
        type: 3,
        required: false,
        choices: [
          { name: "Time 30", value: "time-30" },
          { name: "Time 60", value: "time-60" },
          { name: "Lines 10", value: "lines-10" },
          { name: "Daily", value: "daily" },
        ],
      },
    ],
  },
];
