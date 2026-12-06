import { CommonModule } from '@angular/common';
import { Component, OnDestroy, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserRole } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-page auth-redesign">
      <a class="brand auth-brand" routerLink="/" aria-label="TradeTrust home">
        <span class="brand-mark">T</span><span>tradetrust</span>
      </a>
      <div class="auth-layout">
        <section class="auth-story" aria-label="TradeTrust benefits">
          <div class="auth-orb auth-orb-one"></div><div class="auth-orb auth-orb-two"></div>
          <p class="eyebrow"><span class="pulse-dot"></span> YOUR TRUST, IN YOUR HANDS</p>
          <h1>{{ isSignup ? 'Start with a clearer picture.' : 'Welcome back to your progress.' }}</h1>
          <p class="auth-story-lede">{{ isSignup ? 'Build a credit profile shaped by your real financial habits.' : 'Your next confident decision starts here.' }}</p>
          <ul class="auth-benefits">
            <li><span><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg></span><p><b>Know what shapes your profile</b><small>See the signals behind your financial story.</small></p></li>
            <li><span><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg></span><p><b>Make steady progress</b><small>Turn responsible habits into visible momentum.</small></p></li>
            <li><span><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg></span><p><b>Choose with confidence</b><small>Explore payment options with clearer terms.</small></p></li>
          </ul>
          <div class="story-testimonial" aria-live="polite" aria-atomic="true">
            <span class="testimonial-label">MEMBER STORIES · ILLUSTRATIVE</span>
            <span class="testimonial-mark">“</span>
            <blockquote>{{ testimonials[testimonialIndex].quote }}</blockquote>
            <div class="testimonial-byline"><span class="testimonial-avatar">{{ testimonials[testimonialIndex].initials }}</span><span><b>{{ testimonials[testimonialIndex].name }}</b><small>{{ testimonials[testimonialIndex].role }}</small></span><span class="testimonial-dots" aria-hidden="true"><i *ngFor="let testimonial of testimonials; let i = index" [class.active]="i === testimonialIndex"></i></span></div>
          </div>
          <div class="story-stat"><strong>One profile.</strong><span>More transparent decisions, wherever you shop.</span></div>
          <div class="story-orbit" aria-hidden="true"></div>
        </section>

        <section class="auth-form-wrap">
          <div class="auth-form-heading">
            <p class="eyebrow">{{ isSignup ? 'GET STARTED' : 'MEMBER ACCESS' }}</p>
            <h2>{{ isSignup ? 'Create your account' : 'Sign in' }}</h2>
            <p>{{ isSignup ? 'A better view of your financial story begins with a few details.' : 'Pick up right where you left off.' }}</p>
          </div>
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate [class.auth-shake]="shakeError" [attr.aria-busy]="loading">
            <label *ngIf="isSignup" class="field-label" for="auth-name">Full name
              <input id="auth-name" formControlName="name" autocomplete="name" placeholder="How should we address you?" [attr.aria-invalid]="showError('name')" [attr.aria-describedby]="showError('name') ? 'name-error' : null" />
              <span *ngIf="showError('name')" class="field-error" id="name-error">Enter your full name.</span>
            </label>
            <label class="field-label" for="auth-email">Email address
              <input id="auth-email" formControlName="email" type="email" autocomplete="email" placeholder="you@example.com" [attr.aria-invalid]="showError('email')" [attr.aria-describedby]="showError('email') ? 'email-error' : null" />
              <span *ngIf="showError('email')" class="field-error" id="email-error">{{ form.controls.email.hasError('required') ? 'Enter your email address.' : 'Enter a valid email address.' }}</span>
            </label>
            <label class="field-label" for="auth-password">Password</label>
            <div class="password-control">
              <input id="auth-password" formControlName="password" [type]="showPassword ? 'text' : 'password'" [attr.autocomplete]="isSignup ? 'new-password' : 'current-password'" [placeholder]="isSignup ? 'At least 8 characters' : 'Enter your password'" [attr.aria-invalid]="showError('password')" [attr.aria-describedby]="passwordDescribedBy" />
              <button class="password-toggle" type="button" (click)="showPassword = !showPassword" [attr.aria-label]="showPassword ? 'Hide password' : 'Show password'" [attr.aria-pressed]="showPassword">
                <svg class="icon" aria-hidden="true"><use [attr.href]="showPassword ? '#icon-eye-off' : '#icon-eye'" /></svg>
              </button>
            </div>
            <span *ngIf="showError('password')" class="field-error password-error" id="password-error">{{ form.controls.password.hasError('required') ? 'Enter your password.' : 'Use at least 8 characters.' }}</span>
            <div *ngIf="isSignup" id="password-strength" class="password-strength" aria-live="polite" [attr.aria-label]="'Password strength: ' + strengthLabel">
              <div class="strength-segments" aria-hidden="true"><i *ngFor="let segment of [1, 2, 3, 4]; let i = index" class="strength-segment" [class.filled]="passwordStrength > i" [ngClass]="'strength-' + strengthLabel.toLowerCase()"></i></div>
              <span>{{ form.controls.password.value ? strengthLabel + ' password' : 'Use 8+ characters for a stronger password' }}</span>
            </div>
            <fieldset *ngIf="isSignup" class="role-selector">
              <legend>I’m joining as</legend>
              <div class="role-options">
                <label class="role-card" [class.selected]="form.controls.role.value === 'customer'">
                  <input type="radio" formControlName="role" value="customer" />
                  <span class="role-card-icon"><svg class="icon" aria-hidden="true"><use href="#icon-user" /></svg></span>
                  <span><b>Customer</b><small>Build your profile and shop</small></span>
                  <i class="role-radio" aria-hidden="true"></i>
                </label>
                <label class="role-card" [class.selected]="form.controls.role.value === 'merchant'">
                  <input type="radio" formControlName="role" value="merchant" />
                  <span class="role-card-icon"><svg class="icon" aria-hidden="true"><use href="#icon-store" /></svg></span>
                  <span><b>Merchant</b><small>Manage your business</small></span>
                  <i class="role-radio" aria-hidden="true"></i>
                </label>
              </div>
            </fieldset>
            <p *ngIf="formError" class="form-error auth-form-error" role="alert" aria-live="assertive">{{ formError }}</p>
            <div *ngIf="success" class="auth-success" role="status" aria-live="polite">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
              <span>{{ isSignup ? 'Account created successfully.' : 'Signed in successfully.' }}</span>
            </div>
            <button class="button button-green auth-submit" type="submit" [disabled]="loading || success">
              <ng-container *ngIf="loading; else submitLabel"><span class="auth-spinner" aria-hidden="true"></span>{{ isSignup ? 'Creating your account...' : 'Signing you in...' }}</ng-container>
              <ng-template #submitLabel>{{ isSignup ? 'Create my account' : 'Sign in securely' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></ng-template>
            </button>
          </form>
          <p class="auth-switch">{{ isSignup ? 'Already have an account?' : 'New to TradeTrust?' }}
            <a [routerLink]="isSignup ? '/login' : '/signup'">{{ isSignup ? 'Sign in' : 'Create an account' }}</a>
          </p>
          <p class="auth-note"><svg class="icon" aria-hidden="true"><use href="#icon-shield" /></svg> Your account is protected with secure, token-based authentication.</p>
        </section>
      </div>
      <a class="back-home" routerLink="/"><svg class="icon" aria-hidden="true"><use href="#icon-arrow-left" /></svg> Back to TradeTrust</a>
    </main>
  `
})
export class AuthComponent implements OnDestroy {
  readonly isSignup: boolean;
  readonly testimonials = [
    { quote: 'I finally understand what goes into my financial profile. The steps feel clear and manageable.', name: 'Aarav K.', initials: 'AK', role: 'TradeTrust member' },
    { quote: 'It’s refreshing to see payment options explained before checkout, not after.', name: 'Meera S.', initials: 'MS', role: 'TradeTrust member' },
    { quote: 'A simple way to keep track of the habits I’m building month by month.', name: 'Rohan P.', initials: 'RP', role: 'TradeTrust member' }
  ];
  private readonly formBuilder = inject(FormBuilder);
  readonly form = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: ['customer' as UserRole, Validators.required]
  });
  loading = false;
  formError = '';
  showPassword = false;
  success = false;
  shakeError = false;
  testimonialIndex = 0;
  private testimonialTimer?: ReturnType<typeof setInterval>;
  private redirectTimer?: ReturnType<typeof setTimeout>;
  private shakeTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly auth: AuthService,
    private readonly cart: CartService
  ) {
    this.isSignup = this.route.snapshot.data['mode'] === 'signup';
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.testimonialTimer = setInterval(() => {
        this.testimonialIndex = (this.testimonialIndex + 1) % this.testimonials.length;
      }, 6500);
    }
  }

  get passwordStrength(): number {
    const password = this.form.controls.password.value;
    if (!password) return 0;
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score++;
    return score;
  }

  get strengthLabel(): string {
    const labels = ['No strength', 'Weak', 'Fair', 'Good', 'Strong'];
    return labels[this.passwordStrength];
  }

  get passwordDescribedBy(): string {
    const ids = [];
    if (this.showError('password')) ids.push('password-error');
    if (this.isSignup) ids.push('password-strength');
    return ids.join(' ') || '';
  }

  ngOnDestroy(): void {
    if (this.testimonialTimer) clearInterval(this.testimonialTimer);
    if (this.redirectTimer) clearTimeout(this.redirectTimer);
    if (this.shakeTimer) clearTimeout(this.shakeTimer);
  }

  showError(control: 'name' | 'email' | 'password'): boolean {
    return this.form.controls[control].invalid && this.form.controls[control].touched;
  }

  submit(): void {
    this.form.markAllAsTouched();
    this.formError = '';
    const { name, email, password, role } = this.form.getRawValue();
    if (!email || !password || (this.isSignup && !name)) {
      this.formError = 'Complete the required fields to continue.';
      this.triggerErrorShake();
      return;
    }
    if (this.form.controls.email.invalid || this.form.controls.password.invalid) {
      this.formError = 'Enter a valid email address and a password of at least 8 characters.';
      this.triggerErrorShake();
      return;
    }

    this.loading = true;
    const request = this.isSignup
      ? this.auth.signup({ name, email, password, role: role ?? 'customer' })
      : this.auth.login({ email, password });
    request.subscribe({
      next: (response) => {
        this.loading = false;
        this.success = true;
        if (response.user.role === 'customer') {
          this.cart.mergeGuestCart().subscribe({ error: (error: unknown) => console.warn('Guest cart merge failed.', error) });
        }
        const destination =
          response.user.role === 'merchant'
            ? '/workspace/merchant'
            : response.user.role === 'admin'
              ? '/workspace/admin'
              : '/workspace/dashboard';
        this.redirectTimer = setTimeout(() => void this.router.navigateByUrl(destination), 720);
      },
      error: (error: unknown) => {
        this.loading = false;
        this.formError = errorMessage(error, 'We could not authenticate your account.');
        this.triggerErrorShake();
      }
    });
  }

  private triggerErrorShake(): void {
    this.shakeError = false;
    if (this.shakeTimer) clearTimeout(this.shakeTimer);
    this.shakeTimer = setTimeout(() => this.shakeError = true, 20);
  }
}
