import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MerchantCustomer } from '../../core/models/api.models';
import { MerchantService } from '../../core/services/merchant.service';
import { errorMessage } from '../../core/utils/error-message';

type CustomerDraft = { tag: 'Trusted' | 'Watch' | 'Blocked'; notes: string; blocked: boolean };

@Component({
  selector: 'app-merchant-customers',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, FormsModule],
  template: `
    <section class="page-heading"><div><p class="eyebrow">STORE RELATIONSHIPS</p><h1>Customers</h1><p>Review purchase history and keep store-level risk notes.</p></div></section>
    <div class="customer-toolbar"><label>Search customers<input [(ngModel)]="query" type="search" placeholder="Name or email" /></label><label>Tag<select [(ngModel)]="tagFilter"><option value="">All tags</option><option>Trusted</option><option>Watch</option><option>Blocked</option></select></label><button class="button button-outline" type="button" (click)="load()">Refresh</button></div>
    <p *ngIf="error" class="form-error" role="alert">{{ error }}</p><p *ngIf="message" class="success-message" role="status">{{ message }}</p><p *ngIf="loading" role="status">Loading customers…</p>
    <section *ngIf="!loading && !filteredCustomers.length" class="empty-state"><h2>No customer profiles in this view</h2><p>Customers who order from your store will appear here.</p></section>
    <div *ngIf="filteredCustomers.length" class="merchant-customer-table-wrap"><table class="merchant-customer-table"><thead><tr><th>Customer</th><th>Score</th><th>Orders</th><th>Lifetime value</th><th>Tag</th><th>Store note</th><th>Credit access</th><th></th></tr></thead><tbody>
      <tr *ngFor="let customer of filteredCustomers"><td><b>{{ customer.name || 'Customer' }}</b><small>{{ customer.email }}</small></td><td>{{ customer.lastScore ?? '—' }}<small>{{ customer.lastLevel || 'Unrated' }}</small></td><td>{{ customer.orderCount ?? 0 }}</td><td>{{ (customer.lifetimeValue ?? 0) | currency:'INR':'symbol':'1.0-0' }}</td><td><select [(ngModel)]="drafts[id(customer)].tag"><option>Trusted</option><option>Watch</option><option>Blocked</option></select></td><td><input [(ngModel)]="drafts[id(customer)].notes" maxlength="1000" placeholder="Add a store-only note" /></td><td><label class="block-toggle"><input type="checkbox" [(ngModel)]="drafts[id(customer)].blocked" /><span>{{ drafts[id(customer)].blocked ? 'Blocked' : 'Allowed' }}</span></label></td><td><button class="button button-outline save-profile" type="button" [disabled]="savingId === id(customer)" (click)="save(customer)">{{ savingId === id(customer) ? 'Saving…' : 'Save' }}</button></td></tr>
    </tbody></table></div>
  `,
  styles: [`
    .customer-toolbar{display:flex;align-items:end;gap:12px;flex-wrap:wrap;margin:20px 0}.customer-toolbar label{display:grid;gap:6px;color:var(--muted,#4b5b6e);font-size:13px;font-weight:600}.customer-toolbar input,.customer-toolbar select,.merchant-customer-table input,.merchant-customer-table select{min-height:42px;padding:8px 10px;border:1px solid var(--line,#d5dde2);border-radius:6px;background:var(--surface,#fff);color:inherit}.merchant-customer-table-wrap{overflow:auto;border-top:1px solid var(--line,#d5dde2)}.merchant-customer-table{width:100%;border-collapse:collapse;min-width:980px}.merchant-customer-table th,.merchant-customer-table td{padding:12px 10px;text-align:left;vertical-align:middle;border-bottom:1px solid var(--line,#d5dde2)}.merchant-customer-table th{color:var(--muted,#4b5b6e);font-size:11px;text-transform:uppercase}.merchant-customer-table td small{display:block;margin-top:4px;color:var(--muted,#4b5b6e)}.merchant-customer-table td:nth-child(6) input{width:190px}.block-toggle{display:flex;align-items:center;gap:7px;white-space:nowrap}.block-toggle input{width:17px;height:17px;accent-color:var(--danger,#f04438)}.save-profile{min-height:38px;padding:7px 12px}
  `]
})
export class MerchantCustomersComponent implements OnInit {
  customers: MerchantCustomer[] = [];
  drafts: Record<string, CustomerDraft> = {};
  loading = true;
  savingId = '';
  query = '';
  tagFilter = '';
  error = '';
  message = '';

  constructor(private readonly service: MerchantService, private readonly cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load();
  }

  get filteredCustomers(): MerchantCustomer[] {
    const query = this.query.trim().toLowerCase();
    return this.customers.filter((customer) => {
      const draft = this.drafts[this.id(customer)];
      const matchesQuery = !query || `${customer.name || ''} ${customer.email || ''}`.toLowerCase().includes(query);
      return matchesQuery && (!this.tagFilter || draft?.tag === this.tagFilter);
    });
  }

  id(customer: MerchantCustomer): string {
    return customer._id || customer.id || customer.customerId || '';
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.service.customerProfiles().subscribe({
      next: ({ customers }) => {
        this.customers = customers;
        this.drafts = Object.fromEntries(customers.map((customer) => [this.id(customer), {
          tag: customer.tag || 'Watch',
          notes: customer.notes || '',
          blocked: customer.blocked || false,
        }]));
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => { this.error = errorMessage(error, 'Customer profiles could not be loaded.'); this.loading = false; this.cdr.markForCheck(); }
    });
  }

  save(customer: MerchantCustomer): void {
    const id = this.id(customer);
    this.savingId = id;
    this.error = '';
    this.message = '';
    this.service.updateCustomerProfile(id, this.drafts[id]).subscribe({
      next: ({ profile }) => {
        customer.tag = profile.tag as CustomerDraft['tag'];
        customer.notes = profile.notes;
        customer.blocked = profile.blocked;
        this.savingId = '';
        this.message = 'Store customer profile saved.';
        this.cdr.markForCheck();
      },
      error: (error: unknown) => { this.savingId = ''; this.error = errorMessage(error, 'Customer profile could not be saved.'); this.cdr.markForCheck(); }
    });
  }
}