/**
 * Username, bio, and avatar validation/moderation filter.
 * Normalizes leetspeak, separators, and repeated letters so obvious bypasses are caught.
 */

const RESERVED_HANDLES = new Set([
  "admin",
  "administrator",
  "moderator",
  "mod",
  "staff",
  "owner",
  "creator",
  "founder",
  "klepacek",
  "vojtikk",
  "kecap",
  "system",
  "support",
  "security",
  "help",
  "official",
  "typercodes",
  "typercode",
  "monkeytype",
  "root",
  "null",
  "undefined",
  "anonymous",
  "deleted",
  "api",
  "login",
  "settings",
  "leaderboard",
]);

// Substring match against normalized lowercase/de-leeted text (checked strictly on usernames & bios)
const BLOCKED_SUBSTRINGS = [
  // Racial & ethnic slurs
  "nigger",
  "nigga",
  "n1gger",
  "n1gga",
  "chink",
  "spic",
  "kike",
  "wetback",
  "gook",
  "raghead",
  "towelhead",
  "sandnigger",
  "coon",
  "jigaboo",
  "darkie",
  "beaner",
  "cracker",
  "paki",
  // Homophobic / ableist slurs
  "faggot",
  "fag",
  "dyke",
  "tranny",
  "retard",
  "retarded",
  // Hate / extremist terms
  "hitler",
  "nazi",
  "neonazi",
  "swastika",
  "heilhitler",
  "siegheil",
  "kkk",
  "ku klux",
  "whitepower",
  "whitesuprem",
  "holocaust",
  "genocide",
  "adolf",
  "1488",
  // Explicit / sexual / abusive / self-harm
  "rape",
  "rapist",
  "molest",
  "pedophile",
  "pedo",
  "epstein",
  "childporn",
  "cp_",
  "porn",
  "hentai",
  "blowjob",
  "handjob",
  "cumshot",
  "dildo",
  "vagina",
  "penis",
  "pussy",
  "cocksucker",
  "motherfucker",
  "fuck",
  "shit",
  "bitch",
  "cunt",
  "whore",
  "slut",
  "bastard",
  "asshole",
  "killurself",
  "killyourself",
  "kys",
  "suicide",
  "negro",
];

// Whole-token blocklist (avoids false positives inside legitimate words like "assassin" or "scunthorpe")
const BLOCKED_EXACT_WORDS = new Set([
  "ass",
  "cum",
  "dick",
  "tit",
  "tits",
  "boob",
  "boobs",
  "sex",
  "xxx",
  "nsfw",
  "gore",
  "anal",
  "jizz",
  "fap",
  "wank",
  "twat",
  "prick",
  "arse",
  "kys",
  "nig",
]);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/[1!|]/g, "i")
    .replace(/3/g, "e")
    .replace(/[4@]/g, "a")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b")
    .replace(/9/g, "g");
}

function collapseRepeats(input: string): string {
  return input.replace(/(.)\1{2,}/g, "$1$1");
}

function stripSeparators(input: string): string {
  return input.replace(/[^a-z0-9]/g, "");
}

function hasBlockedContent(raw: string): boolean {
  const norm = normalizeText(raw);
  const compact = collapseRepeats(stripSeparators(norm));
  const superCompact = norm.replace(/[^a-z0-9]/g, "").replace(/(.)\1+/g, "$1");

  for (const term of BLOCKED_SUBSTRINGS) {
    const cleanTerm = term.replace(/[^a-z0-9]/g, "");
    if (!cleanTerm) continue;
    // Short 3-char terms like "fag"/"kkk" match exact tokens or exact compact form to avoid false hits
    if (cleanTerm.length <= 3) {
      if (compact === cleanTerm || superCompact === cleanTerm) return true;
      const wordRe = new RegExp(`(^|[^a-z0-9])${cleanTerm}([^a-z0-9]|$)`, "i");
      if (wordRe.test(norm)) return true;
    } else if (compact.includes(cleanTerm) || norm.includes(term)) {
      return true;
    }
  }

  // Exact word boundary check for short sensitive terms
  const tokens = norm.split(/[^a-z0-9]+/).filter(Boolean);
  for (const tok of tokens) {
    if (BLOCKED_EXACT_WORDS.has(tok) || BLOCKED_EXACT_WORDS.has(collapseRepeats(tok))) {
      return true;
    }
  }

  // Also catch usernames made purely of a blocked exact word + digits (e.g., "cum99", "sex123")
  const alphaOnly = stripSeparators(norm).replace(/[0-9]/g, "");
  if (BLOCKED_EXACT_WORDS.has(alphaOnly)) {
    return true;
  }

  return false;
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length < 3 || email.length > 120) return false;
  for (let i = 0; i < email.length; i++) {
    const code = email.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f || /\s/.test(email[i]!)) {
      return false;
    }
  }
  const at = email.indexOf("@");
  if (at <= 0 || at !== email.lastIndexOf("@")) return false;
  const domain = email.slice(at + 1);
  if (
    domain.length < 3 ||
    !domain.includes(".") ||
    domain.startsWith(".") ||
    domain.endsWith(".") ||
    domain.includes("..")
  ) {
    return false;
  }
  return true;
}

export function validateUsername(
  username: string,
  opts?: { allowReserved?: boolean }
): { ok: true } | { ok: false; error: string } {
  const trimmed = username.trim();
  if (!/^[a-zA-Z0-9_-]{3,20}$/.test(trimmed)) {
    return {
      ok: false,
      error: "Username must be 3-20 characters using letters, numbers, _ or -.",
    };
  }

  const lower = trimmed.toLowerCase();
  if (!opts?.allowReserved && RESERVED_HANDLES.has(lower)) {
    return {
      ok: false,
      error: "That username is reserved. Please pick another one.",
    };
  }

  if (hasBlockedContent(trimmed)) {
    return {
      ok: false,
      error: "That username violates our community guidelines. Please choose a different name.",
    };
  }

  return { ok: true };
}

export function validateBio(bio: string): { ok: true } | { ok: false; error: string } {
  const trimmed = bio.trim();
  if (trimmed.length > 220) {
    return { ok: false, error: "Bio must be 220 characters or fewer." };
  }
  if (trimmed && hasBlockedContent(trimmed)) {
    return {
      ok: false,
      error: "Your bio contains disallowed language. Please revise it.",
    };
  }
  return { ok: true };
}

export function validateAvatarDataUrl(dataUrl: string): boolean {
  if (dataUrl === "") return true;
  if (dataUrl.length > 120_000) return false;
  return /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl);
}

export function validateBannerDataUrl(dataUrl: string): boolean {
  if (dataUrl === "") return true;
  if (dataUrl.length > 320_000) return false;
  return /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl);
}
