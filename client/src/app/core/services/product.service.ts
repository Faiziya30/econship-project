import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CatalogProduct } from '../models/product.models';

export interface ProductSearch {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: string;
  page?: number;
  limit?: number;
}

export interface ProductPage {
  products: CatalogProduct[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export interface ProductReview {
  _id: string;
  rating: number;
  title?: string;
  body?: string;
  verifiedPurchase: boolean;
  createdAt: string;
  photos?: string[];
  helpful?: number;
}

export interface ProductDetail extends CatalogProduct {
  images: string[];
  specs: Record<string, string>;
  merchant?: ApiProduct['merchantId'];
  reviews: ProductReview[];
}

export interface StorePage {
  merchant: { storeName: string; slug: string; logoUrl?: string; description?: string; city?: string; rating?: number };
  products: CatalogProduct[];
  pagination: ProductPage['pagination'];
}

export interface MerchantProductInput {
  title: string;
  description: string;
  category: string;
  brand?: string;
  images?: string[];
  price: number;
  mrp: number;
  stock: number;
  sku?: string;
  tags?: string[];
  status?: 'active' | 'draft' | 'archived';
}

interface ApiProduct {
  _id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  brand?: string;
  images?: string[];
  price: number;
  mrp: number;
  stock: number;
  rating?: number;
  reviewCount?: number;
  status?: 'active' | 'draft' | 'archived';
  specs?: Record<string, string> | Map<string, string>;
  merchantId?: { storeName: string; slug: string; logoUrl?: string; city?: string };
}

interface ApiPage<T> {
  products: T[];
  pagination: ProductPage['pagination'];
}

interface ApiStorePage {
  merchant: StorePage['merchant'];
  products: ApiProduct[];
  pagination: ProductPage['pagination'];
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly baseUrl = `${environment.apiUrl}/products`;

  constructor(private readonly http: HttpClient) {}

  search(query: ProductSearch): Observable<ProductPage> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    });
    return this.http
      .get<ApiPage<ApiProduct>>(this.baseUrl, { params })
      .pipe(map((response) => ({
        products: response.products.map((product) => this.mapProduct(product)),
        pagination: response.pagination
      })));
  }

  categories(): Observable<string[]> {
    return this.http.get<{ categories: string[] }>(`${this.baseUrl}/categories`).pipe(map((response) => response.categories));
  }

  product(slug: string): Observable<ProductDetail> {
    return this.http.get<{ product: ApiProduct }>(`${this.baseUrl}/${encodeURIComponent(slug)}`).pipe(
      map(({ product }) => ({
        ...this.mapProduct(product),
        images: product.images ?? [],
        specs: this.mapSpecs(product.specs),
        merchant: product.merchantId,
        reviews: []
      }))
    );
  }

  suggestions(query: string): Observable<Array<{ text: string; slug: string; inStock: boolean }>> {
    return this.http.get<{ suggestions: Array<{ text: string; slug: string; inStock: boolean }> }>(
      `${this.baseUrl}/suggestions`, { params: { q: query } }
    ).pipe(map((response) => response.suggestions));
  }

  recordSearch(query: string): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${environment.apiUrl}/searches`, { query });
  }

  recentSearches(): Observable<string[]> {
    return this.http.get<{ searches: Array<{ query: string }> }>(`${environment.apiUrl}/searches/recent`)
      .pipe(map((response) => response.searches.map((item) => item.query)));
  }

  trendingSearches(): Observable<string[]> {
    return this.http.get<{ searches: Array<{ query: string }> }>(`${environment.apiUrl}/searches/trending`)
      .pipe(map((response) => response.searches.map((item) => item.query)));
  }

  wishlist(): Observable<{ products: ApiProduct[] }> {
    return this.http.get<{ products: ApiProduct[] }>(`${environment.apiUrl}/wishlist`);
  }

  saveWishlist(productId: string): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${environment.apiUrl}/wishlist`, { productId });
  }

  removeWishlist(productId: string): Observable<{ success: boolean }> {
    return this.http.delete<{ success: boolean }>(`${environment.apiUrl}/wishlist/${encodeURIComponent(productId)}`);
  }

  stockAlert(productId: string): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${this.baseUrl}/${encodeURIComponent(productId)}/stock-alert`, {});
  }

  submitReview(productId: string, review: { rating: number; title: string; body: string; photos: string[] }): Observable<{ success: boolean; review: ProductReview }> {
    return this.http.post<{ success: boolean; review: ProductReview }>(`${this.baseUrl}/${encodeURIComponent(productId)}/reviews`, review);
  }

  helpfulReview(reviewId: string): Observable<{ success: boolean; helpful: number; voted: boolean }> {
    return this.http.post<{ success: boolean; helpful: number; voted: boolean }>(`${environment.apiUrl}/reviews/${encodeURIComponent(reviewId)}/helpful`, {});
  }

  reviews(productId: string, page = 1): Observable<{ reviews: ProductReview[]; pagination: ProductPage['pagination'] }> {
    return this.http.get<{ reviews: ProductReview[]; pagination: ProductPage['pagination'] }>(
      `${this.baseUrl}/${encodeURIComponent(productId)}/reviews`,
      { params: { page, limit: 10 } }
    );
  }

  store(slug: string, page = 1): Observable<StorePage> {
    return this.http.get<ApiStorePage>(`${environment.apiUrl}/merchants/store/${encodeURIComponent(slug)}`, {
      params: { page, limit: 12 }
    }).pipe(map((response) => ({
      ...response,
      products: response.products.map((product) => this.mapProduct(product))
    })));
  }

  merchantProducts(page = 1, status?: string): Observable<ProductPage> {
    let params = new HttpParams().set('page', page).set('limit', 20);
    if (status) params = params.set('status', status);
    return this.http.get<ApiPage<ApiProduct>>(`${environment.apiUrl}/merchant/products`, { params })
      .pipe(map((response) => ({
        products: response.products.map((product) => this.mapProduct(product)),
        pagination: response.pagination
      })));
  }

  createMerchantProduct(product: MerchantProductInput): Observable<{ success: boolean; product: ApiProduct }> {
    return this.http.post<{ success: boolean; product: ApiProduct }>(`${environment.apiUrl}/merchant/products`, product);
  }

  updateMerchantProduct(id: string, changes: Partial<MerchantProductInput>): Observable<{ success: boolean; product: ApiProduct }> {
    return this.http.patch<{ success: boolean; product: ApiProduct }>(`${environment.apiUrl}/merchant/products/${encodeURIComponent(id)}`, changes);
  }

  deleteMerchantProduct(id: string): Observable<{ success: boolean }> {
    return this.http.delete<{ success: boolean }>(`${environment.apiUrl}/merchant/products/${encodeURIComponent(id)}`);
  }

  adjustMerchantStock(id: string, adjustment: number): Observable<{ success: boolean; product: ApiProduct }> {
    return this.http.patch<{ success: boolean; product: ApiProduct }>(
      `${environment.apiUrl}/merchant/products/${encodeURIComponent(id)}/stock`,
      { adjustment }
    );
  }

  private mapProduct(product: ApiProduct): CatalogProduct {
    const images = product.images ?? [];
    return {
      id: product._id,
      slug: product.slug,
      name: product.title,
      price: product.price,
      originalPrice: product.mrp,
      description: product.description,
      category: product.category,
      badge: product.brand || 'TradeTrust marketplace',
      brand: product.brand ?? '',
      imageUrl: images[0] || 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=960&q=80',
      images,
      rating: product.rating ?? 0,
      reviewCount: product.reviewCount ?? 0,
      stock: product.stock,
      status: product.status,
      minimumScore: 0,
      merchant: product.merchantId
    };
  }

  private mapSpecs(specs: ApiProduct['specs']): Record<string, string> {
    if (!specs) return {};
    if (specs instanceof Map) return Object.fromEntries(specs);
    return specs;
  }
}
