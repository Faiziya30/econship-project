import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomerProfileResponse } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-customer-dashboard',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="page-view">
      <div class="page-heading"><div><p class="eyebrow"><span class="pulse-dot"></span> YOUR FINANCIAL MOMENTUM</p><h1>A good day to move <em>forward.</em></h1><p>Your choices are building a clearer picture. Here’s where you stand today.</p></div><a class="button button-outline" routerLink="/products">Explore marketplace <span>↗</span></a></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Gathering your latest profile signals…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>We couldn’t load your dashboard.</b><p>{{ error }}</p><button class="button button-outline" type="button" (click)="load()">Try again</button></div>
      <ng-container *ngIf="profile && !loading">
        <section class="dashboard-overview">
          <article class="score-panel">
            <div class="panel-topline"><span class="eyebrow">YOUR TRUST SCORE</span><span class="score-live"><i></i> CURRENT</span></div>
            <div class="score-display"><strong>{{ score ?? '—' }}</strong><span class="score-level">{{ profile.latestScore?.level || 'Building' }}</span></div>
            <div class="score-track"><span [style.width.%]="scorePercent"></span></div>
            <div class="score-range"><span>JUST STARTING</span><span>EXCELLENT</span></div>
            <div class="score-momentum"><span>◒</span><p>{{ score ? 'Your score reflects your current payment profile.' : 'Complete your profile to start building your score.' }}</p><a routerLink="/workspace/profile">Understand your score ↗</a></div>
          </article>
          <article class="momentum-panel">
            <div class="panel-heading"><div><p class="eyebrow">SCORE MOMENTUM</p><h2>Your progress, over time</h2></div><span class="chart-period">RECENT</span></div>
            <div class="trend-chart" *ngIf="trendValues.length; else noTrend">
              <div class="trend-grid"><span *ngFor="let value of [0, 1, 2, 3]"></span></div>
              <div class="trend-columns"><div *ngFor="let value of trendValues; let i = index" class="trend-column"><span class="trend-tooltip">{{ value }}</span><i [style.height.%]="trendHeight(value)"></i><small>{{ trendLabel(i) }}</small></div></div>
            </div>
            <ng-template #noTrend><div class="chart-empty">Your score history will appear as your profile develops.</div></ng-template>
            <div class="trend-foot"><span>◈ A clearer view starts with consistent habits.</span><a routerLink="/workspace/profile">View analytics ↗</a></div>
          </article>
        </section>
        <section class="metric-row">
          <article class="metric-card"><span class="metric-icon">▤</span><span class="metric-label">ORDERS PLACED</span><strong>{{ profile.orders?.length ?? 0 }}</strong><small>Across your TradeTrust account</small></article>
          <article class="metric-card"><span class="metric-icon">◷</span><span class="metric-label">ACTIVE PLANS</span><strong>{{ activePlans }}</strong><small>Installment plans in progress</small></article>
          <article class="metric-card"><span class="metric-icon">◌</span><span class="metric-label">UNREAD UPDATES</span><strong>{{ profile.unreadNotifications ?? 0 }}</strong><small>Profile and payment activity</small></article>
          <article class="metric-card"><span class="metric-icon">↗</span><span class="metric-label">PROFILE SIGNALS</span><strong>{{ completedBoosterCount }}<small> / {{ totalBoosterCount }}</small></strong><small>Verified trust-building steps</small></article>
        </section>
        <section class="dashboard-lower">
          <article class="surface-panel recent-orders"><div class="panel-heading"><div><p class="eyebrow">RECENT ACTIVITY</p><h2>Your latest orders</h2></div><a routerLink="/workspace/orders">All orders ↗</a></div>
            <div *ngIf="profile.orders?.length; else noOrders" class="compact-order-list">
              <div *ngFor="let order of profile.orders | slice:0:4" class="compact-order"><span class="order-symbol">◈</span><div><b>{{ order.items?.[0]?.name || 'TradeTrust order' }}</b><small>{{ order.createdAt | date:'MMM d, y' }} · {{ order.items?.length ?? 0 }} item(s)</small></div><strong>{{ order.amount | currency:'INR':'symbol':'1.0-0' }}</strong><span class="status-tag" [attr.data-status]="order.status">{{ order.status || 'received' }}</span></div>
            </div>
            <ng-template #noOrders><div class="inline-empty"><p>Your order history will show here.</p><a routerLink="/products">Discover the marketplace ↗</a></div></ng-template>
          </article>
          <article class="next-step-panel"><p class="eyebrow">A THOUGHTFUL NEXT STEP</p><div class="next-step-illustration">↗</div><h2>Small habits.<br /><em>Stronger signals.</em></h2><p>Explore the score boosters available on your profile and see which ones fit your next move.</p><a class="button button-dark" routerLink="/workspace/boosters">Explore your boosters <span>↗</span></a></article>
        </section>
        <section class="recommendation-row" *ngIf="profile.recommendations?.length"><div><p class="eyebrow">FROM YOUR PROFILE</p><h2>Suggestions for your next step</h2></div><ul><li *ngFor="let recommendation of profile.recommendations"><span>↗</span>{{ recommendation }}</li></ul></section>
      </ng-container>
    </div>
  `
})
export class CustomerDashboardComponent implements OnInit {
  profile: CustomerProfileResponse | null = null;
  loading = true;
  error = '';

  constructor(
    private readonly auth: AuthService,
    private readonly customers: CustomerService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  get score(): number | undefined {
    return this.profile?.latestScore?.score ?? this.profile?.customer.score;
  }

  get scorePercent(): number {
    return Math.max(0, Math.min(100, this.score ?? 0));
  }

  get trendValues(): number[] {
    const trend = this.profile?.trend ?? this.profile?.scoreHistory?.map((entry) => entry.score ?? 0);
    return trend?.filter((value) => Number.isFinite(value)) ?? [];
  }

  get activePlans(): number {
    return (this.profile?.installmentPlans ?? []).filter((plan) => plan.status !== 'paid' && plan.status !== 'completed').length;
  }

  get completedBoosterCount(): number {
    return this.profile?.boosterTasks?.filter((task) => task.completed).length ?? 0;
  }

  get totalBoosterCount(): number {
    return this.profile?.boosterTasks?.length ?? 0;
  }

  trendHeight(value: number): number {
    const max = Math.max(...this.trendValues, 1);
    return Math.max(8, (value / max) * 92);
  }

  trendLabel(index: number): string {
    const count = this.trendValues.length;
    return count < 2 || index === count - 1 ? 'NOW' : `T-${count - index - 1}`;
  }

  load(): void {
    const customerId = this.auth.customerId();
    if (!customerId) {
      this.loading = false;
      this.error = 'Your sign-in response does not include a customer profile ID. Sign out and sign in again.';
      return;
    }
    this.loading = true;
    this.error = '';
    this.customers.profile(customerId).subscribe({
      next: (profile) => {
        this.profile = profile;
        this.loading = false;
      },
      error: (error: unknown) => {
        this.loading = false;
        this.error = errorMessage(error, 'Could not load your customer profile.');
      }
    });
  }
}
