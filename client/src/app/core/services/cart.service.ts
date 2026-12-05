import { Injectable, computed, signal } from '@angular/core';
import { CatalogProduct } from '../../data/products';
import { OrderItem } from '../models/api.models';

export interface CartLine extends CatalogProduct {
  qty: number;
}

const CART_KEY = 'tradetrust.cart';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly lines = signal<CartLine[]>(this.restore());
  readonly items = this.lines.asReadonly();
  readonly count = computed(() => this.lines().reduce((sum, item) => sum + item.qty, 0));
  readonly subtotal = computed(() =>
    this.lines().reduce((sum, item) => sum + item.price * item.qty, 0)
  );

  add(product: CatalogProduct): void {
    const current = this.lines();
    const existing = current.find((item) => item.id === product.id);
    this.setLines(
      existing
        ? current.map((item) =>
            item.id === product.id ? { ...item, qty: item.qty + 1 } : item
          )
        : [...current, { ...product, qty: 1 }]
    );
  }

  setQuantity(productId: string, qty: number): void {
    if (qty < 1) {
      this.remove(productId);
      return;
    }
    this.setLines(
      this.lines().map((item) => (item.id === productId ? { ...item, qty } : item))
    );
  }

  remove(productId: string): void {
    this.setLines(this.lines().filter((item) => item.id !== productId));
  }

  clear(): void {
    this.setLines([]);
  }

  toOrderItems(): OrderItem[] {
    return this.lines().map(({ id, name, price, qty }) => ({
      productId: id,
      name,
      price,
      qty
    }));
  }

  private setLines(lines: CartLine[]): void {
    this.lines.set(lines);
    localStorage.setItem(CART_KEY, JSON.stringify(lines));
  }

  private restore(): CartLine[] {
    if (typeof localStorage === 'undefined') return [];
    const stored = localStorage.getItem(CART_KEY);
    if (!stored) return [];
    try {
      const parsed: unknown = JSON.parse(stored);
      if (!Array.isArray(parsed)) throw new TypeError('Cart storage must be an array.');
      return parsed.filter(
        (item: unknown): item is CartLine =>
          typeof item === 'object' &&
          item !== null &&
          'id' in item &&
          'name' in item &&
          'price' in item &&
          'qty' in item &&
          'category' in item &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.price === 'number' &&
          typeof item.qty === 'number' &&
          typeof item.category === 'string'
      );
    } catch (error) {
      console.warn('Clearing invalid saved cart data.', error);
      localStorage.removeItem(CART_KEY);
      return [];
    }
  }
}
