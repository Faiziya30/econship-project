import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { CatalogProduct, PRODUCTS } from '../../data/products';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink],
  template: `
    <div class="shop-page">
      <header class="shop-header">
        <a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a>
        <nav><a routerLink="/products" class="active">Marketplace</a><a routerLink="/login">Your account</a></nav>
        <a class="cart-link" routerLink="/cart">Your bag <span>{{ cart.count() }}</span></a>
      </header>
      <section class="shop-hero">
        <div><p class="eyebrow"><span class="pulse-dot"></span> THE TRADETRUST MARKETPLACE</p><h1>Shop well.<br /><em>Build trust.</em></h1><p>Thoughtful everyday finds, with payment options that reflect your progress.</p></div>
        <div class="shop-hero-note"><span>01 — 07</span><b>Browse thoughtfully<br />checkout confidently.</b></div>
      </section>
      <div class="catalog-toolbar">
        <div><span class="eyebrow">CURATED FOR YOU</span><h2>Explore the collection <span>{{ visibleProducts.length.toString().padStart(2, '0') }}</span></h2></div>
        <div class="category-filters" aria-label="Filter products by category">
          <button *ngFor="let category of categories" type="button" [class.selected]="selectedCategory === category" (click)="selectedCategory = category">{{ category }}</button>
        </div>
      </div>
      <section class="product-grid">
        <article class="product-card" *ngFor="let product of visibleProducts; let index = index">
          <div class="product-visual" [attr.data-category]="categorySlug(product.category)">
            <span class="product-number">{{ (index + 1).toString().padStart(2, '0') }}</span>
            <span class="product-category">{{ product.category }}</span>
            <span class="product-monogram">{{ product.category.charAt(0) }}</span>
            <span class="product-badge" *ngIf="product.badge">{{ product.badge }}</span>
          </div>
          <div class="product-info">
            <div class="product-name-row"><h3>{{ product.name }}</h3><span>{{ product.price | currency:'INR':'symbol':'1.0-0' }}</span></div>
            <p>{{ product.description }}</p>
            <div class="product-credit"><span>↗</span>{{ product.creditHint }}</div>
            <div class="product-foot"><span>◷ {{ product.fulfillment }}</span><button type="button" (click)="addToCart(product)">Add to bag <b>+</b></button></div>
          </div>
        </article>
      </section>
      <footer class="shop-footer"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><span>Marketplace selections • Pricing in INR</span><a routerLink="/cart">View bag ({{ cart.count() }}) ↗</a></footer>
    </div>
  `
})
export class ProductsComponent {
  readonly categories = ['All', ...new Set(PRODUCTS.map((product) => product.category))];
  selectedCategory = 'All';

  constructor(readonly cart: CartService) {}

  get visibleProducts(): CatalogProduct[] {
    return this.selectedCategory === 'All'
      ? PRODUCTS
      : PRODUCTS.filter((product) => product.category === this.selectedCategory);
  }

  categorySlug(category: string): string {
    return category.toLowerCase().replace(/[^a-z]+/g, '-');
  }

  addToCart(product: CatalogProduct): void {
    this.cart.add(product);
  }
}
