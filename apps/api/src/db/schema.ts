import { sqliteTable, text, integer, real, blob } from 'drizzle-orm/sqlite-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';

// Users table
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  password: text('password'),
  firstName: text('first_name'),
  lastName: text('last_name'),
  role: text('role').notNull().default('customer'), // guest, customer, reseller_bronze, reseller_silver, reseller_gold, admin, super_admin
  emailVerified: integer('email_verified', { mode: 'boolean' }).default(false),
  twoFactorEnabled: integer('two_factor_enabled', { mode: 'boolean' }).default(false),
  twoFactorSecret: text('two_factor_secret'),
  credit: real('credit').default(0),
  banned: integer('banned', { mode: 'boolean' }).default(false),
  lastLoginAt: integer('last_login_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Product Types
export const productTypes = sqliteTable('product_types', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  fieldSchema: text('field_schema').notNull(), // JSON schema for dynamic fields
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Categories
export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  parentId: text('parent_id'),
  imageUrl: text('image_url'),
  sortOrder: integer('sort_order').default(0),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Tags
export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  color: text('color'),
  createdAt: integer('created_at').notNull(),
});

// Products
export const products = sqliteTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  shortDescription: text('short_description'),
  sku: text('sku').notNull().unique(),
  productTypeId: text('product_type_id').notNull().references(() => productTypes.id),
  categoryId: text('category_id').references(() => categories.id),
  customFields: text('custom_fields'), // JSON data for dynamic fields
  images: text('images'), // JSON array of image URLs
  status: text('status').notNull().default('draft'), // draft, active, inactive
  featured: integer('featured', { mode: 'boolean' }).default(false),
  trackStock: integer('track_stock', { mode: 'boolean' }).default(true),
  stock: integer('stock').default(0),
  lowStockThreshold: integer('low_stock_threshold').default(5),
  weight: real('weight'),
  metaTitle: text('meta_title'),
  metaDescription: text('meta_description'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Product pricing by role
export const productPrices = sqliteTable('product_prices', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id),
  role: text('role').notNull(),
  price: real('price').notNull(),
  compareAtPrice: real('compare_at_price'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Product variants
export const productVariants = sqliteTable('product_variants', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id),
  name: text('name').notNull(),
  sku: text('sku').notNull().unique(),
  options: text('options').notNull(), // JSON object with variant options
  price: real('price').notNull(),
  compareAtPrice: real('compare_at_price'),
  stock: integer('stock').default(0),
  image: text('image'),
  position: integer('position').default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Product tags junction table
export const productTags = sqliteTable('product_tags', {
  productId: text('product_id').notNull().references(() => products.id),
  tagId: text('tag_id').notNull().references(() => tags.id),
});

// Orders
export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: text('user_id').references(() => users.id),
  email: text('email').notNull(),
  status: text('status').notNull().default('pending'), // pending, processing, completed, cancelled, refunded
  currency: text('currency').notNull().default('USD'),
  subtotal: real('subtotal').notNull(),
  tax: real('tax').default(0),
  shipping: real('shipping').default(0),
  discount: real('discount').default(0),
  creditUsed: real('credit_used').default(0),
  total: real('total').notNull(),
  paymentMethod: text('payment_method'),
  paymentStatus: text('payment_status').default('pending'), // pending, paid, failed, refunded
  billingAddress: text('billing_address'), // JSON
  shippingAddress: text('shipping_address'), // JSON
  notes: text('notes'),
  internalNotes: text('internal_notes'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Order items
export const orderItems = sqliteTable('order_items', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull().references(() => orders.id),
  productId: text('product_id').references(() => products.id),
  variantId: text('variant_id').references(() => productVariants.id),
  name: text('name').notNull(),
  sku: text('sku').notNull(),
  price: real('price').notNull(),
  quantity: integer('quantity').notNull(),
  total: real('total').notNull(),
  customFields: text('custom_fields'), // JSON
  createdAt: integer('created_at').notNull(),
});

// Payments
export const payments = sqliteTable('payments', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull().references(() => orders.id),
  gateway: text('gateway').notNull(), // stripe, paypal, crypto, bank_transfer
  gatewayTransactionId: text('gateway_transaction_id'),
  amount: real('amount').notNull(),
  currency: text('currency').notNull().default('USD'),
  status: text('status').notNull().default('pending'), // pending, completed, failed, refunded
  metadata: text('metadata'), // JSON
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Credit transactions
export const creditTransactions = sqliteTable('credit_transactions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  type: text('type').notNull(), // topup, purchase, refund, admin_adjustment
  amount: real('amount').notNull(),
  balance: real('balance').notNull(),
  description: text('description'),
  metadata: text('metadata'), // JSON
  createdAt: integer('created_at').notNull(),
});

// Providers (third-party game providers)
export const providers = sqliteTable('providers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  apiUrl: text('api_url').notNull(),
  authType: text('auth_type').notNull(), // api_key, oauth, basic_auth
  credentials: text('credentials'), // encrypted JSON
  fieldMapping: text('field_mapping'), // JSON mapping provider fields to our fields
  syncSchedule: text('sync_schedule'), // cron expression
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  lastSyncAt: integer('last_sync_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Provider sync logs
export const providerSyncLogs = sqliteTable('provider_sync_logs', {
  id: text('id').primaryKey(),
  providerId: text('provider_id').notNull().references(() => providers.id),
  status: text('status').notNull(), // running, completed, failed
  productsSynced: integer('products_synced').default(0),
  errors: text('errors'), // JSON array of errors
  startedAt: integer('started_at').notNull(),
  completedAt: integer('completed_at'),
});

// Reviews
export const reviews = sqliteTable('reviews', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id),
  userId: text('user_id').references(() => users.id),
  orderId: text('order_id').references(() => orders.id),
  rating: integer('rating').notNull(), // 1-5
  title: text('title'),
  content: text('content'),
  verifiedPurchase: integer('verified_purchase', { mode: 'boolean' }).default(false),
  status: text('status').notNull().default('pending'), // pending, approved, rejected
  helpfulVotes: integer('helpful_votes').default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Wishlist
export const wishlist = sqliteTable('wishlist', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  productId: text('product_id').notNull().references(() => products.id),
  createdAt: integer('created_at').notNull(),
});

// Coupons
export const coupons = sqliteTable('coupons', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  type: text('type').notNull(), // percentage, fixed_amount, free_shipping
  value: real('value').notNull(),
  minimumAmount: real('minimum_amount'),
  maximumDiscount: real('maximum_discount'),
  usageLimit: integer('usage_limit'),
  usageLimitPerUser: integer('usage_limit_per_user'),
  usedCount: integer('used_count').default(0),
  validFrom: integer('valid_from'),
  validUntil: integer('valid_until'),
  applicableProducts: text('applicable_products'), // JSON array of product IDs
  applicableCategories: text('applicable_categories'), // JSON array of category IDs
  userRestrictions: text('user_restrictions'), // JSON with role/email restrictions
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Referrals
export const referrals = sqliteTable('referrals', {
  id: text('id').primaryKey(),
  referrerId: text('referrer_id').notNull().references(() => users.id),
  referredId: text('referred_id').references(() => users.id),
  referralCode: text('referral_code').notNull().unique(),
  commissionRate: real('commission_rate').default(0.10), // 10% default
  status: text('status').notNull().default('pending'), // pending, completed, expired
  completedAt: integer('completed_at'),
  createdAt: integer('created_at').notNull(),
});

// Reseller payouts
export const resellerPayouts = sqliteTable('reseller_payouts', {
  id: text('id').primaryKey(),
  resellerId: text('reseller_id').notNull().references(() => users.id),
  amount: real('amount').notNull(),
  status: text('status').notNull().default('pending'), // pending, approved, paid, rejected
  requestedAt: integer('requested_at').notNull(),
  approvedAt: integer('approved_at'),
  paidAt: integer('paid_at'),
  transactionId: text('transaction_id'),
  notes: text('notes'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// API Keys
export const apiKeys = sqliteTable('api_keys', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  keyHash: text('key_hash').notNull().unique(),
  keyPrefix: text('key_prefix').notNull(),
  permissions: text('permissions'), // JSON array of permissions
  lastUsedAt: integer('last_used_at'),
  expiresAt: integer('expires_at'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at').notNull(),
});

// Settings
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  type: text('type').notNull().default('string'), // string, number, boolean, json
  description: text('description'),
  updatedAt: integer('updated_at').notNull(),
});

// Audit logs
export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => users.id),
  action: text('action').notNull(),
  resource: text('resource').notNull(),
  resourceId: text('resource_id'),
  oldValues: text('old_values'), // JSON
  newValues: text('new_values'), // JSON
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: integer('created_at').notNull(),
});

// Sessions
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => users.id),
  sessionId: text('session_id').notNull().unique(),
  data: text('data'), // JSON
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
});

// Zod schemas for validation
export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export const insertProductSchema = createInsertSchema(products);
export const selectProductSchema = createSelectSchema(products);
export const insertOrderSchema = createInsertSchema(orders);
export const selectOrderSchema = createSelectSchema(orders);