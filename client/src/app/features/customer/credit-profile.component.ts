import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomerProfileResponse, ScoringEventRecord } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CustomerService } from '../../core/services/customer.service';
import { ScoreService } from '../../core/services/score.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-credit-profile',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  template: `
    <div class="page-view">
      <div class="page-heading"><div><p class="eyebrow">YOUR CREDIT PROFILE</p><h1>Know what moves <em>you.</em></h1><p>A transparent view of your score, its contributing signals, and opportunities to build.</p></div><a class="button button-outline" routerLink="/workspace/boosters">Build your profile <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></div>
      <div *ngIf="loading" class="loading-state"><span class="spinner"></span><p>Loading your profile details…</p></div>
      <div *ngIf="error" class="error-panel" role="alert"><b>Your profile could not be loaded.</b><p>{{ error }}</p><button class="button button-outline" (click)="load()">Try again</button></div>
      <ng-container *ngIf="profile && !loading">
        <section class="profile-score-banner"><div><p class="eyebrow">CURRENT TRUST SCORE</p><strong>{{ profile.latestScore?.score ?? profile.customer.score ?? '—' }}</strong><span>{{ profile.latestScore?.level || 'Building your history' }}</span></div><div class="profile-score-copy"><span class="score-live"><i></i> UPDATED {{ profile.latestScore?.createdAt | date:'MMM d, y' }}</span><p>Your score reflects the information currently available in your profile. Keep building a consistent payment history for the clearest picture.</p></div></section>
        <section class="profile-grid">
          <article class="surface-panel profile-section"><div class="panel-heading"><div><p class="eyebrow">WHAT WE CONSIDER</p><h2>Signals behind your score</h2></div><span class="muted-count">{{ profile.latestScore?.reasons?.length ?? 0 }} signals</span></div>
            <div class="signal-list" *ngIf="profile.latestScore?.reasons?.length; else noSignals">
              <div class="signal-item" *ngFor="let reason of profile.latestScore?.reasons; let i = index"><span class="signal-index">{{ (i + 1).toString().padStart(2, '0') }}</span><div><b>{{ reasonText(reason) }}</b><small>Profile factor considered in the latest calculation</small></div><span class="signal-status">IN PROFILE</span></div>
            </div><ng-template #noSignals><div class="inline-empty"><p>Score signals will appear after your profile is evaluated.</p></div></ng-template>
          </article>
          <article class="surface-panel profile-facts"><p class="eyebrow">PROFILE DETAILS</p><h2>Your foundation</h2><div class="fact-row"><span>Account name</span><b>{{ profile.customer.name || 'Not provided' }}</b></div><div class="fact-row"><span>Email</span><b>{{ profile.customer.email || auth.user()?.email }}</b></div><div class="fact-row"><span>Phone</span><b>{{ profile.customer.phone || 'Not provided' }}</b></div><div class="fact-row"><span>KYC status</span><b>{{ statusText(profile.customer['kycStatus']) }}</b></div><div class="fact-row"><span>Bank linked</span><b>{{ statusText(profile.customer['bankLinked']) }}</b></div><div class="fact-row"><span>Address verified</span><b>{{ statusText(profile.customer['addressVerified']) }}</b></div><a class="text-link" routerLink="/workspace/boosters">Review profile boosters <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg></a></article>
        </section>
        <section class="profile-grid profile-lower">
          <article class="surface-panel"><div class="panel-heading"><div><p class="eyebrow">SCORE HISTORY</p><h2>Every step adds context</h2></div></div><div class="history-list" *ngIf="profile.scoreHistory?.length; else noHistory"><div *ngFor="let entry of profile.scoreHistory | slice:0:8" class="history-row"><span class="history-dot"></span><div><b>{{ entry.score ?? '—' }} <small>{{ entry.level || 'Score update' }}</small></b><small>{{ entry.createdAt | date:'MMM d, y · h:mm a' }}</small></div></div></div><ng-template #noHistory><div class="inline-empty"><p>As your score is recalculated, your history will grow here.</p></div></ng-template></article>
          <article class="surface-panel"><div class="panel-heading"><div><p class="eyebrow">PERSONALIZED GUIDANCE</p><h2>Suggestions to consider</h2></div></div><ul class="recommendation-list" *ngIf="profile.recommendations?.length; else noRecommendations"><li *ngFor="let suggestion of profile.recommendations"><svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right" /></svg>{{ suggestion }}</li></ul><ng-template #noRecommendations><div class="inline-empty"><p>There are no profile-specific suggestions right now.</p></div></ng-template></article>
          <article class="surface-panel"><div class="panel-heading"><div><p class="eyebrow">SCORING ACTIVITY</p><h2>Events on your profile</h2></div><span class="muted-count" *ngIf="eventCount !== null">{{ eventCount }} total</span></div>
            <p *ngIf="eventsLoading" class="inline-empty">Loading scoring events…</p>
            <p *ngIf="eventsError" class="form-error" role="alert">{{ eventsError }}</p>
            <div class="history-list" *ngIf="!eventsLoading && !eventsError && scoringEvents.length">
              <div *ngFor="let event of scoringEvents | slice:0:6" class="history-row"><span class="history-dot"></span><div><b>{{ eventLabel(event.eventType) }}</b><small>{{ event.createdAt | date:'MMM d, y · h:mm a' }}</small></div><span class="event-state">{{ event.processed ? 'PROCESSED' : 'RECORDED' }}</span></div>
            </div>
            <div *ngIf="!eventsLoading && !eventsError && !scoringEvents.length" class="inline-empty"><p>No scoring events are recorded yet.</p></div>
          </article>
        </section>
      </ng-container>
    </div>
  `
})
export class CreditProfileComponent implements OnInit {
  profile: CustomerProfileResponse | null = null;
  loading = true;
  error = '';
  scoringEvents: ScoringEventRecord[] = [];
  eventCount: number | null = null;
  eventsLoading = true;
  eventsError = '';

  constructor(
    readonly auth: AuthService,
    private readonly customers: CustomerService,
    private readonly scoreService: ScoreService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const id = this.auth.customerId();
    if (!id) {
      this.loading = false;
      this.error = 'No customer profile ID was returned by the authentication service.';
      return;
    }
    this.loading = true;
    this.customers.profile(id).subscribe({
      next: (profile) => { this.profile = profile; this.loading = false; },
      error: (error: unknown) => { this.error = errorMessage(error, 'Could not load the credit profile.'); this.loading = false; }
    });
    this.eventsLoading = true;
    this.eventsError = '';
    this.scoreService.events(id).subscribe({
      next: (result) => {
        this.scoringEvents = result.events;
        this.eventCount = result.count;
        this.eventsLoading = false;
      },
      error: (error: unknown) => {
        this.eventsError = errorMessage(error, 'Could not load score activity.');
        this.eventsLoading = false;
      }
    });
  }

  eventLabel(eventType: string | undefined): string {
    return (eventType ?? 'Scoring activity').replace(/[_-]/g, ' ');
  }

  reasonText(reason: string | { text?: string; feature?: string }): string {
    return typeof reason === 'string' ? reason : reason.text ?? reason.feature ?? 'Profile signal';
  }

  statusText(value: unknown): string {
    if (typeof value === 'boolean') return value ? 'Verified' : 'Not verified';
    if (typeof value === 'string' && value) return value.replace(/_/g, ' ');
    return 'Not provided';
  }
}
