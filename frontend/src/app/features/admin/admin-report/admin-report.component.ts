import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminService } from '../../../core/services/admin.service';
import { EditRequestService } from '../../../core/services/edit-request.service';
import { UserReport } from '../../../core/models/interfaces';
import { DurationPipe } from '../../../shared/pipes/duration.pipe';
import { IstTimePipe } from '../../../shared/pipes/ist-time.pipe';

@Component({
  selector: 'app-admin-report',
  standalone: true,
  imports: [CommonModule, FormsModule, DurationPipe, IstTimePipe],
  template: `
    <div class="report-page">
      <button class="btn btn-outline" (click)="goBack()">← Back to Users</button>

      <div *ngIf="loading" class="loading card" style="margin-top:1rem">Loading report...</div>
      <div *ngIf="error" class="error-msg card" style="margin-top:1rem">{{ error }}</div>

      <div *ngIf="report">
        <h1>{{ report.user.name }}</h1>
        <p class="subtitle">{{ report.user.email }}</p>

        <!-- Period Selector -->
        <div class="card period-selector">
          <label>Period:</label>
          <select [(ngModel)]="period" (change)="loadReport()">
            <option value="day">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
          </select>
        </div>

        <!-- Summary Cards -->
        <div class="summary-grid">
          <div class="card stat-card">
            <div class="stat-value">{{ report.report.overallTotalDuration | duration }}</div>
            <div class="stat-label">Total Time ({{ period }})</div>
          </div>
          <div class="card stat-card">
            <div class="stat-value">{{ report.report.totalSessions }}</div>
            <div class="stat-label">Total Sessions</div>
          </div>
          <div class="card stat-card">
            <div class="stat-value">{{ report.report.averageDailyDuration | duration }}</div>
            <div class="stat-label">Avg Daily Time</div>
          </div>
          <div class="card stat-card">
            <div class="stat-value">{{ report.pendingEdits.length }}</div>
            <div class="stat-label">Pending Edit Requests</div>
          </div>
        </div>

        <!-- Daily Breakdown -->
        <div class="card">
          <h3>Daily Breakdown</h3>
          <div *ngIf="report.report.dailyTotals.length === 0" class="empty-state">
            No sessions in this period.
          </div>
          <table *ngIf="report.report.dailyTotals.length > 0">
            <thead>
              <tr>
                <th>Date</th>
                <th>Sessions</th>
                <th>Total Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let d of report.report.dailyTotals">
                <td>{{ d.date }}</td>
                <td>{{ d.sessionCount }}</td>
                <td>{{ d.totalDuration | duration }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pending Edit Requests -->
        <div class="card" *ngIf="report.pendingEdits.length > 0">
          <h3>Pending Edit Requests</h3>
          <div *ngIf="actionMsg" class="success-msg">{{ actionMsg }}</div>
          <table>
            <thead>
              <tr>
                <th>Requested In</th>
                <th>Requested Out</th>
                <th>Reason</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let er of report.pendingEdits">
                <td>{{ er.requestedPunchIn | istTime:'datetime' }}</td>
                <td>{{ er.requestedPunchOut | istTime:'datetime' }}</td>
                <td>{{ er.reason }}</td>
                <td>{{ er.createdAt | istTime:'datetime' }}</td>
                <td>
                  <div class="action-btns">
                    <button
                      class="btn btn-success btn-sm"
                      (click)="reviewEdit(er._id, 'approved')"
                    >
                      Approve
                    </button>
                    <button
                      class="btn btn-danger btn-sm"
                      (click)="reviewEdit(er._id, 'rejected')"
                    >
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .report-page { max-width: 1000px; margin: 0 auto; }
    h1 { margin-top: 1rem; margin-bottom: 0.25rem; }
    .subtitle {
      color: var(--text-muted);
      margin-bottom: 1.5rem;
      font-size: 0.875rem;
    }
    .period-selector {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
    }
    .period-selector label {
      font-weight: 600;
      font-size: 0.875rem;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 1rem;
      margin-bottom: 1rem;
    }
    .stat-card {
      text-align: center;
      padding: 1.25rem;
    }
    .stat-value {
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--primary);
      font-variant-numeric: tabular-nums;
    }
    .stat-label {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }
    h3 { margin-bottom: 1rem; }
    .loading, .empty-state {
      color: var(--text-muted);
      font-size: 0.875rem;
      padding: 1rem 0;
    }
    .action-btns {
      display: flex;
      gap: 0.375rem;
    }
    .btn-sm {
      padding: 0.25rem 0.625rem;
      font-size: 0.7rem;
    }
    .success-msg {
      color: var(--success);
      font-size: 0.875rem;
      margin-bottom: 0.75rem;
    }
  `],
})
export class AdminReportComponent implements OnInit {
  report: UserReport | null = null;
  period: 'day' | 'week' | 'month' = 'week';
  loading = false;
  error = '';
  actionMsg = '';
  private userId = '';

  constructor(
    private readonly adminService: AdminService,
    private readonly editRequestService: EditRequestService,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.userId = this.route.snapshot.paramMap.get('id') || '';
    if (!this.userId) {
      this.error = 'No user ID provided';
      return;
    }
    this.loadReport();
  }

  loadReport(): void {
    this.loading = true;
    this.error = '';
    this.adminService.getUserReport(this.userId, this.period).subscribe({
      next: (data: UserReport) => {
        this.report = data;
        this.loading = false;
      },
      error: (err: any) => {
        this.error = err.error?.error || 'Failed to load report';
        this.loading = false;
      },
    });
  }

  reviewEdit(editId: string, status: 'approved' | 'rejected'): void {
    this.editRequestService.review(editId, status).subscribe({
      next: () => {
        this.actionMsg = `Edit request ${status}`;
        this.loadReport();
        setTimeout(() => (this.actionMsg = ''), 3000);
      },
      error: (err: any) => {
        this.actionMsg = err.error?.error || 'Review failed';
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/admin']);
  }
}
