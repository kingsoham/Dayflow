import { NextResponse } from "next/server";

interface Bucket {
  timestamps: number[];
  windowMs: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Extracts a trusted client IP address for rate-limiting.
 * Prefers platform-managed headers (Vercel/Cloudflare) and otherwise falls back
 * to the rightmost X-Forwarded-For entry rather than the spoofable leftmost one.
 */
export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    const parts = vercelIp.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "unknown";
}

/**
 * Simple sliding-window rate limiter for single-instance/dev deployments.
 * For multi-region serverless production scale, back non-auth routes with Upstash Redis.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = buckets.get(key);
  const recent = bucket
    ? bucket.timestamps.filter((t) => t > cutoff)
    : [];

  if (recent.length >= limit) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((recent[0] + windowMs - now) / 1000)
    );
    buckets.set(key, { timestamps: recent, windowMs });
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent, windowMs });

  // Prevent unbounded memory growth using each bucket's own windowMs.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      const bucketCutoff = now - v.windowMs;
      if (v.timestamps.every((t) => t <= bucketCutoff)) buckets.delete(k);
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function rateLimitResponse(retryAfterSec: number) {
  return NextResponse.json(
    { error: "Too many requests. Please slow down and try again." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSec) },
    }
  );
}
