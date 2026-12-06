import { HttpClient } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { CatalogProduct } from '../models/product.models';
import { OrderItem } from '../models/api.models';

export interface CartLine extends CatalogProduct {
  qty: number;
}

const CART_KEY = 'tradetrust.cart';
const GUEST_CART_KEY = 'tradetrust.cart.guest';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly lines = signal<CartLine[]>(this.restore());
  readonly items = this.lines.asReadonly();
  readonly count = computed(() => this.lines().reduce((sum, item) => sum + item.qty, 0));
  readonly subtotal = computed(() =>
    this.lines().reduce((sum, item) => sum + item.price * item.qty, 0)
  );
  private syncTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly http: HttpClient, private readonly auth: AuthService) {}

  mergeGuestCart() {
    const items = this.lines().map(({ id, qty }) => ({ productId: id, qty }));
    const request = localStorage.getItem(GUEST_CART_KEY) === '1'
      ? this.http.post<{ success: boolean; items: Array<{ productId: string; qty: number; product: Record<string, unknown> }> }>(`${environment.apiUrl}/cart/merge`, { items })
      : this.http.get<{ success: boolean; items: Array<{ productId: string; qty: number; product: Record<string, unknown> }> }>(`${environment.apiUrl}/cart`);
    return request.pipe(tap(({ items: serverItems }) => {
      const localById = new Map(this.lines().map((item) => [item.id, item]));
      const merged = serverItems.map(({ productId, qty, product }) => ({
        ...(localById.get(productId) || this.productFromApi(product, productId)),
        qty
      }));
      this.lines.set(merged);
      localStorage.setItem(CART_KEY, JSON.stringify(merged));
      localStorage.removeItem(GUEST_CART_KEY);
    }));
  }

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
    if (this.auth.user()?.role === 'customer') this.scheduleServerSync();
    else localStorage.setItem(GUEST_CART_KEY, '1');
  }

  private scheduleServerSync(): void {
    if (this.auth.user()?.role !== 'customer') return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.http.put(`${environment.apiUrl}/cart`, {
        items: this.lines().map(({ id, qty }) => ({ productId: id, qty }))
      }).subscribe({ error: (error: unknown) => console.warn('Cart sync failed.', error) });
    }, 250);
  }

  private productFromApi(product: Record<string, unknown>, id: string): CatalogProduct {
    const images = Array.isArray(product['images']) ? product['images'] as string[] : [];
    const merchant = typeof product['merchantId'] === 'object' && product['merchantId'] !== null
      ? product['merchantId'] as CatalogProduct['merchant']
      : undefined;
    return {
      id,
      slug: String(product['slug'] || ''),
      name: String(product['title'] || 'Marketplace item'),
      price: Number(product['price'] || 0),
      originalPrice: Number(product['mrp'] || product['price'] || 0),
      description: String(product['description'] || ''),
      category: String(product['category'] || 'Marketplace'),
      brand: String(product['brand'] || ''),
      badge: String(product['brand'] || 'TradeTrust marketplace'),
      imageUrl: images[0] || '',
      images,
      rating: Number(product['rating'] || 0),
      reviewCount: Number(product['reviewCount'] || 0),
      stock: Number(product['stock'] || 0),
      status: 'active',
      minimumScore: 0,
      merchant
    };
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
          /^[a-f\d]{24}$/i.test(item.id) &&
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
