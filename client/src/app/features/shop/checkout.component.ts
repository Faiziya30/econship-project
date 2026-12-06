import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  InstallmentPreview,
  PaymentOption,
  RealtimeScoreResponse
} from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, ReactiveFormsModule, RouterLink],
  template: `
    <div class="shop-page">
      <header class="shop-header"><a class="brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a><nav><a routerLink="/products">Marketplace</a><a routerLink="/workspace/dashboard">Your account</a></nav><a class="cart-link" routerLink="/cart">Your bag <span>{{ cart.count() }}</span></a></header>
      <main class="checkout-page">
        <div class="breadcrumb"><a routerLink="/cart">Your bag</a><span>/</span><b>Checkout</b></div>
        <div class="cart-heading"><div><p class="eyebrow">A CLEARER WAY TO CHECK OUT</p><h1>Make it yours<span>.</span></h1></div><span class="secure-pill"><i></i> Secure checkout</span></div>
        <div class="checkout-layout" *ngIf="cart.items().length; else emptyCheckout">
          <form class="checkout-form" [formGroup]="form" (ngSubmit)="placeOrder()">
            <section class="checkout-step"><span class="step-number">01</span><div class="step-content"><h2>Choose how you pay</h2><p>Available options are checked against your current credit profile.</p>
              <div class="payment-options">
                <label class="payment-option" [class.chosen]="form.controls.paymentOption.value === 'pay_now'"><input type="radio" value="pay_now" formControlName="paymentOption" (change)="resetEligibility()" /><span class="payment-choice"><b>Pay in full</b><small>One payment today</small></span><i>01</i></label>
                <label class="payment-option" [class.chosen]="form.controls.paymentOption.value === 'pay_later'"><input type="radio" value="pay_later" formControlName="paymentOption" (change)="resetEligibility()" /><span class="payment-choice"><b>Pay later</b><small>Choose a due date</small></span><i>02</i></label>
                <label class="payment-option" [class.chosen]="form.controls.paymentOption.value === 'installment'"><input type="radio" value="installment" formControlName="paymentOption" (change)="resetEligibility()" /><span class="payment-choice"><b>Split into installments</b><small>Spread the cost over time</small></span><i>03</i></label>
              </div>
              <label class="field-label inline-field" *ngIf="form.controls.paymentOption.value === 'pay_later'">Payment due in
                <select formControlName="payLaterDays" (change)="resetEligibility()"><option [ngValue]="15">15 days</option><option [ngValue]="30">30 days</option><option [ngValue]="45">45 days</option></select>
              </label>
              <label class="field-label inline-field" *ngIf="form.controls.paymentOption.value === 'installment'">Installment plan
                <select formControlName="installmentCount" (change)="resetEligibility()"><option [ngValue]="3">3 payments</option><option [ngValue]="4">4 payments</option><option [ngValue]="6">6 payments</option><option [ngValue]="12">12 payments</option></select>
              </label>
              <button class="button button-outline check-eligibility" type="button" (click)="checkEligibility()" [disabled]="checkingEligibility">
                {{ checkingEligibility ? 'Checking your profile…' : 'Check my eligibility' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg>
              </button>
              <div *ngIf="eligibility" class="eligibility-result" [class.approved]="eligibility.approved" [class.declined]="!eligibility.approved" role="status">
                <span class="eligibility-symbol"><svg class="icon" aria-hidden="true"><use [attr.href]="eligibility.approved ? '#icon-check' : '#icon-x'" /></svg></span>
                <div><b>{{ eligibility.approved ? 'This option is available' : 'This option is not currently available' }}</b><p>{{ eligibilityMessage(eligibility.plan) }}</p>
                  <ul *ngIf="eligibility.reasons?.length"><li *ngFor="let reason of eligibility.reasons">{{ reasonText(reason) }}</li></ul>
                </div>
              </div>
              <div *ngIf="eligibility?.merchantDecisions as merchantDecisions" class="merchant-eligibility-list" aria-label="Payment eligibility by store">
                <article *ngFor="let decision of merchantDecisions" class="merchant-eligibility-card" [class.declined]="!decision.eligible">
                  <div><b>{{ decision.storeName }}</b><p>{{ decision.eligible ? 'This payment option is available' : 'This payment option is not available' }} · Score guide {{ decision.minimumScore }}+</p></div>
                  <strong>{{ decision.total | currency:'INR':'symbol':'1.0-0' }}</strong>
                </article>
              </div>
              <p *ngIf="eligibilityError" class="form-error" role="alert">{{ eligibilityError }}</p>
            </div></section>
            <section class="checkout-step"><span class="step-number">02</span><div class="step-content"><h2>Review your order</h2><p>Order confirmation is sent to {{ auth.user()?.email }}.</p>
              <div class="checkout-item" *ngFor="let item of cart.items()"><span>{{ item.qty }} ×</span><b>{{ item.name }}</b><strong>{{ item.price * item.qty | currency:'INR':'symbol':'1.0-0' }}</strong></div>
              <div class="checkout-total"><span>Total</span><strong>{{ cart.subtotal() | currency:'INR':'symbol':'1.0-0' }}</strong></div>
              <p *ngIf="submitError" class="form-error" role="alert">{{ submitError }}</p>
              <button class="button button-green full-width place-order" type="submit" [disabled]="submitting || !eligibility?.approved">
                {{ submitting ? 'Placing your order…' : 'Place order securely' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg>
              </button>
              <p class="checkout-terms">Your order is processed by the TradeTrust service and recorded in your customer profile.</p>
            </div></section>
          </form>
          <aside class="checkout-aside"><p class="eyebrow">YOUR TRUST PROFILE</p><span class="aside-mark"><svg class="icon" aria-hidden="true"><use href="#icon-gauge" /></svg></span><h3>Good decisions, made visible.</h3><p>Your payment choice is reviewed using the current score and eligibility rules from your TradeTrust profile.</p><a routerLink="/workspace/profile">Review your profile <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></aside>
        </div>
        <ng-template #emptyCheckout><section class="empty-state"><h2>There’s nothing to check out yet.</h2><p>Choose an item first, then your available payment options will appear here.</p><a class="button button-green" routerLink="/products">Browse the marketplace <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></section></ng-template>
      </main>
    </div>
  `
})
export class CheckoutComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  readonly form = this.formBuilder.nonNullable.group({
    paymentOption: ['pay_now' as PaymentOption, Validators.required],
    payLaterDays: [30],
    installmentCount: [4]
  });
  checkingEligibility = false;
  submitting = false;
  eligibility: RealtimeScoreResponse | null = null;
  eligibilityError = '';
  submitError = '';

  constructor(
    readonly auth: AuthService,
    readonly cart: CartService,
    private readonly orders: OrderService,
    private readonly router: Router
  ) {
    if (this.route.snapshot.queryParamMap.get('paymentOption') === 'pay_later') {
      this.form.controls.paymentOption.setValue('pay_later');
    }
  }

  resetEligibility(): void {
    this.eligibility = null;
    this.eligibilityError = '';
    this.submitError = '';
  }

  checkEligibility(): void {
    this.checkingEligibility = true;
    this.eligibilityError = '';
    this.eligibility = null;
    this.orders
      .checkEligibility(
        this.form.controls.paymentOption.value ?? 'pay_now',
        this.cart.toOrderItems(),
        this.form.controls.installmentCount.value,
        this.form.controls.payLaterDays.value
      )
      .subscribe({
        next: (result) => {
          this.eligibility = result;
          this.checkingEligibility = false;
        },
        error: (error: unknown) => {
          this.checkingEligibility = false;
          this.eligibilityError = errorMessage(error, 'Could not check your eligibility.');
        }
      });
  }

  eligibilityMessage(plan: InstallmentPreview | null | undefined): string {
    if (!plan) return 'The decision is based on your current profile and this order total.';
    if (plan.type === 'pay_later') return `Repayment is due in ${plan.dueDays ?? 30} days.`;
    return `${plan.count ?? 4} payments of ${this.money(plan.per)}.`;
  }

  reasonText(reason: string | { text?: string }): string {
    return typeof reason === 'string' ? reason : reason.text ?? 'A profile factor was considered.';
  }

  placeOrder(): void {
    this.submitError = '';
    if (!this.eligibility?.approved) {
      this.submitError = 'Check eligibility and choose an approved payment option before placing your order.';
      return;
    }
    if (!this.cart.items().length) {
      this.submitError = 'Your cart is empty.';
      return;
    }

    const paymentOption = this.form.controls.paymentOption.value ?? 'pay_now';
    const request = {
      items: this.cart.toOrderItems(),
      amount: this.cart.subtotal(),
      paymentOption,
      ...(paymentOption === 'installment'
        ? { installmentConfig: { count: this.form.controls.installmentCount.value ?? 4 } }
        : {}),
      ...(paymentOption === 'pay_later'
        ? { payLaterDays: this.form.controls.payLaterDays.value ?? 30 }
        : {})
    };

    this.submitting = true;
    this.orders.createOrder(request).subscribe({
      next: (response) => {
        this.submitting = false;
        this.cart.clear();
        void this.router.navigate(['/order-success', response.order._id]);
      },
      error: (error: unknown) => {
        this.submitting = false;
        this.submitError = errorMessage(error, 'The order could not be completed.');
      }
    });
  }

  private money(value: number | undefined): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value ?? 0);
  }
}
