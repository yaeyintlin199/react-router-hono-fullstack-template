import { CartData, CartItem } from '../types';

export interface CartMessage {
  type: 'get' | 'add' | 'update' | 'remove' | 'clear' | 'merge';
  data?: any;
}

export class CartDurableObject implements DurableObject {
  private cart: CartData | null = null;
  private storage: DurableObjectStorage;

  constructor(state: DurableObjectState) {
    this.storage = state.storage;
  }

  private async ensureCart(): Promise<CartData> {
    if (!this.cart) {
      const stored = await this.storage.get<CartData>('cart');
      if (stored) {
        this.cart = stored;
      } else {
        this.cart = {
          id: crypto.randomUUID(),
          items: [],
          subtotal: 0,
          tax: 0,
          total: 0,
          currency: 'USD',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
      }
    }
    return this.cart;
  }

  private async saveCart(): Promise<void> {
    if (this.cart) {
      this.cart.updatedAt = Date.now();
      await this.storage.put('cart', this.cart);
    }
  }

  private calculateTotals(): void {
    if (!this.cart) return;

    this.cart.subtotal = this.cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    this.cart.tax = this.cart.subtotal * 0.08; // 8% tax
    this.cart.total = this.cart.subtotal + this.cart.tax;
  }

  private findItemIndex(productId: string, variantId?: string): number {
    if (!this.cart) return -1;
    
    return this.cart.items.findIndex(item => 
      item.productId === productId && 
      item.variantId === variantId
    );
  }

  async fetch(request: Request): Promise<Response> {
    try {
      const message: CartMessage = await request.json();
      await this.ensureCart();

      switch (message.type) {
        case 'get':
          return new Response(JSON.stringify({ success: true, data: this.cart }));

        case 'add':
          return this.handleAdd(message.data);

        case 'update':
          return this.handleUpdate(message.data);

        case 'remove':
          return this.handleRemove(message.data);

        case 'clear':
          return this.handleClear();

        case 'merge':
          return this.handleMerge(message.data);

        default:
          return new Response(
            JSON.stringify({ success: false, error: 'Invalid message type' }),
            { status: 400 }
          );
      }
    } catch (error) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        }),
        { status: 500 }
      );
    }
  }

  private async handleAdd(data: {
    productId: string;
    variantId?: string;
    quantity: number;
    price: number;
    customFields?: Record<string, any>;
  }): Promise<Response> {
    if (!this.cart || !data || data.quantity <= 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid data' }),
        { status: 400 }
      );
    }

    const existingItemIndex = this.findItemIndex(data.productId, data.variantId);

    if (existingItemIndex >= 0) {
      // Update existing item quantity
      this.cart.items[existingItemIndex].quantity += data.quantity;
    } else {
      // Add new item
      const newItem: CartItem = {
        id: crypto.randomUUID(),
        ...data,
      };
      this.cart.items.push(newItem);
    }

    this.calculateTotals();
    await this.saveCart();

    return new Response(JSON.stringify({ 
      success: true, 
      data: this.cart,
      message: 'Item added to cart'
    }));
  }

  private async handleUpdate(data: {
    itemId: string;
    quantity: number;
  }): Promise<Response> {
    if (!this.cart || !data || data.quantity <= 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid data' }),
        { status: 400 }
      );
    }

    const itemIndex = this.cart.items.findIndex(item => item.id === data.itemId);
    
    if (itemIndex < 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Item not found' }),
        { status: 404 }
      );
    }

    this.cart.items[itemIndex].quantity = data.quantity;
    this.calculateTotals();
    await this.saveCart();

    return new Response(JSON.stringify({ 
      success: true, 
      data: this.cart,
      message: 'Cart updated'
    }));
  }

  private async handleRemove(data: { itemId: string }): Promise<Response> {
    if (!this.cart || !data) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid data' }),
        { status: 400 }
      );
    }

    const itemIndex = this.cart.items.findIndex(item => item.id === data.itemId);
    
    if (itemIndex < 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Item not found' }),
        { status: 404 }
      );
    }

    this.cart.items.splice(itemIndex, 1);
    this.calculateTotals();
    await this.saveCart();

    return new Response(JSON.stringify({ 
      success: true, 
      data: this.cart,
      message: 'Item removed from cart'
    }));
  }

  private async handleClear(): Promise<Response> {
    if (!this.cart) {
      return new Response(
        JSON.stringify({ success: false, error: 'Cart not found' }),
        { status: 404 }
      );
    }

    this.cart.items = [];
    this.calculateTotals();
    await this.saveCart();

    return new Response(JSON.stringify({ 
      success: true, 
      data: this.cart,
      message: 'Cart cleared'
    }));
  }

  private async handleMerge(data: { items: CartItem[] }): Promise<Response> {
    if (!this.cart || !data || !Array.isArray(data.items)) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid data' }),
        { status: 400 }
      );
    }

    // Merge items from guest cart with authenticated user cart
    for (const guestItem of data.items) {
      const existingItemIndex = this.findItemIndex(guestItem.productId, guestItem.variantId);
      
      if (existingItemIndex >= 0) {
        // Add quantities
        this.cart.items[existingItemIndex].quantity += guestItem.quantity;
      } else {
        // Add new item
        this.cart.items.push({
          ...guestItem,
          id: crypto.randomUUID(), // Generate new ID to avoid conflicts
        });
      }
    }

    this.calculateTotals();
    await this.saveCart();

    return new Response(JSON.stringify({ 
      success: true, 
      data: this.cart,
      message: 'Cart merged successfully'
    }));
  }
}