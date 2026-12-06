import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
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
            <button class="button button-outline" type="button" (click)="showTracking(order)">Track order</button>
            <button class="button button-outline" type="button" (click)="downloadInvoice(order)">Download invoice</button>
            <button *ngIf="canCancel(order)" class="button button-outline" type="button" [disabled]="cancellingOrderId === order._id" (click)="cancelOrder(order)">{{ cancellingOrderId === order._id ? 'Cancelling…' : 'Cancel order' }}</button>
            <button *ngIf="canRequestReturn(order)" class="button button-outline" type="button" (click)="returningOrderId = order._id">Request return</button>
            <span *ngIf="order.returnStatus" class="return-status">Return {{ order.returnStatus }}</span>
          </div>
          <p *ngIf="cancelErrorOrderId === order._id" class="form-error" role="alert">{{ cancelError }}</p>
          <div *ngIf="returningOrderId === order._id" class="return-request-form">
            <label class="field-label">Tell us why you’re requesting a return
              <textarea rows="2" maxlength="1000" [(ngModel)]="returnReason" placeholder="Share a short reason"></textarea>
            </label>
            <label class="field-label">Photo evidence URL (optional)
              <input type="file" accept="image/*" (change)="selectReturnPhoto($event)" />
              <img *ngIf="returnPhotoUrl" [src]="returnPhotoUrl" alt="Return evidence preview" width="120" />
            </label>
            <p *ngIf="returnError" class="form-error" role="alert">{{ returnError }}</p>
            <div><button class="button button-green" type="button" [disabled]="sendingReturn" (click)="requestReturn(order)">{{ sendingReturn ? 'Sending request…' : 'Submit return request' }}</button><button class="text-link" type="button" (click)="cancelReturn()">Cancel</button></div>
          </div>
          <section *ngIf="trackingByOrder[order._id] as tracking" class="order-tracking" aria-live="polite">
            <h3>Delivery progress | {{ tracking.trackingId || 'Tracking pending' }}</h3>
            <ol><li *ngFor="let event of tracking.statusHistory" [class.current]="event.status === tracking.status"><b>{{ event.status | titlecase }}</b><small>{{ event.at | date:'MMM d, y, h:mm a' }}</small><span *ngIf="event.note">{{ event.note }}</span></li></ol>
            <p *ngIf="!tracking.statusHistory?.length">Current status: {{ tracking.status | titlecase }}</p>
          </section>
        </article>
      </section>
      <div *ngIf="!loading && !error && !orders.length" class="empty-state"><span class="empty-mark"><svg class="icon" aria-hidden="true"><use href="#icon-receipt" /></svg></span><h2>Your story starts with your first order.</h2><p>Explore the marketplace and see which payment options your profile supports.</p><a class="button button-green" routerLink="/products">Explore products <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
    </div>
  `
})
export class OrdersComponent implements OnInit, OnDestroy {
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
  returnPhotoUrl = '';
  trackingByOrder: Record<string, OrderRecord> = {};
  private statusSubscription?: Subscription;

  constructor(
    private readonly auth: AuthService,
    private readonly customers: CustomerService,
    private readonly orderService: OrderService
  ) {}

  ngOnInit(): void {
    this.load();
    const token = this.auth.token();
    if (token) {
      this.orderService.connectTracking(token);
      this.statusSubscription = this.orderService.statusUpdates.subscribe((update) => {
        if (this.orders.some((order) => order._id === update.orderId)) this.loadTracking(update.orderId);
      });
    }
  }

  ngOnDestroy(): void {
    this.statusSubscription?.unsubscribe();
    this.orderService.disconnectTracking();
  }

  showTracking(order: OrderRecord): void { this.loadTracking(order._id); }

  selectReturnPhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) { this.returnPhotoUrl = ''; return; }
    if (!file.type.startsWith('image/') || file.size > 8_000_000) { this.returnError = 'Choose an image smaller than 8 MB.'; return; }
    this.returnError = '';
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      if (!context) { this.returnError = 'Could not process this photo.'; URL.revokeObjectURL(objectUrl); return; }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      this.returnPhotoUrl = canvas.toDataURL('image/jpeg', 0.68);
      if (this.returnPhotoUrl.length > 500_000) { this.returnPhotoUrl = ''; this.returnError = 'This photo could not be compressed enough. Choose a smaller image.'; }
      URL.revokeObjectURL(objectUrl);
    };
    image.onerror = () => { this.returnError = 'Could not read this photo.'; URL.revokeObjectURL(objectUrl); };
    image.src = objectUrl;
  }

  private loadTracking(orderId: string): void {
    this.orderService.tracking(orderId).subscribe({
      next: (response) => { this.trackingByOrder = { ...this.trackingByOrder, [orderId]: response.tracking }; },
      error: (error: unknown) => { this.error = errorMessage(error, 'Could not load tracking details.'); }
    });
  }

  downloadInvoice(order: OrderRecord): void {
    this.orderService.invoice(order._id).subscribe({
      next: (file) => { const url = URL.createObjectURL(file); const link = document.createElement('a'); link.href = url; link.download = `invoice-${order.orderNumber || order._id}.pdf`; link.click(); URL.revokeObjectURL(url); },
      error: (error: unknown) => { this.error = errorMessage(error, 'Could not download the invoice.'); }
    });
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
    this.orderService.requestReturn(order._id, this.returnReason, this.returnPhotoUrl ? [this.returnPhotoUrl] : []).subscribe({
      next: () => { this.sendingReturn = false; this.returningOrderId = null; this.returnReason = ''; this.returnPhotoUrl = ''; this.load(); },
      error: (error: unknown) => { this.sendingReturn = false; this.returnError = errorMessage(error, 'The return request could not be submitted.'); }
    });
  }

  cancelOrder(order: OrderRecord): void {
    if (!window.confirm('Cancel this order? Any paid amount will be marked for refund.')) return;
    const reason = window.prompt('Why are you cancelling? (optional)', '') ?? '';
    this.cancelError = '';
    this.cancelErrorOrderId = null;
    this.cancellingOrderId = order._id;
    this.orderService.cancelOrder(order._id, reason.trim()).subscribe({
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
    this.returnPhotoUrl = '';
    this.returnError = '';
  }
}
