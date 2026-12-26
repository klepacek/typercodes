/**
 * Compact delta-encoded run recording codec with strict D1 storage bounds.
 *
 * Each event is `[dtMs, action]`:
 *  - `dtMs`: integer milliseconds since previous recorded event (clamped 0..15000)
 *  - `action`: string (1..24 chars inserted, e.g. "a", "\n  ") OR negative int (-64..-1 chars deleted)
 */
export type RecordingEvent = [number, string | number];

export const MAX_RECORDING_EVENTS = 1500;
export const MAX_RECORDING_CODE_CHARS = 4000;
export const MAX_RECORDING_BYTES = 24_000;
export const MAX_STORED_RECORDINGS = 500;
export const RECORDING_RETENTION_DAYS = 30;

export interface SanitizedRecording {
  targetCode: string;
  eventsJson: string;
  keystrokeCount: number;
  byteSize: number;
}

export function sanitizeRecordingInput(raw: unknown): SanitizedRecording | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { targetCode?: unknown; events?: unknown };
  if (typeof obj.targetCode !== "string" || !Array.isArray(obj.events)) return null;

  const targetCode = obj.targetCode.slice(0, MAX_RECORDING_CODE_CHARS);
  if (!targetCode) return null;

  const events: RecordingEvent[] = [];
  const limit = Math.min(obj.events.length, MAX_RECORDING_EVENTS);
  for (let i = 0; i < limit; i++) {
    const entry = obj.events[i];
    if (!Array.isArray(entry) || entry.length !== 2) continue;
    const rawDt = Number(entry[0]);
    if (!Number.isFinite(rawDt)) continue;
    const dt = Math.min(15000, Math.max(0, Math.round(rawDt)));

    const action = entry[1];
    if (typeof action === "string") {
      if (action.length < 1 || action.length > 24) continue;
      events.push([dt, action]);
    } else if (typeof action === "number" && Number.isFinite(action)) {
      const del = Math.round(action);
      if (del >= 0 || del < -64) continue;
      events.push([dt, del]);
    }
  }

  if (events.length === 0) return null;

  let eventsJson = JSON.stringify(events);
  // Trim trailing events if combined size exceeds per-row byte budget
  while (events.length > 0 && targetCode.length + eventsJson.length > MAX_RECORDING_BYTES) {
    const cut = Math.max(1, Math.floor(events.length * 0.1));
    events.splice(events.length - cut, cut);
    eventsJson = JSON.stringify(events);
  }

  if (events.length === 0) return null;

  return {
    targetCode,
    eventsJson,
    keystrokeCount: events.length,
    byteSize: targetCode.length + eventsJson.length,
  };
}

export function buildEventTimestamps(events: RecordingEvent[]): number[] {
  const out: number[] = new Array(events.length);
  let acc = 0;
  for (let i = 0; i < events.length; i++) {
    acc += Math.max(0, Number(events[i]![0] || 0));
    out[i] = acc;
  }
  return out;
}

export function reconstructRecording(
  events: RecordingEvent[],
  count: number
): { typed: string; elapsedMs: number; lastDtMs: number; lastAction: string } {
  const safeCount = Math.max(0, Math.min(events.length, count));
  let typed = "";
  let elapsedMs = 0;
  let lastDtMs = 0;
  let lastAction = "";

  for (let i = 0; i < safeCount; i++) {
    const [dt, action] = events[i]!;
    elapsedMs += Math.max(0, dt);
    lastDtMs = Math.max(0, dt);
    if (typeof action === "number") {
      const del = Math.max(0, -action);
      typed = typed.slice(0, Math.max(0, typed.length - del));
      lastAction = del > 1 ? `⌫ ×${del}` : "⌫";
    } else if (typeof action === "string") {
      typed += action;
      lastAction = action;
    }
  }

  return { typed, elapsedMs, lastDtMs, lastAction };
}

export function formatActionLabel(action: string): string {
  if (!action) return "—";
  if (action.startsWith("⌫")) return action;
  if (action === " ") return "space";
  if (action === "\n") return "↵ enter";
  if (action.startsWith("\n")) return `↵ +${action.length - 1}sp`;
  return action.replace(/\n/g, "↵").replace(/ /g, "·");
}
