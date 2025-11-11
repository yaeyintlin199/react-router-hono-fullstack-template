import { Env, CACHE_TTL } from '../types';

export class CacheService {
  constructor(private env: Env) {}

  async get<T>(key: string): Promise<T | null> {
    try {
      const cached = await this.env.CACHE.get(key);
      if (cached) {
        return JSON.parse(cached) as T;
      }
      return null;
    } catch (error) {
      console.error('Cache get error:', error);
      return null;
    }
  }

  async set(key: string, value: any, ttl: number = CACHE_TTL.PRODUCT_DETAILS): Promise<void> {
    try {
      await this.env.CACHE.put(key, JSON.stringify(value), {
        expirationTtl: ttl,
      });
    } catch (error) {
      console.error('Cache set error:', error);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.env.CACHE.delete(key);
    } catch (error) {
      console.error('Cache delete error:', error);
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    // Note: KV doesn't support pattern deletion directly
    // In production, you might want to maintain a list of cache keys
    // or use a different approach for cache invalidation
    try {
      const list = await this.env.CACHE.list({ prefix: pattern });
      const deletePromises = list.keys.map(key => this.env.CACHE.delete(key.name));
      await Promise.all(deletePromises);
    } catch (error) {
      console.error('Cache invalidate pattern error:', error);
    }
  }

  generateKey(...parts: string[]): string {
    return parts.join(':');
  }

  // Product cache methods
  async getProduct(id: string) {
    return this.get(`product:${id}`);
  }

  async setProduct(id: string, product: any) {
    return this.set(`product:${id}`, product, CACHE_TTL.PRODUCT_DETAILS);
  }

  async deleteProduct(id: string) {
    return this.delete(`product:${id}`);
  }

  // Product listing cache methods
  async getProductList(filters: string) {
    return this.get(`products:list:${filters}`);
  }

  async setProductList(filters: string, products: any) {
    return this.set(`products:list:${filters}`, products, CACHE_TTL.PRODUCT_LISTINGS);
  }

  // Pricing cache methods
  async getPricing(productId: string, role: string) {
    return this.get(`pricing:${productId}:${role}`);
  }

  async setPricing(productId: string, role: string, pricing: any) {
    return this.set(`pricing:${productId}:${role}`, pricing, CACHE_TTL.ROLE_BASED_PRICING);
  }

  // Category cache methods
  async getCategories() {
    return this.get('categories:all');
  }

  async setCategories(categories: any) {
    return this.set('categories:all', categories, CACHE_TTL.CATEGORIES);
  }

  // Settings cache methods
  async getSetting(key: string) {
    return this.get(`setting:${key}`);
  }

  async setSetting(key: string, value: any) {
    return this.set(`setting:${key}`, value, CACHE_TTL.SETTINGS);
  }
}