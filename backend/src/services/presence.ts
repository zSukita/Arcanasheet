/**
 * Lightweight in-memory online presence tracker for friends.
 *
 * Friends poll/heartbeat via POST /api/friends/presence while their tab is
 * open. Entries expire automatically after PRESENCE_TTL_MS so closed browsers
 * drop to offline cleanly. Users who enable "Modo Invisível" always appear
 * offline to their friends.
 */

export type PresenceState = 'online' | 'in_campaign' | 'offline';

interface PresenceEntry {
  state: 'online' | 'in_campaign';
  invisible: boolean;
  campaignName: string | null;
  lastSeenAt: number;
}

export const PRESENCE_TTL_MS = 90_000;

const presenceMap = new Map<string, PresenceEntry>();

export function recordPresence(
  userId: string,
  opts: { state: 'online' | 'in_campaign'; invisible?: boolean; campaignName?: string | null },
  now = Date.now(),
): void {
  const existing = presenceMap.get(userId);
  presenceMap.set(userId, {
    state: opts.state,
    invisible: opts.invisible ?? existing?.invisible ?? false,
    campaignName: opts.state === 'in_campaign' ? (opts.campaignName?.trim() || null) : null,
    lastSeenAt: now,
  });
}

export function clearPresence(userId: string): void {
  presenceMap.delete(userId);
}

export function getPresence(
  userId: string,
  now = Date.now(),
): { status: PresenceState; campaignName: string | null } {
  const entry = presenceMap.get(userId);
  if (!entry) return { status: 'offline', campaignName: null };
  if (now - entry.lastSeenAt > PRESENCE_TTL_MS) {
    presenceMap.delete(userId);
    return { status: 'offline', campaignName: null };
  }
  if (entry.invisible) {
    return { status: 'offline', campaignName: null };
  }
  return {
    status: entry.state,
    campaignName: entry.campaignName,
  };
}

export function isInvisible(userId: string): boolean {
  return presenceMap.get(userId)?.invisible ?? false;
}

export function resetAllPresence(): void {
  presenceMap.clear();
}
