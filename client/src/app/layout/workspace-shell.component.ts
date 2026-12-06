import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ThemeService } from '../core/services/theme.service';
import { ChatbotDockComponent } from '../features/chatbot/chatbot-dock.component';

interface NavigationItem {
  label: string;
  route: string;
  icon: string;
}

@Component({
  selector: 'app-workspace-shell',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive, RouterOutlet, ChatbotDockComponent],
  template: `
    <div class="app-workspace" [class.sidebar-collapsed]="sidebarCollapsed">
      <aside class="sidebar">
        <a class="brand sidebar-brand" routerLink="/" aria-label="TradeTrust home">
          <span class="brand-mark">T</span><span class="sidebar-brand-name">tradetrust</span>
        </a>
        <button class="sidebar-collapse" type="button" (click)="toggleSidebar()" [attr.aria-label]="sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'" [attr.title]="sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'">
          <svg class="icon" aria-hidden="true"><use [attr.href]="sidebarCollapsed ? '#icon-chevron-right' : '#icon-chevron-left'" /></svg>
        </button>
        <div class="workspace-label">WORKSPACE</div>
        <nav class="side-nav" aria-label="Workspace navigation">
          <a *ngFor="let item of navigation" [routerLink]="item.route" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" [attr.title]="sidebarCollapsed ? item.label : null" [attr.aria-label]="sidebarCollapsed ? item.label : null">
            <span class="nav-icon"><svg class="icon" aria-hidden="true"><use [attr.href]="'#icon-' + item.icon" /></svg></span>
            <span class="nav-label">{{ item.label }}</span>
          </a>
        </nav>
        <div class="sidebar-spacer"></div>
        <a class="sidebar-help" routerLink="/workspace/profile" [attr.title]="sidebarCollapsed ? 'Your progress, explained' : null">
          <span class="help-icon"><svg class="icon" aria-hidden="true"><use href="#icon-help" /></svg></span>
          <span class="sidebar-help-copy"><b>Need a hand?</b><small>Your progress, explained.</small></span>
        </a>
        <div class="sidebar-user">
          <button class="sidebar-user-trigger" type="button" (click)="sidebarUserOpen = !sidebarUserOpen" [attr.aria-expanded]="sidebarUserOpen" aria-label="Open account menu">
            <span class="user-avatar">{{ initials }}</span>
            <span class="user-meta"><b>{{ auth.user()?.name || auth.user()?.email }}</b><small>{{ auth.user()?.role | titlecase }} account</small></span>
            <svg class="icon user-menu-chevron" aria-hidden="true"><use href="#icon-chevron-down" /></svg>
          </button>
          <div class="sidebar-user-menu" *ngIf="sidebarUserOpen">
            <a routerLink="/workspace/profile" (click)="sidebarUserOpen = false">Account profile</a>
            <button type="button" (click)="signOut()">Sign out</button>
          </div>
        </div>
      </aside>

      <main class="workspace-main">
        <header class="workspace-topbar">
          <div class="topbar-breadcrumb"><span>Workspace</span><svg class="icon" aria-hidden="true"><use href="#icon-chevron-right" /></svg><strong>{{ currentSection }}</strong></div>
          <div class="topbar-center">
            <button class="workspace-search" type="button" (click)="openCommandPalette()" aria-label="Search workspace. Press Control K or Command K">
              <svg class="icon" aria-hidden="true"><use href="#icon-search" /></svg><span>Search anything</span><kbd><i>⌘</i>K</kbd>
            </button>
          </div>
          <div class="topbar-right">
            <a *ngIf="auth.user()?.role === 'customer'" class="topbar-notifications" routerLink="/workspace/notifications" aria-label="Notifications, unread updates">
              <svg class="icon" aria-hidden="true"><use href="#icon-bell" /></svg><i aria-hidden="true"></i>
            </a>
            <button class="topbar-theme-toggle" type="button" (click)="theme.toggle()" [attr.aria-label]="theme.darkMode() ? 'Switch to light mode' : 'Switch to dark mode'" [attr.title]="theme.darkMode() ? 'Switch to light mode' : 'Switch to dark mode'">
              <svg class="icon" aria-hidden="true"><use [attr.href]="theme.darkMode() ? '#icon-sun' : '#icon-moon'" /></svg>
            </button>
            <div class="topbar-account">
              <button class="topbar-account-trigger" type="button" (click)="accountMenuOpen = !accountMenuOpen" [attr.aria-expanded]="accountMenuOpen" aria-label="Open account menu">
                <span class="topbar-avatar">{{ initials }}</span><svg class="icon" aria-hidden="true"><use href="#icon-chevron-down" /></svg>
              </button>
              <div class="topbar-account-menu" *ngIf="accountMenuOpen">
                <div><b>{{ auth.user()?.name || 'Your account' }}</b><small>{{ auth.user()?.email }}</small></div>
                <a routerLink="/workspace/profile" (click)="accountMenuOpen = false">Account profile</a>
                <button type="button" (click)="signOut()">Sign out</button>
              </div>
            </div>
          </div>
        </header>
        <div class="workspace-content"><router-outlet /></div>
      </main>
      <app-chatbot-dock *ngIf="auth.user()?.role === 'customer' && auth.customerId()" />

      <div *ngIf="commandPaletteOpen" class="command-overlay" (click)="closeCommandPalette()">
        <section class="command-palette" role="dialog" aria-modal="true" aria-label="Workspace command palette" (click)="$event.stopPropagation()">
          <label class="command-search">
            <svg class="icon" aria-hidden="true"><use href="#icon-search" /></svg>
            <input #commandSearch [(ngModel)]="commandQuery" (keydown.escape)="closeCommandPalette()" placeholder="Search pages and actions..." aria-label="Search workspace pages" />
            <kbd>ESC</kbd>
          </label>
          <p class="command-label">PAGES</p>
          <a *ngFor="let item of filteredCommands" [routerLink]="item.route" (click)="closeCommandPalette()">
            <svg class="icon" aria-hidden="true"><use [attr.href]="'#icon-' + item.icon" /></svg><span>{{ item.label }}</span><kbd>↵</kbd>
          </a>
          <p *ngIf="!filteredCommands.length" class="command-empty">No pages match “{{ commandQuery }}”.</p>
          <footer><span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span><span><kbd>ESC</kbd> to close</span></footer>
        </section>
      </div>
    </div>
  `
})
export class WorkspaceShellComponent {
  @ViewChild('commandSearch') commandSearch?: ElementRef<HTMLInputElement>;
  readonly navigation: NavigationItem[];
  sidebarCollapsed = false;
  sidebarUserOpen = false;
  accountMenuOpen = false;
  commandPaletteOpen = false;
  commandQuery = '';

  constructor(
    readonly auth: AuthService,
    readonly theme: ThemeService,
    private readonly router: Router
  ) {
    const role = this.auth.user()?.role;
    this.navigation =
      role === 'merchant'
        ? [
            { label: 'Merchant overview', route: '/workspace/merchant/overview', icon: 'store' },
            { label: 'Orders inbox', route: '/workspace/merchant/orders', icon: 'receipt' },
            { label: 'Products', route: '/workspace/merchant/products', icon: 'package' }
          ]
        : role === 'admin'
          ? [{ label: 'Administration', route: '/workspace/admin', icon: 'shield' }, { label: 'Risk research lab', route: '/workspace/admin/risk-lab', icon: 'gauge' }]
          : [
              { label: 'Overview', route: '/workspace/dashboard', icon: 'chart' },
              { label: 'Credit profile', route: '/workspace/profile', icon: 'gauge' },
              { label: 'Orders', route: '/workspace/orders', icon: 'receipt' },
              { label: 'Wishlist', route: '/workspace/wishlist', icon: 'heart' },
              { label: 'Notifications', route: '/workspace/notifications', icon: 'bell' },
              { label: 'Score boosters', route: '/workspace/boosters', icon: 'sparkles' },
              { label: 'Installments', route: '/workspace/installments', icon: 'clock' }
            ];
    this.sidebarCollapsed = localStorage.getItem('tradetrust-sidebar') === 'collapsed';
  }

  get filteredCommands(): NavigationItem[] {
    const searchItems = [...this.navigation, { label: 'Marketplace', route: '/products', icon: 'store' }];
    const query = this.commandQuery.trim().toLowerCase();
    return query ? searchItems.filter((item) => item.label.toLowerCase().includes(query)) : searchItems;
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
    if (current) return current.label;
    return this.router.url.split('/').pop()?.replace('-', ' ') || 'Overview';
  }

  @HostListener('window:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.commandPaletteOpen ? this.closeCommandPalette() : this.openCommandPalette();
    } else if (event.key === 'Escape') {
      this.closeCommandPalette();
      this.accountMenuOpen = false;
      this.sidebarUserOpen = false;
    }
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
    localStorage.setItem('tradetrust-sidebar', this.sidebarCollapsed ? 'collapsed' : 'expanded');
  }

  openCommandPalette(): void {
    this.commandPaletteOpen = true;
    this.commandQuery = '';
    requestAnimationFrame(() => this.commandSearch?.nativeElement.focus());
  }

  closeCommandPalette(): void {
    this.commandPaletteOpen = false;
  }

  signOut(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
}
