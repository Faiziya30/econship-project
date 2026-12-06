import { CommonModule, CurrencyPipe, JsonPipe } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { Chart } from 'chart.js/auto';
import { FormsModule } from '@angular/forms';
import {
  MerchantCustomer,
  MerchantCustomerDetailResponse,
  MerchantDashboardResponse,
  OrderRecord
} from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { MerchantService } from '../../core/services/merchant.service';
import { OrderService } from '../../core/services/order.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-merchant-dashboard',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, FormsModule, JsonPipe],
  template: `
    <div class="page-view merchant-view">
      <div class="page-heading"><div><p class="eyebrow"><span class="pulse-dot"></span> MERCHANT INTELLIGENCE</p><h1>Trade with <em>confidence.</em></h1><p>Customer trust, portfolio risk, and return activity in one operational view.</p></div><span class="secure-pill"><i></i> Merchant workspace</span></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Loading merchant insights…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Merchant data could not be loaded.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <ng-container *ngIf="dashboard && !loading">
        <section class="merchant-metrics">
          <article class="merchant-metric"><span class="eyebrow">CUSTOMER PROFILES</span><strong>{{ dashboard.totalCustomers ?? '—' }}</strong><small>In the connected portfolio</small></article>
          <article class="merchant-metric"><span class="eyebrow">AVERAGE TRUST SCORE</span><strong>{{ dashboard.avgScore ?? '—' }}<small *ngIf="dashboard.avgScore"> / 100</small></strong><small>Across active profiles</small></article>
          <article class="merchant-metric"><span class="eyebrow">ON-TIME PAYMENT RATE</span><strong>{{ ratePercent(dashboard.onTimeRate) }}</strong><small>Recorded account history</small></article>
          <article class="merchant-metric risk-metric"><span class="eyebrow">PORTFOLIO RISK</span><div class="risk-pills"><span class="risk-low">{{ dashboard.buckets?.lowRisk ?? '—' }} low</span><span class="risk-mid">{{ dashboard.buckets?.mediumRisk ?? '—' }} medium</span><span class="risk-high">{{ dashboard.buckets?.highRisk ?? '—' }} high</span></div><small>Backend scoring buckets</small></article>
        </section>
        <section class="surface-panel analytics-panel"><div class="panel-heading"><div><p class="eyebrow">30-DAY ANALYTICS</p><h2>Revenue and order mix</h2></div></div><canvas #analyticsChart aria-label="30-day revenue chart"></canvas></section>
        <section class="merchant-actions-panel surface-panel">
          <div class="panel-heading"><div><p class="eyebrow">MERCHANT POLICY</p><h2>Pay-later threshold</h2></div></div>
          <p>Update the score threshold for your merchant account using the role-protected merchant endpoint.</p>
          <div class="threshold-control"><label class="field-label">Minimum score <input type="number" min="0" max="100" placeholder="0–100" [(ngModel)]="threshold" /></label><button class="button button-dark" type="button" [disabled]="savingThreshold" (click)="saveThreshold()">{{ savingThreshold ? 'Saving…' : 'Save threshold' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button></div>
          <p *ngIf="thresholdMessage" class="success-message" role="status">{{ thresholdMessage }}</p>
          <p *ngIf="actionError" class="form-error" role="alert">{{ actionError }}</p>
        </section>
        <section class="merchant-grid">
          <article class="surface-panel merchant-customer-panel"><div class="panel-heading"><div><p class="eyebrow">CUSTOMER PORTFOLIO</p><h2>Signals at a glance</h2></div><span class="muted-count">{{ customers.length }} profiles</span></div>
            <div class="merchant-customer-list" *ngIf="customers.length; else noCustomers">
              <div *ngFor="let customer of customers" class="merchant-customer-row">
                <span class="customer-initial">{{ initials(customer) }}</span><div class="merchant-customer-info"><b>{{ customer.name || 'TradeTrust customer' }}</b><small>{{ customer.email || customer.lastLevel || 'Profile available' }}</small></div>
                <span class="customer-score" [class]="riskClass(customer.lastScore)">{{ customer.lastScore ?? '—' }}</span>
                <button class="text-link" type="button" (click)="inspectCustomer(customer)">Details <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button>
                <div class="customer-action-buttons">
                  <button type="button" title="Approve customer" (click)="customerAction(customer, 'approve')">Approve</button>
                  <button type="button" title="Require deposit" (click)="customerAction(customer, 'require_deposit')">Deposit</button>
                  <button type="button" title="Hold customer" (click)="customerAction(customer, 'hold')">Hold</button>
                </div>
              </div>
            </div><ng-template #noCustomers><div class="inline-empty"><p>No merchant customer profiles were returned.</p></div></ng-template>
          </article>
          <article class="surface-panel merchant-detail-panel" *ngIf="selectedCustomer">
            <div class="panel-heading"><div><p class="eyebrow">CUSTOMER DETAIL</p><h2>{{ selectedCustomer.customer.name || selectedCustomer.customer.email || 'Customer profile' }}</h2></div><button class="close-detail" type="button" aria-label="Close customer details" (click)="selectedCustomer = null"><svg class="icon" aria-hidden="true"><use href="#icon-x" /></svg></button></div>
            <p *ngIf="detailError" class="form-error" role="alert">{{ detailError }}</p>
            <div class="detail-stats"><span>ORDERS <b>{{ selectedCustomer.orders.length }}</b></span><span>SCORE RECORDS <b>{{ selectedCustomer.scores.length }}</b></span><span>PLANS <b>{{ selectedCustomer.plans.length }}</b></span></div>
            <div *ngFor="let order of selectedCustomer.orders | slice:0:5" class="detail-order"><span>{{ order.items?.[0]?.name || 'Order' }}</span><b>{{ order.amount | currency:'INR':'symbol':'1.0-0' }}</b><small>{{ order.status || 'received' }}</small><span class="detail-order-actions"><button type="button" [disabled]="resolvingId === order._id" (click)="updateOrderStatus(order, 'paid')">Paid</button><button type="button" [disabled]="resolvingId === order._id" (click)="updateOrderStatus(order, 'returned')">Returned</button><button type="button" [disabled]="resolvingId === order._id" (click)="updateOrderStatus(order, 'chargeback')">Chargeback</button><button type="button" [disabled]="resolvingId === order._id" (click)="updateOrderStatus(order, 'failed')">Failed</button></span></div>
            <label class="field-label">Message this customer<textarea rows="2" [(ngModel)]="notifyDraft" placeholder="Write an account update"></textarea></label>
            <button type="button" class="button button-outline" [disabled]="!notifyDraft.trim() || notifying" (click)="notifySelected()">{{ notifying ? 'Sending…' : 'Send account notification' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button>
            <p *ngIf="notifyMessage" class="success-message" role="status">{{ notifyMessage }}</p>
          </article>
        </section>
        <section class="merchant-grid merchant-lower-grid">
          <article class="surface-panel"><div class="panel-heading"><div><p class="eyebrow">RETURN QUEUE</p><h2>Requests awaiting review</h2></div><span class="muted-count">{{ pendingReturns.length }} pending</span></div>
            <div *ngIf="pendingReturns.length; else noReturns" class="return-queue">
              <div *ngFor="let order of pendingReturns" class="return-queue-item"><div><b>{{ order.items?.[0]?.name || 'Customer order' }}</b><small>{{ order._id }} · {{ order.amount | currency:'INR':'symbol':'1.0-0' }}</small></div><div class="return-buttons"><button type="button" [disabled]="resolvingId === order._id" (click)="resolveReturn(order, true)">Approve</button><button type="button" [disabled]="resolvingId === order._id" (click)="resolveReturn(order, false)">Decline</button></div></div>
            </div><ng-template #noReturns><div class="inline-empty"><p>There are no return requests waiting for review.</p></div></ng-template>
          </article>
          <article class="surface-panel"><div class="panel-heading"><div><p class="eyebrow">RISK SIGNALS</p><h2>Suspicious activity</h2></div><span class="muted-count">{{ suspicious.length }} signals</span></div>
            <div *ngIf="suspicious.length; else noSuspicious" class="suspicious-list"><pre *ngFor="let activity of suspicious | slice:0:6">{{ activity | json }}</pre></div><ng-template #noSuspicious><div class="inline-empty"><p>No suspicious activity was returned by the service.</p></div></ng-template>
          </article>
        </section>
        <p *ngIf="actionMessage" class="success-message" role="status">{{ actionMessage }}</p>
        <p *ngIf="returnError" class="form-error" role="alert">{{ returnError }}</p>
      </ng-container>
    </div>
  `
})
export class MerchantDashboardComponent implements OnInit {
  dashboard: MerchantDashboardResponse | null = null;
  customers: MerchantCustomer[] = [];
  suspicious: unknown[] = [];
  pendingReturns: OrderRecord[] = [];
  selectedCustomer: MerchantCustomerDetailResponse | null = null;
  loading = true;
  error = '';
  detailError = '';
  actionError = '';
  returnError = '';
  threshold: number | null = null;
  savingThreshold = false;
  thresholdMessage = '';
  actionMessage = '';
  notifyDraft = '';
  notifyMessage = '';
  notifying = false;
  resolvingId: string | null = null;
  @ViewChild('analyticsChart') analyticsChart?: ElementRef<HTMLCanvasElement>;
  private chart?: Chart;

  constructor(
    private readonly auth: AuthService,
    private readonly merchantService: MerchantService,
    private readonly orderService: OrderService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  private get merchantId(): string {
    const user = this.auth.user();
    return user?._id ?? user?.id ?? '';
  }

  load(): void {
    if (!this.merchantId) {
      this.loading = false;
      this.error = 'Your merchant account ID is missing from the authentication response.';
      return;
    }
    this.loading = true;
    this.error = '';
    this.merchantService.dashboard(this.merchantId).subscribe({
      next: (data) => { this.dashboard = data; this.loading = false; },
      error: (error: unknown) => { this.loading = false; this.error = errorMessage(error, 'Could not load merchant metrics.'); }
    });
    this.merchantService.customers(this.merchantId).subscribe({
      next: (result) => { this.customers = result.customers; },
      error: (error: unknown) => { this.actionError = errorMessage(error, 'Could not load merchant customers.'); }
    });
    this.merchantService.suspicious(this.merchantId).subscribe({
      next: (result) => { this.suspicious = result.activities; },
      error: (error: unknown) => { this.actionError = errorMessage(error, 'Could not load risk signals.'); }
    });
    this.orderService.pendingReturns().subscribe({
      next: (result) => { this.pendingReturns = result.orders; },
      error: (error: unknown) => { this.actionError = errorMessage(error, 'Could not load the return queue.'); }
    });
    this.merchantService.analytics('30d').subscribe({
      next: (result) => setTimeout(() => this.renderAnalytics(result.analytics), 0),
      error: () => { /* Analytics are supplementary; core metrics remain available. */ }
    });
  }

  private renderAnalytics(analytics: { revenueByDay:Array<{_id:string;revenue:number;orders:number}> }): void {
    if (!this.analyticsChart) return;
    this.chart?.destroy();
    this.chart = new Chart(this.analyticsChart.nativeElement, {
      type: 'line',
      data: {
        labels: analytics.revenueByDay.map((item) => item._id),
        datasets: [{ label: 'Revenue (₹)', data: analytics.revenueByDay.map((item) => item.revenue), borderColor: '#08774f', backgroundColor: 'rgba(8,119,79,.12)', fill: true, tension: .35 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true } } }
    });
  }

  initials(customer: MerchantCustomer): string {
    return (customer.name || customer.email || 'C').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
  }

  riskClass(score: number | undefined): string {
    if (score === undefined) return 'risk-unknown';
    return score < 50 ? 'risk-low' : score < 80 ? 'risk-mid' : 'risk-high';
  }

  ratePercent(value: number | undefined): string {
    return value === undefined ? '—' : `${Math.round(value * 100)}%`;
  }

  inspectCustomer(customer: MerchantCustomer): void {
    const customerId = customer._id ?? customer.id ?? customer.customerId;
    if (!customerId) {
      this.actionError = 'This customer entry has no profile ID, so details cannot be requested.';
      return;
    }
    this.actionError = '';
    this.detailError = '';
    this.merchantService.customerDetail(this.merchantId, customerId).subscribe({
      next: (detail) => { this.selectedCustomer = detail; this.notifyDraft = ''; this.notifyMessage = ''; },
      error: (error: unknown) => { this.detailError = errorMessage(error, 'Could not load customer details.'); }
    });
  }

  customerAction(customer: MerchantCustomer, action: 'approve' | 'require_deposit' | 'hold'): void {
    const customerId = customer._id ?? customer.id ?? customer.customerId;
    if (!customerId) {
      this.actionError = 'This customer entry has no profile ID, so the action cannot be submitted.';
      return;
    }
    this.actionError = '';
    this.actionMessage = '';
    this.merchantService.customerAction(this.merchantId, customerId, action, '').subscribe({
      next: () => {
        this.actionMessage = `Customer decision recorded: ${action.replace(/_/g, ' ')}.`;
        this.load();
      },
      error: (error: unknown) => { this.actionError = errorMessage(error, 'The merchant action was rejected.'); }
    });
  }

  saveThreshold(): void {
    if (this.threshold === null || !Number.isFinite(this.threshold) || this.threshold < 0 || this.threshold > 100) {
      this.actionError = 'Enter a score threshold from 0 to 100.';
      return;
    }
    this.actionError = '';
    this.thresholdMessage = '';
    this.savingThreshold = true;
    this.merchantService.updateThreshold(this.threshold).subscribe({
      next: (result) => { this.savingThreshold = false; this.thresholdMessage = `Merchant threshold updated to ${result.merchant.payLaterThreshold}.`; },
      error: (error: unknown) => { this.savingThreshold = false; this.actionError = errorMessage(error, 'Could not update the merchant threshold.'); }
    });
  }

  notifySelected(): void {
    const customerId = this.selectedCustomer?.customer._id ?? this.selectedCustomer?.customer.id ?? this.selectedCustomer?.customer.customerId;
    if (!customerId || !this.notifyDraft.trim()) {
      this.detailError = 'A customer ID and a non-empty notification are required.';
      return;
    }
    this.notifying = true;
    this.detailError = '';
    this.merchantService.notifyCustomer(this.merchantId, customerId, this.notifyDraft.trim()).subscribe({
      next: (result) => { this.notifying = false; this.notifyMessage = result.message; this.notifyDraft = ''; },
      error: (error: unknown) => { this.notifying = false; this.detailError = errorMessage(error, 'Could not send this notification.'); }
    });
  }

  resolveReturn(order: OrderRecord, approved: boolean): void {
    this.returnError = '';
    this.resolvingId = order._id;
    this.orderService.resolveReturn(order._id, approved).subscribe({
      next: () => { this.resolvingId = null; this.pendingReturns = this.pendingReturns.filter((item) => item._id !== order._id); },
      error: (error: unknown) => { this.resolvingId = null; this.returnError = errorMessage(error, 'Could not resolve this return request.'); }
    });
  }

  updateOrderStatus(
    order: OrderRecord,
    status: 'returned' | 'chargeback' | 'failed' | 'paid'
  ): void {
    this.returnError = '';
    this.resolvingId = order._id;
    this.merchantService.updateOrderStatus(order._id, status, '').subscribe({
      next: () => {
        this.resolvingId = null;
        this.actionMessage = `Order status updated to ${status}.`;
        if (this.selectedCustomer) this.inspectCustomer(this.selectedCustomer.customer);
      },
      error: (error: unknown) => {
        this.resolvingId = null;
        this.returnError = errorMessage(error, 'Could not update this order status.');
      }
    });
  }
}
