import "server-only";

/**
 * Login brute-force protection: at most 10 attempts per client IP per 15 minutes.
 * In memory, so the limit applies per instance (2 to 4 behind the ALB): enough to make
 * password guessing impractical for a demo. A shared store (e.g. Redis) would be the
 * production upgrade.
 */
const WINDOW_MS = 15 * 60_000;
const LIMIT = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

export function checkLoginRate(key: string) {
  const now = Date.now();
  let entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + WINDOW_MS };
    attempts.set(key, entry);
  }
  entry.count += 1;
  if (attempts.size > 10_000) {
    attempts.forEach((v, k) => v.resetAt <= now && attempts.delete(k)); // bound memory use
  }
  return { allowed: entry.count <= LIMIT, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
}

export function resetLoginRate(key: string) {
  attempts.delete(key);
}
