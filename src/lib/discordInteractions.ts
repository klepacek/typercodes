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
  type: number; // 3 = STRING, 4 = INTEGER
  required?: boolean;
  choices?: Array<{ name: string; value: string | number }>;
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
];
