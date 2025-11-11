import { z } from 'zod';
import { Context, Env } from '../types';

export interface ValidationSchema<T = any> {
  body?: z.ZodSchema<T>;
  query?: z.ZodSchema<any>;
  params?: z.ZodSchema<any>;
}

export function validate<T>(schema: ValidationSchema<T>) {
  return async (c: any, next: any) => {
    try {
      if (schema.body) {
        const body = await c.req.json();
        const validatedBody = schema.body.parse(body);
        c.set('validatedBody', validatedBody);
      }

      if (schema.query) {
        const query = Object.fromEntries(c.req.query());
        const validatedQuery = schema.query.parse(query);
        c.set('validatedQuery', validatedQuery);
      }

      if (schema.params) {
        const params = c.req.param();
        const validatedParams = schema.params.parse(params);
        c.set('validatedParams', validatedParams);
      }

      await next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return c.json({
          success: false,
          error: 'Validation failed',
          details: error.errors
        }, 400);
      }
      throw error;
    }
  };
}

export function createResponse<T>(
  data: T,
  message?: string,
  status: number = 200
) {
  return {
    success: true,
    data,
    message,
    status
  };
}

export function createError(
  error: string,
  status: number = 400,
  details?: any
) {
  return {
    success: false,
    error,
    details,
    status
  };
}

export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .trim();
}

export function formatCurrency(amount: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);
}

export function calculateTax(amount: number, rate: number = 0.08): number {
  return Math.round(amount * rate * 100) / 100;
}

export function generateOrderNumber(): string {
  const timestamp = Date.now().toString();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `ORD-${timestamp}-${random}`;
}

export function generateSKU(prefix: string = 'PROD'): string {
  const timestamp = Date.now().toString();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}