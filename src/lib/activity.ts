export const ACTIVE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export function isUserRecentlyActive(
  lastActiveAt: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!lastActiveAt) return false;
  const ts = Date.parse(lastActiveAt);
  if (!Number.isFinite(ts)) return false;
  const diff = nowMs - ts;
  return diff >= -60_000 && diff <= ACTIVE_WINDOW_MS;
}

export function formatLastActive(
  lastActiveAt: string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!lastActiveAt) return "never";
  const ts = Date.parse(lastActiveAt);
  if (!Number.isFinite(ts)) return "never";
  const diffMs = Math.max(0, nowMs - ts);
  if (diffMs <= ACTIVE_WINDOW_MS) return "active now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
