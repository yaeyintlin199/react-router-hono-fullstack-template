import { Env, RateLimitConfig } from '../types';
import { createError } from '../utils/validation';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

export class RateLimiter {
  private cache = new Map<string, RateLimitEntry>();

  constructor(
    private config: RateLimitConfig,
    private env: Env
  ) {}

  async isAllowed(key: string): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const now = Date.now();
    const windowMs = this.config.windowMs;
    const max = this.config.max;

    // Try to get from KV cache first
    const cacheKey = `rate_limit:${key}`;
    let entry: RateLimitEntry | null = null;

    try {
      const cached = await this.env.CACHE.get(cacheKey);
      if (cached) {
        entry = JSON.parse(cached);
      }
    } catch (error) {
      console.error('Rate limit cache error:', error);
    }

    if (!entry || now > entry.resetTime) {
      entry = {
        count: 0,
        resetTime: now + windowMs,
      };
    }

    entry.count++;

    const remaining = Math.max(0, max - entry.count);
    const allowed = entry.count <= max;

    // Update cache
    try {
      await this.env.CACHE.put(
        cacheKey,
        JSON.stringify(entry),
        { expirationTtl: Math.ceil(windowMs / 1000) }
      );
    } catch (error) {
      console.error('Rate limit cache set error:', error);
    }

    return { allowed, remaining, resetTime: entry.resetTime };
  }
}

export function rateLimit(config: RateLimitConfig) {
  return async (c: any, next: any) => {
    const env: Env = c.env;
    const limiter = new RateLimiter(config, env);

    // Get client IP
    const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';
    
    // Get user ID if authenticated
    const user = c.get('user');
    const key = user ? `user:${user.id}` : `ip:${ip}`;

    const result = await limiter.isAllowed(key);

    if (!result.allowed) {
      c.header('X-RateLimit-Limit', config.max.toString());
      c.header('X-RateLimit-Remaining', result.remaining.toString());
      c.header('X-RateLimit-Reset', result.resetTime.toString());

      return c.json(
        createError(
          config.message || 'Too many requests',
          429
        ),
        429
      );
    }

    c.header('X-RateLimit-Limit', config.max.toString());
    c.header('X-RateLimit-Remaining', result.remaining.toString());
    c.header('X-RateLimit-Reset', result.resetTime.toString());

    await next();
  };
}

// Predefined rate limit configurations
export const rateLimits = {
  // General API limits
  api: { windowMs: 15 * 60 * 1000, max: 100 }, // 100 requests per 15 minutes
  
  // Auth endpoints
  auth: { windowMs: 15 * 60 * 1000, max: 5 }, // 5 attempts per 15 minutes
  register: { windowMs: 60 * 60 * 1000, max: 3 }, // 3 registrations per hour
  
  // Sensitive operations
  passwordReset: { windowMs: 60 * 60 * 1000, max: 3 }, // 3 resets per hour
  emailVerification: { windowMs: 10 * 60 * 1000, max: 5 }, // 5 verifications per 10 minutes
  
  // Cart operations
  cart: { windowMs: 15 * 60 * 1000, max: 50 }, // 50 cart operations per 15 minutes
  
  // Search
  search: { windowMs: 60 * 1000, max: 30 }, // 30 searches per minute
  
  // Admin operations
  admin: { windowMs: 15 * 60 * 1000, max: 200 }, // 200 admin requests per 15 minutes
  };