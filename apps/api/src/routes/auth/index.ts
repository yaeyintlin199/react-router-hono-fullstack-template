import { Hono } from 'hono';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { signAccessToken, signRefreshToken } from '../../utils/jwt';
import { hashPassword, verifyPassword, generateSecureRandomString } from '../../utils/crypto';
import { validate, createResponse, createError } from '../../utils/validation';
import { createDatabase } from '../../db';
import { users } from '../../db/schema';
import { UserRole } from '../../types';
import { auth, optionalAuth, rateLimit } from '../../middleware/auth';
import { rateLimits } from '../../middleware/rateLimit';

const authRoutes = new Hono();

// Register schema
const registerSchema = {
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8),
    firstName: z.string().min(2),
    lastName: z.string().min(2),
  }),
};

// Login schema
const loginSchema = {
  body: z.object({
    email: z.string().email(),
    password: z.string(),
  }),
};

// Refresh token schema
const refreshTokenSchema = {
  body: z.object({
    refreshToken: z.string(),
  }),
};

// Register endpoint
authRoutes.post('/register', 
  rateLimit(rateLimits.register),
  validate(registerSchema),
  async (c) => {
    const { email, password, firstName, lastName } = c.get('validatedBody');
    const db = createDatabase(c.env);

    try {
      // Check if user already exists
      const existingUser = await db.select().from(users).where(eq(users.email, email)).get();
      if (existingUser) {
        return c.json(createError('User already exists', 409), 409);
      }

      // Hash password
      const hashedPassword = await hashPassword(password);

      // Create user
      const userId = nanoid();
      const now = Date.now();
      
      await db.insert(users).values({
        id: userId,
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role: 'customer',
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      });

      // Generate tokens
      const accessToken = await signAccessToken({
        userId,
        email,
        role: 'customer',
      });

      const refreshToken = await signRefreshToken({
        userId,
        email,
        role: 'customer',
      });

      // TODO: Send verification email

      return c.json(createResponse({
        user: {
          id: userId,
          email,
          firstName,
          lastName,
          role: 'customer',
          emailVerified: false,
        },
        accessToken,
        refreshToken,
      }, 'User registered successfully'), 201);

    } catch (error) {
      console.error('Registration error:', error);
      return c.json(createError('Registration failed', 500), 500);
    }
  }
);

// Login endpoint
authRoutes.post('/login',
  rateLimit(rateLimits.auth),
  validate(loginSchema),
  async (c) => {
    const { email, password } = c.get('validatedBody');
    const db = createDatabase(c.env);

    try {
      // Find user
      const user = await db.select().from(users).where(eq(users.email, email)).get();
      if (!user) {
        return c.json(createError('Invalid credentials', 401), 401);
      }

      // Check if user is banned
      if (user.banned) {
        return c.json(createError('Account banned', 403), 403);
      }

      // Verify password
      if (!user.password || !(await verifyPassword(password, user.password))) {
        return c.json(createError('Invalid credentials', 401), 401);
      }

      // Update last login
      await db.update(users)
        .set({ lastLoginAt: Date.now() })
        .where(eq(users.id, user.id));

      // Generate tokens
      const accessToken = await signAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
      });

      const refreshToken = await signRefreshToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
      });

      return c.json(createResponse({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          emailVerified: user.emailVerified,
          credit: user.credit,
        },
        accessToken,
        refreshToken,
      }, 'Login successful'));

    } catch (error) {
      console.error('Login error:', error);
      return c.json(createError('Login failed', 500), 500);
    }
  }
);

// Refresh token endpoint
authRoutes.post('/refresh',
  validate(refreshTokenSchema),
  async (c) => {
    const { refreshToken } = c.get('validatedBody');
    const db = createDatabase(c.env);

    try {
      // Verify refresh token
      const payload = await verifyRefreshToken(refreshToken);
      
      // Get user from database
      const user = await db.select().from(users).where(eq(users.id, payload.userId)).get();
      if (!user || user.banned) {
        return c.json(createError('Invalid token', 401), 401);
      }

      // Generate new access token
      const accessToken = await signAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
      });

      return c.json(createResponse({
        accessToken,
      }, 'Token refreshed'));

    } catch (error) {
      console.error('Token refresh error:', error);
      return c.json(createError('Invalid refresh token', 401), 401);
    }
  }
);

// Get current user
authRoutes.get('/me',
  auth(),
  async (c) => {
    const user = c.get('user');
    const db = createDatabase(c.env);

    try {
      const dbUser = await db.select().from(users).where(eq(users.id, user.id)).get();
      if (!dbUser) {
        return c.json(createError('User not found', 404), 404);
      }

      return c.json(createResponse({
        id: dbUser.id,
        email: dbUser.email,
        firstName: dbUser.firstName,
        lastName: dbUser.lastName,
        role: dbUser.role,
        emailVerified: dbUser.emailVerified,
        twoFactorEnabled: dbUser.twoFactorEnabled,
        credit: dbUser.credit,
        createdAt: dbUser.createdAt,
      }));

    } catch (error) {
      console.error('Get user error:', error);
      return c.json(createError('Failed to get user', 500), 500);
    }
  }
);

// Logout endpoint
authRoutes.post('/logout',
  auth(),
  async (c) => {
    // TODO: Implement token blacklisting if needed
    return c.json(createResponse(null, 'Logged out successfully'));
  }
);

export default authRoutes;