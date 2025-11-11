#!/bin/bash

# Game Store Backend Setup Script
# This script helps set up the Cloudflare Workers environment

set -e

echo "🚀 Setting up Game Store Backend..."

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo "❌ Wrangler CLI is not installed. Please install it first:"
    echo "npm install -g wrangler"
    exit 1
fi

# Check if user is logged in to Cloudflare
if ! wrangler whoami &> /dev/null; then
    echo "❌ Please login to Cloudflare first:"
    echo "wrangler auth login"
    exit 1
fi

echo "✅ Environment checks passed"

# Create D1 database
echo "📊 Creating D1 database..."
wrangler d1 create game-store-db

# Create KV namespaces
echo "💾 Creating KV namespaces..."
CACHE_OUTPUT=$(wrangler kv:namespace create "CACHE")
SESSIONS_OUTPUT=$(wrangler kv:namespace create "SESSIONS")

# Extract IDs from output
CACHE_ID=$(echo "$CACHE_OUTPUT" | grep -o 'id = "[^"]*"' | cut -d'"' -f2)
CACHE_PREVIEW_ID=$(echo "$CACHE_OUTPUT" | grep -o 'preview_id = "[^"]*"' | cut -d'"' -f2)
SESSIONS_ID=$(echo "$SESSIONS_OUTPUT" | grep -o 'id = "[^"]*"' | cut -d'"' -f2)
SESSIONS_PREVIEW_ID=$(echo "$SESSIONS_OUTPUT" | grep -o 'preview_id = "[^"]*"' | cut -d'"' -f2)

# Create R2 bucket
echo "📦 Creating R2 bucket..."
wrangler r2 bucket create game-store-files

# Create Queues
echo "📮 Creating Queues..."
wrangler queue create game-store-emails
wrangler queue create game-store-orders
wrangler queue create game-store-sync

# Update wrangler.jsonc with the new IDs
echo "📝 Updating wrangler.jsonc..."
sed -i.bak "s/your-d1-database-id/$(wrangler d1 list | grep game-store-db | grep -o '"database_id": "[^"]*"' | cut -d'"' -f4)/" wrangler.jsonc
sed -i.bak "s/your-cache-kv-namespace-id/$CACHE_ID/" wrangler.jsonc
sed -i.bak "s/your-cache-kv-preview-id/$CACHE_PREVIEW_ID/" wrangler.jsonc
sed -i.bak "s/your-sessions-kv-namespace-id/$SESSIONS_ID/" wrangler.jsonc
sed -i.bak "s/your-sessions-kv-preview-id/$SESSIONS_PREVIEW_ID/" wrangler.jsonc

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Generate and run database migrations
echo "🗄️ Setting up database..."
npm run db:generate

# Prompt for secrets
echo "🔐 Setting up secrets..."
echo "Please enter the following secrets (press Enter to skip):"

read -p "JWT_SECRET (generate with: openssl rand -base64 32): " JWT_SECRET
if [ ! -z "$JWT_SECRET" ]; then
    wrangler secret put JWT_SECRET <<< "$JWT_SECRET"
fi

read -p "REFRESH_TOKEN_SECRET (generate with: openssl rand -base64 32): " REFRESH_TOKEN_SECRET
if [ ! -z "$REFRESH_TOKEN_SECRET" ]; then
    wrangler secret put REFRESH_TOKEN_SECRET <<< "$REFRESH_TOKEN_SECRET"
fi

read -p "FRONTEND_URL (e.g., https://your-frontend.com): " FRONTEND_URL
if [ ! -z "$FRONTEND_URL" ]; then
    wrangler secret put FRONTEND_URL <<< "$FRONTEND_URL"
fi

read -p "ADMIN_URL (e.g., https://your-admin.com): " ADMIN_URL
if [ ! -z "$ADMIN_URL" ]; then
    wrangler secret put ADMIN_URL <<< "$ADMIN_URL"
fi

read -p "STRIPE_SECRET_KEY (sk_test_...): " STRIPE_SECRET_KEY
if [ ! -z "$STRIPE_SECRET_KEY" ]; then
    wrangler secret put STRIPE_SECRET_KEY <<< "$STRIPE_SECRET_KEY"
fi

read -p "STRIPE_WEBHOOK_SECRET (whsec_...): " STRIPE_WEBHOOK_SECRET
if [ ! -z "$STRIPE_WEBHOOK_SECRET" ]; then
    wrangler secret put STRIPE_WEBHOOK_SECRET <<< "$STRIPE_WEBHOOK_SECRET"
fi

read -p "PAYPAL_CLIENT_ID: " PAYPAL_CLIENT_ID
if [ ! -z "$PAYPAL_CLIENT_ID" ]; then
    wrangler secret put PAYPAL_CLIENT_ID <<< "$PAYPAL_CLIENT_ID"
fi

read -p "PAYPAL_CLIENT_SECRET: " PAYPAL_CLIENT_SECRET
if [ ! -z "$PAYPAL_CLIENT_SECRET" ]; then
    wrangler secret put PAYPAL_CLIENT_SECRET <<< "$PAYPAL_CLIENT_SECRET"
fi

read -p "SMTP_HOST (e.g., smtp.gmail.com): " SMTP_HOST
if [ ! -z "$SMTP_HOST" ]; then
    wrangler secret put SMTP_HOST <<< "$SMTP_HOST"
fi

read -p "SMTP_PORT (e.g., 587): " SMTP_PORT
if [ ! -z "$SMTP_PORT" ]; then
    wrangler secret put SMTP_PORT <<< "$SMTP_PORT"
fi

read -p "SMTP_USER (your email): " SMTP_USER
if [ ! -z "$SMTP_USER" ]; then
    wrangler secret put SMTP_USER <<< "$SMTP_USER"
fi

read -p "SMTP_PASSWORD: " SMTP_PASSWORD
if [ ! -z "$SMTP_PASSWORD" ]; then
    wrangler secret put SMTP_PASSWORD <<< "$SMTP_PASSWORD"
fi

read -p "SENTRY_DSN (optional): " SENTRY_DSN
if [ ! -z "$SENTRY_DSN" ]; then
    wrangler secret put SENTRY_DSN <<< "$SENTRY_DSN"
fi

echo "✅ Setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Review and update wrangler.jsonc with any additional configuration"
echo "2. Run 'npm run db:migrate' to apply database migrations"
echo "3. Run 'npm run dev' to start development server"
echo "4. Visit http://localhost:8787 to test the API"
echo "5. Check the API documentation at http://localhost:8787/api/docs"
echo ""
echo "🎉 Your Game Store Backend is ready to go!"