import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { CustomerProfileResponse } from '../../core/models/api.models';
import { errorMessage } from '../../core/utils/error-message';

interface BoosterOption {
  key: 'phoneVerified' | 'cardLinked' | 'bankLinked' | 'kyc';
  label: string;
  description: string;
  icon: string;
}

@Component({
  selector: 'app-boosters',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="page-view">
      <div class="page-heading"><div><p class="eyebrow">SMALL STEPS. STRONGER SIGNALS.</p><h1>Build trust, <em>your way.</em></h1><p>Complete verified account details to help your profile reflect a fuller picture.</p></div><span class="booster-summary">{{ verifiedCount }}<small> / {{ options.length }} verified</small></span></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Checking your profile signals…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Your boosters could not be loaded.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <ng-container *ngIf="profile && !loading">
        <section class="booster-layout">
          <div class="booster-list">
            <article *ngFor="let option of options" class="booster-card" [class.is-complete]="isComplete(option.key)">
              <span class="booster-icon"><svg class="icon" aria-hidden="true"><use [attr.href]="'#icon-' + option.icon" /></svg></span>
              <div class="booster-copy"><span class="eyebrow">PROFILE SIGNAL</span><h3>{{ option.label }}</h3><p>{{ option.description }}</p></div>
              <div class="booster-action"><span class="verified-label" *ngIf="isComplete(option.key)"><svg class="icon" aria-hidden="true"><use href="#icon-check" /></svg> VERIFIED</span><button *ngIf="!isComplete(option.key)" type="button" class="button button-outline" [disabled]="busyKey === option.key" (click)="complete(option)">{{ busyKey === option.key ? 'Updating…' : 'Mark complete' }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></button></div>
            </article>
          </div>
          <aside class="booster-aside"><span class="aside-mark"><svg class="icon" aria-hidden="true"><use href="#icon-sparkles" /></svg></span><p class="eyebrow">A NOTE ON YOUR SCORE</p><h2>Progress is personal.</h2><p>Completing profile details can provide additional context. Your score is calculated by the TradeTrust scoring service and may not change immediately.</p><a class="text-link" routerLink="/workspace/profile">See the factors behind your score <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></aside>
        </section>
        <section class="server-tasks" *ngIf="profile.boosterTasks?.length"><p class="eyebrow">PROFILE CHECKLIST</p><h2>Milestones tracked by your account</h2><div class="task-chips"><span *ngFor="let task of profile.boosterTasks" [class.done]="task.completed"><i><svg class="icon" aria-hidden="true"><use [attr.href]="task.completed ? '#icon-check' : '#icon-clock'" /></svg></i><b>{{ taskLabel(task) }}</b><small>{{ task.completed ? 'Complete' : 'Tracked automatically' }}</small></span></div></section>
      </ng-container>
      <p *ngIf="actionError" class="form-error" role="alert">{{ actionError }}</p>
    </div>
  `
})
export class BoostersComponent implements OnInit {
  readonly options: BoosterOption[] = [
    { key: 'phoneVerified', label: 'Verify your phone', description: 'A verified phone number adds a reliable contact signal to your customer profile.', icon: 'phone' },
    { key: 'cardLinked', label: 'Link a payment card', description: 'A linked card helps establish a more complete picture of your payment readiness.', icon: 'credit-card' },
    { key: 'bankLinked', label: 'Connect your bank', description: 'A connected bank account adds another verified detail to your profile.', icon: 'wallet' },
    { key: 'kyc', label: 'Complete identity checks', description: 'Mark your KYC status once your identity verification is complete.', icon: 'shield' }
  ];
  profile: CustomerProfileResponse | null = null;
  loading = true;
  error = '';
  actionError = '';
  busyKey: string | null = null;

  constructor(
    private readonly auth: AuthService,
    private readonly customers: CustomerService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  get verifiedCount(): number {
    return this.options.filter((option) => this.isComplete(option.key)).length;
  }

  taskLabel(task: { label?: string; key: string }): string {
    return task.label ?? task.key.replace(/_/g, ' ');
  }

  isComplete(key: BoosterOption['key']): boolean {
    if (!this.profile) return false;
    if (key === 'kyc') {
      const status = this.profile.customer['kycStatus'];
      return status === true || status === 'verified' || status === 'complete';
    }
    const boosters = this.profile.customer['boosters'];
    if (typeof boosters === 'object' && boosters !== null && key in boosters) {
      return Reflect.get(boosters, key) === true;
    }
    return this.profile.customer[key] === true;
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
      next: (profile) => { this.profile = profile; this.loading = false; },
      error: (error: unknown) => { this.error = errorMessage(error, 'Could not load profile signals.'); this.loading = false; }
    });
  }

  complete(option: BoosterOption): void {
    const id = this.auth.customerId();
    if (!id) {
      this.actionError = 'Your customer profile ID is missing.';
      return;
    }
    this.actionError = '';
    this.busyKey = option.key;
    this.customers.updateBooster(id, option.key, true).subscribe({
      next: () => { this.busyKey = null; this.load(); },
      error: (error: unknown) => { this.busyKey = null; this.actionError = errorMessage(error, 'This profile signal could not be updated.'); }
    });
  }
}
