import { Hono } from 'hono';
import { z } from 'zod';
import { eq, and, desc, asc, sql } from 'drizzle-orm';
import { validate, createResponse, createError } from '../../utils/validation';
import { createDatabase } from '../../db';
import { products, productPrices, categories, tags, productTags } from '../../db/schema';
import { CacheService } from '../../utils/cache';
import { optionalAuth, auth } from '../../middleware/auth';
import { ProductFilters, UserRole } from '../../types';

const storefront = new Hono();
let cache: CacheService;

storefront.use('*', async (c, next) => {
  cache = new CacheService(c.env);
  await next();
});

// Product listing schema
const productListingSchema = {
  query: z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
    search: z.string().optional(),
    category: z.string().optional(),
    tags: z.string().optional(), // Comma-separated
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    sort: z.enum(['name', 'price', 'created_at', 'rating']).default('created_at'),
    order: z.enum(['asc', 'desc']).default('desc'),
    featured: z.coerce.boolean().optional(),
    inStock: z.coerce.boolean().optional(),
  }),
};

// Get products (public)
storefront.get('/products',
  optionalAuth(),
  validate(productListingSchema),
  async (c) => {
    const query = c.get('validatedQuery');
    const user = c.get('user');
    const db = createDatabase(c.env);

    try {
      // Generate cache key
      const cacheKey = cache.generateKey(
        'products',
        JSON.stringify(query),
        user?.role || 'guest'
      );

      // Try to get from cache
      const cached = await cache.getProductList(cacheKey);
      if (cached) {
        return c.json(createResponse(cached));
      }

      const offset = (query.page - 1) * query.limit;
      const userRole = user?.role || 'guest';

      // Build base query
      let whereConditions = [eq(products.status, 'active')];

      if (query.search) {
        whereConditions.push(sql`(${products.name} ILIKE ${'%' + query.search + '%'} OR ${products.description} ILIKE ${'%' + query.search + '%'})`);
      }

      if (query.category) {
        whereConditions.push(eq(products.categoryId, query.category));
      }

      if (query.featured !== undefined) {
        whereConditions.push(eq(products.featured, query.featured));
      }

      if (query.inStock) {
        whereConditions.push(sql`${products.stock} > 0`);
      }

      // Get products
      const productsQuery = db
        .select({
          id: products.id,
          name: products.name,
          slug: products.slug,
          description: products.description,
          shortDescription: products.shortDescription,
          sku: products.sku,
          images: products.images,
          status: products.status,
          featured: products.featured,
          stock: products.stock,
          createdAt: products.createdAt,
          updatedAt: products.updatedAt,
        })
        .from(products)
        .where(and(...whereConditions));

      // Apply sorting
      const sortField = query.sort === 'price' ? 'price' : query.sort;
      const sortOrder = query.order === 'asc' ? asc : desc;

      if (query.sort === 'price') {
        // Need to join with prices for price sorting
        // This is simplified - in production you'd want to handle role-based pricing
        productsQuery.orderBy(sortOrder(sql`price`));
      } else {
        productsQuery.orderBy(sortOrder(products[query.sort as keyof typeof products]));
      }

      productsQuery.limit(query.limit).offset(offset);

      const productList = await productsQuery;

      // Get pricing for each product based on user role
      const productsWithPricing = await Promise.all(
        productList.map(async (product) => {
          const pricing = await db
            .select()
            .from(productPrices)
            .where(
              and(
                eq(productPrices.productId, product.id),
                eq(productPrices.role, userRole),
                eq(productPrices.isActive, true)
              )
            )
            .get();

          return {
            ...product,
            price: pricing?.price || 0,
            compareAtPrice: pricing?.compareAtPrice,
          };
        })
      );

      // Get total count
      const countResult = await db
        .select({ count: sql`count(*)` })
        .from(products)
        .where(and(...whereConditions))
        .get();

      const total = countResult?.count || 0;
      const totalPages = Math.ceil(total / query.limit);

      const result = {
        products: productsWithPricing,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages,
        },
      };

      // Cache the result
      await cache.setProductList(cacheKey, result);

      return c.json(createResponse(result));

    } catch (error) {
      console.error('Get products error:', error);
      return c.json(createError('Failed to get products', 500), 500);
    }
  }
);

// Get single product
storefront.get('/products/:slug',
  optionalAuth(),
  async (c) => {
    const slug = c.req.param('slug');
    const user = c.get('user');
    const db = createDatabase(c.env);

    try {
      const userRole = user?.role || 'guest';

      // Try to get from cache
      const cached = await cache.getProduct(slug);
      if (cached) {
        return c.json(createResponse(cached));
      }

      const product = await db
        .select()
        .from(products)
        .where(and(eq(products.slug, slug), eq(products.status, 'active')))
        .get();

      if (!product) {
        return c.json(createError('Product not found', 404), 404);
      }

      // Get pricing based on user role
      const pricing = await db
        .select()
        .from(productPrices)
        .where(
          and(
            eq(productPrices.productId, product.id),
            eq(productPrices.role, userRole),
            eq(productPrices.isActive, true)
          )
        )
        .get();

      const productWithPricing = {
        ...product,
        price: pricing?.price || 0,
        compareAtPrice: pricing?.compareAtPrice,
      };

      // Cache the result
      await cache.setProduct(slug, productWithPricing);

      return c.json(createResponse(productWithPricing));

    } catch (error) {
      console.error('Get product error:', error);
      return c.json(createError('Failed to get product', 500), 500);
    }
  }
);

// Get categories
storefront.get('/categories',
  async (c) => {
    const db = createDatabase(c.env);

    try {
      // Try to get from cache
      const cached = await cache.getCategories();
      if (cached) {
        return c.json(createResponse(cached));
      }

      const categoriesList = await db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.sortOrder));

      // Cache the result
      await cache.setCategories(categoriesList);

      return c.json(createResponse(categoriesList));

    } catch (error) {
      console.error('Get categories error:', error);
      return c.json(createError('Failed to get categories', 500), 500);
    }
  }
);

// Get featured products
storefront.get('/featured',
  optionalAuth(),
  async (c) => {
    const user = c.get('user');
    const db = createDatabase(c.env);

    try {
      const userRole = user?.role || 'guest';

      const featuredProducts = await db
        .select()
        .from(products)
        .where(and(eq(products.featured, true), eq(products.status, 'active')))
        .limit(10)
        .orderBy(desc(products.createdAt));

      // Get pricing for each product
      const productsWithPricing = await Promise.all(
        featuredProducts.map(async (product) => {
          const pricing = await db
            .select()
            .from(productPrices)
            .where(
              and(
                eq(productPrices.productId, product.id),
                eq(productPrices.role, userRole),
                eq(productPrices.isActive, true)
              )
            )
            .get();

          return {
            ...product,
            price: pricing?.price || 0,
            compareAtPrice: pricing?.compareAtPrice,
          };
        })
      );

      return c.json(createResponse(productsWithPricing));

    } catch (error) {
      console.error('Get featured products error:', error);
      return c.json(createError('Failed to get featured products', 500), 500);
    }
  }
);

// Get deals (products on sale)
storefront.get('/deals',
  optionalAuth(),
  async (c) => {
    const user = c.get('user');
    const db = createDatabase(c.env);

    try {
      const userRole = user?.role || 'guest';

      // Get products with compareAtPrice higher than price (indicating a sale)
      const deals = await db
        .select({
          id: products.id,
          name: products.name,
          slug: products.slug,
          description: products.description,
          shortDescription: products.shortDescription,
          sku: products.sku,
          images: products.images,
          status: products.status,
          featured: products.featured,
          stock: products.stock,
          createdAt: products.createdAt,
          updatedAt: products.updatedAt,
        })
        .from(products)
        .innerJoin(productPrices, eq(products.id, productPrices.productId))
        .where(
          and(
            eq(products.status, 'active'),
            eq(productPrices.role, userRole),
            eq(productPrices.isActive, true),
            sql`${productPrices.compareAtPrice} > ${productPrices.price}`
          )
        )
        .limit(20)
        .orderBy(desc(sql`(${productPrices.compareAtPrice} - ${productPrices.price}) / ${productPrices.compareAtPrice}`));

      return c.json(createResponse(deals));

    } catch (error) {
      console.error('Get deals error:', error);
      return c.json(createError('Failed to get deals', 500), 500);
    }
  }
);

export default storefront;