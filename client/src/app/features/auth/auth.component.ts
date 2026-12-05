import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserRole } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-page">
      <a class="brand auth-brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a>
      <div class="auth-layout">
        <section class="auth-story">
          <p class="eyebrow"><span class="pulse-dot"></span> YOUR TRUST, IN YOUR HANDS</p>
          <h1>{{ isSignup ? 'Start with a clearer picture.' : 'Welcome back to your progress.' }}</h1>
          <p>{{ isSignup ? 'Build a credit profile shaped by your real financial habits.' : 'Your next confident decision starts here.' }}</p>
          <div class="story-stat"><strong>One profile.</strong><span>More transparent decisions, wherever you shop.</span></div>
          <div class="story-orbit"></div>
        </section>
        <section class="auth-form-wrap">
          <div class="auth-form-heading"><p class="eyebrow">{{ isSignup ? 'GET STARTED' : 'MEMBER ACCESS' }}</p><h2>{{ isSignup ? 'Create your account' : 'Sign in' }}</h2><p>{{ isSignup ? 'A better view of your financial story begins with a few details.' : 'Pick up right where you left off.' }}</p></div>
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label *ngIf="isSignup" class="field-label">Full name
              <input formControlName="name" autocomplete="name" placeholder="How should we address you?" />
            </label>
            <label class="field-label">Email address
              <input formControlName="email" type="email" autocomplete="email" placeholder="you@example.com" />
            </label>
            <label class="field-label">Password
              <input formControlName="password" type="password" [attr.autocomplete]="isSignup ? 'new-password' : 'current-password'" placeholder="At least 8 characters" />
            </label>
            <label *ngIf="isSignup" class="field-label">I’m joining as
              <select formControlName="role">
                <option value="customer">Customer</option>
                <option value="merchant">Merchant</option>
              </select>
            </label>
            <p *ngIf="formError" class="form-error" role="alert">{{ formError }}</p>
            <button class="button button-green auth-submit" type="submit" [disabled]="loading">
              {{ loading ? 'Please wait…' : (isSignup ? 'Create my account' : 'Sign in securely') }} <span>↗</span>
            </button>
          </form>
          <p class="auth-switch">{{ isSignup ? 'Already have an account?' : 'New to TradeTrust?' }}
            <a [routerLink]="isSignup ? '/login' : '/signup'">{{ isSignup ? 'Sign in' : 'Create an account' }}</a>
          </p>
          <p class="auth-note">Your account is protected with secure, token-based authentication.</p>
        </section>
      </div>
      <a class="back-home" routerLink="/">← Back to TradeTrust</a>
    </main>
  `
})
export class AuthComponent {
  readonly isSignup: boolean;
  private readonly formBuilder = inject(FormBuilder);
  readonly form = this.formBuilder.nonNullable.group({
    name: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: ['customer' as UserRole, Validators.required]
  });
  loading = false;
  formError = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly auth: AuthService
  ) {
    this.isSignup = this.route.snapshot.data['mode'] === 'signup';
  }

  submit(): void {
    this.form.markAllAsTouched();
    this.formError = '';
    const { name, email, password, role } = this.form.getRawValue();
    if (!email || !password || (this.isSignup && !name)) {
      this.formError = 'Complete the required fields to continue.';
      return;
    }
    if (this.form.controls.email.invalid || this.form.controls.password.invalid) {
      this.formError = 'Enter a valid email address and a password of at least 8 characters.';
      return;
    }

    this.loading = true;
    const request = this.isSignup
      ? this.auth.signup({ name, email, password, role: role ?? 'customer' })
      : this.auth.login({ email, password });
    request.subscribe({
      next: (response) => {
        this.loading = false;
        const destination =
          response.user.role === 'merchant'
            ? '/workspace/merchant'
            : response.user.role === 'admin'
              ? '/workspace/admin'
              : '/workspace/dashboard';
        void this.router.navigateByUrl(destination);
      },
      error: (error: unknown) => {
        this.loading = false;
        this.formError = errorMessage(error, 'We could not authenticate your account.');
      }
    });
  }
}
