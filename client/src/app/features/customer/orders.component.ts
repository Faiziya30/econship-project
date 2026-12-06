import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CustomerProfileResponse, OrderRecord } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { OrderService } from '../../core/services/order.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, FormsModule, RouterLink],
  template: `
    <div class="page-view">
      <div class="page-heading"><div><p class="eyebrow">YOUR TRADETRUST ACTIVITY</p><h1>Every order, <em>in view.</em></h1><p>Review purchases and follow a return request through your account.</p></div><a class="button button-outline" routerLink="/products">Shop the marketplace <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Loading your order history…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Orders are unavailable.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <section *ngIf="!loading && !error && orders.length" class="order-history">
        <article class="order-card" *ngFor="let order of orders">
          <div class="order-card-head"><div><span class="eyebrow">ORDER · {{ order._id }}</span><p>{{ order.createdAt | date:'MMMM d, y · h:mm a' }}</p></div><span class="status-tag" [attr.data-status]="order.status">{{ order.status || 'received' }}</span></div>
          <div class="order-card-items"><div *ngFor="let item of order.items" class="order-item"><span class="order-item-mark">{{ item.name.charAt(0) }}</span><span><b>{{ item.name }}</b><small>{{ item.qty }} × {{ item.price | currency:'INR':'symbol':'1.0-0' }}</small></span><strong>{{ item.qty * item.price | currency:'INR':'symbol':'1.0-0' }}</strong></div></div>
          <div class="order-card-foot"><span>PAYMENT · {{ paymentLabel(order.paymentOption) }}</span><strong>{{ order.amount | currency:'INR':'symbol':'1.0-0' }}</strong>
            <button *ngIf="canCancel(order)" class="button button-outline" type="button" [disabled]="cancellingOrderId === order._id" (click)="cancelOrder(order)">{{ cancellingOrderId === order._id ? 'Cancelling…' : 'Cancel order' }}</button>
            <button *ngIf="canRequestReturn(order)" class="button button-outline" type="button" (click)="returningOrderId = order._id">Request return</button>
            <span *ngIf="order.returnStatus" class="return-status">Return {{ order.returnStatus }}</span>
          </div>
          <p *ngIf="cancelErrorOrderId === order._id" class="form-error" role="alert">{{ cancelError }}</p>
          <div *ngIf="returningOrderId === order._id" class="return-request-form">
            <label class="field-label">Tell us why you’re requesting a return
              <textarea rows="2" maxlength="1000" [(ngModel)]="returnReason" placeholder="Share a short reason (optional)"></textarea>
            </label>
            <p *ngIf="returnError" class="form-error" role="alert">{{ returnError }}</p>
            <div><button class="button button-green" type="button" [disabled]="sendingReturn" (click)="requestReturn(order)">{{ sendingReturn ? 'Sending request…' : 'Submit return request' }}</button><button class="text-link" type="button" (click)="cancelReturn()">Cancel</button></div>
          </div>
        </article>
      </section>
      <div *ngIf="!loading && !error && !orders.length" class="empty-state"><span class="empty-mark"><svg class="icon" aria-hidden="true"><use href="#icon-receipt" /></svg></span><h2>Your story starts with your first order.</h2><p>Explore the marketplace and see which payment options your profile supports.</p><a class="button button-green" routerLink="/products">Explore products <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
    </div>
  `
})
export class OrdersComponent implements OnInit {
  orders: OrderRecord[] = [];
  loading = true;
  error = '';
  returnError = '';
  returnReason = '';
  returningOrderId: string | null = null;
  sendingReturn = false;
  cancellingOrderId: string | null = null;
  cancelErrorOrderId: string | null = null;
  cancelError = '';

  constructor(
    private readonly auth: AuthService,
    private readonly customers: CustomerService,
    private readonly orderService: OrderService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const id = this.auth.customerId();
    if (!id) {
      this.loading = false;
      this.error = 'Your customer profile ID is missing. Sign out and sign in again.';
      return;
    }
    this.loading = true;
    this.customers.profile(id).subscribe({
      next: (profile: CustomerProfileResponse) => { this.orders = profile.orders ?? []; this.loading = false; },
      error: (error: unknown) => { this.error = errorMessage(error, 'Could not load orders.'); this.loading = false; }
    });
  }

  canRequestReturn(order: OrderRecord): boolean {
    const status = (order.status ?? '').toLowerCase();
    const returnStatus = (order.returnStatus ?? '').toLowerCase();
    return !['pending', 'failed', 'chargeback'].includes(status) &&
      !['requested', 'approved', 'rejected'].includes(returnStatus);
  }

  canCancel(order: OrderRecord): boolean {
    return ['placed', 'awaiting_review', 'accepted'].includes((order.status ?? '').toLowerCase());
  }

  paymentLabel(option: string | undefined): string {
    return (option ?? 'pay_now').replace(/_/g, ' ').toUpperCase();
  }

  requestReturn(order: OrderRecord): void {
    this.returnError = '';
    this.sendingReturn = true;
    this.orderService.requestReturn(order._id, this.returnReason).subscribe({
      next: () => { this.sendingReturn = false; this.returningOrderId = null; this.returnReason = ''; this.load(); },
      error: (error: unknown) => { this.sendingReturn = false; this.returnError = errorMessage(error, 'The return request could not be submitted.'); }
    });
  }

  cancelOrder(order: OrderRecord): void {
    if (!window.confirm('Cancel this order? Any paid amount will be marked for refund.')) return;
    this.cancelError = '';
    this.cancelErrorOrderId = null;
    this.cancellingOrderId = order._id;
    this.orderService.cancelOrder(order._id).subscribe({
      next: () => { this.cancellingOrderId = null; this.load(); },
      error: (error: unknown) => {
        this.cancellingOrderId = null;
        this.cancelErrorOrderId = order._id;
        this.cancelError = errorMessage(error, 'The order could not be cancelled.');
      }
    });
  }

  cancelReturn(): void {
    this.returningOrderId = null;
    this.returnReason = '';
    this.returnError = '';
  }
}
