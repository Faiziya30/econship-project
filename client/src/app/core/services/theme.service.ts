import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly darkMode = signal(false);

  constructor() {
    const preference = this.document.defaultView?.localStorage.getItem('tradetrust-theme');
    if (preference === 'dark' || preference === 'light') {
      this.apply(preference);
      return;
    }

    const prefersDark = this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches ?? false;
    this.apply(prefersDark ? 'dark' : 'light');
  }

  toggle(): void {
    this.apply(this.darkMode() ? 'light' : 'dark');
  }

  private apply(theme: 'dark' | 'light'): void {
    this.document.documentElement.dataset['theme'] = theme;
    this.document.defaultView?.localStorage.setItem('tradetrust-theme', theme);
    this.darkMode.set(theme === 'dark');
  }
}
