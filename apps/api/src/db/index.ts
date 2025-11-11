import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

export interface Env {
  DB: D1Database;
  CACHE: KVNamespace;
  SESSIONS: KVNamespace;
  R2: R2Bucket;
  EMAIL_QUEUE: Queue<unknown>;
  ORDER_QUEUE: Queue<unknown>;
  SYNC_QUEUE: Queue<unknown>;
  CART_DO: DurableObjectNamespace;
  JWT_SECRET: string;
  REFRESH_TOKEN_SECRET: string;
  FRONTEND_URL: string;
  ADMIN_URL: string;
  SMTP_HOST: string;
  SMTP_PORT: string;
  SMTP_USER: string;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  PAYPAL_CLIENT_ID: string;
  PAYPAL_CLIENT_SECRET: string;
  COINBASE_COMMERCE_API_KEY: string;
  SENTRY_DSN: string;
}

export function createDatabase(env: Env) {
  return drizzle(env.DB, { schema });
}

export type Database = ReturnType<typeof createDatabase>;