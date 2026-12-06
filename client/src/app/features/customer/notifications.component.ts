import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationRecord } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  template: `
    <div class="page-view">
      <div class="page-heading"><div><p class="eyebrow">A CLEAR VIEW OF WHAT’S NEW</p><h1>Your <em>updates.</em></h1><p>Credit, payment, and profile activity in one place.</p></div><button class="button button-outline" type="button" *ngIf="hasUnread" [disabled]="markingAll" (click)="markAllRead()">{{ markingAll ? 'Updating?' : 'Mark all as read' }}</button><a class="button button-outline" routerLink="/workspace/profile">Review my profile <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Gathering your updates…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Updates could not be loaded.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <section *ngIf="!loading && !error && notifications.length" class="notification-list">
        <article *ngFor="let notification of notifications" class="notification-card" [class.unread]="!notification.read">
          <span class="notification-mark"><svg class="icon" aria-hidden="true"><use [attr.href]="notification.read ? '#icon-check' : '#icon-bell'" /></svg></span>
          <div class="notification-copy"><div><b>{{ notification.title || 'TradeTrust update' }}</b><span *ngIf="!notification.read" class="new-tag">NEW</span></div><p>{{ notification.message }}</p><small>{{ notification.createdAt | date:'MMMM d, y · h:mm a' }}</small></div>
          <button *ngIf="!notification.read" class="text-link" type="button" [disabled]="busyId === notification._id" (click)="markRead(notification)">{{ busyId === notification._id ? 'Updating…' : 'Mark as read' }}</button>
          <span *ngIf="notification.read" class="read-label">READ</span>
        </article>
      </section>
      <div *ngIf="!loading && !error && !notifications.length" class="empty-state"><span class="empty-mark"><svg class="icon" aria-hidden="true"><use href="#icon-bell" /></svg></span><h2>All quiet on your account.</h2><p>Important profile updates will appear here when there’s something to share.</p><a class="button button-outline" routerLink="/workspace/dashboard">Back to overview <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
      <p *ngIf="actionError" class="form-error" role="alert">{{ actionError }}</p>
    </div>
  `
})
export class NotificationsComponent implements OnInit {
  notifications: NotificationRecord[] = [];
  loading = true;
  error = '';
  actionError = '';
  busyId: string | null = null;
  markingAll = false;

  constructor(
    private readonly auth: AuthService,
    private readonly customers: CustomerService
  ) {}

  ngOnInit(): void {
    this.load();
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
      next: (profile) => { this.notifications = profile.notifications ?? []; this.loading = false; },
      error: (error: unknown) => { this.error = errorMessage(error, 'Could not load notifications.'); this.loading = false; }
    });
  }

  get hasUnread(): boolean { return this.notifications.some((notification) => !notification.read); }

  markAllRead(): void {
    const customerId = this.auth.customerId();
    if (!customerId) return;
    this.actionError = '';
    this.markingAll = true;
    this.customers.markAllNotificationsRead(customerId).subscribe({
      next: () => { this.markingAll = false; this.load(); },
      error: (error: unknown) => { this.markingAll = false; this.actionError = errorMessage(error, 'Could not mark updates as read.'); }
    });
  }

  markRead(notification: NotificationRecord): void {
    const customerId = this.auth.customerId();
    if (!customerId) {
      this.actionError = 'Your customer profile ID is missing.';
      return;
    }
    this.actionError = '';
    this.busyId = notification._id;
    this.customers.markNotificationRead(customerId, notification._id).subscribe({
      next: () => { this.busyId = null; this.load(); },
      error: (error: unknown) => { this.busyId = null; this.actionError = errorMessage(error, 'Could not mark this update as read.'); }
    });
  }
}
