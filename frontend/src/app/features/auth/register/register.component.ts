import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="auth-wrapper">
      <div class="card auth-card">
        <h2>Create Account</h2>
        <p class="subtitle">Get started with TimeTracker</p>

        <div class="error-msg" *ngIf="error">{{ error }}</div>

        <!-- Registration Pending Message -->
        <div class="pending-msg" *ngIf="pendingMessage">
          <div class="pending-icon">✓</div>
          <h3>Registration Submitted!</h3>
          <p>{{ pendingMessage }}</p>
          <a routerLink="/login" class="btn btn-primary" style="display:inline-block;margin-top:1rem;">Go to Login</a>
        </div>

        <form *ngIf="!pendingMessage" (ngSubmit)="onSubmit()" #regForm="ngForm">
          <div class="form-group">
            <label for="name">Full Name</label>
            <input
              id="name"
              type="text"
              name="name"
              [(ngModel)]="name"
              required
              autocomplete="name"
            />
          </div>
          <div class="form-group">
            <label for="email">Email</label>
            <input
              id="email"
              type="email"
              name="email"
              [(ngModel)]="email"
              required
              autocomplete="email"
            />
          </div>
          <div class="form-group">
            <label for="password">Password</label>
            <input
              id="password"
              type="password"
              name="password"
              [(ngModel)]="password"
              required
              minlength="8"
              autocomplete="new-password"
            />
          </div>
          <button class="btn btn-primary" type="submit" [disabled]="loading" style="width:100%">
            {{ loading ? 'Creating...' : 'Create Account' }}
          </button>
        </form>

        <p class="switch-link" *ngIf="!pendingMessage">
          Already have an account? <a routerLink="/login">Sign In</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 80vh;
    }
    .auth-card {
      width: 100%;
      max-width: 400px;
    }
    h2 { margin-bottom: 0.25rem; }
    .subtitle {
      color: var(--text-muted);
      margin-bottom: 1.5rem;
      font-size: 0.875rem;
    }
    .switch-link {
      text-align: center;
      margin-top: 1rem;
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    .switch-link a {
      color: var(--primary);
      text-decoration: none;
      font-weight: 500;
    }
    .pending-msg {
      text-align: center;
      padding: 1rem 0;
    }
    .pending-icon {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: #dcfce7;
      color: #16a34a;
      font-size: 1.5rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 0.75rem;
    }
    .pending-msg h3 {
      margin: 0 0 0.5rem;
      color: #16a34a;
    }
    .pending-msg p {
      color: var(--text-muted);
      font-size: 0.875rem;
      line-height: 1.5;
    }
  `],
})
export class RegisterComponent {
  name = '';
  email = '';
  password = '';
  loading = false;
  error = '';
  pendingMessage = '';

  constructor(private readonly auth: AuthService, private readonly router: Router) {}

  onSubmit(): void {
    if (!this.name || !this.email || !this.password) {
      this.error = 'All fields are required';
      return;
    }
    if (this.password.length < 8) {
      this.error = 'Password must be at least 8 characters';
      return;
    }
    this.loading = true;
    this.error = '';
    this.auth.register(this.name, this.email, this.password).subscribe({
      next: (res) => {
        this.loading = false;
        this.pendingMessage = res.message;
      },
      error: (err) => {
        this.loading = false;
        this.error = err.error?.error || 'Registration failed';
      },
    });
  }
}
