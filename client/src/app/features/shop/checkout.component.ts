import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  DecisionReason,
  DeliveryAddress,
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
        <nav class="checkout-stepper" aria-label="Checkout steps">
          <button type="button" [class.active]="step === 1" (click)="goToStep(1)"><b>01</b><span>Address</span></button>
          <button type="button" [class.active]="step === 2" [disabled]="step < 2" (click)="goToStep(2)"><b>02</b><span>Payment</span></button>
          <button type="button" [class.active]="step === 3" [disabled]="step < 3" (click)="goToStep(3)"><b>03</b><span>Review & Pay</span></button>
        </nav>
        <div class="checkout-layout" *ngIf="cart.items().length; else emptyCheckout">
          <form class="checkout-form" [formGroup]="form" (ngSubmit)="placeOrder()">
            <section class="checkout-step" *ngIf="step === 1"><span class="step-number">01</span><div class="step-content"><h2>Where should we deliver?</h2><p>Choose a saved address or add a new one.</p>
              <p *ngIf="addressError" class="form-error" role="alert">{{ addressError }}</p>
              <p *ngIf="addressLoading" role="status">Loading saved addresses…</p>
              <div class="address-list" *ngIf="addresses.length && !useNewAddress">
                <label class="address-option" *ngFor="let address of addresses" [class.chosen]="selectedAddressId === address._id">
                  <input type="radio" name="savedAddress" [value]="address._id" [checked]="selectedAddressId === address._id" (change)="selectedAddressId = address._id || ''" />
                  <span><b>{{ address.label }} · {{ address.recipient }}</b><small>{{ address.line1 }}<span *ngIf="address.line2">, {{ address.line2 }}</span>, {{ address.city }}, {{ address.state }} {{ address.postalCode }}</small><small>{{ address.phone }}</small></span>
                </label>
              </div>
              <div class="address-mode"><button type="button" class="button button-outline" [class.chosen]="!useNewAddress" (click)="useNewAddress = false">Saved addresses</button><button type="button" class="button button-outline" [class.chosen]="useNewAddress" (click)="useNewAddress = true">Add address</button></div>
              <div *ngIf="useNewAddress" class="address-fields" [formGroup]="addressForm">
                <label class="field-label">Recipient<input formControlName="recipient" autocomplete="name" /></label>
                <label class="field-label">Phone<input formControlName="phone" inputmode="tel" autocomplete="tel" /></label>
                <label class="field-label">Address line 1<input formControlName="line1" autocomplete="address-line1" /></label>
                <label class="field-label">Address line 2<input formControlName="line2" autocomplete="address-line2" /></label>
                <label class="field-label">City<input formControlName="city" autocomplete="address-level2" /></label>
                <label class="field-label">State<input formControlName="state" autocomplete="address-level1" /></label>
                <label class="field-label">Pincode<input formControlName="postalCode" inputmode="numeric" maxlength="6" autocomplete="postal-code" /></label>
              </div>
              <button class="button button-green full-width" type="button" (click)="continueFromAddress()" [disabled]="addressLoading">Continue to payment</button>
            </div></section>
            <section class="checkout-step" *ngIf="step === 2"><span class="step-number">02</span><div class="step-content"><h2>Choose how you pay</h2><p>Available options are checked against your current credit profile.</p>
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
              <label class="field-label inline-field" *ngIf="form.controls.paymentOption.value === 'pay_now'">Payment method
                <select formControlName="paymentMethod"><option value="card">Card</option><option value="upi">UPI</option><option value="netbanking">Net banking</option></select>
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
                  <div><b>{{ decision.storeName }}</b><p>{{ decision.decision | titlecase }} · Score guide {{ decision.minimumScore }}+</p><ul *ngIf="decision.reasons?.length"><li *ngFor="let reason of decision.reasons">{{ reason.message }}</li></ul><p *ngIf="decision.alternatives?.length">Alternatives: <span *ngFor="let alternative of decision.alternatives; let last = last">{{ alternative.label }}<span *ngIf="!last"> · </span></span></p></div>
                  <strong>{{ decision.total | currency:'INR':'symbol':'1.0-0' }}</strong>
                </article>
              </div>
              <section *ngIf="eligibility?.plan as plan" class="installment-preview">
                <b>{{ plan.type === 'installment' ? 'Payment schedule' : 'Pay-later summary' }}</b>
                <p *ngIf="plan.type === 'installment'">{{ (plan.interest ?? 0) * 100 }}% interest · {{ plan.total | currency:'INR':'symbol':'1.2-2' }} total</p>
                <p *ngIf="plan.type === 'pay_later'">Due in {{ plan.dueDays }} days · No interest</p>
                <ol *ngIf="plan.type === 'installment'" class="installment-timeline"><li *ngFor="let payment of installmentPreview()"><span>Day {{ payment.day }}</span><strong>{{ payment.amount | currency:'INR':'symbol':'1.2-2' }}</strong></li></ol>
              </section>
              <p *ngIf="eligibilityError" class="form-error" role="alert">{{ eligibilityError }}</p>
              <div class="checkout-nav"><button type="button" class="button button-outline" (click)="goToStep(1)">Back to address</button><button class="button button-green" type="button" (click)="continueToReview()" [disabled]="!eligibility?.approved">Review your order</button></div>
            </div></section>
            <section class="checkout-step" *ngIf="step === 3"><span class="step-number">03</span><div class="step-content"><h2>Review & Pay</h2><p>Order confirmation is sent to {{ auth.user()?.email }}.</p>
              <div class="checkout-address" *ngIf="selectedAddress"><b>{{ selectedAddress.recipient }}</b><span>{{ selectedAddress.line1 }}, {{ selectedAddress.city }}, {{ selectedAddress.state }} {{ selectedAddress.postalCode }}</span><small>{{ selectedAddress.phone }}</small></div>
              <div class="checkout-item" *ngFor="let item of cart.items()"><span>{{ item.qty }} ×</span><b>{{ item.name }}</b><strong>{{ item.price * item.qty | currency:'INR':'symbol':'1.0-0' }}</strong></div>
              <label class="field-label coupon-field">Coupon code<input formControlName="couponCode" (input)="resetEligibility()" maxlength="32" autocomplete="off" placeholder="Enter a coupon code" /></label>
              <button class="button button-outline" type="button" (click)="checkEligibility()" [disabled]="checkingEligibility">Apply coupon / refresh total</button>
              <div class="checkout-total-breakdown" *ngIf="eligibility?.pricing as pricing">
                <div><span>Items</span><span>{{ pricing.subtotal | currency:'INR':'symbol':'1.2-2' }}</span></div>
                <div><span>GST included</span><span>{{ pricing.tax | currency:'INR':'symbol':'1.2-2' }}</span></div>
                <div><span>Shipping</span><span>{{ pricing.shipping ? (pricing.shipping | currency:'INR':'symbol':'1.2-2') : 'Free' }}</span></div>
                <div *ngIf="pricing.discount"><span>Discount</span><span>−{{ pricing.discount | currency:'INR':'symbol':'1.2-2' }}</span></div>
                <div class="checkout-total"><span>Total</span><strong>{{ pricing.total | currency:'INR':'symbol':'1.2-2' }}</strong></div>
              </div>
              <label class="field-label card-field" *ngIf="form.controls.paymentOption.value === 'pay_now'">Test card number<input formControlName="cardNumber" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242" /></label>
              <p *ngIf="submitError" class="form-error" role="alert">{{ submitError }}</p>
              <div class="checkout-nav"><button type="button" class="button button-outline" (click)="goToStep(2)" [disabled]="submitting">Back to payment</button><button class="button button-green place-order" type="submit" [disabled]="submitting || !eligibility?.approved">
                {{ submitting ? 'Confirming securely…' : form.controls.paymentOption.value === 'pay_now' ? 'Pay and place order' : 'Place order' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg>
              </button>
              </div>
              <p class="checkout-terms">Your order is processed by the TradeTrust service and recorded in your customer profile.</p>
            </div></section>
          </form>
          <aside class="checkout-aside"><p class="eyebrow">YOUR TRUST PROFILE</p><span class="aside-mark"><svg class="icon" aria-hidden="true"><use href="#icon-gauge" /></svg></span><h3>Good decisions, made visible.</h3><p>Your payment choice is reviewed using the current score and eligibility rules from your TradeTrust profile.</p><a routerLink="/workspace/profile">Review your profile <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></aside>
        </div>
        <ng-template #emptyCheckout><section class="empty-state"><h2>There’s nothing to check out yet.</h2><p>Choose an item first, then your available payment options will appear here.</p><a class="button button-green" routerLink="/products">Browse the marketplace <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></section></ng-template>
      </main>
    </div>
  `,
  styles: [`
    .checkout-stepper{display:flex;gap:12px;margin:22px 0 28px;border-bottom:1px solid var(--line,#d5dde2)}
    .checkout-stepper button{display:flex;align-items:center;gap:10px;padding:12px 16px;border:0;border-bottom:3px solid transparent;background:transparent;color:var(--muted,#566274);font:inherit;cursor:pointer}
    .checkout-stepper button.active{border-color:var(--green,#13836d);color:var(--ink,#172a2b)}
    .checkout-stepper button:disabled{opacity:.5;cursor:not-allowed}
    .checkout-stepper b{font-size:12px;color:var(--green,#13836d)}
    .address-list{display:grid;gap:10px;margin:18px 0}
    .address-option{display:flex;gap:12px;padding:14px;border:1px solid var(--line,#d5dde2);border-radius:6px;cursor:pointer}
    .address-option.chosen{border-color:var(--green,#13836d);background:#f1f8f6}
    .address-option input{margin-top:4px;accent-color:var(--green,#13836d)}
    .address-option small{display:block;margin-top:5px;color:var(--muted,#566274)}
    .address-mode,.checkout-nav{display:flex;gap:10px;justify-content:space-between;margin:18px 0}
    .address-mode .chosen{border-color:var(--green,#13836d);color:var(--green,#13836d)}
    .address-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0}
    .address-fields .field-label:first-child,.address-fields .field-label:nth-child(3){grid-column:span 2}
    .checkout-address{display:grid;gap:4px;padding:12px 0;margin-bottom:12px;border-bottom:1px solid var(--line,#d5dde2)}
    .checkout-address span,.checkout-address small{color:var(--muted,#566274)}
    .checkout-total-breakdown{display:grid;gap:8px;margin:16px 0}
    .checkout-total-breakdown>div:not(.checkout-total){display:flex;justify-content:space-between;color:var(--muted,#566274)}
    .coupon-field,.card-field{margin:14px 0}
    .installment-preview{padding:12px;margin:16px 0;border-left:3px solid var(--green,#13836d);background:#f1f8f6}.installment-preview p{margin:6px 0;color:var(--muted,#566274)}.installment-timeline{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;list-style:none;padding:0;margin:12px 0 0}.installment-timeline li{display:grid;gap:4px;padding-top:8px;border-top:1px solid #9ec9bd;font-size:12px}.installment-timeline span{color:var(--muted,#566274)}
    .checkout-nav .button{min-height:44px}
    @media(max-width:600px){.checkout-stepper{gap:0}.checkout-stepper button{flex:1;justify-content:center;padding:10px 6px;font-size:12px}.address-fields{grid-template-columns:1fr}.address-fields .field-label:first-child,.address-fields .field-label:nth-child(3){grid-column:span 1}.checkout-nav{align-items:stretch}.checkout-nav .button{flex:1;padding:10px}.installment-timeline{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `]
})
export class CheckoutComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  readonly form = this.formBuilder.nonNullable.group({
    paymentOption: ['pay_now' as PaymentOption, Validators.required],
    payLaterDays: [30],
    installmentCount: [4],
    paymentMethod: ['card' as 'card' | 'upi' | 'netbanking'],
    couponCode: [''],
    cardNumber: ['4242424242424242', Validators.required]
  });
  readonly addressForm = this.formBuilder.nonNullable.group({
    recipient: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^\+?\d{10,13}$/)]],
    line1: ['', Validators.required],
    line2: [''],
    city: ['', Validators.required],
    state: ['', Validators.required],
    postalCode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
  });
  step: 1 | 2 | 3 = 1;
  addresses: DeliveryAddress[] = [];
  selectedAddressId = '';
  useNewAddress = false;
  addressLoading = false;
  addressError = '';
  private idempotencyKey: string | null = null;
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

  ngOnInit(): void {
    this.addressLoading = true;
    this.orders.addresses().subscribe({
      next: (response) => {
        this.addresses = response.addresses;
        this.selectedAddressId = response.addresses.find((address) => address.isDefault)?._id
          ?? response.addresses[0]?._id
          ?? '';
        this.useNewAddress = response.addresses.length === 0;
        this.addressLoading = false;
      },
      error: (error: unknown) => {
        this.addressError = errorMessage(error, 'Saved addresses could not be loaded.');
        this.useNewAddress = true;
        this.addressLoading = false;
      }
    });
  }

  get selectedAddress(): DeliveryAddress | null {
    return this.addresses.find((address) => address._id === this.selectedAddressId) ?? null;
  }

  goToStep(step: 1 | 2 | 3): void {
    if (step === 3 && !this.eligibility?.approved) return;
    if (step > 1 && !this.selectedAddressId) return;
    this.step = step;
  }

  continueFromAddress(): void {
    this.addressError = '';
    if (!this.useNewAddress) {
      if (!this.selectedAddressId) {
        this.addressError = 'Choose a saved address or add a new one.';
        return;
      }
      this.step = 2;
      return;
    }
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      this.addressError = 'Enter a valid delivery address and six-digit pincode.';
      return;
    }
    this.addressLoading = true;
    this.orders.saveAddress({
      ...this.addressForm.getRawValue(),
      label: 'Home',
      isDefault: this.addresses.length === 0
    }).subscribe({
      next: ({ address }) => {
        this.addresses = [...this.addresses, address];
        this.selectedAddressId = address._id || '';
        this.addressLoading = false;
        this.step = 2;
      },
      error: (error: unknown) => {
        this.addressError = errorMessage(error, 'The address could not be saved.');
        this.addressLoading = false;
      }
    });
  }

  continueToReview(): void {
    if (!this.eligibility?.approved) {
      this.eligibilityError = 'Check eligibility before reviewing this payment option.';
      return;
    }
    this.step = 3;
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
        this.form.controls.payLaterDays.value,
        this.form.controls.couponCode.value.trim()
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

  installmentPreview(): Array<{ day: number; amount: number }> {
    const plan = this.eligibility?.plan;
    if (plan?.type !== 'installment') return [];
    return Array.from({ length: plan.count ?? 4 }, (_, index) => ({
      day: (index + 1) * 14,
      amount: plan.per ?? 0
    }));
  }

  reasonText(reason: string | DecisionReason): string {
    return typeof reason === 'string' ? reason : `${reason.code} — ${reason.message}`;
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
    if (!this.selectedAddressId) {
      this.submitError = 'Choose a delivery address before placing your order.';
      this.step = 1;
      return;
    }
    if (paymentOption === 'pay_now' && this.form.controls.cardNumber.invalid) {
      this.submitError = 'Enter a simulated test card number.';
      return;
    }
    const request = {
      items: this.cart.toOrderItems(),
      paymentOption,
      addressId: this.selectedAddressId,
      couponCode: this.form.controls.couponCode.value.trim() || undefined,
      paymentMethod: this.form.controls.paymentMethod.value,
      ...(paymentOption === 'installment'
        ? { installmentConfig: { count: this.form.controls.installmentCount.value ?? 4 } }
        : {}),
      ...(paymentOption === 'pay_later'
        ? { payLaterDays: this.form.controls.payLaterDays.value ?? 30 }
        : {})
    };

    this.submitting = true;
    this.idempotencyKey ||= crypto.randomUUID();
    this.orders.createCheckout(request, this.idempotencyKey).subscribe({
      next: (response) => {
        if (!response.paymentIntent) {
          this.finishCheckout(response.parentCheckoutId);
          return;
        }
        this.orders.confirmPayment(response.paymentIntent._id, this.form.controls.cardNumber.value).subscribe({
          next: () => this.finishCheckout(response.parentCheckoutId),
          error: (error: unknown) => {
            this.submitting = false;
            this.idempotencyKey = null;
            this.submitError = errorMessage(error, 'Payment failed. Your cart is unchanged; check the card details and retry.');
          }
        });
      },
      error: (error: unknown) => {
        this.submitting = false;
        this.submitError = errorMessage(error, 'The order could not be completed.');
      }
    });
  }

  private finishCheckout(orderGroupId: string): void {
    this.submitting = false;
    this.idempotencyKey = null;
    this.cart.clear();
    void this.router.navigate(['/order-success', orderGroupId]);
  }

  private money(value: number | undefined): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value ?? 0);
  }
}
