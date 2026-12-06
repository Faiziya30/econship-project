import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MerchantCreditPolicy, PolicySimulationRates } from '../../core/models/api.models';
import { MerchantService } from '../../core/services/merchant.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-merchant-policy',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="page-heading"><div><p class="eyebrow">CREDIT CONTROLS</p><h1>Credit policy</h1><p>Set the rules that shape payment decisions for your store.</p></div></section>
    <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
    <p *ngIf="message" class="success-message" role="status">{{ message }}</p>
    <p *ngIf="loading" role="status">Loading credit policy…</p>
    <ng-container *ngIf="!loading">
      <section class="policy-settings" aria-label="Credit policy settings">
        <div class="policy-slider"><label for="pay-later-score">Minimum score for Pay Later <output>{{ policy.minScorePayLater }}</output></label><input id="pay-later-score" type="range" min="0" max="100" step="1" [(ngModel)]="policy.minScorePayLater" /></div>
        <div class="policy-slider"><label for="installment-score">Minimum score for installments <output>{{ policy.minScoreInstallment }}</output></label><input id="installment-score" type="range" min="0" max="100" step="1" [(ngModel)]="policy.minScoreInstallment" /></div>
        <label class="policy-toggle"><span><b>Automatic approval</b><small>Approve above a score threshold</small></span><input type="checkbox" [(ngModel)]="autoAcceptEnabled" (change)="policy.autoAcceptAboveScore = autoAcceptEnabled ? 80 : null" /></label>
        <div class="policy-slider" *ngIf="autoAcceptEnabled"><label for="auto-score">Auto-approve score <output>{{ policy.autoAcceptAboveScore }}</output></label><input id="auto-score" type="range" min="0" max="100" step="1" [(ngModel)]="policy.autoAcceptAboveScore" /></div>
        <label class="policy-toggle"><span><b>Deposit option</b><small>Offer a deposit in the review band</small></span><input type="checkbox" [(ngModel)]="depositEnabled" (change)="policy.requireDepositBelowScore = depositEnabled ? 50 : null" /></label>
        <div class="policy-slider" *ngIf="depositEnabled"><label for="deposit-score">Deposit band begins at <output>{{ policy.requireDepositBelowScore }}</output></label><input id="deposit-score" type="range" min="0" max="100" step="1" [(ngModel)]="policy.requireDepositBelowScore" /></div>
        <div class="policy-slider"><label for="order-limit">Maximum BNPL order value <output>₹{{ policy.maxOrderValueForBNPL | number:'1.0-0' }}</output></label><input id="order-limit" type="range" min="1000" max="100000" step="1000" [(ngModel)]="policy.maxOrderValueForBNPL" /></div>
        <label class="policy-toggle"><span><b>Pay Later</b><small>Allow this payment option</small></span><input type="checkbox" [(ngModel)]="policy.payLaterEnabled" /></label>
        <label class="policy-toggle"><span><b>Installments</b><small>Allow split payments</small></span><input type="checkbox" [(ngModel)]="policy.installmentEnabled" /></label>
        <div class="policy-actions"><button class="button button-outline" type="button" [disabled]="saving || simulating" (click)="simulate()">{{ simulating ? 'Simulating…' : 'Simulate changes' }}</button><button class="button button-green" type="button" [disabled]="saving" (click)="save()">{{ saving ? 'Saving…' : 'Save policy' }}</button></div>
      </section>
      <section *ngIf="simulation" class="policy-simulation" aria-label="Policy simulation results">
        <div class="panel-heading"><div><p class="eyebrow">RECENT ORDER REPLAY</p><h2>{{ simulation.after.total }} orders evaluated</h2></div></div>
        <div class="simulation-legend"><span><i class="sim-auto"></i> Auto approve</span><span><i class="sim-review"></i> Manual review</span><span><i class="sim-decline"></i> Decline</span></div>
        <div class="simulation-row" *ngFor="let metric of simulationMetrics">
          <b>{{ metric.label }}</b><div class="simulation-bars"><span class="simulation-before" [style.width.%]="rate(simulation.before[metric.key])" [title]="'Current: ' + percent(simulation.before[metric.key])"></span><span [class]="metric.className" [style.width.%]="rate(simulation.after[metric.key])" [title]="'Proposed: ' + percent(simulation.after[metric.key])"></span></div><strong>{{ percent(simulation.after[metric.key]) }}</strong>
        </div>
        <p class="risk-estimate">Estimated default risk: <b>{{ percent(simulation.after.estimatedDefaultRisk) }}</b></p>
        <small>Bars compare current policy (pale) with proposed policy (solid). Based on up to 100 recent orders.</small>
      </section>
    </ng-container>
  `,
  styles: [`
    .policy-settings{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 36px;border-top:1px solid var(--line,#d5dde2)}
    .policy-slider,.policy-toggle{min-height:84px;padding:16px 0;border-bottom:1px solid var(--line,#d5dde2)}
    .policy-slider label{display:flex;justify-content:space-between;gap:12px;margin-bottom:12px;font-weight:600}.policy-slider output{font-variant-numeric:tabular-nums;color:var(--emerald-text,#08734f)}
    .policy-slider input{width:100%;accent-color:var(--emerald,#0f9d6e)}
    .policy-toggle{display:flex;align-items:center;justify-content:space-between;gap:16px}.policy-toggle span{display:grid;gap:4px}.policy-toggle small{color:var(--muted,#4b5b6e)}.policy-toggle input{width:20px;height:20px;accent-color:var(--emerald,#0f9d6e)}
    .policy-actions{grid-column:1/-1;display:flex;gap:10px;justify-content:flex-end;padding:20px 0}
    .policy-simulation{padding:20px 0;border-top:2px solid var(--ink,#0a1628)}.policy-simulation h2{margin:0}.simulation-legend{display:flex;gap:18px;flex-wrap:wrap;margin:18px 0;color:var(--muted,#4b5b6e);font-size:13px}.simulation-legend span{display:flex;align-items:center;gap:7px}.simulation-legend i{width:9px;height:9px;border-radius:50%}.sim-auto{background:#0f9d6e}.sim-review{background:#f79009}.sim-decline{background:#f04438}
    .simulation-row{display:grid;grid-template-columns:150px minmax(0,1fr) 55px;gap:14px;align-items:center;margin:14px 0}.simulation-bars{height:12px;display:flex;background:#eef2f1;overflow:hidden;border-radius:2px}.simulation-bars span{height:100%;min-width:0}.simulation-before{opacity:.35}.bar-auto{background:#0f9d6e}.bar-review{background:#f79009}.bar-decline{background:#f04438}.risk-estimate{margin:24px 0 8px}
    @media(max-width:680px){.policy-settings{grid-template-columns:1fr}.simulation-row{grid-template-columns:110px minmax(0,1fr) 45px;gap:8px;font-size:12px}.policy-actions{justify-content:stretch}.policy-actions button{flex:1}}
  `]
})
export class MerchantPolicyComponent implements OnInit {
  policy: MerchantCreditPolicy = {
    minScorePayLater: 70,
    minScoreInstallment: 40,
    autoAcceptAboveScore: 80,
    requireDepositBelowScore: 50,
    maxOrderValueForBNPL: 100000,
    payLaterEnabled: true,
    installmentEnabled: true,
  };
  autoAcceptEnabled = true;
  depositEnabled = true;
  loading = true;
  saving = false;
  simulating = false;
  error = '';
  message = '';
  simulation: { before: PolicySimulationRates; after: PolicySimulationRates } | null = null;
  readonly simulationMetrics: Array<{ key: 'autoApprovalRate' | 'manualReviewRate' | 'declineRate'; label: string; className: string }> = [
    { key: 'autoApprovalRate', label: 'Auto approve', className: 'bar-auto' },
    { key: 'manualReviewRate', label: 'Manual review', className: 'bar-review' },
    { key: 'declineRate', label: 'Decline', className: 'bar-decline' },
  ];

  constructor(private readonly service: MerchantService, private readonly cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.service.creditPolicy().subscribe({
      next: ({ policy }) => {
        this.policy = policy;
        this.autoAcceptEnabled = policy.autoAcceptAboveScore !== null;
        this.depositEnabled = policy.requireDepositBelowScore !== null;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => { this.error = errorMessage(error, 'Credit policy could not be loaded.'); this.loading = false; this.cdr.markForCheck(); }
    });
  }

  save(): void {
    this.saving = true;
    this.error = '';
    this.message = '';
    this.service.updateCreditPolicy(this.policy).subscribe({
      next: ({ policy }) => { this.policy = policy; this.saving = false; this.message = 'Credit policy saved.'; this.cdr.markForCheck(); },
      error: (error: unknown) => { this.saving = false; this.error = errorMessage(error, 'Policy could not be saved.'); this.cdr.markForCheck(); }
    });
  }

  simulate(): void {
    this.simulating = true;
    this.error = '';
    this.service.simulateCreditPolicy(this.policy).subscribe({
      next: (simulation) => { this.simulation = simulation; this.simulating = false; this.cdr.markForCheck(); },
      error: (error: unknown) => { this.simulating = false; this.error = errorMessage(error, 'Policy simulation failed.'); this.cdr.markForCheck(); }
    });
  }

  rate(value: number): number {
    return Math.max(0, Math.min(100, value * 100));
  }

  percent(value: number): string {
    return `${Math.round(value * 100)}%`;
  }
}