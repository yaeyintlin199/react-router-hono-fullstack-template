# Game Store Backend - Cloudflare Workers

A production-ready game store backend API built with Cloudflare Workers, Hono framework, and modern web technologies.

## 🚀 Features

### Core Features
- **Authentication & Authorization**: JWT-based auth with role-based access control
- **Product Management**: Dynamic product types with custom fields
- **Shopping Cart**: Persistent cart using Durable Objects
- **Order Management**: Complete order lifecycle with payment processing
- **User Management**: Multi-role system (Guest, Customer, Reseller, Admin)
- **Payment Integration**: Support for multiple payment gateways
- **Third-party Providers**: Sync products from external game providers
- **Credit System**: User credit balance and transactions
- **Caching**: KV-based caching for performance
- **Background Jobs**: Queue-based email and order processing

### Technical Features
- **TypeScript**: Full type safety
- **Database**: Cloudflare D1 (SQLite) with Drizzle ORM
- **Caching**: Cloudflare KV with intelligent invalidation
- **File Storage**: Cloudflare R2 for product images
- **State Management**: Durable Objects for shopping cart
- **Queue Processing**: Cloudflare Queues for background jobs
- **Validation**: Zod schemas for request validation
- **Security**: Rate limiting, CSRF protection, input validation
- **Logging**: Structured logging with request tracing
- **API Documentation**: Auto-generated OpenAPI docs

## 🛠️ Tech Stack

- **Runtime**: Cloudflare Workers
- **Framework**: Hono 4.x
- **Database**: Cloudflare D1 (SQLite)
- **ORM**: Drizzle ORM
- **Validation**: Zod
- **Authentication**: JWT (access + refresh tokens)
- **Caching**: Cloudflare KV
- **File Storage**: Cloudflare R2
- **State Management**: Durable Objects
- **Background Jobs**: Cloudflare Queues
- **Language**: TypeScript

## 📁 Project Structure

```
apps/api/src/
├── routes/                 # API route handlers
│   ├── auth/              # Authentication endpoints
│   ├── admin/             # Admin panel endpoints
│   ├── storefront/        # Public storefront endpoints
│   ├── webhooks/          # Payment webhooks
│   └── reseller/          # Reseller endpoints
├── middleware/            # Custom middleware
│   ├── auth.ts           # Authentication middleware
│   ├── rateLimit.ts      # Rate limiting
│   └── common.ts        # Common middleware
├── services/             # Business logic services
├── models/               # Data models
├── db/                   # Database configuration
│   ├── schema.ts        # Database schema
│   ├── migrations/      # Database migrations
│   └── seed.ts         # Database seeding
├── durable-objects/      # Durable Object implementations
│   └── cart.ts         # Shopping cart DO
├── utils/               # Utility functions
│   ├── jwt.ts          # JWT utilities
│   ├── crypto.ts       # Crypto utilities
│   ├── validation.ts   # Validation helpers
│   ├── logger.ts       # Logging utilities
│   └── cache.ts       # Cache service
├── types/               # TypeScript type definitions
└── config/             # Configuration files
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Cloudflare account
- Wrangler CLI installed

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd game-store-backend
```

2. Install dependencies:
```bash
npm install
```

3. Set up Cloudflare resources:

Create D1 database:
```bash
wrangler d1 create game-store-db
```

Create KV namespaces:
```bash
wrangler kv:namespace create "CACHE"
wrangler kv:namespace create "SESSIONS"
```

Create R2 bucket:
```bash
wrangler r2 bucket create game-store-files
```

Create Queues:
```bash
wrangler queue create game-store-emails
wrangler queue create game-store-orders
wrangler queue create game-store-sync
```

4. Update `wrangler.jsonc` with your resource IDs.

5. Set up secrets:
```bash
wrangler secret put JWT_SECRET
wrangler secret put REFRESH_TOKEN_SECRET
wrangler secret put STRIPE_SECRET_KEY
# ... add other secrets
```

6. Run database migrations:
```bash
npm run db:generate
npm run db:migrate
```

7. Seed the database:
```bash
# Add seeding script to package.json and run
```

8. Start development server:
```bash
npm run dev
```

## 📚 API Documentation

### Authentication Endpoints

#### Register User
```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe"
}
```

#### Login
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

#### Refresh Token
```http
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refreshToken": "your-refresh-token"
}
```

#### Get Current User
```http
GET /api/v1/auth/me
Authorization: Bearer <access-token>
```

### Storefront Endpoints

#### Get Products
```http
GET /api/v1/storefront/products?page=1&limit=20&search=gta&category=games
```

#### Get Single Product
```http
GET /api/v1/storefront/products/gta-v
```

#### Get Categories
```http
GET /api/v1/storefront/categories
```

#### Get Featured Products
```http
GET /api/v1/storefront/featured
```

### Cart Endpoints

#### Get Cart
```http
GET /api/v1/storefront/cart
X-Session-ID: <session-id>  # For guest users
Authorization: Bearer <token>  # For authenticated users
```

#### Add to Cart
```http
POST /api/v1/storefront/cart/add
Content-Type: application/json

{
  "productId": "product-id",
  "variantId": "variant-id",
  "quantity": 1,
  "customFields": {}
}
```

#### Update Cart Item
```http
PUT /api/v1/storefront/cart/update/item-id
Content-Type: application/json

{
  "quantity": 2
}
```

### Admin Endpoints

#### Get Analytics Overview
```http
GET /api/v1/admin/analytics/overview
Authorization: Bearer <admin-token>
```

#### Get Products (Admin)
```http
GET /api/v1/admin/products?page=1&limit=20&status=active
Authorization: Bearer <admin-token>
```

#### Create Product
```http
POST /api/v1/admin/products
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "name": "GTA V",
  "description": "Grand Theft Auto V",
  "productTypeId": "product-type-id",
  "prices": [
    {
      "role": "customer",
      "price": 29.99,
      "compareAtPrice": 59.99
    }
  ]
}
```

## 🔧 Configuration

### Environment Variables

Update `wrangler.jsonc` with your configuration:

```json
{
  "vars": {
    "JWT_SECRET": "your-jwt-secret",
    "REFRESH_TOKEN_SECRET": "your-refresh-secret",
    "FRONTEND_URL": "https://your-frontend.com",
    "ADMIN_URL": "https://your-admin.com",
    "STRIPE_SECRET_KEY": "sk_test_...",
    "STRIPE_WEBHOOK_SECRET": "whsec_...",
    "PAYPAL_CLIENT_ID": "your-paypal-client-id",
    "PAYPAL_CLIENT_SECRET": "your-paypal-secret",
    "COINBASE_COMMERCE_API_KEY": "your-coinbase-key",
    "SENTRY_DSN": "your-sentry-dsn"
  }
}
```

### Database Configuration

The database schema is defined in `apps/api/src/db/schema.ts` using Drizzle ORM. Run migrations to create tables:

```bash
npm run db:generate  # Generate migration files
npm run db:migrate   # Apply migrations to D1
```

### Cache Configuration

KV caching is configured in `apps/api/src/utils/cache.ts` with appropriate TTL values for different data types.

## 🔒 Security

### Authentication
- JWT access tokens (15-minute expiry)
- JWT refresh tokens (7-day expiry)
- Role-based access control
- Email verification required for certain actions

### Rate Limiting
- General API: 100 requests per 15 minutes
- Authentication: 5 attempts per 15 minutes
- Registration: 3 attempts per hour
- Cart operations: 50 requests per 15 minutes

### Security Headers
- Content Security Policy
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- Referrer-Policy: strict-origin-when-cross-origin

### Input Validation
- All requests validated with Zod schemas
- SQL injection prevention with parameterized queries
- XSS prevention with input sanitization

## 🚀 Deployment

1. Build the project:
```bash
npm run build
```

2. Deploy to Cloudflare Workers:
```bash
npm run deploy
```

3. Set up custom domain (optional):
```bash
wrangler custom-domains add api.yourdomain.com
```

## 📊 Monitoring

### Logging
- Structured JSON logging
- Request tracing with unique IDs
- Error tracking with Sentry integration

### Observability
- Cloudflare Analytics
- Custom metrics for business KPIs
- Health check endpoint at `/health`

## 🧪 Testing

Run the test suite:
```bash
npm test
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the API documentation at `/api/docs`
- Review the logs in your Cloudflare dashboard

## 🔄 Roadmap

- [ ] Webhook endpoints for payment providers
- [ ] Reseller API endpoints
- [ ] Advanced analytics and reporting
- [ ] Multi-language support
- [ ] Advanced product variants
- [ ] Subscription management
- [ ] Affiliate system
- [ ] Advanced search with Elasticsearch
- [ ] Real-time notifications with WebSockets
- [ ] Mobile app API endpoints