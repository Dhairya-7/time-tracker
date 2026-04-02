import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SessionService } from '../../core/services/session.service';
import { Session, Pagination } from '../../core/models/interfaces';
import { DurationPipe } from '../../shared/pipes/duration.pipe';
import { IstTimePipe } from '../../shared/pipes/ist-time.pipe';

@Component({
  selector: 'app-sessions',
  standalone: true,
  imports: [CommonModule, FormsModule, DurationPipe, IstTimePipe],
  template: `
    <div class="sessions-page">
      <h1>Sessions</h1>

      <!-- Filters -->
      <div class="card filters">
        <div class="filter-row">
          <div class="filter-group">
            <label for="dateFilter">Filter by Date</label>
            <input
              id="dateFilter"
              type="date"
              [(ngModel)]="dateFilter"
              (change)="onDateChange()"
            />
          </div>
          <button
            class="btn btn-outline"
            *ngIf="dateFilter"
            (click)="clearDate()"
          >
            Clear Filter
          </button>
        </div>
      </div>

      <!-- Sessions Table -->
      <div class="card">
        <div *ngIf="loading" class="loading">Loading...</div>
        <div *ngIf="!loading && sessions.length === 0" class="empty-state">
          No sessions found{{ dateFilter ? ' for ' + dateFilter : '' }}.
        </div>

        <table *ngIf="!loading && sessions.length > 0">
          <thead>
            <tr>
              <th>Date (IST)</th>
              <th>Punch In</th>
              <th>Punch Out</th>
              <th>Duration</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let s of sessions">
              <td>{{ s.istDate }}</td>
              <td>{{ s.punchIn | istTime:'time' }}</td>
              <td>{{ s.punchOut | istTime:'time' }}</td>
              <td>{{ s.duration | duration }}</td>
              <td>
                <span class="badge" [ngClass]="'badge-' + s.status">
                  {{ s.status }}
                </span>
              </td>
              <td>
                <button
                  class="btn btn-outline btn-sm"
                  (click)="requestEdit(s)"
                  title="Request an edit for this session"
                >
                  Request Edit
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Pagination -->
        <div class="pagination" *ngIf="pagination && pagination.totalPages > 1">
          <button
            class="btn btn-outline"
            [disabled]="pagination.page <= 1"
            (click)="goToPage(pagination.page - 1)"
          >
            ← Prev
          </button>
          <span class="page-info">
            Page {{ pagination.page }} of {{ pagination.totalPages }}
            ({{ pagination.total }} total)
          </span>
          <button
            class="btn btn-outline"
            [disabled]="pagination.page >= pagination.totalPages"
            (click)="goToPage(pagination.page + 1)"
          >
            Next →
          </button>
        </div>
      </div>

      <!-- Day Detail -->
      <div class="card" *ngIf="dateFilter && sessions.length > 0">
        <h3>Summary for {{ dateFilter }}</h3>
        <p>
          Sessions: <strong>{{ sessions.length }}</strong> |
          Total:
          <strong>{{ dayTotal | duration }}</strong>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .sessions-page { max-width: 900px; margin: 0 auto; }
    h1 { margin-bottom: 1rem; }
    .filters { margin-bottom: 0; }
    .filter-row {
      display: flex;
      align-items: flex-end;
      gap: 1rem;
    }
    .filter-group label {
      display: block;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      margin-bottom: 0.375rem;
    }
    .loading, .empty-state {
      color: var(--text-muted);
      padding: 1rem 0;
      font-size: 0.875rem;
    }
    .page-info {
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    h3 { margin-bottom: 0.5rem; }
    .btn-sm {
      padding: 0.25rem 0.75rem;
      font-size: 0.75rem;
    }
  `],
})
export class SessionsComponent implements OnInit {
  sessions: Session[] = [];
  pagination: Pagination | null = null;
  dateFilter = '';
  loading = false;
  dayTotal = 0;

  constructor(
    private readonly sessionService: SessionService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.loadSessions();
  }

  requestEdit(session: Session): void {
    this.router.navigate(['/edit-requests'], {
      queryParams: { sessionId: session._id },
    });
  }

  onDateChange(): void {
    this.loadSessions(1);
  }

  clearDate(): void {
    this.dateFilter = '';
    this.loadSessions(1);
  }

  goToPage(page: number): void {
    this.loadSessions(page);
  }

  private loadSessions(page: number = 1): void {
    this.loading = true;
    this.sessionService
      .getSessions(page, 10, this.dateFilter || undefined)
      .subscribe({
        next: (res) => {
          this.sessions = res.sessions;
          this.pagination = res.pagination;
          this.dayTotal = res.sessions
            .filter((s) => s.status === 'closed' && s.duration != null)
            .reduce((sum, s) => sum + (s.duration || 0), 0);
          this.loading = false;
        },
        error: () => {
          this.loading = false;
        },
      });
  }
}
