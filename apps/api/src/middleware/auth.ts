import { Context, Env, UserRole } from '../types';
import { verifyAccessToken, extractTokenFromHeader } from '../utils/jwt';
import { createError } from '../utils/validation';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';

export interface AuthContext extends Context {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

export function auth() {
  return async (c: any, next: any) => {
    const authHeader = c.req.header('Authorization');
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return c.json(createError('Authorization token required', 401), 401);
    }

    try {
      const payload = await verifyAccessToken(token);
      c.set('user', {
        id: payload.userId,
        email: payload.email,
        role: payload.role,
      });
    } catch (error) {
      return c.json(createError('Invalid or expired token', 401), 401);
    }

    await next();
  };
}

export function optionalAuth() {
  return async (c: any, next: any) => {
    const authHeader = c.req.header('Authorization');
    const token = extractTokenFromHeader(authHeader);

    if (token) {
      try {
        const payload = await verifyAccessToken(token);
        c.set('user', {
          id: payload.userId,
          email: payload.email,
          role: payload.role,
        });
      } catch (error) {
        // Token is invalid, but we continue without auth
      }
    }

    await next();
  };
}

export function requireRole(...roles: UserRole[]) {
  return async (c: any, next: any) => {
    const user = c.get('user');
    
    if (!user) {
      return c.json(createError('Authentication required', 401), 401);
    }

    if (!roles.includes(user.role)) {
      return c.json(createError('Insufficient permissions', 403), 403);
    }

    await next();
  };
}

export function requireEmailVerification() {
  return async (c: any, next: any) => {
    const user = c.get('user');
    
    if (!user) {
      return c.json(createError('Authentication required', 401), 401);
    }

    // Get user from database to check email verification
    const { createDatabase } = await import('../db');
    const { users } = await import('../db/schema');
    const db = createDatabase(c.env);
    const dbUser = await db.select().from(users).where(eq(users.id, user.id)).get();
    
    if (!dbUser || !dbUser.emailVerified) {
      return c.json(createError('Email verification required', 403), 403);
    }

    await next();
  };
}