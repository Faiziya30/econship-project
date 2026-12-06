import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OrderRecord } from '../../core/models/api.models';
import { MerchantOrderService } from '../../core/services/merchant-order.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-merchant-orders',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, FormsModule],
  template: `
    <section class="page-heading"><div><p class="eyebrow">MERCHANT OPERATIONS</p><h1>Orders inbox</h1><p>Review credit orders, prepare parcels and keep customers updated.</p></div></section>
    <div class="merchant-order-controls">
      <label>Search orders <input [(ngModel)]="query" (keyup.enter)="load(1)" placeholder="Order number or item" /></label>
      <label>Status <select [(ngModel)]="status" (change)="load(1)"><option value="">All statuses</option><option value="awaiting_review">Needs decision</option><option value="placed">Placed</option><option value="accepted">Accepted</option><option value="packed">Packed</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="rejected">Rejected</option></select></label>
      <button class="button button-outline" type="button" (click)="load(page)">Refresh</button>
    </div>
    <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
    <p *ngIf="loading" role="status">Loading your orders…</p>
    <section *ngIf="!loading && !orders.length" class="empty-state"><h2>No orders in this view</h2><p>New customer orders will appear here with their requested payment option and current status.</p></section>
    <section class="merchant-orders-list">
      <article *ngFor="let order of orders" class="merchant-order-card" [class.needs-decision]="order.status === 'awaiting_review'">
        <header><div><p class="eyebrow">{{ order.orderNumber || order._id }}</p><h2>{{ order.status | titlecase }}</h2></div><strong>{{ (order.total ?? order.amount ?? 0) | currency:'INR':'symbol':'1.0-0' }}</strong></header>
        <div class="merchant-order-items"><div *ngFor="let item of order.items"><img *ngIf="item['image']" [src]="item['image']" [alt]="item['title'] || item['name'] || 'Product'" loading="lazy" /><div><b>{{ item['title'] || item['name'] || 'Marketplace item' }}</b><small>{{ item.qty }} × {{ item.price | currency:'INR':'symbol':'1.0-0' }}</small></div></div></div>
        <p class="order-payment">Payment: <b>{{ order.paymentOption | titlecase }}</b><span *ngIf="order.creditSnapshot?.score !== undefined"> · Customer score {{ order.creditSnapshot?.score }}/100</span></p>
        <label *ngIf="order.status === 'placed' || order.status === 'awaiting_review'" class="order-action-note">Decision note <input [(ngModel)]="notes[order._id]" placeholder="Add a short reason if rejecting" /></label>
        <div class="merchant-order-actions">
          <button *ngIf="order.status === 'placed' || order.status === 'awaiting_review'" class="button button-green" type="button" [disabled]="busyId === order._id" (click)="act(order, 'accept')">Accept</button>
          <button *ngIf="order.status === 'placed' || order.status === 'awaiting_review'" class="button button-outline" type="button" [disabled]="busyId === order._id" (click)="act(order, 'reject')">Reject</button>
          <button *ngIf="order.status === 'accepted'" class="button button-outline" type="button" [disabled]="busyId === order._id" (click)="act(order, 'pack')">Mark packed</button>
          <ng-container *ngIf="order.status === 'packed'">
            <label>Tracking ID <input [(ngModel)]="trackingIds[order._id]" placeholder="Courier tracking ID" /></label>
            <button class="button button-green" type="button" [disabled]="busyId === order._id" (click)="act(order, 'ship')">Ship order</button>
          </ng-container>
          <button *ngIf="order.status === 'shipped' || order.status === 'out_for_delivery'" class="button button-outline" type="button" [disabled]="busyId === order._id" (click)="act(order, 'deliver')">Mark delivered</button>
        </div>
      </article>
    </section>
    <nav *ngIf="pages > 1" class="catalog-pagination" aria-label="Order pages">
      <button type="button" [disabled]="page <= 1" (click)="load(page - 1)">Previous</button><span>Page {{ page }} of {{ pages }}</span><button type="button" [disabled]="page >= pages" (click)="load(page + 1)">Next</button>
    </nav>
  `,
  styles: [`
    .merchant-order-controls{display:flex;gap:14px;align-items:end;flex-wrap:wrap;margin:22px 0}.merchant-order-controls label,.order-action-note,.merchant-order-actions label{display:grid;gap:6px;color:var(--muted,#4b5b6e);font-size:13px;font-weight:600}.merchant-order-controls input,.merchant-order-controls select,.order-action-note input,.merchant-order-actions input{min-height:44px;padding:10px 12px;border:1px solid var(--line,#d5dde2);border-radius:8px;background:var(--surface,#fff);color:inherit}.merchant-orders-list{display:grid;gap:16px}.merchant-order-card{padding:20px;border:1px solid var(--line,#e1e6e9);border-radius:14px;background:var(--surface,#fff)}.merchant-order-card.needs-decision{border-color:#f79009;background:linear-gradient(120deg,#fffaf0,white 55%)}.merchant-order-card>header{display:flex;justify-content:space-between;gap:12px;align-items:center}.merchant-order-card h2{margin:4px 0}.merchant-order-items{display:grid;gap:10px;margin:16px 0}.merchant-order-items>div{display:flex;align-items:center;gap:12px}.merchant-order-items img{width:52px;height:52px;object-fit:cover;border-radius:8px}.merchant-order-items small{display:block;color:var(--muted,#4b5b6e);margin-top:4px}.order-payment{color:var(--muted,#4b5b6e)}.order-action-note{max-width:480px;margin:14px 0}.merchant-order-actions{display:flex;gap:8px;align-items:end;flex-wrap:wrap}.merchant-order-actions .button{min-height:42px}.merchant-order-actions label{min-width:220px}@media(max-width:600px){.merchant-order-card{padding:15px}.merchant-order-card>header{align-items:flex-start}}
  `]
})
export class MerchantOrdersComponent implements OnInit {
  orders: OrderRecord[] = [];
  loading = true;
  error = '';
  status = '';
  query = '';
  page = 1;
  pages = 1;
  busyId = '';
  notes: Record<string, string> = {};
  trackingIds: Record<string, string> = {};

  constructor(private readonly service: MerchantOrderService, private readonly cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load(1);
  }

  load(page: number): void {
    this.loading = true;
    this.error = '';
    this.service.list(page, this.status, this.query).subscribe({
      next: (result) => {
        this.orders = result.orders;
        this.page = result.pagination.page;
        this.pages = result.pagination.pages;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        this.error = errorMessage(error, 'Orders could not be loaded.');
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  act(order: OrderRecord, action: 'accept' | 'reject' | 'pack' | 'ship' | 'deliver'): void {
    const note = (this.notes[order._id] || '').trim();
    if (action === 'reject' && note.length < 3) {
      this.error = 'Enter a short reason before rejecting this order.';
      return;
    }
    if (action === 'ship' && !(this.trackingIds[order._id] || '').trim()) {
      this.error = 'Enter a courier tracking ID before shipping.';
      return;
    }
    this.busyId = order._id;
    this.error = '';
    this.service.transition(order._id, action, {
      ...(action === 'reject' ? { reason: note } : {}),
      ...(action === 'ship' ? { trackingId: this.trackingIds[order._id].trim() } : {}),
      ...(note ? { note } : {})
    }).subscribe({
      next: () => { this.busyId = ''; this.load(this.page); },
      error: (error: unknown) => {
        this.error = errorMessage(error, 'That order update could not be saved.');
        this.busyId = '';
        this.cdr.markForCheck();
      }
    });
  }
}
