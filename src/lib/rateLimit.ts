import { NextRequest } from 'next/server';

interface RateLimitConfig {
  /** Maximum number of allowed requests in the time window */
  maxRequests: number;
  /** Time window in milliseconds (e.g. 60 * 1000 for 1 minute) */
  windowMs: number;
}

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

// In-memory store for rate limiting with automatic garbage collection
const store = new Map<string, RateLimitRecord>();

// Periodically clean up expired entries every 5 minutes to prevent memory leaks
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of store.entries()) {
      if (now > record.resetTime) {
        store.delete(key);
      }
    }
  }, 5 * 60 * 1000);
}

/**
 * Extracts client IP safely from standard headers
 */
export function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim();
  }
  return '127.0.0.1';
}

/**
 * Check if the request exceeds rate limits
 * 
 * @example
 * ```ts
 * const { allowed, remaining, resetTime } = checkRateLimit(request, {
 *   maxRequests: 5,
 *   windowMs: 60 * 1000, // 5 requests per minute
 * });
 * if (!allowed) {
 *   return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
 * }
 * ```
 */
export function checkRateLimit(
  request: NextRequest,
  config: RateLimitConfig,
  keyPrefix = 'global'
): {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  clientIp: string;
} {
  const clientIp = getClientIp(request);
  const key = `${keyPrefix}:${clientIp}`;
  const now = Date.now();

  let record = store.get(key);

  if (!record || now > record.resetTime) {
    record = {
      count: 1,
      resetTime: now + config.windowMs,
    };
    store.set(key, record);
    return {
      allowed: true,
      remaining: config.maxRequests - 1,
      resetTime: record.resetTime,
      clientIp,
    };
  }

  record.count += 1;
  const allowed = record.count <= config.maxRequests;
  const remaining = Math.max(0, config.maxRequests - record.count);

  return {
    allowed,
    remaining,
    resetTime: record.resetTime,
    clientIp,
  };
}
