import { z } from 'zod';

// User roles
export const UserRoleSchema = z.enum([
  'guest',
  'customer', 
  'reseller_bronze',
  'reseller_silver',
  'reseller_gold',
  'admin',
  'super_admin'
]);

export type UserRole = z.infer<typeof UserRoleSchema>;

// Product status
export const ProductStatusSchema = z.enum(['draft', 'active', 'inactive']);
export type ProductStatus = z.infer<typeof ProductStatusSchema>;

// Order status
export const OrderStatusSchema = z.enum([
  'pending',
  'processing',
  'completed',
  'cancelled',
  'refunded'
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

// Payment status
export const PaymentStatusSchema = z.enum([
  'pending',
  'paid',
  'failed',
  'refunded'
]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

// Payment methods
export const PaymentMethodSchema = z.enum([
  'stripe',
  'paypal', 
  'crypto',
  'bank_transfer',
  'credit'
]);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

// Field types for dynamic product fields
export const FieldTypeSchema = z.enum([
  'text',
  'number',
  'dropdown',
  'multiselect',
  'date',
  'boolean',
  'file_upload',
  'textarea',
  'rich_text'
]);
export type FieldType = z.infer<typeof FieldTypeSchema>;

// JWT Payload
export interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
}

// Context interface for middleware
export interface Context {
  user?: {
    id: string;
    email: string;
    role: UserRole;
  };
  session?: string;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Pagination query
export interface PaginationQuery {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

// Product filters
export interface ProductFilters extends PaginationQuery {
  search?: string;
  category?: string;
  tags?: string[];
  minPrice?: number;
  maxPrice?: number;
  status?: ProductStatus;
  featured?: boolean;
  inStock?: boolean;
}

// Order filters
export interface OrderFilters extends PaginationQuery {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  userId?: string;
  email?: string;
  dateFrom?: number;
  dateTo?: number;
}

// Dynamic field schema
export interface FieldDefinition {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[]; // for dropdown/multiselect
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
  placeholder?: string;
  description?: string;
}

// Product type schema
export interface ProductTypeSchema {
  id: string;
  name: string;
  slug: string;
  description?: string;
  fields: FieldDefinition[];
}

// Cart item
export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  quantity: number;
  price: number;
  customFields?: Record<string, any>;
}

// Cart data
export interface CartData {
  id: string;
  userId?: string;
  sessionId?: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  total: number;
  currency: string;
  createdAt: number;
  updatedAt: number;
}

// Email queue message
export interface EmailMessage {
  to: string;
  subject: string;
  template: string;
  data: Record<string, any>;
}

// Order queue message
export interface OrderMessage {
  orderId: string;
  type: 'process' | 'fulfill' | 'refund';
  data: Record<string, any>;
}

// Sync queue message
export interface SyncMessage {
  providerId: string;
  type: 'products' | 'orders' | 'stock';
  data?: Record<string, any>;
}

// Rate limiting
export interface RateLimitConfig {
  windowMs: number;
  max: number;
  message?: string;
}

// Cache TTL values
export const CACHE_TTL = {
  PRODUCT_DETAILS: 3600, // 1 hour
  PRODUCT_LISTINGS: 300, // 5 minutes
  ROLE_BASED_PRICING: 3600, // 1 hour
  CATEGORIES: 3600, // 1 hour
  SETTINGS: 86400, // 1 day
  SEARCH_RESULTS: 300, // 5 minutes
} as const;

// Error codes
export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  RATE_LIMITED = 'RATE_LIMITED',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  PAYMENT_REQUIRED = 'PAYMENT_REQUIRED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  INSUFFICIENT_STOCK = 'INSUFFICIENT_STOCK',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED',
  ACCOUNT_BANNED = 'ACCOUNT_BANNED',
  INVALID_TOKEN = 'INVALID_TOKEN',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
}