import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ChatbotDockComponent } from '../features/chatbot/chatbot-dock.component';

interface NavigationItem {
  label: string;
  route: string;
  icon: string;
}

@Component({
  selector: 'app-workspace-shell',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet, ChatbotDockComponent],
  template: `
    <div class="app-workspace">
      <aside class="sidebar">
        <a class="brand sidebar-brand" routerLink="/"><span class="brand-mark">T</span><span>tradetrust</span></a>
        <div class="workspace-label">WORKSPACE</div>
        <nav class="side-nav" aria-label="Workspace navigation">
          <a *ngFor="let item of navigation" [routerLink]="item.route" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <span class="nav-icon">{{ item.icon }}</span>{{ item.label }}
          </a>
        </nav>
        <div class="sidebar-spacer"></div>
        <div class="sidebar-help"><span class="help-icon">?</span><div><b>Need a hand?</b><small>Your progress, explained.</small></div></div>
        <div class="sidebar-user">
          <span class="user-avatar">{{ initials }}</span>
          <span class="user-meta"><b>{{ auth.user()?.name || auth.user()?.email }}</b><small>{{ auth.user()?.role | titlecase }} account</small></span>
          <button class="signout-button" type="button" aria-label="Sign out" (click)="signOut()">↗</button>
        </div>
      </aside>
      <main class="workspace-main">
        <header class="workspace-topbar">
          <div><span class="topbar-date">TRADETRUST /</span><span class="topbar-section">{{ currentSection }}</span></div>
          <div class="topbar-right"><span class="secure-pill"><i></i> Secure workspace</span><span class="topbar-avatar">{{ initials }}</span></div>
        </header>
        <div class="workspace-content"><router-outlet /></div>
      </main>
      <app-chatbot-dock *ngIf="auth.user()?.role === 'customer' && auth.customerId()" />
    </div>
  `
})
export class WorkspaceShellComponent {
  readonly navigation: NavigationItem[];

  constructor(
    readonly auth: AuthService,
    private readonly router: Router
  ) {
    const role = this.auth.user()?.role;
    this.navigation =
      role === 'merchant'
        ? [{ label: 'Merchant overview', route: '/workspace/merchant', icon: '◈' }]
        : role === 'admin'
          ? [{ label: 'Administration', route: '/workspace/admin', icon: '◈' }]
          : [
              { label: 'Overview', route: '/workspace/dashboard', icon: '⌂' },
              { label: 'Credit profile', route: '/workspace/profile', icon: '◒' },
              { label: 'Orders', route: '/workspace/orders', icon: '▤' },
              { label: 'Notifications', route: '/workspace/notifications', icon: '◌' },
              { label: 'Score boosters', route: '/workspace/boosters', icon: '↗' },
              { label: 'Installments', route: '/workspace/installments', icon: '◷' }
            ];
  }

  get initials(): string {
    const identity = this.auth.user()?.name || this.auth.user()?.email || 'TT';
    return identity
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  get currentSection(): string {
    const current = this.navigation.find((item) => this.router.url.startsWith(item.route));
    if (current) return current.label.toUpperCase();
    return this.router.url.split('/').pop()?.replace('-', ' ').toUpperCase() ?? 'OVERVIEW';
  }

  signOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
}
