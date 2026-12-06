import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderRecord } from '../../core/models/api.models';
import { OrderService } from '../../core/services/order.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-order-success',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink],
  template: `
    <main class="success-page">
      <a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a>
      <section class="success-card">
        <span class="success-check"><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg></span>
        <p class="eyebrow">ORDER RECEIVED</p>
        <h1>That’s a good<br /><em>next step.</em></h1>
        <p>Your checkout is confirmed. Each store will prepare its part of the order separately.</p>
        <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
        <p *ngIf="loading" role="status">Loading store order references…</p>
        <div class="success-orders" *ngIf="orders.length">
          <article class="success-order" *ngFor="let order of orders">
            <header><div><span class="eyebrow">{{ merchantName(order) }}</span><b>{{ order.orderNumber || order._id }}</b></div><strong>{{ (order.total ?? order.amount ?? 0) | currency:'INR':'symbol':'1.0-2' }}</strong></header>
            <p class="success-order-status">{{ order.status | titlecase }} · {{ order.paymentOption | titlecase }}</p>
            <ol class="order-timeline" aria-label="Order progress">
              <li *ngFor="let label of timeline; let index = index" [class.complete]="isStepComplete(order, index)" [class.current]="activeStep(order) === index">
                <i></i><span>{{ label }}</span>
              </li>
            </ol>
          </article>
        </div>
        <div class="order-reference"><span>CHECKOUT REFERENCE</span><b>{{ groupId }}</b></div>
        <a class="button button-green full-width" routerLink="/workspace/orders">View my orders <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a>
        <a class="success-back" routerLink="/products">Continue exploring</a>
      </section>
      <p class="success-foot">THANK YOU FOR BUILDING TRUST WITH EVERY CHOICE</p>
    </main>
  `,
  styles: [`
    .success-orders{display:grid;gap:12px;margin:20px 0;text-align:left}.success-order{padding:14px;border:1px solid var(--line,#d5dde2);border-radius:6px}.success-order header{display:flex;justify-content:space-between;gap:12px}.success-order header div{display:grid;gap:4px}.success-order .eyebrow{font-size:10px}.success-order-status{color:var(--muted,#566274);font-size:13px}.order-timeline{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;list-style:none;padding:0;margin:16px 0 0}.order-timeline li{display:grid;justify-items:center;gap:6px;color:var(--muted,#697586);font-size:10px;text-align:center}.order-timeline i{width:9px;height:9px;border-radius:50%;background:#c9d2d7}.order-timeline li.complete i,.order-timeline li.current i{background:var(--green,#13836d)}.order-timeline li.current{color:var(--ink,#172a2b);font-weight:700}@media(max-width:480px){.success-order{padding:10px}.order-timeline{grid-template-columns:1fr;justify-items:start}.order-timeline li{grid-template-columns:12px 1fr;justify-items:start;text-align:left}}
  `]
})
export class OrderSuccessComponent implements OnInit {
  readonly groupId: string;
  readonly timeline = ['Order placed', 'Merchant review', 'Packed', 'Shipped', 'Delivered'];
  orders: OrderRecord[] = [];
  loading = true;
  error = '';

  constructor(route: ActivatedRoute, private readonly service: OrderService, private readonly cdr: ChangeDetectorRef) {
    this.groupId = route.snapshot.paramMap.get('id') ?? '';
  }

  ngOnInit(): void {
    this.service.checkoutGroup(this.groupId).subscribe({
      next: ({ orders }) => { this.orders = orders; this.loading = false; this.cdr.markForCheck(); },
      error: (error: unknown) => { this.error = errorMessage(error, 'Order details could not be loaded.'); this.loading = false; this.cdr.markForCheck(); }
    });
  }

  merchantName(order: OrderRecord): string {
    const merchant = order['merchantId'];
    return typeof merchant === 'object' && merchant !== null
      ? merchant['storeName'] || 'TradeTrust store'
      : 'TradeTrust store';
  }

  activeStep(order: OrderRecord): number {
    if (['delivered', 'returned'].includes(order.status || '')) return 4;
    if (order.status === 'shipped' || order.status === 'out_for_delivery') return 3;
    if (order.status === 'packed') return 2;
    if (order.status === 'accepted' || order.status === 'awaiting_review') return 1;
    return 0;
  }

  isStepComplete(order: OrderRecord, index: number): boolean {
    if (order.status === 'cancelled' || order.status === 'failed') return false;
    return index < this.activeStep(order) || index === 0;
  }
}