import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminUser,
  InstallmentPlan,
  OrderRecord,
  ScoreRecord
} from '../../core/models/api.models';
import { AdminMerchant, AdminService } from '../../core/services/admin.service';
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
  imports: [CommonModule, CurrencyPipe, DatePipe, FormsModule],
  template: `
    <div class="page-view admin-view">
      <div class="page-heading"><div><p class="eyebrow"><span class="pulse-dot"></span> TRUST OPERATIONS</p><h1>Platform, <em>in perspective.</em></h1><p>Review registered accounts and the profile history returned by the administration API.</p></div><span class="secure-pill"><i></i> Administrator access</span></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Loading platform accounts…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Platform data is unavailable.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <ng-container *ngIf="!loading && !error">
        <section class="admin-summary"><article><span class="eyebrow">REGISTERED ACCOUNTS</span><strong>{{ users.length }}</strong></article><article><span class="eyebrow">ACTIVE PLANS</span><strong>{{ activePlans }}</strong></article><article><span class="eyebrow">SCORED PROFILES</span><strong>{{ scoredUsers }}</strong></article></section>
        <section class="surface-panel admin-merchants">
          <div class="panel-heading"><div><p class="eyebrow">STORE GOVERNANCE</p><h2>Merchant applications</h2></div><label>Filter <select [(ngModel)]="merchantStatus" (change)="loadMerchants()"><option value="">All stores</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="suspended">Suspended</option></select></label></div>
          <p *ngIf="merchantError" class="form-error" role="alert">{{ merchantError }}</p>
          <label class="merchant-review-note">Review note <input [(ngModel)]="merchantNote" placeholder="Reason for approval or action" /></label>
          <div *ngIf="merchants.length; else noMerchants" class="admin-merchant-list">
            <article *ngFor="let merchant of merchants" class="admin-merchant-row"><div><b>{{ merchant.storeName || merchant.email || 'Merchant store' }}</b><small>{{ merchant.city || 'Location not set' }} · {{ merchant.productCount ?? 0 }} products · {{ merchant.status | titlecase }}</small><small *ngIf="merchant.reviewNote">{{ merchant.reviewNote }}</small></div>
              <span class="merchant-review-actions"><button *ngIf="merchant.status === 'pending'" type="button" class="button button-green" [disabled]="reviewingMerchantId === merchant._id" (click)="reviewMerchant(merchant, 'approve')">Approve</button><button *ngIf="merchant.status === 'pending'" type="button" class="button button-outline" [disabled]="reviewingMerchantId === merchant._id" (click)="reviewMerchant(merchant, 'reject')">Reject</button><button *ngIf="merchant.status === 'approved'" type="button" class="button button-outline" [disabled]="reviewingMerchantId === merchant._id" (click)="reviewMerchant(merchant, 'suspend')">Suspend</button></span>
            </article>
          </div>
          <ng-template #noMerchants><div class="inline-empty"><p>No stores match this filter.</p></div></ng-template>
        </section>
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
  `,
  styles: [`
    .admin-merchants{margin:22px 0;padding:20px}.admin-merchants .panel-heading{display:flex;justify-content:space-between;align-items:center;gap:12px}.admin-merchants .panel-heading label,.merchant-review-note{display:grid;gap:6px;color:var(--muted,#4b5b6e);font-size:13px;font-weight:600}.admin-merchants select,.merchant-review-note input{min-height:42px;padding:9px 12px;border:1px solid var(--line,#d5dde2);border-radius:8px;background:var(--surface,#fff);color:inherit}.merchant-review-note{max-width:520px;margin:12px 0}.admin-merchant-list{display:grid}.admin-merchant-row{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 0;border-top:1px solid var(--line,#e8ecef)}.admin-merchant-row small{display:block;color:var(--muted,#4b5b6e);margin-top:5px}.merchant-review-actions{display:flex;gap:8px;flex-wrap:wrap}.merchant-review-actions .button{min-height:38px;padding:8px 14px}@media(max-width:600px){.admin-merchant-row{align-items:flex-start;flex-direction:column}}
  `]
})
export class AdminDashboardComponent implements OnInit {
  users: AdminUser[] = [];
  selectedUser: SelectedAdminUser | null = null;
  loading = true;
  error = '';
  detailError = '';
  merchants: AdminMerchant[] = [];
  merchantStatus = 'pending';
  merchantNote = '';
  merchantError = '';
  reviewingMerchantId = '';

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
    this.loadMerchants();
  }

  loadMerchants(): void {
    this.merchantError = '';
    this.admin.merchants(this.merchantStatus || undefined).subscribe({
      next: (result) => { this.merchants = result.merchants; },
      error: (error: unknown) => { this.merchantError = errorMessage(error, 'Merchant applications could not be loaded.'); }
    });
  }

  reviewMerchant(merchant: AdminMerchant, action: 'approve' | 'suspend' | 'reject'): void {
    const note = this.merchantNote.trim();
    if (action !== 'approve' && note.length < 3) {
      this.merchantError = 'Add a short reason before rejecting or suspending a store.';
      return;
    }
    this.reviewingMerchantId = merchant._id;
    this.merchantError = '';
    this.admin.reviewMerchant(merchant._id, action, note).subscribe({
      next: () => { this.reviewingMerchantId = ''; this.loadMerchants(); },
      error: (error: unknown) => {
        this.merchantError = errorMessage(error, 'Merchant review could not be saved.');
        this.reviewingMerchantId = '';
      }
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
