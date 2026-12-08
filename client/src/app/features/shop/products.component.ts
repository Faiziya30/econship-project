import { CommonModule, CurrencyPipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { CustomerService } from '../../core/services/customer.service';
import { errorMessage } from '../../core/utils/error-message';
import { CatalogProduct } from '../../core/models/product.models';
import { ProductService } from '../../core/services/product.service';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DecimalPipe, FormsModule, RouterLink],
  template: `
    <div class="shop-page products-page">
      <header class="shop-header">
        <a class="brand" routerLink="/" aria-label="TradeTrust home"><span class="brand-mark">T</span><span>tradetrust</span></a>
        <nav aria-label="Main navigation"><a routerLink="/products" class="active">Marketplace</a><a [routerLink]="auth.isAuthenticated() ? '/workspace/dashboard' : '/login'">Your account</a></nav>
        <button class="cart-link products-cart-link" type="button" (click)="openCart()" aria-label="Open shopping bag">
          Your bag <span>{{ cart.count() }}</span>
        </button>
      </header>

      <section class="shop-hero products-hero">
        <div><p class="eyebrow"><span class="pulse-dot"></span> THE TRADETRUST MARKETPLACE</p><h1>Shop well.<br /><em>Build trust.</em></h1><p>Thoughtful everyday finds, with payment options that reflect your progress.</p></div>
        <div class="shop-hero-note"><span>01 — 07</span><b>Browse thoughtfully<br />checkout confidently.</b></div>
      </section>

      <main class="products-main">
        <div class="catalog-disclosure" role="note">
          <svg class="icon" aria-hidden="true"><use href="#icon-info" /></svg>
          <span>Product photos, prices, discounts and ratings are illustrative catalog content. Your actual payment eligibility is checked securely at checkout.</span>
        </div>

        <section class="catalog-sticky" aria-label="Product filters">
          <div class="catalog-heading">
            <div><span class="eyebrow">CURATED FOR YOU</span><h2>Explore the collection <span>{{ resultCount.toString().padStart(2, '0') }}</span></h2></div>
            <label class="catalog-search">
              <svg class="icon" aria-hidden="true"><use href="#icon-search" /></svg>
              <input type="search" [ngModel]="searchQuery" (ngModelChange)="searchQuery = $event; scheduleSearch()" placeholder="Search the collection" aria-label="Search products" />
            </label>
            <div class="search-assist" *ngIf="searchSuggestions.length || recentSearches.length || trendingSearches.length">
              <a *ngFor="let suggestion of searchSuggestions" [routerLink]="['/products', suggestion.slug]">{{ suggestion.text }}<small *ngIf="!suggestion.inStock"> ? out of stock</small></a>
              <button *ngFor="let query of recentSearches" type="button" (click)="selectSearch(query)">Recent: {{ query }}</button>
              <button *ngFor="let query of trendingSearches" type="button" (click)="selectSearch(query)">Trending: {{ query }}</button>
            </div>
          </div>
          <div class="catalog-controls">
            <div class="category-filters" aria-label="Filter products by category">
              <button *ngFor="let category of categories" type="button" [class.selected]="selectedCategory === category" [attr.aria-pressed]="selectedCategory === category" (click)="selectCategory(category)">{{ formatCategory(category) }}</button>
            </div>
            <div class="catalog-control-row">
              <label class="catalog-select-label">Sort
                <select [ngModel]="sortBy" (ngModelChange)="sortBy = $event; applyFilters()" aria-label="Sort products">
                  <option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="rating">Top rated</option><option value="newest">Newest</option>
                </select>
              </label>
              <div class="price-range">
                <span>Price <b>{{ minimumPrice | currency:'INR':'symbol':'1.0-0' }} – {{ maximumPrice | currency:'INR':'symbol':'1.0-0' }}</b></span>
                <label><span class="sr-only">Minimum price</span><input type="range" [min]="catalogMinimum" [max]="maximumPrice" step="500" [ngModel]="minimumPrice" (ngModelChange)="setMinimumPrice($event)" aria-label="Minimum product price" /></label>
                <label><span class="sr-only">Maximum price</span><input type="range" [min]="minimumPrice" [max]="catalogMaximum" step="500" [ngModel]="maximumPrice" (ngModelChange)="setMaximumPrice($event)" aria-label="Maximum product price" /></label>
              </div>
            </div>
          </div>
        </section>

        <div class="catalog-results" aria-live="polite">
          <p>{{ resultCount }} thoughtfully selected {{ resultCount === 1 ? 'piece' : 'pieces' }}<span *ngIf="searchQuery"> for “{{ searchQuery }}”</span></p>
          <button *ngIf="hasActiveFilters" type="button" (click)="clearFilters()">Clear filters</button>
        </div>

        <section class="product-grid product-grid-premium" aria-label="Marketplace products">
          <ng-container *ngIf="catalogLoading; else productResults">
            <article *ngFor="let placeholder of skeletonCards" class="product-card product-card-skeleton" aria-hidden="true">
              <div class="product-media-skeleton"></div><div class="product-info-skeleton"><i></i><i></i><i></i><i></i></div>
            </article>
          </ng-container>
          <ng-template #productResults>
            <p *ngIf="catalogError" class="form-error" role="alert">{{ catalogError }}</p>
            <article class="product-card product-card-premium" *ngFor="let product of pagedProducts; trackBy: trackProduct" [attr.data-product-id]="product.id">
              <div class="product-visual product-visual-premium" [attr.data-category]="categorySlug(product.category)">
                <span class="product-image-skeleton" [class.image-ready]="imageLoaded.has(product.id)" [class.image-failed]="imageFailed.has(product.id)"></span>
                <img [src]="product.imageUrl" [alt]="product.name" loading="lazy" decoding="async" (load)="markImageLoaded(product.id)" (error)="onImageError($event, product.category); markImageFailed(product.id)" [class.image-hidden]="imageFailed.has(product.id)" [class.image-loaded]="imageLoaded.has(product.id)" />
                <span class="product-number">{{ formatCategory(product.category) }}</span>
                <span class="product-badge product-badge-premium">{{ product.badge }}</span>
                <span class="discount-badge">−{{ discountPercent(product) }}%</span>
                <button class="wishlist-button" type="button" [class.wishlisted]="isWishlisted(product.id)" (click)="toggleWishlist(product, $event)" [attr.aria-label]="isWishlisted(product.id) ? 'Remove ' + product.name + ' from wishlist' : 'Add ' + product.name + ' to wishlist'" [attr.aria-pressed]="isWishlisted(product.id)">
                  <svg class="icon" aria-hidden="true"><use href="#icon-heart" /></svg>
                </button>
                <button class="quick-view-trigger" type="button" (click)="openQuickView(product)">Quick view <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button>
              </div>
              <div class="product-info product-info-premium">
                <div class="product-rating" [attr.aria-label]="product.rating + ' out of 5 stars, ' + product.reviewCount + ' illustrative reviews'">
                  <span class="rating-stars" aria-hidden="true"><svg *ngFor="let star of stars" class="icon" [class.star-muted]="star > product.rating" aria-hidden="true"><use href="#icon-star" /></svg></span>
                  <b>{{ product.rating | number:'1.1-1' }}</b><span>({{ product.reviewCount }})</span>
                </div>
                <div class="product-name-row"><h3><a [routerLink]="['/products', product.slug]">{{ product.name }}</a></h3></div>
                <p class="product-description">{{ product.description }}</p>
                <div class="product-price-row"><strong>{{ product.price | currency:'INR':'symbol':'1.0-0' }}</strong><del>{{ product.originalPrice | currency:'INR':'symbol':'1.0-0' }}</del><span class="price-save">Save {{ product.originalPrice - product.price | currency:'INR':'symbol':'1.0-0' }}</span></div>
                <div class="eligibility-chip" [class.eligible]="meetsScoreGuide(product)" [class.needs-score]="needsHigherScore(product)" [class.score-unknown]="!hasTrustScore" [attr.aria-label]="eligibilityLabel(product)">
                  <svg class="icon" aria-hidden="true"><use [attr.href]="meetsScoreGuide(product) ? '#icon-check' : '#icon-gauge'" /></svg><span>{{ eligibilityLabel(product) }}</span>
                </div>
                <div class="product-foot product-foot-premium"><span><svg class="icon" aria-hidden="true"><use href="#icon-clock" /></svg>{{ product.fulfillment }}</span>
                  <button type="button" [class.added]="addedProductId === product.id" (click)="addToCart(product)">
                    <ng-container *ngIf="addedProductId === product.id; else addLabel"><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg> Added</ng-container>
                    <ng-template #addLabel>Add to bag <svg class="icon" aria-hidden="true"><use href="#icon-plus" /></svg></ng-template>
                  </button>
                </div>
              </div>
            </article>
          </ng-template>
        </section>

        <section *ngIf="!catalogLoading && !filteredProducts.length" class="catalog-empty">
          <span><svg class="icon" aria-hidden="true"><use href="#icon-search" /></svg></span><h2>No matches just yet.</h2><p>Try a different search or widen your filters to explore more of the collection.</p><button class="button button-green" type="button" (click)="clearFilters()">Clear filters</button>
        </section>

        <nav *ngIf="pageCount > 1" class="catalog-pagination" aria-label="Product pages">
          <button type="button" (click)="setPage(currentPage - 1)" [disabled]="currentPage === 1" aria-label="Previous page"><svg class="icon" aria-hidden="true"><use href="#icon-chevron-left" /></svg></button>
          <ng-container *ngFor="let page of paginationItems">
            <span *ngIf="page === null" class="pagination-ellipsis" aria-hidden="true">…</span>
            <button *ngIf="page !== null" type="button" [class.current]="page === currentPage" [attr.aria-current]="page === currentPage ? 'page' : null" [attr.aria-label]="'Page ' + page" (click)="setPage(page)">{{ page }}</button>
          </ng-container>
          <button type="button" (click)="setPage(currentPage + 1)" [disabled]="currentPage === pageCount" aria-label="Next page"><svg class="icon" aria-hidden="true"><use href="#icon-chevron-right" /></svg></button>
          <span>Page {{ currentPage }} of {{ pageCount }}</span>
        </nav>
      </main>

      <footer class="shop-footer"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><span>Marketplace selections · Pricing in INR</span><button type="button" (click)="openCart()">View bag ({{ cart.count() }}) <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button></footer>

      <div *ngIf="quickViewProduct as product" class="shop-modal-backdrop" (click)="closeQuickView()">
        <section class="quick-view-modal" role="dialog" aria-modal="true" [attr.aria-label]="'Quick view: ' + product.name" (click)="$event.stopPropagation()">
          <button class="shop-modal-close" type="button" (click)="closeQuickView()" aria-label="Close quick view"><svg class="icon" aria-hidden="true"><use href="#icon-x" /></svg></button>
          <div class="quick-view-image"><img [src]="product.imageUrl" [alt]="product.name" (load)="markImageLoaded(product.id)" (error)="onImageError($event, product.category); markImageFailed(product.id)" [class.image-hidden]="imageFailed.has(product.id)" [class.image-loaded]="imageLoaded.has(product.id)" /><span>{{ formatCategory(product.category) }}</span></div>
          <div class="quick-view-copy"><p class="eyebrow">{{ product.category }} · {{ product.badge }}</p><h2>{{ product.name }}</h2>
            <div class="product-rating"><span class="rating-stars" aria-hidden="true"><svg *ngFor="let star of stars" class="icon" [class.star-muted]="star > product.rating"><use href="#icon-star" /></svg></span><b>{{ product.rating | number:'1.1-1' }}</b><span>({{ product.reviewCount }} illustrative reviews)</span></div>
            <p class="quick-view-description">{{ product.description }}</p>
            <div class="product-price-row"><strong>{{ product.price | currency:'INR':'symbol':'1.0-0' }}</strong><del>{{ product.originalPrice | currency:'INR':'symbol':'1.0-0' }}</del><span class="discount-badge-inline">−{{ discountPercent(product) }}%</span></div>
            <div class="eligibility-chip" [class.eligible]="meetsScoreGuide(product)" [class.needs-score]="needsHigherScore(product)" [class.score-unknown]="!hasTrustScore">{{ eligibilityLabel(product) }}</div>
            <button type="button" class="button button-green quick-view-add" (click)="addToCart(product)">{{ addedProductId === product.id ? 'Added to your bag ✓' : 'Add to bag' }} <svg class="icon" aria-hidden="true"><use [attr.href]="addedProductId === product.id ? '#icon-check' : '#icon-plus'" /></svg></button>
          </div>
        </section>
      </div>

      <div *ngIf="cartOpen" class="shop-drawer-backdrop" (click)="closeCart()">
        <aside class="mini-cart-drawer" role="dialog" aria-modal="true" aria-label="Your shopping bag" (click)="$event.stopPropagation()">
          <header><div><p class="eyebrow">YOUR SELECTION</p><h2>Your bag <span>{{ cart.count() }}</span></h2></div><button type="button" (click)="closeCart()" aria-label="Close shopping bag"><svg class="icon" aria-hidden="true"><use href="#icon-x" /></svg></button></header>
          <div *ngIf="cart.items().length; else emptyMiniCart" class="mini-cart-lines">
            <article *ngFor="let item of cart.items()" class="mini-cart-line">
              <div class="mini-cart-image"><img [src]="item.imageUrl" [alt]="item.name" loading="lazy" (load)="markImageLoaded(item.id)" (error)="markImageFailed(item.id)" [class.image-hidden]="imageFailed.has(item.id)" [class.image-loaded]="imageLoaded.has(item.id)" /></div>
              <div><b>{{ item.name }}</b><small>{{ item.price | currency:'INR':'symbol':'1.0-0' }} each</small><span class="mini-cart-quantity"><button type="button" (click)="cart.setQuantity(item.id, item.qty - 1)" [attr.aria-label]="'Remove one ' + item.name">−</button>{{ item.qty }}<button type="button" (click)="cart.setQuantity(item.id, item.qty + 1)" [attr.aria-label]="'Add one ' + item.name">+</button></span></div>
              <strong>{{ item.price * item.qty | currency:'INR':'symbol':'1.0-0' }}</strong>
            </article>
          </div>
          <ng-template #emptyMiniCart><div class="mini-cart-empty"><span><svg class="icon" aria-hidden="true"><use href="#icon-wallet" /></svg></span><h3>Your bag is taking a breather.</h3><p>Find something worth looking forward to in the marketplace.</p><button class="button button-outline" type="button" (click)="closeCart()">Keep exploring</button></div></ng-template>
          <footer *ngIf="cart.items().length">
            <div class="mini-cart-total"><span>Subtotal</span><strong>{{ cart.subtotal() | currency:'INR':'symbol':'1.0-0' }}</strong></div>
            <label class="pay-later-toggle"><span><b>Pay later</b><small>Score 70+ guide · confirmed at checkout</small></span><input type="checkbox" [(ngModel)]="payLaterSelected" aria-label="Choose pay later at checkout" /><i aria-hidden="true"></i></label>
            <p *ngIf="payLaterSelected && hasTrustScore && trustScore! < 70" class="pay-later-note" role="status">Your current score is {{ trustScore }}. Pay-later options are confirmed by the service at checkout.</p>
            <p *ngIf="scoreError" class="pay-later-note" role="status">{{ scoreError }}</p>
            <button class="button button-green full-width mini-cart-checkout" type="button" (click)="goToCheckout()">Continue to checkout <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button>
            <button class="mini-cart-continue" type="button" (click)="closeCart()">Continue exploring</button>
          </footer>
        </aside>
      </div>
    </div>
  `
})
export class ProductsComponent implements OnInit, OnDestroy {
  categories = ['All'];
  products: CatalogProduct[] = [];
  readonly stars = [1, 2, 3, 4, 5];
  readonly skeletonCards = [1, 2, 3, 4, 5, 6, 7, 8];
  readonly catalogMinimum = 0;
  readonly catalogMaximum = 100000;
  selectedCategory = 'All';
  searchQuery = '';
  searchSuggestions: Array<{ text: string; slug: string; inStock: boolean }> = [];
  recentSearches: string[] = [];
  trendingSearches: string[] = [];
  sortBy = 'featured';
  minimumPrice = this.catalogMinimum;
  maximumPrice = this.catalogMaximum;
  currentPage = 1;
  catalogLoading = true;
  quickViewProduct: CatalogProduct | null = null;
  cartOpen = false;
  payLaterSelected = false;
  addedProductId: string | null = null;
  trustScore: number | null = null;
  scoreLoading = false;
  scoreError = '';
  catalogError = '';
  resultCount = 0;
  readonly imageLoaded = new Set<string>();
  readonly imageFailed = new Set<string>();
  private readonly wishlistedIds = new Set<string>(this.restoreWishlist());
  private addedTimer?: ReturnType<typeof setTimeout>;
  private searchTimer?: ReturnType<typeof setTimeout>;

  constructor(
    readonly cart: CartService,
    readonly auth: AuthService,
    private readonly customers: CustomerService,
    private readonly productService: ProductService,
    private readonly router: Router,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadCategories();
    this.loadProducts();
    this.productService.trendingSearches().subscribe({ next: (queries) => { this.trendingSearches = queries.slice(0, 5); } });

    const customerId = this.auth.customerId();
    if (!customerId) return;
    this.productService.wishlist().subscribe({
      next: (response) => { this.wishlistedIds.clear(); response.products.forEach((product) => this.wishlistedIds.add(product._id)); localStorage.setItem('tradetrust.wishlist', JSON.stringify([...this.wishlistedIds])); this.changeDetector.markForCheck(); }
    });
    this.productService.recentSearches().subscribe({ next: (queries) => { this.recentSearches = queries.slice(0, 5); } });
    this.scoreLoading = true;
    this.customers.profile(customerId).subscribe({
      next: (profile) => {
        this.trustScore = profile.latestScore?.score ?? profile.customer?.score ?? null;
        this.scoreLoading = false;
        if (this.trustScore === null) this.scoreError = 'Your score guide is unavailable; payment options are verified at checkout.';
      },
      error: (error: unknown) => {
        this.scoreLoading = false;
        this.scoreError = errorMessage(error, 'Could not load your score guide. Payment options are verified at checkout.');
      }
    });
  }

  ngOnDestroy(): void {
    if (this.addedTimer) clearTimeout(this.addedTimer);
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    this.closeQuickView();
    this.closeCart();
  }

  get filteredProducts(): CatalogProduct[] {
    return this.products;
  }

  get pagedProducts(): CatalogProduct[] {
    return this.filteredProducts;
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.resultCount / PAGE_SIZE));
  }

  get paginationItems(): Array<number | null> {
    const visiblePages = new Set<number>([1, this.pageCount]);
    for (let page = this.currentPage - 1; page <= this.currentPage + 1; page += 1) {
      if (page > 1 && page < this.pageCount) visiblePages.add(page);
    }

    const items: Array<number | null> = [];
    let previousPage: number | undefined;
    for (const page of [...visiblePages].sort((a, b) => a - b)) {
      if (previousPage !== undefined && page - previousPage > 1) items.push(null);
      items.push(page);
      previousPage = page;
    }
    return items;
  }

  get hasActiveFilters(): boolean {
    return this.selectedCategory !== 'All' || Boolean(this.searchQuery) ||
      this.minimumPrice !== this.catalogMinimum || this.maximumPrice !== this.catalogMaximum ||
      this.sortBy !== 'featured';
  }

  get hasTrustScore(): boolean {
    return this.trustScore !== null;
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.applyFilters();
  }

  setMinimumPrice(value: number): void {
    this.minimumPrice = Math.min(Number(value), this.maximumPrice);
    this.applyFilters();
  }

  setMaximumPrice(value: number): void {
    this.maximumPrice = Math.max(Number(value), this.minimumPrice);
    this.applyFilters();
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.loadProducts();
  }

  scheduleSearch(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const query = this.searchQuery.trim();
    if (query.length >= 2) this.productService.suggestions(query).subscribe({ next: (items) => { this.searchSuggestions = items; this.changeDetector.markForCheck(); } });
    else this.searchSuggestions = [];
    this.searchTimer = setTimeout(() => {
      this.applyFilters();
      if (query.length >= 2 && this.auth.customerId()) this.productService.recordSearch(query).subscribe({ next: () => this.productService.recentSearches().subscribe((items) => this.recentSearches = items.slice(0, 5)) });
    }, 300);
  }

  selectSearch(query: string): void { this.searchQuery = query; this.searchSuggestions = []; this.scheduleSearch(); }

  setPage(page: number): void {
    if (page < 1 || page > this.pageCount || page === this.currentPage) return;
    this.currentPage = page;
    this.loadProducts();
  }

  clearFilters(): void {
    this.selectedCategory = 'All';
    this.searchQuery = '';
    this.sortBy = 'featured';
    this.minimumPrice = this.catalogMinimum;
    this.maximumPrice = this.catalogMaximum;
    this.applyFilters();
  }

  private loadCategories(): void {
    this.productService.categories().subscribe({
      next: (categories) => { this.categories = ['All', ...categories]; },
      error: (error: unknown) => { this.catalogError = errorMessage(error, 'Product categories could not be loaded.'); }
    });
  }

  private loadProducts(): void {
    this.catalogLoading = true;
    this.catalogError = '';
    this.productService.search({
      q: this.searchQuery.trim() || undefined,
      category: this.selectedCategory === 'All' ? undefined : this.selectedCategory,
      minPrice: this.minimumPrice > 0 ? this.minimumPrice : undefined,
      maxPrice: this.maximumPrice < this.catalogMaximum ? this.maximumPrice : undefined,
      sort: this.sortBy,
      page: this.currentPage,
      limit: PAGE_SIZE
    }).subscribe({
      next: (result) => {
        this.products = result.products;
        this.resultCount = result.pagination.total;
        this.catalogLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.catalogError = errorMessage(error, 'Products could not be loaded. Please try again.');
        this.products = [];
        this.resultCount = 0;
        this.catalogLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  trackProduct(_index: number, product: CatalogProduct): string {
    return product.id;
  }

  categorySlug(category: string): string {
    return category.toLowerCase().replace(/[^a-z]+/g, '-');
  }

  discountPercent(product: CatalogProduct): number {
    return Math.round((1 - product.price / product.originalPrice) * 100);
  }

  isWishlisted(productId: string): boolean {
    return this.wishlistedIds.has(productId);
  }

  toggleWishlist(product: CatalogProduct, event: Event): void {
    event.stopPropagation();
    if (this.wishlistedIds.has(product.id)) this.wishlistedIds.delete(product.id);
    else this.wishlistedIds.add(product.id);
    localStorage.setItem('tradetrust.wishlist', JSON.stringify([...this.wishlistedIds]));
    if (this.auth.customerId()) {
      const request = this.wishlistedIds.has(product.id) ? this.productService.saveWishlist(product.id) : this.productService.removeWishlist(product.id);
      request.subscribe({ error: (error: unknown) => { this.catalogError = errorMessage(error, 'Could not update the wishlist.'); } });
    }
  }

  meetsScoreGuide(product: CatalogProduct): boolean {
    return this.trustScore !== null && this.trustScore >= product.minimumScore;
  }

  needsHigherScore(product: CatalogProduct): boolean {
    return this.trustScore !== null && this.trustScore < product.minimumScore;
  }

  eligibilityLabel(product: CatalogProduct): string {
    if (this.scoreLoading) return 'Checking your score guide…';
    if (this.trustScore === null) {
      return this.auth.customerId() ? 'Score guide unavailable' : 'Sign in to personalize';
    }
    if (product.minimumScore <= 0) return 'BNPL options checked at checkout';
    return this.meetsScoreGuide(product)
      ? `Eligible for ${product.minimumScore}+ BNPL guide`
      : `BNPL guide starts at ${product.minimumScore}`;
  }

  formatCategory(category: string): string {
    if (!category || category === 'All') return category;
    const withSpaces = category
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[|>]/g, ' / ')
      .replace(/&/g, ' & ')
      .replace(/\s+/g, ' ')
      .trim();
    return withSpaces.replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  fallbackImage(category: string): string {
    const slug = this.categorySlug(category);
    const photos: Record<string, string> = {
      electronics: 'photo-1498049794561-7780e7231661',
      fashion: 'photo-1445205170230-053b83016050',
      home: 'photo-1556911220-bff31c812dba',
      kitchen: 'photo-1556911220-bff31c812dba',
      books: 'photo-1495446815901-a7297e633e8d',
      beauty: 'photo-1596462502278-27bfdc403348',
      sports: 'photo-1517836357463-d25dfeac3438',
      toys: 'photo-1558060370-d6845f7c0b27',
    };
    const matched = Object.entries(photos).find(([key]) => slug.includes(key));
    const photo = matched?.[1] ?? 'photo-1472851294608-062f824d29cc';
    return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=960&q=82`;
  }

  onImageError(event: Event, category: string): void {
    const image = event.target as HTMLImageElement;
    const fallback = this.fallbackImage(category);
    if (image.src !== fallback) image.src = fallback;
  }

  markImageLoaded(productId: string): void {
    this.imageLoaded.add(productId);
  }

  markImageFailed(productId: string): void {
    this.imageFailed.add(productId);
  }

  openQuickView(product: CatalogProduct): void {
    this.quickViewProduct = product;
  }

  closeQuickView(): void {
    this.quickViewProduct = null;
  }

  openCart(): void {
    this.cartOpen = true;
  }

  closeCart(): void {
    this.cartOpen = false;
  }

  addToCart(product: CatalogProduct): void {
    this.cart.add(product);
    this.closeQuickView();
    this.addedProductId = product.id;
    if (this.addedTimer) clearTimeout(this.addedTimer);
    this.addedTimer = setTimeout(() => {
      this.addedProductId = null;
    }, 1300);
    this.openCart();
  }

  goToCheckout(): void {
    void this.router.navigate(['/checkout'], {
      queryParams: { paymentOption: this.payLaterSelected ? 'pay_later' : null }
    });
  }

  private restoreWishlist(): string[] {
    if (typeof localStorage === 'undefined') return [];
    const stored = localStorage.getItem('tradetrust.wishlist');
    if (!stored) return [];
    try {
      const parsed: unknown = JSON.parse(stored);
      if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === 'string')) {
        throw new TypeError('Wishlist storage must be an array of product IDs.');
      }
      return parsed;
    } catch (error) {
      console.warn('Clearing invalid saved wishlist data.', error);
      localStorage.removeItem('tradetrust.wishlist');
      return [];
    }
  }
}
