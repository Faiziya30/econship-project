import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-order-success',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="success-page">
      <a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a>
      <section class="success-card">
        <span class="success-check"><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg></span><p class="eyebrow">ORDER RECEIVED</p>
        <h1>That’s a good<br /><em>next step.</em></h1>
        <p>Your order has been recorded. You can follow its progress and any payment plan in your TradeTrust account.</p>
        <div class="order-reference"><span>ORDER REFERENCE</span><b>{{ orderId }}</b></div>
        <a class="button button-green full-width" routerLink="/workspace/orders">View my orders <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a>
        <a class="success-back" routerLink="/products">Continue exploring</a>
      </section>
      <p class="success-foot">THANK YOU FOR BUILDING TRUST WITH EVERY CHOICE</p>
    </main>
  `
})
export class OrderSuccessComponent {
  readonly orderId: string;

  constructor(route: ActivatedRoute) {
    this.orderId = route.snapshot.paramMap.get('id') ?? '';
  }
}
