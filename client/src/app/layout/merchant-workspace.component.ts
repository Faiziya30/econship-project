import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-merchant-workspace',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="page-view merchant-workspace">
      <nav class="merchant-workspace-nav" aria-label="Merchant workspace">
        <a routerLink="/workspace/merchant/overview" routerLinkActive="active">Overview</a>
        <a routerLink="/workspace/merchant/orders" routerLinkActive="active">Orders inbox</a>
        <a routerLink="/workspace/merchant/policy" routerLinkActive="active">Credit policy</a>
        <a routerLink="/workspace/merchant/customers" routerLinkActive="active">Customers</a>
        <a routerLink="/workspace/merchant/products" routerLinkActive="active">Products</a>
        <a routerLink="/workspace/merchant/payouts" routerLinkActive="active">Payouts</a>
        <a routerLink="/workspace/merchant/returns" routerLinkActive="active">Returns</a>
      </nav>
      <router-outlet />
    </div>
  `,
  styles: [`
    .merchant-workspace-nav{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 24px;padding-bottom:12px;border-bottom:1px solid var(--line,#e3e8eb)}
    .merchant-workspace-nav a{min-height:42px;padding:10px 16px;border-radius:999px;color:var(--muted,#4b5b6e);text-decoration:none;font-weight:600}
    .merchant-workspace-nav a.active{background:var(--mint,#e6f6ef);color:var(--emerald-text,#08734f)}
  `]
})
export class MerchantWorkspaceComponent {}
