import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './core/services/auth.service';
import { ThemeService } from './core/services/theme.service';
import { ToastContainerComponent } from './shared/components/toast-container.component';
import { ConfirmDialogComponent } from './shared/components/confirm-dialog.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ToastContainerComponent, ConfirmDialogComponent],
  template: `
    <nav class="navbar" *ngIf="auth.isLoggedIn()">
      <div class="container nav-inner">
        <a class="nav-brand" routerLink="/dashboard">⏱ TimeTracker</a>
        <div class="nav-right">
          <div class="nav-links" [class.open]="menuOpen" (click)="closeMenu()">
            <a routerLink="/dashboard" routerLinkActive="active">Dashboard</a>
            <a routerLink="/sessions" routerLinkActive="active">Sessions</a>
            <a routerLink="/activity-logs" routerLinkActive="active">Logs</a>
            <a routerLink="/tickets" routerLinkActive="active">Tickets</a>
            <a routerLink="/sprints" routerLinkActive="active">Sprints</a>
            <a routerLink="/analytics" routerLinkActive="active">Analytics</a>
            <a routerLink="/projects" routerLinkActive="active">Projects</a>
            <a routerLink="/exports" routerLinkActive="active">Exports</a>
            <a routerLink="/edit-requests" routerLinkActive="active">Edit Requests</a>
            <a routerLink="/log-config" routerLinkActive="active" *ngIf="auth.getUser()?.role === 'admin'" class="admin-link">Log Config</a>
            <a routerLink="/admin" routerLinkActive="active" *ngIf="auth.getUser()?.role === 'admin'" class="admin-link">Admin</a>
            <button class="btn btn-outline btn-sm logout-btn" (click)="logout()">Logout</button>
          </div>
          <button class="theme-toggle" (click)="toggleTheme()" [title]="theme.isDark() ? 'Switch to light mode' : 'Switch to dark mode'">
            {{ theme.isDark() ? '☀️' : '🌙' }}
          </button>
          <button class="hamburger" (click)="toggleMenu()" [class.open]="menuOpen" aria-label="Toggle menu">
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>
    </nav>
    <div class="menu-backdrop" *ngIf="menuOpen" (click)="closeMenu()"></div>
    <main class="container main-content fade-in">
      <router-outlet />
    </main>
    <app-toast-container />
    <app-confirm-dialog />
  `,
  styles: [`
    .navbar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 0.75rem 0;
      position: sticky;
      top: 0;
      z-index: 100;
      box-shadow: var(--shadow-sm);
      transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
    }
    .nav-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .nav-brand {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--primary);
      text-decoration: none;
      transition: color 0.2s;
    }
    .nav-right {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 1.25rem;
    }
    .nav-links a {
      text-decoration: none;
      color: var(--text-muted);
      font-weight: 500;
      font-size: 0.875rem;
      transition: color 0.2s;
      position: relative;
    }
    .nav-links a::after {
      content: '';
      position: absolute;
      bottom: -4px;
      left: 0;
      width: 0;
      height: 2px;
      background: var(--primary);
      transition: width 0.2s;
    }
    .nav-links a.active::after,
    .nav-links a:hover::after {
      width: 100%;
    }
    .nav-links a.active,
    .nav-links a:hover {
      color: var(--primary);
    }
    .admin-link {
      color: #8b5cf6 !important;
      font-weight: 600 !important;
    }
    .main-content {
      padding-top: 2rem;
      padding-bottom: 2rem;
      min-height: calc(100vh - 60px);
    }
    .theme-toggle {
      background: none;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 0.375rem 0.5rem;
      cursor: pointer;
      font-size: 1rem;
      line-height: 1;
      transition: background 0.2s, border-color 0.2s;
    }
    .theme-toggle:hover {
      background: var(--surface-hover);
    }
    .hamburger {
      display: none;
      flex-direction: column;
      gap: 4px;
      background: none;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 0.5rem;
      cursor: pointer;
      transition: background 0.2s;
    }
    .hamburger:hover {
      background: var(--surface-hover);
    }
    .hamburger span {
      display: block;
      width: 18px;
      height: 2px;
      background: var(--text);
      transition: all 0.3s;
    }
    .hamburger.open span:nth-child(1) {
      transform: translateY(6px) rotate(45deg);
    }
    .hamburger.open span:nth-child(2) {
      opacity: 0;
    }
    .hamburger.open span:nth-child(3) {
      transform: translateY(-6px) rotate(-45deg);
    }
    .logout-btn {
      font-size: 0.8rem;
      padding: 0.375rem 0.75rem;
    }
    .menu-backdrop {
      display: none;
    }

    @media (max-width: 768px) {
      .hamburger {
        display: flex;
      }
      .nav-links {
        position: fixed;
        top: 56px;
        right: -100%;
        width: 260px;
        height: calc(100vh - 56px);
        background: var(--surface);
        flex-direction: column;
        align-items: flex-start;
        padding: 1.5rem;
        gap: 1rem;
        box-shadow: var(--shadow-lg);
        transition: right 0.3s ease;
        z-index: 200;
        border-left: 1px solid var(--border);
      }
      .nav-links.open {
        right: 0;
      }
      .nav-links a {
        font-size: 1rem;
        padding: 0.5rem 0;
        width: 100%;
      }
      .nav-links a::after {
        bottom: 0;
      }
      .logout-btn {
        margin-top: 1rem;
        width: 100%;
        justify-content: center;
      }
      .menu-backdrop {
        display: block;
        position: fixed;
        top: 56px;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.3);
        z-index: 199;
      }
    }
  `],
})
export class AppComponent {
  menuOpen = false;

  constructor(public auth: AuthService, public theme: ThemeService) {}

  logout(): void {
    this.auth.logout();
    this.menuOpen = false;
  }

  toggleTheme(): void {
    this.theme.toggle();
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }
}
