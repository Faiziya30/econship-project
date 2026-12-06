import { CommonModule, CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogProduct } from '../../core/models/product.models';
import { ProductDetail, ProductReview, ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DecimalPipe, FormsModule, RouterLink],
  template: `
    <div class="shop-page product-detail-page">
      <header class="shop-header">
        <a class="brand" routerLink="/" aria-label="TradeTrust home"><span class="brand-mark">T</span><span>tradetrust</span></a>
        <nav aria-label="Main navigation"><a routerLink="/products">Marketplace</a><a routerLink="/workspace/orders">Your orders</a></nav>
        <a class="cart-link" routerLink="/cart">Your bag <span>{{ cart.count() }}</span></a>
      </header>
      <main class="detail-main">
        <div class="breadcrumb"><a routerLink="/products">Marketplace</a><span>/</span><b>{{ product?.category || 'Product' }}</b></div>
        <p *ngIf="loading" class="empty-state" role="status">Loading product details…</p>
        <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
        <section *ngIf="product as item" class="detail-layout">
          <div class="detail-gallery">
            <div class="detail-main-image" [class.zoomed]="zoomed" (click)="zoomed = !zoomed" (keydown.enter)="zoomed = !zoomed" tabindex="0" role="button" aria-label="Toggle image zoom">
              <img [src]="selectedImage || item.imageUrl" [alt]="item.name" />
              <span>{{ zoomed ? 'Click to reset zoom' : 'Click to zoom' }}</span>
            </div>
            <div class="detail-thumbnails" *ngIf="item.images.length > 1">
              <button *ngFor="let image of item.images" type="button" [class.selected]="selectedImage === image" (click)="selectedImage = image" [attr.aria-label]="'View image of ' + item.name">
                <img [src]="image" [alt]="item.name" loading="lazy" />
              </button>
            </div>
          </div>
          <div class="detail-copy">
            <p class="eyebrow">{{ item.brand || item.category }}</p>
            <h1>{{ item.name }}</h1>
            <p class="detail-rating"><b>{{ item.rating | number:'1.1-1' }} ★</b> · {{ item.reviewCount }} reviews</p>
            <p class="detail-price">{{ item.price | currency:'INR':'symbol':'1.0-0' }} <del>{{ item.originalPrice | currency:'INR':'symbol':'1.0-0' }}</del></p>
            <p class="detail-description">{{ item.description }}</p>
            <p class="stock-badge" [class.stock-low]="(item.stock ?? 0) <= 3">
              {{ item.stock === 0 ? 'Out of stock' : item.stock !== undefined && item.stock <= 3 ? 'Only ' + item.stock + ' left' : 'In stock' }}
            </p>
            <div class="pincode-check">
              <label for="delivery-pincode">Check delivery to</label>
              <div><input id="delivery-pincode" inputmode="numeric" maxlength="6" [value]="pincode" (input)="setPincode($event)" placeholder="6-digit pincode" /><button type="button" (click)="checkPincode()">Check</button></div>
              <p *ngIf="deliveryMessage" role="status">{{ deliveryMessage }}</p>
            </div>
            <div class="detail-actions">
              <button *ngIf="item.stock === 0" class="button button-outline" type="button" [disabled]="stockAlertBusy" (click)="subscribeStock(item)">{{ stockAlertBusy ? 'Saving?' : stockAlertSent ? 'Notify me saved' : 'Notify me when available' }}</button>
              <button class="button button-green" type="button" [disabled]="!item.stock" (click)="addToCart(item)">Add to bag</button>
              <button class="button button-outline" type="button" (click)="toggleWishlist(item)" [attr.aria-pressed]="wishlisted">{{ wishlisted ? '♥ Saved' : '♡ Save' }}</button>
            </div>
            <p class="sold-by" *ngIf="item.merchant">Sold by <a [routerLink]="['/store', item.merchant.slug]">{{ item.merchant.storeName }}</a><span *ngIf="item.merchant.city"> · {{ item.merchant.city }}</span></p>
            <section class="specs-panel" *ngIf="item.specs | keyvalue as specs">
              <h2>Product details</h2>
              <dl><ng-container *ngFor="let spec of specs"><dt>{{ spec.key }}</dt><dd>{{ spec.value }}</dd></ng-container></dl>
            </section>
          </div>
        </section>
        <section class="reviews-panel" *ngIf="product">
          <h2>Customer reviews</h2>
          <p *ngIf="reviewsLoading">Loading reviews…</p>
          <p *ngIf="!reviewsLoading && !reviews.length">No reviews yet. Verified order reviews will appear here.</p>
          <article *ngFor="let review of reviews" class="review-card">
            <b>{{ review.rating }} ★ <span *ngIf="review.verifiedPurchase" class="verified-label">Verified purchase</span></b>
            <h3>{{ review.title || 'Customer review' }}</h3><p>{{ review.body }}</p>
          </article>
        </section>
        <section class="similar-panel" *ngIf="similarProducts.length">
          <h2>Similar products</h2>
          <div class="similar-grid"><a *ngFor="let similar of similarProducts" [routerLink]="['/products', similar.slug]">
            <img [src]="similar.imageUrl" [alt]="similar.name" loading="lazy" /><b>{{ similar.name }}</b><span>{{ similar.price | currency:'INR':'symbol':'1.0-0' }}</span>
          </a></div>
        </section>
      </main>
    </div>
  `,
  styles: [`
    .detail-main{max-width:1200px;margin:0 auto;padding:24px clamp(20px,5vw,64px) 72px}
    .detail-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(320px,.9fr);gap:clamp(28px,5vw,72px);margin-top:24px}
    .detail-main-image{height:min(68vh,620px);min-height:360px;position:relative;overflow:hidden;border-radius:16px;background:var(--paper,#f7f5f0);cursor:zoom-in}
    .detail-main-image img{width:100%;height:100%;object-fit:cover;transition:transform .25s ease}
    .detail-main-image.zoomed{cursor:zoom-out}.detail-main-image.zoomed img{transform:scale(1.7)}
    .detail-main-image>span{position:absolute;bottom:16px;right:16px;background:#0a1628cc;color:white;padding:8px 12px;border-radius:999px;font-size:12px}
    .detail-thumbnails{display:flex;gap:10px;margin-top:12px}.detail-thumbnails button{width:72px;height:72px;border:1px solid #d5dce2;border-radius:10px;padding:3px;background:white}.detail-thumbnails button.selected{border:2px solid #0f9d6e}.detail-thumbnails img{width:100%;height:100%;object-fit:cover;border-radius:7px}
    .detail-copy h1{font-size:clamp(32px,4vw,48px);line-height:1.08;margin:10px 0}.detail-rating{color:#4b5b6e}.detail-rating b{color:#0f7d58}.detail-price{font-size:28px;font-weight:700}.detail-price del{font-size:16px;color:#687789;margin-left:10px}.detail-description{line-height:1.7;color:#4b5b6e}
    .stock-badge{color:#0f7d58;font-weight:650}.stock-badge.stock-low{color:#b54708}
    .pincode-check{margin:22px 0;padding:16px;border:1px solid #dce3e7;border-radius:12px}.pincode-check label{display:block;font-weight:600;margin-bottom:8px}.pincode-check>div{display:flex;gap:8px}.pincode-check input{flex:1;min-width:0;padding:12px;border:1px solid #bcc8cf;border-radius:8px}.pincode-check button{padding:0 18px;border:0;border-radius:8px;background:#e6f6ef;color:#075b40;font-weight:650}.pincode-check p{margin:8px 0 0;color:#0f7d58}
    .detail-actions{display:flex;gap:10px}.detail-actions>*{flex:1}.sold-by{margin:20px 0;color:#4b5b6e}.sold-by a{color:#075b40;font-weight:700}
    .specs-panel,.reviews-panel,.similar-panel{margin-top:36px;padding:24px;border:1px solid #e0e5e8;border-radius:14px;background:white}.specs-panel h2,.reviews-panel h2,.similar-panel h2{margin-top:0}.specs-panel dl{display:grid;grid-template-columns:1fr 2fr;gap:0}.specs-panel dt,.specs-panel dd{padding:10px 0;border-bottom:1px solid #edf0f2;margin:0}.specs-panel dt{color:#596a7b}.review-card{padding:16px 0;border-top:1px solid #edf0f2}.review-card h3{margin:8px 0}.verified-label{font-size:12px;color:#0f7d58;margin-left:8px}.similar-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:16px}.similar-grid a{display:grid;gap:8px;color:inherit;text-decoration:none}.similar-grid img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}
    @media(max-width:760px){.detail-layout{grid-template-columns:1fr}.detail-main-image{height:65vw;min-height:280px}.detail-copy h1{font-size:34px}}
  `]
})
export class ProductDetailComponent implements OnInit {
  product: ProductDetail | null = null;
  reviews: ProductReview[] = [];
  similarProducts: CatalogProduct[] = [];
  selectedImage = '';
  pincode = '';
  deliveryMessage = '';
  error = '';
  loading = true;
  reviewsLoading = false;
  zoomed = false;
  wishlisted = false;
  stockAlertBusy = false;
  stockAlertSent = false;
  reviewBusy = false;
  reviewMessage = '';
  reviewDraft = { rating: 5, title: '', body: '', photo: '' };

  constructor(
    private readonly route: ActivatedRoute,
    private readonly products: ProductService,
    readonly cart: CartService,
    readonly auth: AuthService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      if (slug) this.loadProduct(slug);
    });
  }

  setPincode(event: Event): void {
    this.pincode = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6);
    this.deliveryMessage = '';
  }

  checkPincode(): void {
    if (!/^[1-9]\d{5}$/.test(this.pincode)) {
      this.deliveryMessage = 'Enter a valid 6-digit Indian pincode.';
      return;
    }
    this.deliveryMessage = `Delivery is available to ${this.pincode}. Estimated in 3–6 business days.`;
  }

  addToCart(product: CatalogProduct): void {
    this.cart.add(product);
  }

  subscribeStock(product: CatalogProduct): void {
    if (!this.auth.customerId()) { this.reviewMessage = 'Sign in as a customer to get a restock notification.'; return; }
    this.stockAlertBusy = true;
    this.products.stockAlert(product.id).subscribe({
      next: () => { this.stockAlertBusy = false; this.stockAlertSent = true; },
      error: (error: unknown) => { this.stockAlertBusy = false; this.reviewMessage = errorMessage(error, 'Could not save your restock alert.'); }
    });
  }

  submitReview(): void {
    if (!this.product) return;
    this.reviewBusy = true; this.reviewMessage = '';
    this.products.submitReview(this.product.id, {
      rating: Number(this.reviewDraft.rating), title: this.reviewDraft.title.trim(), body: this.reviewDraft.body.trim(),
      photos: this.reviewDraft.photo.trim() ? [this.reviewDraft.photo.trim()] : []
    }).subscribe({
      next: () => { this.reviewBusy = false; this.reviewMessage = 'Thank you for sharing a verified-purchase review.'; this.reviewDraft = { rating: 5, title: '', body: '', photo: '' }; this.loadReviews(this.product!.id); },
      error: (error: unknown) => { this.reviewBusy = false; this.reviewMessage = errorMessage(error, 'A delivered order is required to review this item.'); }
    });
  }

  markHelpful(review: ProductReview): void {
    this.products.helpfulReview(review._id).subscribe({
      next: (result) => { review.helpful = result.helpful; },
      error: (error: unknown) => { this.reviewMessage = errorMessage(error, 'Could not record your vote.'); }
    });
  }

  toggleWishlist(product: CatalogProduct): void {
    const key = 'tradetrust.wishlist';
    const saved = new Set<string>();
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(parsed)) parsed.forEach((value) => { if (typeof value === 'string') saved.add(value); });
    } catch {
      localStorage.removeItem(key);
    }
    this.wishlisted = !this.wishlisted;
    if (this.wishlisted) saved.add(product.id); else saved.delete(product.id);
    localStorage.setItem(key, JSON.stringify([...saved]));
    if (this.auth.customerId()) {
      const request = this.wishlisted ? this.products.saveWishlist(product.id) : this.products.removeWishlist(product.id);
      request.subscribe({ error: (error: unknown) => { this.error = errorMessage(error, 'Could not update your wishlist.'); } });
    }
  }

  private loadProduct(slug: string): void {
    this.loading = true;
    this.error = '';
    this.products.product(slug).subscribe({
      next: (product) => {
        this.product = product;
        this.selectedImage = product.images[0] || product.imageUrl;
        this.loading = false;
        this.wishlisted = this.readWishlist().includes(product.id);
        if (this.auth.customerId()) this.products.wishlist().subscribe({ next: (saved) => { this.wishlisted = saved.products.some((entry) => entry._id === product.id); this.changeDetector.markForCheck(); } });
        this.loadReviews(product.id);
        this.products.search({ category: product.category, sort: 'rating', limit: 4 }).subscribe({
          next: (result) => {
            this.similarProducts = result.products.filter((item) => item.id !== product.id).slice(0, 3);
            this.changeDetector.markForCheck();
          },
          error: (error: unknown) => { this.error = errorMessage(error, 'Similar products could not be loaded.'); }
        });
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.error = errorMessage(error, 'This product could not be found.');
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private loadReviews(productId: string): void {
    this.reviewsLoading = true;
    this.products.reviews(productId).subscribe({
      next: (response) => {
        this.reviews = response.reviews;
        this.reviewsLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.error = errorMessage(error, 'Reviews could not be loaded.');
        this.reviewsLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private readWishlist(): string[] {
    try {
      const data: unknown = JSON.parse(localStorage.getItem('tradetrust.wishlist') || '[]');
      return Array.isArray(data) ? data.filter((value): value is string => typeof value === 'string') : [];
    } catch {
      return [];
    }
  }
}
