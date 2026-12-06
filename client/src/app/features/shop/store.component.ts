import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogProduct } from '../../core/models/product.models';
import { ProductService, StorePage } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-store',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink],
  template: `
    <div class="shop-page">
      <header class="shop-header"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><nav><a routerLink="/products">Marketplace</a><a routerLink="/workspace/orders">Your orders</a></nav><a class="cart-link" routerLink="/cart">Your bag <span>{{ cart.count() }}</span></a></header>
      <main class="store-main">
        <div class="breadcrumb"><a routerLink="/products">Marketplace</a><span>/</span><b>Store</b></div>
        <p *ngIf="loading" role="status">Loading store…</p>
        <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
        <section *ngIf="store as page" class="store-header-card">
          <div class="store-logo">{{ page.merchant.logoUrl ? '' : page.merchant.storeName.charAt(0) }}<img *ngIf="page.merchant.logoUrl" [src]="page.merchant.logoUrl" [alt]="page.merchant.storeName + ' logo'" /></div>
          <div><p class="eyebrow">TRADETRUST MERCHANT</p><h1>{{ page.merchant.storeName }}</h1><p>{{ page.merchant.description || 'Shop products from this approved TradeTrust merchant.' }}</p><span *ngIf="page.merchant.city">{{ page.merchant.city }}</span></div>
        </section>
        <h2>Available products</h2>
        <section class="store-product-grid">
          <article *ngFor="let product of products">
            <a [routerLink]="['/products', product.slug]"><img [src]="product.imageUrl" [alt]="product.name" loading="lazy" /><h3>{{ product.name }}</h3></a>
            <p>{{ product.price | currency:'INR':'symbol':'1.0-0' }}</p>
            <button type="button" class="button button-outline" (click)="cart.add(product)">Add to bag</button>
          </article>
        </section>
        <nav *ngIf="pageCount > 1" class="catalog-pagination" aria-label="Store product pages">
          <button type="button" (click)="loadPage(page - 1)" [disabled]="page <= 1">Previous</button><span>Page {{ page }} of {{ pageCount }}</span><button type="button" (click)="loadPage(page + 1)" [disabled]="page >= pageCount">Next</button>
        </nav>
      </main>
    </div>
  `,
  styles: [`
    .store-main{max-width:1200px;margin:0 auto;padding:24px clamp(20px,5vw,64px) 72px}.store-header-card{display:flex;align-items:center;gap:24px;margin:24px 0 40px;padding:28px;border-radius:16px;background:var(--paper,#f7f5f0)}.store-header-card h1{margin:4px 0 8px;font-size:clamp(32px,5vw,48px)}.store-logo{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:#e6f6ef;color:#0b8a60;font-size:40px;font-weight:700;flex:none}.store-logo img{width:100%;height:100%;object-fit:cover}.store-product-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:22px}.store-product-grid article{padding:14px;border:1px solid #e4e9ec;border-radius:12px}.store-product-grid a{color:inherit;text-decoration:none}.store-product-grid img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px}.store-product-grid h3{min-height:48px}.store-product-grid .button{width:100%}@media(max-width:600px){.store-header-card{align-items:flex-start;flex-direction:column}.store-logo{width:72px;height:72px}}
  `]
})
export class StoreComponent implements OnInit {
  store: StorePage | null = null;
  products: CatalogProduct[] = [];
  page = 1;
  pageCount = 1;
  loading = true;
  error = '';
  private slug = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly productService: ProductService,
    readonly cart: CartService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.slug = params.get('slug') || '';
      this.loadPage(1);
    });
  }

  loadPage(page: number): void {
    if (!this.slug || page < 1) return;
    this.loading = true;
    this.error = '';
    this.productService.store(this.slug, page).subscribe({
      next: (result) => {
        this.store = result;
        this.products = result.products;
        this.page = result.pagination.page;
        this.pageCount = result.pagination.pages;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.error = errorMessage(error, 'This store could not be loaded.');
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }
}
