import "server-only";

/**
 * Simple in-memory login rate limiter (15-minute window):
 *  - 5 failed attempts per username + IP
 *  - 20 failed attempts per IP across all usernames
 * Friends sharing a home network therefore don't lock each other out.
 * Memory is per server instance, so it resets on redeploys — fine for 3–5 users.
 */
const WINDOW_MS = 15 * 60 * 1000;

export type LimitKey = { key: string; max: number };

const failures = new Map<string, { count: number; resetAt: number }>();

function get(key: string) {
  const entry = failures.get(key);
  if (entry && entry.resetAt < Date.now()) {
    failures.delete(key);
    return undefined;
  }
  return entry;
}

/** Returns seconds until the key is unlocked, or 0 if login may be attempted. */
export function lockedFor(keys: LimitKey[]) {
  let wait = 0;
  for (const { key, max } of keys) {
    const entry = get(key);
    if (entry && entry.count >= max) {
      wait = Math.max(wait, Math.ceil((entry.resetAt - Date.now()) / 1000));
    }
  }
  return wait;
}

export function recordFailure(keys: LimitKey[]) {
  for (const { key } of keys) {
    const entry = get(key);
    if (entry) entry.count += 1;
    else failures.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  }
}

export function clearFailures(keys: LimitKey[]) {
  // Only clear the per-user counter; the per-IP counter keeps protecting other accounts.
  for (const { key } of keys.slice(0, 1)) failures.delete(key);
}
