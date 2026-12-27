/**
 * Small in-memory attempt limiter (the server runs as a single process).
 *
 * An attempt is counted *before* the slow password check runs, so a burst of
 * parallel guesses cannot slip past the limit while the first is still being
 * checked. `refund` gives it back when the password turns out to be right, so
 * a room full of guests on one Wi-Fi network is only limited by wrong guesses.
 */
export function createLimiter({ max, windowMs }) {
  const buckets = new Map(); // key -> { count, resetAt }

  const prune = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
  }, windowMs);
  prune.unref();

  return {
    /** Returns 0 when allowed, otherwise the seconds left to wait. */
    take(key) {
      const now = Date.now();
      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
      }
      if (bucket.count >= max) return Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      bucket.count += 1;
      return 0;
    },
    refund(key) {
      const bucket = buckets.get(key);
      if (bucket && bucket.count > 0) bucket.count -= 1;
    },
  };
}
