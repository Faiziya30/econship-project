import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { environment } from '../../../environments/environment';
import { MerchantService } from '../../core/services/merchant.service';

@Component({
  selector: 'app-merchant-payouts',
  standalone: true,
  imports: [CommonModule, CurrencyPipe],
  template: `
    <section class="page-heading"><div><p class="eyebrow">SETTLEMENTS</p><h1>Merchant payouts</h1><p>Delivered order settlements and platform fees.</p></div></section>
    <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
    <section *ngIf="summary" class="payout-summary">
      <article><span>Gross</span><b>{{ summary.gross | currency:'INR':'symbol':'1.0-0' }}</b></article>
      <article><span>Platform fee ({{ summary.feePercent }}%)</span><b>{{ summary.fees | currency:'INR':'symbol':'1.0-0' }}</b></article>
      <article><span>Net payout</span><b>{{ summary.net | currency:'INR':'symbol':'1.0-0' }}</b></article>
    </section>
    <a class="button button-outline" [href]="exportUrl">Export CSV</a>
    <div class="payout-table"><div class="payout-row payout-head"><b>Order</b><b>Status</b><b>Gross</b><b>Fee</b><b>Net</b></div>
      <div *ngFor="let payout of payouts" class="payout-row"><span>{{ payout.orderNumber || payout.orderId }}</span><span>{{ payout.status }} · {{ payout.refundStatus }}</span><strong>{{ payout.gross | currency:'INR':'symbol':'1.0-0' }}</strong><span>{{ payout.platformFee | currency:'INR':'symbol':'1.0-0' }}</span><strong>{{ payout.net | currency:'INR':'symbol':'1.0-0' }}</strong></div>
    </div>
  `,
  styles: [`
    .payout-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0}.payout-summary article{padding:18px;border:1px solid var(--line);border-radius:14px}.payout-summary span{display:block;color:var(--muted)}.payout-summary b{display:block;font-size:1.35rem;margin-top:6px}.payout-table{margin-top:16px;border:1px solid var(--line);border-radius:14px;overflow:hidden}.payout-row{display:grid;grid-template-columns:2fr 1.5fr repeat(3,1fr);gap:10px;padding:12px}.payout-row:nth-child(odd){background:var(--surface-2)}.payout-head{background:var(--surface)}
    @media(max-width:700px){.payout-summary{grid-template-columns:1fr}.payout-row{grid-template-columns:1.5fr 1fr 1fr}.payout-row>:nth-child(2){display:none}}
  `]
})
export class MerchantPayoutsComponent implements OnInit {
  payouts: Array<{orderId:string;orderNumber:string;settledAt:string;gross:number;platformFee:number;net:number;status:string;refundStatus:string}> = [];
  summary: {gross:number;fees:number;net:number;feePercent:number}|null = null;
  error = '';
  exportUrl = `${environment.apiUrl}/merchant/payouts/export`;

  constructor(private readonly merchant: MerchantService) {}

  ngOnInit(): void {
    this.merchant.payouts().subscribe({ next: (result) => { this.payouts = result.payouts; this.summary = result.summary; }, error: () => { this.error = 'Payout data could not be loaded.'; } });
  }
}
