import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConfirmService } from '../services/confirm.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    <ng-container *ngIf="state$ | async as state">
      <div class="overlay" *ngIf="state.visible" (click)="cancel()">
        <div class="dialog" [class]="'dialog dialog-' + state.type" (click)="$event.stopPropagation()">
          <h3 class="dialog-title">{{ state.title }}</h3>
          <p class="dialog-message">{{ state.message }}</p>
          <div class="dialog-actions">
            <button class="btn btn-outline" (click)="cancel()">
              {{ state.cancelText }}
            </button>
            <button
              class="btn"
              [class]="'btn btn-' + (state.type === 'danger' ? 'danger' : state.type === 'warning' ? 'warning' : 'primary')"
              (click)="ok()"
            >
              {{ state.confirmText }}
            </button>
          </div>
        </div>
      </div>
    </ng-container>
  `,
  styles: [`
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.45);
      animation: fadeIn 0.15s ease-out;
    }

    .dialog {
      background: var(--surface, #fff);
      border-radius: 12px;
      padding: 1.5rem;
      max-width: 420px;
      width: 90%;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      animation: scaleIn 0.2s ease-out;
    }

    .dialog-title {
      margin: 0 0 0.5rem;
      font-size: 1.1rem;
      font-weight: 700;
    }

    .dialog-danger .dialog-title { color: #ef4444; }
    .dialog-warning .dialog-title { color: #d97706; }
    .dialog-info .dialog-title { color: #2563eb; }

    .dialog-message {
      margin: 0 0 1.25rem;
      color: var(--text-muted, #6b7280);
      font-size: 0.9rem;
      line-height: 1.5;
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.625rem;
    }

    .btn-danger {
      background: #dc2626;
      color: #fff;
    }
    .btn-danger:hover { background: #b91c1c; }

    .btn-warning {
      background: #d97706;
      color: #fff;
    }
    .btn-warning:hover { background: #b45309; }

    @keyframes fadeIn {
      from { opacity: 0; }
      to   { opacity: 1; }
    }

    @keyframes scaleIn {
      from {
        transform: scale(0.9);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }
  `],
})
export class ConfirmDialogComponent {
  readonly state$ = this.confirmService.state$;

  constructor(private readonly confirmService: ConfirmService) {}

  ok(): void {
    this.confirmService.respond(true);
  }

  cancel(): void {
    this.confirmService.respond(false);
  }
}
