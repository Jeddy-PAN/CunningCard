import type { Request, RequestHandler, Response } from "express";

type RateLimiterOptions = {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
};

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

export type RateLimitedHandler = RequestHandler & {
  reset: () => void;
};

function resolveClientIp(request: Request) {
  return request.ip || request.socket?.remoteAddress || "unknown";
}

export function createRateLimiter(options: RateLimiterOptions): RateLimitedHandler {
  const entries = new Map<string, RateLimitEntry>();
  const message = options.message ?? "请求过于频繁，请稍后再试。";

  function pruneExpired(now: number) {
    if (entries.size < 1000) {
      return;
    }

    for (const [key, entry] of entries.entries()) {
      if (now >= entry.resetAt) {
        entries.delete(key);
      }
    }
  }

  const middleware = (
    request: Request,
    response: Response,
    next: () => void,
  ) => {
    const now = Date.now();
    const key = `${options.keyPrefix}:${resolveClientIp(request)}`;
    const existing = entries.get(key);

    if (!existing || now >= existing.resetAt) {
      pruneExpired(now);
      entries.set(key, {
        count: 1,
        resetAt: now + options.windowMs,
      });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      response.setHeader("Retry-After", String(retryAfterSeconds));
      response.status(429).json({
        success: false,
        error: {
          code: "RATE_LIMITED",
          message,
        },
      });
      return;
    }

    existing.count += 1;
    next();
  };

  return Object.assign(middleware, {
    reset() {
      entries.clear();
    },
  });
}
