-- Create users table
CREATE TABLE IF NOT EXISTS "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL UNIQUE,
	"password" text,
	"first_name" text,
	"last_name" text,
	"role" text NOT NULL DEFAULT 'customer',
	"email_verified" integer DEFAULT false,
	"two_factor_enabled" integer DEFAULT false,
	"two_factor_secret" text,
	"credit" real DEFAULT 0,
	"banned" integer DEFAULT false,
	"last_login_at" integer,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL
);

-- Create product_types table
CREATE TABLE IF NOT EXISTS "product_types" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"description" text,
	"field_schema" text NOT NULL,
	"is_active" integer DEFAULT true,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL
);

-- Create categories table
CREATE TABLE IF NOT EXISTS "categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"description" text,
	"parent_id" text,
	"image_url" text,
	"sort_order" integer DEFAULT 0,
	"is_active" integer DEFAULT true,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE no action ON UPDATE no action
);

-- Create tags table
CREATE TABLE IF NOT EXISTS "tags" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL UNIQUE,
	"slug" text NOT NULL UNIQUE,
	"color" text,
	"created_at" integer NOT NULL
);

-- Create products table
CREATE TABLE IF NOT EXISTS "products" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"description" text,
	"short_description" text,
	"sku" text NOT NULL UNIQUE,
	"product_type_id" text NOT NULL,
	"category_id" text,
	"custom_fields" text,
	"images" text,
	"status" text NOT NULL DEFAULT 'draft',
	"featured" integer DEFAULT false,
	"track_stock" integer DEFAULT true,
	"stock" integer DEFAULT 0,
	"low_stock_threshold" integer DEFAULT 5,
	"weight" real,
	"meta_title" text,
	"meta_description" text,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("product_type_id") REFERENCES "product_types"("id") ON DELETE no action ON UPDATE no action,
	FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE no action ON UPDATE no action
);

-- Create product_prices table
CREATE TABLE IF NOT EXISTS "product_prices" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"role" text NOT NULL,
	"price" real NOT NULL,
	"compare_at_price" real,
	"is_active" integer DEFAULT true,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE cascade ON UPDATE no action
);

-- Create product_variants table
CREATE TABLE IF NOT EXISTS "product_variants" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"name" text NOT NULL,
	"sku" text NOT NULL UNIQUE,
	"options" text NOT NULL,
	"price" real NOT NULL,
	"compare_at_price" real,
	"stock" integer DEFAULT 0,
	"image" text,
	"position" integer DEFAULT 0,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE cascade ON UPDATE no action
);

-- Create product_tags junction table
CREATE TABLE IF NOT EXISTS "product_tags" (
	"product_id" text NOT NULL,
	"tag_id" text NOT NULL,
	FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE cascade ON UPDATE no action,
	FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE cascade ON UPDATE no action
);

-- Create orders table
CREATE TABLE IF NOT EXISTS "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"order_number" text NOT NULL UNIQUE,
	"user_id" text,
	"email" text NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"currency" text NOT NULL DEFAULT 'USD',
	"subtotal" real NOT NULL,
	"tax" real DEFAULT 0,
	"shipping" real DEFAULT 0,
	"discount" real DEFAULT 0,
	"credit_used" real DEFAULT 0,
	"total" real NOT NULL,
	"payment_method" text,
	"payment_status" text DEFAULT 'pending',
	"billing_address" text,
	"shipping_address" text,
	"notes" text,
	"internal_notes" text,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action
);

-- Create order_items table
CREATE TABLE IF NOT EXISTS "order_items" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"product_id" text,
	"variant_id" text,
	"name" text NOT NULL,
	"sku" text NOT NULL,
	"price" real NOT NULL,
	"quantity" integer NOT NULL,
	"total" real NOT NULL,
	"custom_fields" text,
	"created_at" integer NOT NULL,
	FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE cascade ON UPDATE no action,
	FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE no action ON UPDATE no action,
	FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE no action ON UPDATE no action
);

-- Create payments table
CREATE TABLE IF NOT EXISTS "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"gateway" text NOT NULL,
	"gateway_transaction_id" text,
	"amount" real NOT NULL,
	"currency" text NOT NULL DEFAULT 'USD',
	"status" text NOT NULL DEFAULT 'pending',
	"metadata" text,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE cascade ON UPDATE no action
);

-- Create credit_transactions table
CREATE TABLE IF NOT EXISTS "credit_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"amount" real NOT NULL,
	"balance" real NOT NULL,
	"description" text,
	"metadata" text,
	"created_at" integer NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);

-- Create providers table
CREATE TABLE IF NOT EXISTS "providers" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"api_url" text NOT NULL,
	"auth_type" text NOT NULL,
	"credentials" text,
	"field_mapping" text,
	"sync_schedule" text,
	"is_active" integer DEFAULT true,
	"last_sync_at" integer,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL
);

-- Create provider_sync_logs table
CREATE TABLE IF NOT EXISTS "provider_sync_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"provider_id" text NOT NULL,
	"status" text NOT NULL,
	"products_synced" integer DEFAULT 0,
	"errors" text,
	"started_at" integer NOT NULL,
	"completed_at" integer,
	FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE cascade ON UPDATE no action
);

-- Create reviews table
CREATE TABLE IF NOT EXISTS "reviews" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"user_id" text,
	"order_id" text,
	"rating" integer NOT NULL,
	"title" text,
	"content" text,
	"verified_purchase" integer DEFAULT false,
	"status" text NOT NULL DEFAULT 'pending',
	"helpful_votes" integer DEFAULT 0,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE cascade ON UPDATE no action,
	FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action,
	FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE no action ON UPDATE no action
);

-- Create wishlist table
CREATE TABLE IF NOT EXISTS "wishlist" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"product_id" text NOT NULL,
	"created_at" integer NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE cascade ON UPDATE no action
);

-- Create coupons table
CREATE TABLE IF NOT EXISTS "coupons" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"description" text,
	"type" text NOT NULL,
	"value" real NOT NULL,
	"minimum_amount" real,
	"maximum_discount" real,
	"usage_limit" integer,
	"usage_limit_per_user" integer,
	"used_count" integer DEFAULT 0,
	"valid_from" integer,
	"valid_until" integer,
	"applicable_products" text,
	"applicable_categories" text,
	"user_restrictions" text,
	"is_active" integer DEFAULT true,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL
);

-- Create referrals table
CREATE TABLE IF NOT EXISTS "referrals" (
	"id" text PRIMARY KEY NOT NULL,
	"referrer_id" text NOT NULL,
	"referred_id" text,
	"referral_code" text NOT NULL UNIQUE,
	"commission_rate" real DEFAULT 0.10,
	"status" text NOT NULL DEFAULT 'pending',
	"completed_at" integer,
	"created_at" integer NOT NULL,
	FOREIGN KEY ("referrer_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action,
	FOREIGN KEY ("referred_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action
);

-- Create reseller_payouts table
CREATE TABLE IF NOT EXISTS "reseller_payouts" (
	"id" text PRIMARY KEY NOT NULL,
	"reseller_id" text NOT NULL,
	"amount" real NOT NULL,
	"status" text NOT NULL DEFAULT 'pending',
	"requested_at" integer NOT NULL,
	"approved_at" integer,
	"paid_at" integer,
	"transaction_id" text,
	"notes" text,
	"created_at" integer NOT NULL,
	"updated_at" integer NOT NULL,
	FOREIGN KEY ("reseller_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action
);

-- Create api_keys table
CREATE TABLE IF NOT EXISTS "api_keys" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"key_hash" text NOT NULL UNIQUE,
	"key_prefix" text NOT NULL,
	"permissions" text,
	"last_used_at" integer,
	"expires_at" integer,
	"is_active" integer DEFAULT true,
	"created_at" integer NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action
);

-- Create settings table
CREATE TABLE IF NOT EXISTS "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"type" text NOT NULL DEFAULT 'string',
	"description" text,
	"updated_at" integer NOT NULL
);

-- Create audit_logs table
CREATE TABLE IF NOT EXISTS "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"action" text NOT NULL,
	"resource" text NOT NULL,
	"resource_id" text,
	"old_values" text,
	"new_values" text,
	"ip_address" text,
	"user_agent" text,
	"created_at" integer NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action
);

-- Create sessions table
CREATE TABLE IF NOT EXISTS "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"session_id" text NOT NULL UNIQUE,
	"data" text,
	"expires_at" integer NOT NULL,
	"created_at" integer NOT NULL,
	FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS "idx_users_email" ON "users" ("email");
CREATE INDEX IF NOT EXISTS "idx_users_role" ON "users" ("role");
CREATE INDEX IF NOT EXISTS "idx_products_slug" ON "products" ("slug");
CREATE INDEX IF NOT EXISTS "idx_products_status" ON "products" ("status");
CREATE INDEX IF NOT EXISTS "idx_products_category_id" ON "products" ("category_id");
CREATE INDEX IF NOT EXISTS "idx_products_featured" ON "products" ("featured");
CREATE INDEX IF NOT EXISTS "idx_product_prices_product_id" ON "product_prices" ("product_id");
CREATE INDEX IF NOT EXISTS "idx_product_prices_role" ON "product_prices" ("role");
CREATE INDEX IF NOT EXISTS "idx_orders_user_id" ON "orders" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_orders_status" ON "orders" ("status");
CREATE INDEX IF NOT EXISTS "idx_orders_email" ON "orders" ("email");
CREATE INDEX IF NOT EXISTS "idx_order_items_order_id" ON "order_items" ("order_id");
CREATE INDEX IF NOT EXISTS "idx_order_items_product_id" ON "order_items" ("product_id");
CREATE INDEX IF NOT EXISTS "idx_payments_order_id" ON "payments" ("order_id");
CREATE INDEX IF NOT EXISTS "idx_credit_transactions_user_id" ON "credit_transactions" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_reviews_product_id" ON "reviews" ("product_id");
CREATE INDEX IF NOT EXISTS "idx_reviews_user_id" ON "reviews" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_wishlist_user_id" ON "wishlist" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_wishlist_product_id" ON "wishlist" ("product_id");
CREATE INDEX IF NOT EXISTS "idx_coupons_code" ON "coupons" ("code");
CREATE INDEX IF NOT EXISTS "idx_referrals_referrer_id" ON "referrals" ("referrer_id");
CREATE INDEX IF NOT EXISTS "idx_referrals_referral_code" ON "referrals" ("referral_code");
CREATE INDEX IF NOT EXISTS "idx_api_keys_user_id" ON "api_keys" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_audit_logs_user_id" ON "audit_logs" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_audit_logs_resource" ON "audit_logs" ("resource");
CREATE INDEX IF NOT EXISTS "idx_sessions_user_id" ON "sessions" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_sessions_session_id" ON "sessions" ("session_id");