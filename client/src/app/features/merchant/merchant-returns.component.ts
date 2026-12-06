import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-merchant-returns',
  standalone: true,
  imports: [CommonModule, CurrencyPipe],
  template: `
    <section class="page-heading"><div><p class="eyebrow">RETURN QUEUE</p><h1>Customer returns</h1><p>Approve or reject delivered-order return requests.</p></div></section>
    <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
    <div *ngIf="!loading && !orders.length" class="empty-state"><h2>No pending returns</h2></div>
    <article *ngFor="let order of orders" class="return-card">
      <div><b>{{ order.orderNumber || order._id }}</b><p>{{ order.returnReason || 'No reason supplied' }}</p><small>{{ order.amount | currency:'INR':'symbol':'1.0-0' }}</small></div>
      <div><button class="button button-green" type="button" [disabled]="busy === order._id" (click)="resolve(order, 'approve')">Approve</button><button class="button button-outline" type="button" [disabled]="busy === order._id" (click)="resolve(order, 'reject')">Reject</button></div>
    </article>
  `,
  styles:[`.return-card{display:flex;justify-content:space-between;gap:16px;padding:16px;border:1px solid var(--line);border-radius:14px;margin:10px 0}.return-card div:last-child{display:flex;gap:8px}`]
})
export class MerchantReturnsComponent implements OnInit {
  orders: Array<any> = [];
  loading = true;
  error = '';
  busy = '';
  constructor(private readonly http: HttpClient) {}
  ngOnInit(): void { this.load(); }
  load(): void { this.http.get<{success:boolean;orders:Array<any>}>(`${environment.apiUrl}/orders/returns/pending`).subscribe({next:r=>{this.orders=r.orders||[];this.loading=false},error:()=>{this.error='Could not load returns.';this.loading=false}}); }
  resolve(order: any, action: 'approve'|'reject'): void { this.busy=order._id; this.http.post(`${environment.apiUrl}/orders/${order._id}/${action}-return`, {}).subscribe({next:()=>this.load(),error:()=>{this.error='Could not resolve return.';this.busy=''},complete:()=>{this.busy=''}}); }
}
