import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Installment, InstallmentPlan } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-installments',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="page-view">
      <div class="page-heading"><div><p class="eyebrow">PAYMENT PLANS, MADE CLEAR</p><h1>Stay in <em>good rhythm.</em></h1><p>Review upcoming payments and keep your active plans on track.</p></div><span class="secure-pill"><i></i> Account activity</span></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Loading your installment plans…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Payment plans could not be loaded.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <section *ngIf="!loading && !error && plans.length" class="installment-list">
        <article class="plan-card" *ngFor="let plan of plans">
          <div class="plan-overview"><div><p class="eyebrow">PLAN · {{ plan._id }}</p><h2>{{ plan.totalAmount | currency:'INR':'symbol':'1.0-0' }}</h2><span class="status-tag" [attr.data-status]="plan.status">{{ plan.status || 'active' }}</span></div><div class="plan-total"><span>PAYMENT AMOUNT</span><strong>{{ paymentAmount(plan) | currency:'INR':'symbol':'1.0-0' }}</strong><small>per scheduled payment</small></div></div>
          <p *ngIf="(plan.lateFeeApplied || 0) > 0" class="form-error">Late fee applied: {{ plan.lateFeeApplied | currency:'INR':'symbol':'1.0-2' }}. This amount is included in the outstanding plan total.</p>
          <p *ngIf="!(plan.lateFeeApplied || 0)" class="schedule-empty">Pay before each due date to avoid any late fee.</p>
          <div class="installment-schedule" *ngIf="schedule(plan).length; else scheduleUnavailable">
            <div class="installment-row" *ngFor="let payment of schedule(plan); let index = index" [class.paid]="isPaid(payment)">
              <span class="payment-index">{{ (index + 1).toString().padStart(2, '0') }}</span><div><b>{{ paymentLabel(payment, index) }}</b><small>{{ payment.dueDate | date:'MMM d, y' }}</small></div><strong>{{ payment.amount | currency:'INR':'symbol':'1.0-0' }}</strong><span class="payment-status">{{ payment.status || 'scheduled' }}</span>
              <button *ngIf="!isPaid(payment) && plan.status !== 'paid' && plan.status !== 'completed'" class="button button-outline pay-installment" type="button" [disabled]="paying === plan._id + ':' + index" (click)="pay(plan, index)">{{ paying === plan._id + ':' + index ? 'Processing…' : 'Pay now' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button>
            </div>
          </div>
          <ng-template #scheduleUnavailable><p class="schedule-empty">The backend did not include a payment schedule for this plan.</p></ng-template>
        </article>
      </section>
      <div *ngIf="!loading && !error && !plans.length" class="empty-state"><span class="empty-mark"><svg class="icon" aria-hidden="true"><use href="#icon-clock" /></svg></span><h2>No installment plans to manage.</h2><p>If an order includes a plan, its schedule and payment status will appear here.</p><a class="button button-outline" routerLink="/workspace/orders">Review orders <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
      <p *ngIf="actionError" class="form-error" role="alert">{{ actionError }}</p>
    </div>
  `
})
export class InstallmentsComponent implements OnInit {
  plans: InstallmentPlan[] = [];
  loading = true;
  error = '';
  actionError = '';
  paying: string | null = null;

  constructor(
    private readonly auth: AuthService,
    private readonly customers: CustomerService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  schedule(plan: InstallmentPlan): Installment[] {
    return plan.installments ?? plan.schedule ?? [];
  }

  paymentAmount(plan: InstallmentPlan): number {
    const firstPayment = this.schedule(plan)[0]?.amount;
    return firstPayment ?? 0;
  }

  isPaid(payment: Installment): boolean {
    return payment.status?.toLowerCase() === 'paid' || Boolean(payment.paidAt);
  }

  paymentLabel(payment: Installment, index: number): string {
    return `Payment ${payment.index !== undefined ? payment.index + 1 : index + 1}`;
  }

  load(): void {
    const id = this.auth.customerId();
    if (!id) {
      this.loading = false;
      this.error = 'Your customer profile ID is missing. Sign out and sign in again.';
      return;
    }
    this.loading = true;
    this.customers.installments(id).subscribe({
      next: (plans) => { this.plans = plans; this.loading = false; },
      error: (error: unknown) => { this.error = errorMessage(error, 'Could not load installment plans.'); this.loading = false; }
    });
  }

  pay(plan: InstallmentPlan, index: number): void {
    this.actionError = '';
    this.paying = `${plan._id}:${index}`;
    this.customers.payInstallment(plan._id, index).subscribe({
      next: (response) => {
        this.plans = this.plans.map((item) => item._id === plan._id ? response.plan : item);
        this.paying = null;
      },
      error: (error: unknown) => {
        this.paying = null;
        this.actionError = errorMessage(error, 'The scheduled payment could not be recorded.');
      }
    });
  }
}
