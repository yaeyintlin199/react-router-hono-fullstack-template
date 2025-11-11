import { createError } from '../utils/validation';
import { createLogger } from '../utils/logger';

export function errorHandler() {
  return async (c: any, next: any) => {
    try {
      await next();
    } catch (error) {
      const logger = createLogger(c.env, c.get('requestId'));
      
      if (error instanceof Error) {
        logger.error('Unhandled error', {
          message: error.message,
          stack: error.stack,
          url: c.req.url,
          method: c.req.method,
          userAgent: c.req.header('User-Agent'),
          ip: c.req.header('CF-Connecting-IP'),
        });

        // Don't expose internal errors in production
        const isDev = c.env.NODE_ENV !== 'production';
        
        return c.json(
          createError(
            isDev ? error.message : 'Internal server error',
            500,
            isDev ? { stack: error.stack } : undefined
          ),
          500
        );
      }

      // Handle non-Error objects
      logger.error('Unknown error', { error });
      
      return c.json(
        createError('Internal server error'),
        500
      );
    }
  };
}

export function cors() {
  return async (c: any, next: any) => {
    const origin = c.req.header('Origin');
    const allowedOrigins = [
      c.env.FRONTEND_URL,
      c.env.ADMIN_URL,
      'http://localhost:3000',
      'http://localhost:5173',
    ].filter(Boolean);

    if (allowedOrigins.includes(origin) || !origin) {
      c.header('Access-Control-Allow-Origin', origin || '*');
    }

    c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Max-Age', '86400');

    if (c.req.method === 'OPTIONS') {
      return c.text('', 204);
    }

    await next();
  };
}

export function requestId() {
  return async (c: any, next: any) => {
    const requestId = crypto.randomUUID();
    c.set('requestId', requestId);
    c.header('X-Request-ID', requestId);
    
    await next();
  };
}

export function security() {
  return async (c: any, next: any) => {
    // Security headers
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('X-XSS-Protection', '1; mode=block');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    
    // CSP header
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
    ].join('; ');
    
    c.header('Content-Security-Policy', csp);

    await next();
  };
}