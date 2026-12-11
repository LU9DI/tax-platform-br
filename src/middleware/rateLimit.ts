import type { Request, Response, NextFunction } from "express";

type Bucket = { count: number; reset: number };

export type RateLimitOptions = {
  windowMs: number;
  apiMax: number;
  authMax: number;
  maxBuckets: number;
};

const positiveInt = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

/**
 * Fixed-window per-IP limiter with a hard cap on tracked buckets.
 * Expired buckets are swept when the cap is reached; if every bucket is
 * still live, new keys are rejected with 429 instead of growing the map
 * without bound under IP churn inside one window.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();

  function cleanupExpired(now: number) {
    for (const [key, value] of buckets) {
      if (value.reset <= now) buckets.delete(key);
    }
  }

  return function rateLimit(req: Request, res: Response, next: NextFunction) {
    const isAuth = req.path.startsWith("/api/auth");
    const max = isAuth ? options.authMax : options.apiMax;
    const key = `${req.ip || "unknown"}|${isAuth ? "auth" : "api"}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.reset <= now) {
      if (!bucket && buckets.size >= options.maxBuckets) cleanupExpired(now);
      if (!bucket && buckets.size >= options.maxBuckets) {
        // Never let bucket churn take the platform health check down.
        if (req.path === "/api/health") return next();
        res.setHeader("X-RateLimit-Limit", String(max));
        res.setHeader("X-RateLimit-Remaining", "0");
        res.setHeader("Retry-After", String(Math.max(1, Math.ceil(options.windowMs / 1000))));
        return res.status(429).json({ error: "rate limit exceeded" });
      }
      bucket = { count: 0, reset: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - bucket.count)));

    if (bucket.count > max) {
      res.setHeader("Retry-After", String(Math.max(1, Math.ceil((bucket.reset - now) / 1000))));
      return res.status(429).json({ error: "rate limit exceeded" });
    }

    next();
  };
}

export const rateLimit = createRateLimiter({
  windowMs: positiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  apiMax: positiveInt(process.env.RATE_LIMIT_MAX, 120),
  authMax: positiveInt(process.env.AUTH_RATE_LIMIT_MAX, 20),
  maxBuckets: 10_000,
});
