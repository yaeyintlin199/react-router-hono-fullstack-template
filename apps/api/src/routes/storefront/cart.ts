import { Hono } from 'hono';
import { z } from 'zod';
import { validate, createResponse, createError } from '../../utils/validation';
import { auth, optionalAuth } from '../../middleware/auth';
import { CartMessage } from '../../durable-objects/cart';
import { eq, and } from 'drizzle-orm';

const cart = new Hono();

// Add to cart schema
const addToCartSchema = {
  body: z.object({
    productId: z.string(),
    variantId: z.string().optional(),
    quantity: z.number().min(1),
    customFields: z.record(z.any()).optional(),
  }),
};

// Update cart item schema
const updateCartItemSchema = {
  body: z.object({
    itemId: z.string(),
    quantity: z.number().min(1),
  }),
};

// Remove from cart schema
const removeFromCartSchema = {
  body: z.object({
    itemId: z.string(),
  }),
};

// Helper function to get cart DO stub
function getCartStub(c: any, cartId: string) {
  return c.env.CART_DO.get(c.env.CART_DO.idFromName(cartId));
}

// Helper function to get cart ID
function getCartId(user: any, sessionId?: string): string {
  if (user) {
    return `user:${user.id}`;
  }
  return `session:${sessionId || 'anonymous'}`;
}

// Get cart
cart.get('/',
  optionalAuth(),
  async (c) => {
    const user = c.get('user');
    const sessionId = c.req.header('X-Session-ID');
    
    const cartId = getCartId(user, sessionId);
    const cartStub = getCartStub(c, cartId);

    try {
      const response = await cartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({ type: 'get' }),
      }));

      const result = await response.json();
      return c.json(result);
    } catch (error) {
      console.error('Get cart error:', error);
      return c.json(createError('Failed to get cart', 500), 500);
    }
  }
);

// Add to cart
cart.post('/add',
  optionalAuth(),
  validate(addToCartSchema),
  async (c) => {
    const user = c.get('user');
    const sessionId = c.req.header('X-Session-ID');
    const { productId, variantId, quantity, customFields } = c.get('validatedBody');

    const cartId = getCartId(user, sessionId);
    const cartStub = getCartStub(c, cartId);

    try {
      // Get product pricing based on user role
      const { createDatabase } = await import('../../db');
      const { products, productPrices, eq, and } = await import('../../db/schema');
      const db = createDatabase(c.env);

      const userRole = user?.role || 'guest';

      // Get product
      const product = await db.select().from(products).where(eq(products.id, productId)).get();
      if (!product || product.status !== 'active') {
        return c.json(createError('Product not available', 404), 404);
      }

      // Check stock
      if (product.trackStock && product.stock < quantity) {
        return c.json(createError('Insufficient stock', 400), 400);
      }

      // Get pricing
      const pricing = await db
        .select()
        .from(productPrices)
        .where(
          and(
            eq(productPrices.productId, productId),
            eq(productPrices.role, userRole),
            eq(productPrices.isActive, true)
          )
        )
        .get();

      if (!pricing) {
        return c.json(createError('Pricing not available', 400), 400);
      }

      const response = await cartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({
          type: 'add',
          data: {
            productId,
            variantId,
            quantity,
            price: pricing.price,
            customFields,
          },
        }),
      }));

      const result = await response.json();
      return c.json(result);
    } catch (error) {
      console.error('Add to cart error:', error);
      return c.json(createError('Failed to add to cart', 500), 500);
    }
  }
);

// Update cart item
cart.put('/update/:itemId',
  optionalAuth(),
  validate(updateCartItemSchema),
  async (c) => {
    const user = c.get('user');
    const sessionId = c.req.header('X-Session-ID');
    const { itemId } = c.req.param();
    const { quantity } = c.get('validatedBody');

    const cartId = getCartId(user, sessionId);
    const cartStub = getCartStub(c, cartId);

    try {
      const response = await cartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({
          type: 'update',
          data: {
            itemId,
            quantity,
          },
        }),
      }));

      const result = await response.json();
      return c.json(result);
    } catch (error) {
      console.error('Update cart error:', error);
      return c.json(createError('Failed to update cart', 500), 500);
    }
  }
);

// Remove from cart
cart.delete('/remove/:itemId',
  optionalAuth(),
  async (c) => {
    const user = c.get('user');
    const sessionId = c.req.header('X-Session-ID');
    const { itemId } = c.req.param();

    const cartId = getCartId(user, sessionId);
    const cartStub = getCartStub(c, cartId);

    try {
      const response = await cartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({
          type: 'remove',
          data: { itemId },
        }),
      }));

      const result = await response.json();
      return c.json(result);
    } catch (error) {
      console.error('Remove from cart error:', error);
      return c.json(createError('Failed to remove from cart', 500), 500);
    }
  }
);

// Clear cart
cart.delete('/clear',
  optionalAuth(),
  async (c) => {
    const user = c.get('user');
    const sessionId = c.req.header('X-Session-ID');

    const cartId = getCartId(user, sessionId);
    const cartStub = getCartStub(c, cartId);

    try {
      const response = await cartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({ type: 'clear' }),
      }));

      const result = await response.json();
      return c.json(result);
    } catch (error) {
      console.error('Clear cart error:', error);
      return c.json(createError('Failed to clear cart', 500), 500);
    }
  }
);

// Merge cart (when guest user logs in)
cart.post('/merge',
  auth(),
  validate({
    body: z.object({
      guestCartId: z.string(),
    }),
  }),
  async (c) => {
    const user = c.get('user');
    const { guestCartId } = c.get('validatedBody');

    const userCartId = getCartId(user);
    const userCartStub = getCartStub(c, userCartId);
    const guestCartStub = getCartStub(c, guestCartId);

    try {
      // Get guest cart
      const guestResponse = await guestCartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({ type: 'get' }),
      }));

      const guestResult = await guestResponse.json();
      
      if (!guestResult.success || !guestResult.data?.items?.length) {
        return c.json(createResponse(null, 'No items to merge'));
      }

      // Merge into user cart
      const response = await userCartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({
          type: 'merge',
          data: { items: guestResult.data.items },
        }),
      }));

      const result = await response.json();

      // Clear guest cart
      await guestCartStub.fetch(new Request('https://cart-do', {
        method: 'POST',
        body: JSON.stringify({ type: 'clear' }),
      }));

      return c.json(result);
    } catch (error) {
      console.error('Merge cart error:', error);
      return c.json(createError('Failed to merge cart', 500), 500);
    }
  }
);

export default cart;