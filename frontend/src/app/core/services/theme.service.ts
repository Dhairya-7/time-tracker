import { Injectable, signal } from '@angular/core';

const THEME_KEY = 'tt_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly darkMode = signal(this.getInitialTheme());

  isDark = this.darkMode.asReadonly();

  constructor() {
    this.applyTheme(this.darkMode());
  }

  toggle(): void {
    const next = !this.darkMode();
    this.darkMode.set(next);
    this.applyTheme(next);
    localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
  }

  private getInitialTheme(): boolean {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored) return stored === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private applyTheme(dark: boolean): void {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
}
