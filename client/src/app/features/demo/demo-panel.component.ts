import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { AuthResponse } from '../../core/models/api.models';

@Component({
  selector: 'app-demo-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
    <aside class="demo-panel" *ngIf="enabled">
      <button class="demo-toggle" type="button" (click)="open = !open" [attr.aria-expanded]="open">
        <span class="demo-pulse"></span>{{ open ? 'Close demo' : 'Demo mode' }}
      </button>
      <div class="demo-drawer" *ngIf="open" role="dialog" aria-label="TradeTrust demo controls">
        <p class="demo-kicker">LIVE DEMO</p><h2>Persona controls</h2>
        <div class="persona-grid">
          <button type="button" (click)="switchPersona('low')" [disabled]="busy">Low · 32</button>
          <button type="button" (click)="switchPersona('medium')" [disabled]="busy">Mid · 58</button>
          <button type="button" (click)="switchPersona('high')" [disabled]="busy">High · 88</button>
          <button type="button" (click)="switchPersona('merchant')" [disabled]="busy">Merchant</button>
          <button type="button" (click)="switchPersona('admin')" [disabled]="busy">Admin</button>
        </div>
        <div class="demo-actions"><button type="button" (click)="advance(7)" [disabled]="busy">Advance 7 days</button><button type="button" (click)="reset()" [disabled]="busy">Reset data</button></div>
        <ol class="demo-tour"><li>Place an order as Low to see decline reasons.</li><li>Switch to Mid for a merchant review request.</li><li>Advance time to show late fees and score changes.</li></ol>
        <p class="demo-status" role="status">{{ message }}</p>
      </div>
    </aside>
  `,
  styles: [`
    .demo-panel{position:fixed;right:18px;bottom:18px;z-index:1000}.demo-toggle{border:1px solid rgba(255,255,255,.18);border-radius:999px;min-height:44px;padding:0 16px;background:#0f1f33;color:#fff;box-shadow:0 16px 40px rgba(10,22,40,.18);font-weight:750}.demo-pulse{display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:50%;background:#12b76a;box-shadow:0 0 0 5px rgba(18,183,106,.16)}.demo-drawer{position:absolute;right:0;bottom:54px;width:min(360px,calc(100vw - 36px));padding:20px;border:1px solid rgba(10,22,40,.12);border-radius:18px;background:rgba(255,255,255,.96);box-shadow:0 24px 70px rgba(10,22,40,.22);backdrop-filter:blur(18px)}.demo-kicker{margin:0 0 6px;font-size:12px;font-weight:800;letter-spacing:.08em;color:#087a55}.demo-drawer h2{margin:0 0 14px;font-family:'Fraunces','Instrument Serif',serif;font-size:26px}.persona-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.persona-grid button,.demo-actions button{min-height:44px;border:1px solid rgba(10,22,40,.12);border-radius:10px;background:#fff;font-weight:700}.demo-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.demo-actions button:last-child{border-color:rgba(240,68,56,.25);color:#b42318}.demo-tour{margin:16px 0 0;padding:14px 14px 14px 34px;border-radius:12px;background:#f7f5f0;color:#4b5b6e}.demo-tour li{margin:6px 0}.demo-status{min-height:20px;margin:10px 0 0;font-size:13px;color:#087a55}@media(max-width:520px){.demo-panel{right:12px;bottom:12px}.persona-grid{grid-template-columns:1fr 1fr}}
  `]
})
export class DemoPanelComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  enabled = false;
  open = false;
  busy = false;
  message = '';

  ngOnInit(): void {
    this.http.get<{ success: boolean; data: { enabled: boolean }; enabled?: boolean }>(`${environment.apiUrl}/demo/status`).subscribe({
      next: (response) => this.enabled = response.enabled ?? response.data?.enabled ?? false,
      error: () => this.enabled = false,
    });
  }

  switchPersona(persona: string): void {
    this.busy = true;
    this.http.post<{ data: AuthResponse }>(`${environment.apiUrl}/demo/switch-persona`, { persona }).subscribe({
      next: (response) => { this.auth.useSession(response.data); this.message = `${persona} persona activated`; this.busy = false; },
      error: () => { this.message = 'Could not switch persona'; this.busy = false; },
    });
  }

  advance(days: number): void {
    this.busy = true;
    this.http.post<{ data: { days: number; scoreUpdates: number } }>(`${environment.apiUrl}/demo/advance-time`, { days }).subscribe({
      next: (response) => { this.message = `Advanced ${response.data.days} days · ${response.data.scoreUpdates} score updates`; this.busy = false; },
      error: () => { this.message = 'Could not advance demo time'; this.busy = false; },
    });
  }

  reset(): void {
    this.busy = true;
    this.http.post(`${environment.apiUrl}/demo/reset`, {}).subscribe({
      next: () => { this.message = 'Demo marketplace reset'; this.busy = false; },
      error: () => { this.message = 'Could not reset demo data'; this.busy = false; },
    });
  }
}
