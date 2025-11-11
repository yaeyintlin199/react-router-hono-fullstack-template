import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and, desc, asc, sql, count } from 'drizzle-orm';
import { validate, createResponse, createError, generateOrderNumber, generateSKU, generateSlug } from '../../utils/validation';
import { createDatabase } from '../../db';
import { 
  products, 
  productPrices, 
  productTypes, 
  categories, 
  tags, 
  orders, 
  orderItems, 
  users, 
  payments,
  reviews,
  settings,
  auditLogs
} from '../../db/schema';
import { CacheService } from '../../utils/cache';
import { auth, requireRole } from '../../middleware/auth';
import { UserRole, ProductStatus, OrderStatus } from '../../types';

const admin = new Hono();
let cache: CacheService;

admin.use('*', async (c, next) => {
  cache = new CacheService(c.env);
  await next();
});

// All admin routes require at least admin role
admin.use('*', auth(), requireRole('admin'));

// Create product schema
const createProductSchema = {
  body: z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    shortDescription: z.string().optional(),
    sku: z.string().optional(),
    productTypeId: z.string(),
    categoryId: z.string().optional(),
    customFields: z.record(z.any()).optional(),
    images: z.array(z.string()).optional(),
    status: z.enum(['draft', 'active', 'inactive']).default('draft'),
    featured: z.boolean().default(false),
    trackStock: z.boolean().default(true),
    stock: z.number().min(0).default(0),
    lowStockThreshold: z.number().min(0).default(5),
    weight: z.number().optional(),
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    prices: z.array(z.object({
      role: z.string(),
      price: z.number().min(0),
      compareAtPrice: z.number().min(0).optional(),
    })).optional(),
  }),
};

// Update product schema
const updateProductSchema = {
  body: z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    shortDescription: z.string().optional(),
    sku: z.string().optional(),
    categoryId: z.string().optional(),
    customFields: z.record(z.any()).optional(),
    images: z.array(z.string()).optional(),
    status: z.enum(['draft', 'active', 'inactive']).optional(),
    featured: z.boolean().optional(),
    trackStock: z.boolean().optional(),
    stock: z.number().min(0).optional(),
    lowStockThreshold: z.number().min(0).optional(),
    weight: z.number().optional(),
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    prices: z.array(z.object({
      role: z.string(),
      price: z.number().min(0),
      compareAtPrice: z.number().min(0).optional(),
    })).optional(),
  }),
};

// Get analytics overview
admin.get('/analytics/overview', async (c) => {
  const db = createDatabase(c.env);

  try {
    // Get total revenue
    const revenueResult = await db
      .select({ total: sql`SUM(total)` })
      .from(orders)
      .where(eq(orders.status, 'completed'))
      .get();

    // Get total orders
    const ordersCount = await db
      .select({ count: count() })
      .from(orders)
      .get();

    // Get total customers
    const customersCount = await db
      .select({ count: count() })
      .from(users)
      .where(eq(users.role, 'customer'))
      .get();

    // Get recent orders (last 30 days)
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const recentOrders = await db
      .select({ count: count() })
      .from(orders)
      .where(and(
        eq(orders.status, 'completed'),
        sql`${orders.createdAt} > ${thirtyDaysAgo}`
      ))
      .get();

    // Get top selling products
    const topProducts = await db
      .select({
        productId: orderItems.productId,
        productName: products.name,
        totalSold: sql`SUM(${orderItems.quantity})`,
        revenue: sql`SUM(${orderItems.total})`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .innerJoin(products, eq(orderItems.productId, products.id))
      .where(eq(orders.status, 'completed'))
      .groupBy(orderItems.productId, products.name)
      .orderBy(desc(sql`SUM(${orderItems.quantity})`))
      .limit(5);

    const overview = {
      totalRevenue: revenueResult?.total || 0,
      totalOrders: ordersCount?.count || 0,
      totalCustomers: customersCount?.count || 0,
      recentOrders: recentOrders?.count || 0,
      topProducts,
    };

    return c.json(createResponse(overview));
  } catch (error) {
    console.error('Analytics overview error:', error);
    return c.json(createError('Failed to get analytics', 500), 500);
  }
});

// Get products
admin.get('/products', async (c) => {
  const db = createDatabase(c.env);

  try {
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '20');
    const search = c.req.query('search');
    const status = c.req.query('status') as ProductStatus;
    const category = c.req.query('category');
    const offset = (page - 1) * limit;

    let whereConditions = [];

    if (search) {
      whereConditions.push(sql`(${products.name} ILIKE ${'%' + search + '%'} OR ${products.sku} ILIKE ${'%' + search + '%'})`);
    }

    if (status) {
      whereConditions.push(eq(products.status, status));
    }

    if (category) {
      whereConditions.push(eq(products.categoryId, category));
    }

    const productsList = await db
      .select()
      .from(products)
      .where(and(...whereConditions))
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset(offset);

    const countResult = await db
      .select({ count: count() })
      .from(products)
      .where(and(...whereConditions))
      .get();

    const total = countResult?.count || 0;
    const totalPages = Math.ceil(total / limit);

    return c.json(createResponse({
      products: productsList,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    }));
  } catch (error) {
    console.error('Get products error:', error);
    return c.json(createError('Failed to get products', 500), 500);
  }
});

// Create product
admin.post('/products',
  validate(createProductSchema),
  async (c) => {
    const db = createDatabase(c.env);
    const productData = c.get('validatedBody');
    const user = c.get('user');

    try {
      const productId = crypto.randomUUID();
      const now = Date.now();

      // Generate SKU if not provided
      const sku = productData.sku || generateSKU();

      // Check if SKU already exists
      const existingSku = await db.select().from(products).where(eq(products.sku, sku)).get();
      if (existingSku) {
        return c.json(createError('SKU already exists', 409), 409);
      }

      // Create product
      await db.insert(products).values({
        id: productId,
        name: productData.name,
        slug: generateSlug(productData.name),
        description: productData.description,
        shortDescription: productData.shortDescription,
        sku,
        productTypeId: productData.productTypeId,
        categoryId: productData.categoryId,
        customFields: productData.customFields ? JSON.stringify(productData.customFields) : null,
        images: productData.images ? JSON.stringify(productData.images) : null,
        status: productData.status,
        featured: productData.featured,
        trackStock: productData.trackStock,
        stock: productData.stock,
        lowStockThreshold: productData.lowStockThreshold,
        weight: productData.weight,
        metaTitle: productData.metaTitle,
        metaDescription: productData.metaDescription,
        createdAt: now,
        updatedAt: now,
      });

      // Create pricing if provided
      if (productData.prices && productData.prices.length > 0) {
        const priceInserts = productData.prices.map(price => ({
          id: crypto.randomUUID(),
          productId,
          role: price.role,
          price: price.price,
          compareAtPrice: price.compareAtPrice,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        }));

        await db.insert(productPrices).values(priceInserts);
      }

      // Invalidate cache
      await cache.invalidatePattern('products:');
      await cache.invalidatePattern('categories:');

      // Log audit
      await db.insert(auditLogs).values({
        id: crypto.randomUUID(),
        userId: user.id,
        action: 'create',
        resource: 'product',
        resourceId: productId,
        newValues: JSON.stringify(productData),
        ipAddress: c.req.header('CF-Connecting-IP'),
        userAgent: c.req.header('User-Agent'),
        createdAt: now,
      });

      const createdProduct = await db.select().from(products).where(eq(products.id, productId)).get();

      return c.json(createResponse(createdProduct, 'Product created successfully'), 201);
    } catch (error) {
      console.error('Create product error:', error);
      return c.json(createError('Failed to create product', 500), 500);
    }
  }
);

// Update product
admin.put('/products/:id',
  validate(updateProductSchema),
  async (c) => {
    const db = createDatabase(c.env);
    const productId = c.req.param('id');
    const updateData = c.get('validatedBody');
    const user = c.get('user');

    try {
      // Get existing product
      const existingProduct = await db.select().from(products).where(eq(products.id, productId)).get();
      if (!existingProduct) {
        return c.json(createError('Product not found', 404), 404);
      }

      const now = Date.now();

      // Update product
      await db.update(products)
        .set({
          ...updateData,
          updatedAt: now,
        })
        .where(eq(products.id, productId));

      // Update pricing if provided
      if (updateData.prices) {
        // Delete existing pricing
        await db.delete(productPrices).where(eq(productPrices.productId, productId));

        // Insert new pricing
        const priceInserts = updateData.prices.map(price => ({
          id: crypto.randomUUID(),
          productId,
          role: price.role,
          price: price.price,
          compareAtPrice: price.compareAtPrice,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        }));

        await db.insert(productPrices).values(priceInserts);
      }

      // Invalidate cache
      await cache.deleteProduct(productId);
      await cache.invalidatePattern('products:');
      await cache.invalidatePattern('categories:');

      // Log audit
      await db.insert(auditLogs).values({
        id: crypto.randomUUID(),
        userId: user.id,
        action: 'update',
        resource: 'product',
        resourceId: productId,
        oldValues: JSON.stringify(existingProduct),
        newValues: JSON.stringify(updateData),
        ipAddress: c.req.header('CF-Connecting-IP'),
        userAgent: c.req.header('User-Agent'),
        createdAt: now,
      });

      const updatedProduct = await db.select().from(products).where(eq(products.id, productId)).get();

      return c.json(createResponse(updatedProduct, 'Product updated successfully'));
    } catch (error) {
      console.error('Update product error:', error);
      return c.json(createError('Failed to update product', 500), 500);
    }
  }
);

// Delete product
admin.delete('/products/:id', async (c) => {
  const db = createDatabase(c.env);
  const productId = c.req.param('id');
  const user = c.get('user');

  try {
    const existingProduct = await db.select().from(products).where(eq(products.id, productId)).get();
    if (!existingProduct) {
      return c.json(createError('Product not found', 404), 404);
    }

    const now = Date.now();

    // Delete product (cascade delete should handle related records)
    await db.delete(products).where(eq(products.id, productId));

    // Invalidate cache
    await cache.deleteProduct(productId);
    await cache.invalidatePattern('products:');

    // Log audit
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      userId: user.id,
      action: 'delete',
      resource: 'product',
      resourceId: productId,
      oldValues: JSON.stringify(existingProduct),
      ipAddress: c.req.header('CF-Connecting-IP'),
      userAgent: c.req.header('User-Agent'),
      createdAt: now,
    });

    return c.json(createResponse(null, 'Product deleted successfully'));
  } catch (error) {
    console.error('Delete product error:', error);
    return c.json(createError('Failed to delete product', 500), 500);
  }
});

// Get orders
admin.get('/orders', async (c) => {
  const db = createDatabase(c.env);

  try {
    const page = parseInt(c.req.query('page') || '1');
    const limit = parseInt(c.req.query('limit') || '20');
    const status = c.req.query('status') as OrderStatus;
    const email = c.req.query('email');
    const offset = (page - 1) * limit;

    let whereConditions = [];

    if (status) {
      whereConditions.push(eq(orders.status, status));
    }

    if (email) {
      whereConditions.push(sql`${orders.email} ILIKE ${'%' + email + '%'}`);
    }

    const ordersList = await db
      .select()
      .from(orders)
      .where(and(...whereConditions))
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset);

    const countResult = await db
      .select({ count: count() })
      .from(orders)
      .where(and(...whereConditions))
      .get();

    const total = countResult?.count || 0;
    const totalPages = Math.ceil(total / limit);

    return c.json(createResponse({
      orders: ordersList,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    }));
  } catch (error) {
    console.error('Get orders error:', error);
    return c.json(createError('Failed to get orders', 500), 500);
  }
});

// Update order status
admin.put('/orders/:id/status',
  validate({
    body: z.object({
      status: z.enum(['pending', 'processing', 'completed', 'cancelled', 'refunded']),
      notes: z.string().optional(),
    }),
  }),
  async (c) => {
    const db = createDatabase(c.env);
    const orderId = c.req.param('id');
    const { status, notes } = c.get('validatedBody');
    const user = c.get('user');

    try {
      const existingOrder = await db.select().from(orders).where(eq(orders.id, orderId)).get();
      if (!existingOrder) {
        return c.json(createError('Order not found', 404), 404);
      }

      const now = Date.now();

      await db.update(orders)
        .set({
          status,
          internalNotes: notes ? (existingOrder.internalNotes ? `${existingOrder.internalNotes}\n${notes}` : notes) : existingOrder.internalNotes,
          updatedAt: now,
        })
        .where(eq(orders.id, orderId));

      // Log audit
      await db.insert(auditLogs).values({
        id: crypto.randomUUID(),
        userId: user.id,
        action: 'update_status',
        resource: 'order',
        resourceId: orderId,
        oldValues: JSON.stringify({ status: existingOrder.status }),
        newValues: JSON.stringify({ status, notes }),
        ipAddress: c.req.header('CF-Connecting-IP'),
        userAgent: c.req.header('User-Agent'),
        createdAt: now,
      });

      const updatedOrder = await db.select().from(orders).where(eq(orders.id, orderId)).get();

      return c.json(createResponse(updatedOrder, 'Order status updated successfully'));
    } catch (error) {
      console.error('Update order status error:', error);
      return c.json(createError('Failed to update order status', 500), 500);
    }
  }
);

export default admin;