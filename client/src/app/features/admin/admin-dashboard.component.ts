import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import {
  AdminUser,
  InstallmentPlan,
  OrderRecord,
  ScoreRecord
} from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { errorMessage } from '../../core/utils/error-message';

interface SelectedAdminUser {
  id: string;
  name?: string;
  email: string;
  scores: ScoreRecord[];
  plans: InstallmentPlan[];
  orders: OrderRecord[];
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe],
  template: `
    <div class="page-view admin-view">
      <div class="page-heading"><div><p class="eyebrow"><span class="pulse-dot"></span> TRUST OPERATIONS</p><h1>Platform, <em>in perspective.</em></h1><p>Review registered accounts and the profile history returned by the administration API.</p></div><span class="secure-pill"><i></i> Administrator access</span></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Loading platform accounts…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Platform data is unavailable.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <ng-container *ngIf="!loading && !error">
        <section class="admin-summary"><article><span class="eyebrow">REGISTERED ACCOUNTS</span><strong>{{ users.length }}</strong></article><article><span class="eyebrow">ACTIVE PLANS</span><strong>{{ activePlans }}</strong></article><article><span class="eyebrow">SCORED PROFILES</span><strong>{{ scoredUsers }}</strong></article></section>
        <section class="admin-layout">
          <article class="surface-panel admin-users"><div class="panel-heading"><div><p class="eyebrow">ACCOUNT DIRECTORY</p><h2>Users</h2></div><span class="muted-count">{{ users.length }} accounts</span></div>
            <div *ngIf="users.length; else noUsers" class="admin-user-list"><button *ngFor="let user of users" type="button" class="admin-user-row" [class.selected]="selectedUser?.id === user.id" (click)="showDetail(user)"><span class="customer-initial">{{ initials(user) }}</span><span class="admin-user-name"><b>{{ user.name || user.email }}</b><small>{{ user.email }} · joined {{ user.createdAt | date:'MMM y' }}</small></span><span class="customer-score">{{ user.lastScore ?? '—' }}</span><span class="user-plans">{{ user.activePlans ?? 0 }} plans</span></button></div>
            <ng-template #noUsers><div class="inline-empty"><p>The admin API returned no user records.</p></div></ng-template>
          </article>
          <article class="surface-panel admin-user-detail"><div class="panel-heading"><div><p class="eyebrow">ACCOUNT DETAIL</p><h2>{{ selectedUser?.name || selectedUser?.email || 'Select an account' }}</h2></div></div>
            <p *ngIf="detailError" class="form-error" role="alert">{{ detailError }}</p>
            <ng-container *ngIf="selectedUser; else selectUser"><div class="detail-stats"><span>ORDERS <b>{{ selectedUser.orders.length }}</b></span><span>SCORE RECORDS <b>{{ selectedUser.scores.length }}</b></span><span>PLANS <b>{{ selectedUser.plans.length }}</b></span></div>
              <h3 class="subsection-title">Recent score history</h3><div *ngFor="let score of selectedUser.scores | slice:0:5" class="admin-history-row"><span class="history-dot"></span><b>{{ score.score ?? '—' }} <small>{{ score.level || 'Score update' }}</small></b><small>{{ score.createdAt | date:'MMM d, y' }}</small></div>
              <h3 class="subsection-title">Latest orders</h3><div *ngFor="let order of selectedUser.orders | slice:0:5" class="detail-order"><span>{{ order.items?.[0]?.name || 'Order' }}</span><b>{{ order.amount | currency:'INR':'symbol':'1.0-0' }}</b><small>{{ order.status || 'received' }}</small></div>
            </ng-container><ng-template #selectUser><div class="inline-empty"><p>Choose an account to request its score, order, and plan details.</p></div></ng-template>
          </article>
        </section>
        <p class="admin-api-note">User and activity data are shown as returned by the existing administration API.</p>
      </ng-container>
    </div>
  `
})
export class AdminDashboardComponent implements OnInit {
  users: AdminUser[] = [];
  selectedUser: SelectedAdminUser | null = null;
  loading = true;
  error = '';
  detailError = '';

  constructor(private readonly admin: AdminService) {}

  ngOnInit(): void {
    this.load();
  }

  get activePlans(): number {
    return this.users.reduce((total, user) => total + (user.activePlans ?? 0), 0);
  }

  get scoredUsers(): number {
    return this.users.filter((user) => user.lastScore !== undefined).length;
  }

  initials(user: AdminUser): string {
    return (user.name || user.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.admin.users().subscribe({
      next: (result) => { this.users = result.users; this.loading = false; },
      error: (error: unknown) => { this.loading = false; this.error = errorMessage(error, 'Could not load administrator accounts.'); }
    });
  }

  showDetail(user: AdminUser): void {
    this.detailError = '';
    this.admin.userDetail(user.id).subscribe({
      next: (result) => { this.selectedUser = { ...result.user, orders: result.orders ?? [], scores: result.scores ?? [], plans: result.plans ?? [] }; },
      error: (error: unknown) => { this.detailError = errorMessage(error, 'Could not load this account’s details.'); }
    });
  }
}
