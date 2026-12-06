import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { CustomerProfileResponse, InstallmentPlan, OrderRecord } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { errorMessage } from '../../core/utils/error-message';
import { CustomerDashboardDataService, DashboardData } from './customer-dashboard-data.service';

type ChartRange = '1M' | '3M' | '6M' | '1Y';

interface ChartPoint {
  index: number;
  value: number;
  x: number;
  y: number;
  label: string;
}

@Component({
  selector: 'app-customer-dashboard',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="page-view customer-dashboard-view">
      <header class="dashboard-welcome">
        <div>
          <p class="eyebrow"><span class="pulse-dot"></span> YOUR FINANCIAL MOMENTUM</p>
          <h1>Good afternoon, <em>{{ firstName }}.</em></h1>
          <p>Your financial story, thoughtfully brought together.</p>
        </div>
        <a class="button button-outline" routerLink="/products">Explore marketplace <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a>
      </header>

      <section *ngIf="loading" class="dashboard-skeleton" aria-label="Loading your dashboard" aria-busy="true">
        <div class="skeleton skeleton-hero"></div><div class="skeleton skeleton-chart"></div>
        <div class="skeleton-kpis"><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i></div>
        <div class="skeleton skeleton-table"></div><div class="skeleton skeleton-side"></div>
      </section>
      <div *ngIf="loading" class="sr-only" role="status">Loading your financial dashboard…</div>

      <section *ngIf="error" class="error-panel dashboard-error" role="alert">
        <div class="dashboard-empty-illustration"><svg class="icon" aria-hidden="true"><use href="#icon-cloud-off" /></svg></div>
        <b>Your dashboard is taking a moment.</b><p>{{ error }}</p><button class="button button-outline" type="button" (click)="load()">Try again</button>
      </section>

      <ng-container *ngIf="data && !loading">
        <div *ngIf="connectionWarning" class="dashboard-connection-warning" role="status">
          <svg class="icon" aria-hidden="true"><use href="#icon-cloud-off" /></svg>
          <span>{{ connectionWarning }}</span>
          <button type="button" (click)="load()">Retry live data</button>
        </div>
        <p *ngIf="isSample" class="sample-data-note" role="note"><svg class="icon" aria-hidden="true"><use href="#icon-info" /></svg><span><b>Sample dashboard data.</b> Missing account details are filled with illustrative examples and are not live financial or eligibility information.</span></p>

        <section class="dashboard-overview dashboard-feature-row">
          <article class="score-panel score-panel-premium dashboard-enter" [style.--enter-order]="0">
            <div class="score-panel-decoration" aria-hidden="true"></div>
            <div class="panel-topline"><span class="eyebrow">YOUR TRUST SCORE</span><span class="score-live"><i></i> {{ data.sample.score ? 'SAMPLE' : 'LATEST' }}</span></div>
            <div class="score-panel-main">
              <div class="dashboard-gauge" [style.--score-progress]="displayScore / 100">
                <svg viewBox="0 0 170 170" role="img" [attr.aria-label]="'Trust score ' + displayScore + ' out of 100'">
                  <defs><linearGradient id="dashboard-score-gradient" x1="0" x2="1" y1="1" y2="0"><stop offset="0" stop-color="#35bd87" /><stop offset="1" stop-color="#b5e5bb" /></linearGradient></defs>
                  <circle class="dashboard-gauge-track" cx="85" cy="85" r="73" />
                  <circle class="dashboard-gauge-value" cx="85" cy="85" r="73" />
                </svg>
                <div class="dashboard-gauge-copy"><strong>{{ displayScore }}</strong><span>out of 100</span></div>
              </div>
              <div class="score-score-copy">
                <span class="score-band" [attr.data-band]="scoreBand"><i></i>{{ scoreBand }}</span>
                <p *ngIf="scoreDelta !== null; else buildingScoreHistory" class="score-delta"><svg class="icon" aria-hidden="true"><use href="#icon-trending-up" /></svg><b>+{{ scoreDelta }}</b> points this month</p>
                <ng-template #buildingScoreHistory><p class="score-caption">Your score history is building.</p></ng-template>
                <span class="score-caption">Your profile is moving in the right direction.</span>
              </div>
            </div>
            <div class="score-panel-footer"><span>FAIR <i></i> GOOD <i></i> EXCELLENT</span><a routerLink="/workspace/profile">How to improve <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
          </article>

          <article class="momentum-panel momentum-panel-premium dashboard-enter" [style.--enter-order]="1">
            <div class="panel-heading dashboard-chart-heading">
              <div><p class="eyebrow">SCORE MOMENTUM</p><h2>Your progress, over time</h2></div>
              <div class="chart-ranges" role="group" aria-label="Score chart time range">
                <button *ngFor="let range of chartRanges" type="button" [class.active]="chartRange === range" [attr.aria-pressed]="chartRange === range" (click)="setChartRange(range)">{{ range }}</button>
              </div>
            </div>
            <div class="dashboard-chart" (mouseleave)="activeChartPoint = -1">
              <ng-container *ngIf="chartPoints.length; else emptyChart">
              <div class="chart-y-labels" aria-hidden="true"><span>{{ chartMaximum }}</span><span>{{ chartMiddle }}</span><span>{{ chartMinimum }}</span></div>
              <div class="chart-canvas">
                <svg viewBox="0 0 800 220" preserveAspectRatio="none" role="img" [attr.aria-label]="'Trust score trend over ' + chartRange + ', currently ' + data.score">
                  <defs><linearGradient id="dashboard-area-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0f9d6e" stop-opacity=".24" /><stop offset="1" stop-color="#0f9d6e" stop-opacity="0" /></linearGradient></defs>
                  <path class="chart-area" [attr.d]="chartAreaPath"></path>
                  <path class="chart-line" [attr.d]="chartLinePath"></path>
                  <g *ngFor="let point of chartPoints">
                    <line class="chart-guide" [attr.x1]="point.x" [attr.x2]="point.x" [attr.y1]="point.y" y2="198" />
                    <circle class="chart-point-hit" [attr.cx]="point.x" [attr.cy]="point.y" r="14" tabindex="0" [attr.aria-label]="point.label + ': trust score ' + point.value" (mouseenter)="activeChartPoint = point.index" (focus)="activeChartPoint = point.index" (blur)="activeChartPoint = -1"></circle>
                    <circle class="chart-point" [class.active]="activeChartPoint === point.index" [attr.cx]="point.x" [attr.cy]="point.y" r="4.5"></circle>
                  </g>
                  <g *ngIf="selectedChartPoint as point" class="chart-tooltip-svg" [attr.transform]="'translate(' + clamp(point.x - 62, 4, 670) + ',' + clamp(point.y - 53, 4, 150) + ')'">
                    <rect width="126" height="43" rx="9"></rect><text x="12" y="17">{{ point.label }}</text><text class="tooltip-value" x="12" y="34">Score {{ point.value }}</text>
                  </g>
                </svg>
                <div class="chart-month-labels" aria-hidden="true"><span *ngFor="let point of chartPoints; let i = index" [class.chart-label-hidden]="!shouldShowChartLabel(i)">{{ point.label }}</span></div>
              </div>
              </ng-container>
              <ng-template #emptyChart><div class="dashboard-empty compact-empty chart-empty-state"><span class="dashboard-empty-illustration"><svg class="icon" aria-hidden="true"><use href="#icon-chart" /></svg></span><h3>Your score story starts here</h3><p>Your score history will appear as your profile develops.</p></div></ng-template>
            </div>
            <div class="chart-summary" *ngIf="chartPoints.length"><span><i></i> TRUST SCORE</span><strong>{{ chartValues[0] }} <svg class="icon" aria-hidden="true"><use href="#icon-arrow-right" /></svg> {{ chartValues[chartValues.length - 1] }} <small>{{ chartRange }} view</small></strong></div>
            <ol class="sr-only"><li *ngFor="let point of chartPoints">{{ point.label }}: trust score {{ point.value }}</li></ol>
          </article>
        </section>

        <section class="metric-row dashboard-kpis" aria-label="Account overview">
          <article class="metric-card dashboard-kpi dashboard-enter" *ngFor="let metric of metrics; let i = index" [style.--enter-order]="i + 2">
            <span class="kpi-top"><span class="metric-icon"><svg class="icon" aria-hidden="true"><use [attr.href]="'#icon-' + metric.icon" /></svg></span><span class="kpi-trend" *ngIf="metric.sample">+12%</span></span>
            <span class="metric-label">{{ metric.label }}</span>
            <strong>{{ metric.value }}</strong>
            <span class="kpi-bottom"><svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path [attr.d]="metric.sparkline" /></svg><small>{{ metric.description }}</small></span>
          </article>
        </section>

        <section class="dashboard-content-grid">
          <article class="surface-panel dashboard-panel orders-panel dashboard-enter" [style.--enter-order]="6">
            <header class="panel-heading"><div><p class="eyebrow">RECENT ACTIVITY</p><h2>Your latest orders</h2></div><a routerLink="/workspace/orders">All orders <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></header>
            <div *ngIf="data.orders.length; else emptyOrders" class="orders-table-wrap">
              <table class="orders-table"><thead><tr><th scope="col">ITEM</th><th scope="col">DATE</th><th scope="col">STATUS</th><th scope="col">AMOUNT</th></tr></thead>
                <tbody><tr *ngFor="let order of data.orders"><td><span class="order-product"><i><svg class="icon" aria-hidden="true"><use href="#icon-package" /></svg></i><span><b>{{ order.items?.[0]?.name || 'TradeTrust order' }}</b><small>{{ order.items?.length ?? 0 }} item{{ order.items?.length === 1 ? '' : 's' }}</small></span></span></td><td>{{ order.createdAt | date:'MMM d, y' }}</td><td><span class="dashboard-status" [attr.data-status]="order.status">{{ formatStatus(order.status) }}</span></td><td class="order-amount">{{ order.amount | currency:'INR':'symbol':'1.0-0' }}</td></tr></tbody>
              </table>
              <div class="mobile-order-list">
                <article *ngFor="let order of data.orders" class="mobile-order-card">
                  <span class="mobile-order-icon"><svg class="icon" aria-hidden="true"><use href="#icon-package" /></svg></span>
                  <span class="mobile-order-info"><b>{{ order.items?.[0]?.name || 'TradeTrust order' }}</b><small>{{ order.createdAt | date:'MMM d, y' }} · {{ order.items?.length ?? 0 }} item{{ order.items?.length === 1 ? '' : 's' }}</small></span>
                  <span class="mobile-order-total">{{ order.amount | currency:'INR':'symbol':'1.0-0' }}</span>
                  <span class="dashboard-status" [attr.data-status]="order.status">{{ formatStatus(order.status) }}</span>
                </article>
              </div>
            </div>
            <ng-template #emptyOrders><div class="dashboard-empty"><span class="dashboard-empty-illustration"><svg class="icon" aria-hidden="true"><use href="#icon-package" /></svg></span><h3>No orders yet</h3><p>Your purchases will appear here when you place your first order.</p><a routerLink="/products">Explore marketplace <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div></ng-template>
          </article>

          <article class="surface-panel dashboard-panel notifications-panel dashboard-enter" [style.--enter-order]="7">
            <header class="panel-heading"><div><p class="eyebrow">KEEP IN THE LOOP</p><h2>Recent updates</h2></div><a routerLink="/workspace/notifications" aria-label="View all notifications">View all <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></header>
            <div *ngIf="data.notifications.length; else emptyNotifications" class="dashboard-notification-list">
              <a *ngFor="let notification of data.notifications.slice(0, 4)" class="dashboard-notification" routerLink="/workspace/notifications">
                <span class="notification-icon"><svg class="icon" aria-hidden="true"><use href="#icon-bell" /></svg></span>
                <span class="notification-text"><b>{{ notification.title || 'Account update' }}</b><small>{{ notification.message || 'There is a new update on your account.' }}</small><time>{{ notification.createdAt | date:'MMM d' }}</time></span>
                <i *ngIf="!notification.read" class="notification-unread" aria-label="Unread"></i>
              </a>
            </div>
            <ng-template #emptyNotifications><div class="dashboard-empty compact-empty"><span class="dashboard-empty-illustration"><svg class="icon" aria-hidden="true"><use href="#icon-bell" /></svg></span><h3>All caught up</h3><p>New profile updates will appear here.</p></div></ng-template>
          </article>

          <article class="surface-panel dashboard-panel plans-panel dashboard-enter" [style.--enter-order]="8">
            <header class="panel-heading"><div><p class="eyebrow">PAYMENT PLANS</p><h2>Installments in progress</h2></div><a routerLink="/workspace/installments">Manage plans <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></header>
            <div *ngIf="activePlans.length; else emptyPlans" class="dashboard-plan-list">
              <div *ngFor="let plan of activePlans" class="dashboard-plan">
                <span class="plan-product-icon"><svg class="icon" aria-hidden="true"><use href="#icon-credit-card" /></svg></span>
                <span class="plan-product-copy"><b>{{ orderName(plan.orderId) }}</b><small>{{ paidInstallments(plan) }} of {{ planCount(plan) }} payments complete</small><i class="plan-progress"><i [style.width.%]="planProgress(plan)"></i></i></span>
                <span class="plan-remaining"><b>{{ remainingAmount(plan) | currency:'INR':'symbol':'1.0-0' }}</b><small>remaining</small></span>
              </div>
            </div>
            <ng-template #emptyPlans><div class="dashboard-empty compact-empty"><span class="dashboard-empty-illustration"><svg class="icon" aria-hidden="true"><use href="#icon-credit-card" /></svg></span><h3>No active plans</h3><p>When you choose installments at checkout, your plans will be listed here.</p><a routerLink="/products">Browse products</a></div></ng-template>
          </article>

          <article class="next-step-panel next-step-premium dashboard-enter" [style.--enter-order]="9">
            <div class="next-step-heading"><div><p class="eyebrow">YOUR NEXT BEST STEP</p><h2>Keep building<br /><em>good momentum.</em></h2></div>
              <div class="signal-ring" [style.--signal-progress]="signalProgress"><svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="30"></circle><circle class="signal-ring-value" cx="36" cy="36" r="30"></circle></svg><strong>{{ completedSignals }}<small>/{{ data.signals.length }}</small></strong></div>
            </div>
            <p class="next-step-copy">Your profile signals are taking shape. A few small actions can keep strengthening your picture.</p>
            <div *ngIf="data.signals.length; else emptySignals" class="next-step-checklist">
              <a *ngFor="let signal of data.signals.slice(0, 5)" routerLink="/workspace/profile" class="checklist-item" [class.complete]="signal.completed">
                <span><svg class="icon" aria-hidden="true"><use [attr.href]="signal.completed ? '#icon-check' : '#icon-arrow-up-right'" /></svg></span><span><b>{{ signal.label }}</b><small>{{ signal.detail }}</small></span>
              </a>
            </div>
            <ng-template #emptySignals><div class="dashboard-empty compact-empty"><p>Complete your profile to see helpful next steps.</p></div></ng-template>
            <a class="button button-dark next-step-action" routerLink="/workspace/profile">How to improve <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a>
          </article>
        </section>
      </ng-container>
    </div>
  `
})
export class CustomerDashboardComponent implements OnInit, OnDestroy {
  profile: CustomerProfileResponse | null = null;
  data: DashboardData | null = null;
  loading = true;
  error = '';
  connectionWarning = '';
  displayScore = 0;
  displayOrders = 0;
  displayPlans = 0;
  displayUnread = 0;
  displaySignals = 0;
  chartRange: ChartRange = '6M';
  activeChartPoint = -1;
  readonly chartRanges: ChartRange[] = ['1M', '3M', '6M', '1Y'];
  private animationFrames: number[] = [];
  private profileRequest?: Subscription;
  private profileTimeout?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly auth: AuthService,
    private readonly customers: CustomerService,
    private readonly dashboardData: CustomerDashboardDataService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.animationFrames.forEach((frame) => cancelAnimationFrame(frame));
    this.profileRequest?.unsubscribe();
    this.clearProfileTimeout();
  }

  get firstName(): string {
    const name = this.auth.user()?.name?.trim();
    return name?.split(/\s+/)[0] || 'there';
  }

  get isSample(): boolean {
    return Object.values(this.data?.sample ?? {}).some(Boolean);
  }

  get scoreBand(): 'Fair' | 'Good' | 'Excellent' {
    const score = this.data?.score ?? 0;
    return score < 60 ? 'Fair' : score < 80 ? 'Good' : 'Excellent';
  }

  get scoreDelta(): number | null {
    if (!this.data || this.data.trend.length < 2) return null;
    if (this.data.sample.trend && !this.data.sample.score) return null;
    return Math.max(0, this.data.score - this.data.previousScore);
  }

  get activePlans(): InstallmentPlan[] {
    return (this.data?.plans ?? []).filter((plan) => !['paid', 'completed', 'cancelled'].includes((plan.status ?? '').toLowerCase()));
  }

  get completedSignals(): number {
    return (this.data?.signals ?? []).filter((signal) => signal.completed).length;
  }

  get signalProgress(): number {
    return this.data?.signals.length ? this.completedSignals / this.data.signals.length : 0;
  }

  get unreadCount(): number {
    return (this.data?.notifications ?? []).filter((notification) => !notification.read).length;
  }

  get metrics(): Array<{ icon: string; label: string; value: number; description: string; sample: boolean; sparkline: string }> {
    return [
      { icon: 'receipt', label: 'ORDERS PLACED', value: this.displayOrders, description: 'Purchases on your account', sample: this.data?.sample.orders ?? false, sparkline: 'M0 25 C16 22 17 20 30 21 S48 13 61 15 S80 5 100 4' },
      { icon: 'clock', label: 'ACTIVE PLANS', value: this.displayPlans, description: 'Plans being paid over time', sample: this.data?.sample.plans ?? false, sparkline: 'M0 27 C18 26 19 20 33 21 S50 10 64 12 S84 9 100 5' },
      { icon: 'bell', label: 'UNREAD UPDATES', value: this.displayUnread, description: 'Updates waiting for you', sample: this.data?.sample.notifications ?? false, sparkline: 'M0 8 C16 11 22 15 35 14 S52 22 67 19 S84 27 100 24' },
      { icon: 'sparkles', label: 'PROFILE SIGNALS', value: this.displaySignals, description: 'Signals in your profile', sample: this.data?.sample.signals ?? false, sparkline: 'M0 27 C18 25 21 21 35 19 S49 15 64 14 S82 7 100 4' }
    ];
  }

  get chartValues(): number[] {
    const values = this.chartRange === '1Y' ? this.data?.trendYear : this.data?.trend;
    const points = values ?? [];
    if (this.chartRange === '1M') return points.slice(-2);
    if (this.chartRange === '3M') return points.slice(-3);
    if (this.chartRange === '6M') return points.slice(-6);
    return points.slice(-12);
  }

  get chartPoints(): ChartPoint[] {
    const values = this.chartValues;
    if (!values.length) return [];
    const min = Math.max(0, Math.min(...values) - 6);
    const max = Math.min(100, Math.max(...values) + 6);
    const range = Math.max(max - min, 1);
    const labels = this.chartLabels(values.length);
    return values.map((value, index) => ({
      index,
      value,
      x: values.length === 1 ? 400 : 12 + index * (776 / (values.length - 1)),
      y: 198 - ((value - min) / range) * 170,
      label: labels[index]
    }));
  }

  get chartLinePath(): string {
    return this.chartPoints.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  }

  get chartAreaPath(): string {
    const points = this.chartPoints;
    if (!points.length) return '';
    return `${this.chartLinePath} L ${points[points.length - 1].x} 202 L ${points[0].x} 202 Z`;
  }

  get selectedChartPoint(): ChartPoint | null {
    return this.chartPoints[this.activeChartPoint] ?? null;
  }

  get chartMaximum(): number {
    return Math.min(100, Math.ceil(Math.max(...this.chartValues, 0) / 10) * 10);
  }

  get chartMinimum(): number {
    return Math.max(0, Math.floor(Math.min(...this.chartValues, 100) / 10) * 10);
  }

  get chartMiddle(): number {
    return Math.round((this.chartMaximum + this.chartMinimum) / 2);
  }

  setChartRange(range: ChartRange): void {
    this.chartRange = range;
    this.activeChartPoint = -1;
  }

  shouldShowChartLabel(index: number): boolean {
    const count = this.chartPoints.length;
    return count <= 6 || index === 0 || index === count - 1 || index % 2 === 0;
  }

  clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  formatStatus(status?: string): string {
    return (status || 'received').replace(/[_-]/g, ' ');
  }

  orderName(orderId?: string): string {
    return this.data?.orders.find((order) => order._id === orderId)?.items?.[0]?.name ?? 'Your purchase';
  }

  paidInstallments(plan: InstallmentPlan): number {
    return (plan.installments ?? plan.schedule ?? []).filter((installment) => ['paid', 'completed'].includes((installment.status ?? '').toLowerCase())).length;
  }

  planCount(plan: InstallmentPlan): number {
    return plan.count ?? plan.installments?.length ?? plan.schedule?.length ?? 0;
  }

  planProgress(plan: InstallmentPlan): number {
    const count = this.planCount(plan);
    return count ? Math.round((this.paidInstallments(plan) / count) * 100) : 0;
  }

  remainingAmount(plan: InstallmentPlan): number {
    const total = plan.totalAmount ?? plan.amount ?? 0;
    const installments = plan.installments ?? plan.schedule ?? [];
    const paidInstallments = installments.filter((installment) =>
      ['paid', 'completed'].includes((installment.status ?? '').toLowerCase())
    );
    const paid = paidInstallments.length
      ? paidInstallments.reduce((sum, installment) => sum + (installment.amount ?? 0), 0)
      : this.paidInstallments(plan) * (plan.installmentAmount ?? (this.planCount(plan) ? total / this.planCount(plan) : 0));
    return Math.max(0, total - paid);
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
    this.connectionWarning = '';
    this.data = null;
    this.profileRequest?.unsubscribe();
    this.clearProfileTimeout();
    this.profileTimeout = setTimeout(() => {
      this.profileRequest?.unsubscribe();
      this.loading = false;
      this.connectionWarning = 'The server did not respond within 12 seconds. Showing illustrative sample data for now; check the backend and MongoDB, then retry for your live profile.';
      this.data = this.dashboardData.resolve(null);
      this.animateNumbers();
    }, 12000);
    this.profileRequest = this.customers.profile(customerId).subscribe({
      next: (profile) => {
        this.clearProfileTimeout();
        this.loading = false;
        try {
          this.connectionWarning = '';
          this.profile = profile;
          this.data = this.dashboardData.resolve(profile);
          this.animateNumbers();
        } catch (error: unknown) {
          this.error = errorMessage(error, 'Your profile data could not be displayed. Please try again.');
        }
      },
      error: (error: unknown) => {
        this.clearProfileTimeout();
        this.loading = false;
        this.error = errorMessage(error, 'Could not load your customer profile.');
      }
    });
  }

  private clearProfileTimeout(): void {
    if (this.profileTimeout) clearTimeout(this.profileTimeout);
    this.profileTimeout = undefined;
  }

  private chartLabels(count: number): string[] {
    const labels = count > 6
      ? ['APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC', 'JAN', 'FEB', 'MAR']
      : ['OCT', 'NOV', 'DEC', 'JAN', 'FEB', 'MAR'];
    return labels.slice(-count);
  }

  private animateNumbers(): void {
    if (!this.data) return;
    this.animationFrames.forEach((frame) => cancelAnimationFrame(frame));
    this.animationFrames = [];
    const targets = {
      displayScore: this.data.score,
      displayOrders: this.data.orders.length,
      displayPlans: this.activePlans.length,
      displayUnread: this.unreadCount,
      displaySignals: this.data.signals.length
    };
    const start = performance.now();
    const duration = 900;
    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      this.displayScore = Math.round(targets.displayScore * eased);
      this.displayOrders = Math.round(targets.displayOrders * eased);
      this.displayPlans = Math.round(targets.displayPlans * eased);
      this.displayUnread = Math.round(targets.displayUnread * eased);
      this.displaySignals = Math.round(targets.displaySignals * eased);
      if (progress < 1) this.animationFrames = [requestAnimationFrame(animate)];
    };
    this.animationFrames = [requestAnimationFrame(animate)];
  }
}
