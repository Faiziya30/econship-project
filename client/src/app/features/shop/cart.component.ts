import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/services/cart.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink],
  template: `
    <div class="shop-page">
      <header class="shop-header"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><nav><a routerLink="/products">Marketplace</a><a routerLink="/login">Your account</a></nav><a class="cart-link active" routerLink="/cart">Your bag <span>{{ cart.count() }}</span></a></header>
      <main class="cart-page">
        <div class="breadcrumb"><a routerLink="/products">Marketplace</a><span>/</span><b>Your bag</b></div>
        <div class="cart-heading"><div><p class="eyebrow">YOUR SELECTION</p><h1>Your bag<span>.</span></h1></div><a class="text-link" routerLink="/products"><svg class="icon" aria-hidden="true"><use href="#icon-arrow-left" /></svg> Continue exploring</a></div>
        <div class="cart-layout" *ngIf="cart.items().length; else emptyCart">
          <section class="cart-lines">
            <article class="cart-line" *ngFor="let item of cart.items()">
              <div class="cart-product-art" [attr.data-category]="item.category">{{ item.category.charAt(0) }}</div>
              <div class="cart-product-detail"><span class="eyebrow">{{ item.category }}</span><h3>{{ item.name }}</h3><span class="fulfillment"><svg class="icon" aria-hidden="true"><use href="#icon-clock" /></svg> {{ item.fulfillment }}</span></div>
              <label class="quantity-label">QTY <input type="number" min="1" [value]="item.qty" (change)="changeQuantity(item.id, $event)" /></label>
              <strong class="cart-line-total">{{ item.price * item.qty | currency:'INR':'symbol':'1.0-0' }}</strong>
              <button type="button" class="remove-line" [attr.aria-label]="'Remove ' + item.name" (click)="cart.remove(item.id)"><svg class="icon" aria-hidden="true"><use href="#icon-x" /></svg></button>
            </article>
          </section>
          <aside class="cart-summary">
            <p class="eyebrow">ORDER SUMMARY</p><h2>A good choice.</h2>
            <div class="summary-row"><span>Subtotal · {{ cart.count() }} items</span><strong>{{ cart.subtotal() | currency:'INR':'symbol':'1.0-0' }}</strong></div>
            <div class="summary-row"><span>Delivery</span><strong class="included">Calculated at checkout</strong></div>
            <div class="summary-total"><span>Estimated total</span><strong>{{ cart.subtotal() | currency:'INR':'symbol':'1.0-0' }}</strong></div>
            <p class="summary-note">Your available payment options are confirmed against your credit profile at checkout.</p>
            <a class="button button-green full-width" routerLink="/checkout">Continue to checkout <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a>
          </aside>
        </div>
        <ng-template #emptyCart><section class="empty-state"><span class="empty-mark"><svg class="icon" aria-hidden="true"><use href="#icon-wallet" /></svg></span><h2>Your bag is taking a breather.</h2><p>Find something worth looking forward to in the marketplace.</p><a class="button button-green" routerLink="/products">Explore the marketplace <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></section></ng-template>
      </main>
      <footer class="shop-footer"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><span>Clear credit. Confident choices.</span><span>© TradeTrust</span></footer>
    </div>
  `
})
export class CartComponent {
  constructor(readonly cart: CartService) {}

  changeQuantity(productId: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.cart.setQuantity(productId, Number(input.value));
  }
}
