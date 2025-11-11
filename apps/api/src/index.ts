import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { Env } from './types';

// Import middleware
import { errorHandler, requestId, security } from './middleware/common';
import { rateLimit, rateLimits } from './middleware/rateLimit';

// Import routes
import authRoutes from './routes/auth/index';
import storefrontRoutes from './routes/storefront';
import cartRoutes from './routes/storefront/cart';
import adminRoutes from './routes/admin';

// Import Durable Objects
import { CartDurableObject } from './durable-objects/cart';

const app = new Hono<{ Bindings: Env }>();

// Global middleware
app.use('*', requestId());
app.use('*', logger());
app.use('*', errorHandler());
app.use('*', security());
app.use('*', cors({
  origin: (origin, c) => {
    const allowedOrigins = [
      c.env.FRONTEND_URL,
      c.env.ADMIN_URL,
      'http://localhost:3000',
      'http://localhost:5173',
    ].filter(Boolean);
    
    return allowedOrigins.includes(origin) || origin ? origin : '*';
  },
  credentials: true,
}));

// Apply rate limiting to all routes
app.use('*', rateLimit(rateLimits.api));

// API routes
app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/storefront', storefrontRoutes);
app.route('/api/v1/storefront/cart', cartRoutes);
app.route('/api/v1/admin', adminRoutes);

// Health check endpoint
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// API documentation endpoint
app.get('/api/docs', (c) => {
  return c.json({
    title: 'Game Store API',
    version: '1.0.0',
    description: 'Production-ready game store backend API',
    endpoints: {
      auth: {
        'POST /api/v1/auth/register': 'Register new user',
        'POST /api/v1/auth/login': 'Login user',
        'POST /api/v1/auth/refresh': 'Refresh access token',
        'GET /api/v1/auth/me': 'Get current user',
        'POST /api/v1/auth/logout': 'Logout user',
      },
      storefront: {
        'GET /api/v1/storefront/products': 'Get products with filters',
        'GET /api/v1/storefront/products/:slug': 'Get single product',
        'GET /api/v1/storefront/categories': 'Get categories',
        'GET /api/v1/storefront/featured': 'Get featured products',
        'GET /api/v1/storefront/deals': 'Get products on sale',
      },
      cart: {
        'GET /api/v1/storefront/cart': 'Get cart',
        'POST /api/v1/storefront/cart/add': 'Add item to cart',
        'PUT /api/v1/storefront/cart/update/:itemId': 'Update cart item',
        'DELETE /api/v1/storefront/cart/remove/:itemId': 'Remove item from cart',
        'DELETE /api/v1/storefront/cart/clear': 'Clear cart',
        'POST /api/v1/storefront/cart/merge': 'Merge guest cart to user cart',
      },
      admin: {
        'GET /api/v1/admin/analytics/overview': 'Get analytics overview',
        'GET /api/v1/admin/products': 'Get products',
        'POST /api/v1/admin/products': 'Create product',
        'PUT /api/v1/admin/products/:id': 'Update product',
        'DELETE /api/v1/admin/products/:id': 'Delete product',
        'GET /api/v1/admin/orders': 'Get orders',
        'PUT /api/v1/admin/orders/:id/status': 'Update order status',
      },
    },
  });
});

// 404 handler
app.notFound((c) => {
  return c.json({
    success: false,
    error: 'Endpoint not found',
    message: 'The requested endpoint does not exist',
  }, 404);
});

// Export Durable Objects
export { CartDurableObject };

export default app;