/**
 * Lightweight sliding-window in-memory rate limiter for public write endpoints.
 */
export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 10, now = () => Date.now() } = {}) {
  const hits = new Map();

  function prune(key, cutoff) {
    const timestamps = hits.get(key);
    if (!timestamps) return [];
    const active = timestamps.filter(ts => ts > cutoff);
    if (active.length) hits.set(key, active);
    else hits.delete(key);
    return active;
  }

  return {
    check(key) {
      const current = now();
      const cutoff = current - windowMs;
      const active = prune(key, cutoff);
      if (active.length >= max) {
        const retryAfterSec = Math.max(1, Math.ceil((active[0] + windowMs - current) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec };
      }
      active.push(current);
      hits.set(key, active);
      return { allowed: true, remaining: Math.max(0, max - active.length), retryAfterSec: 0 };
    },
    reset() {
      hits.clear();
    },
  };
}
