import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { EditRequestService } from '../../core/services/edit-request.service';
import { SessionService } from '../../core/services/session.service';
import { AuthService } from '../../core/services/auth.service';
import {
  EditRequest,
  Session,
  Pagination,
} from '../../core/models/interfaces';
import { DurationPipe } from '../../shared/pipes/duration.pipe';
import { IstTimePipe } from '../../shared/pipes/ist-time.pipe';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-edit-requests',
  standalone: true,
  imports: [CommonModule, FormsModule, DurationPipe, IstTimePipe],
  template: `
    <div class="edit-requests-page">
      <h1>Edit Requests</h1>

      <!-- Create Request Form -->
      <div class="card">
        <h3>Request a Session Edit</h3>
        <div class="error-msg" *ngIf="formError">{{ formError }}</div>
        <div class="success-msg" *ngIf="formSuccess">{{ formSuccess }}</div>

        <div class="form-group">
          <label for="sessionId">Select Session</label>
          <select
            id="sessionId"
            [(ngModel)]="newRequest.sessionId"
          >
            <option value="">-- Choose a session --</option>
            <option *ngFor="let s of userSessions" [value]="s._id">
              {{ s.istDate }} | {{ s.punchIn | istTime:'time' }} → {{ s.punchOut | istTime:'time' }} ({{ s.duration | duration }}) [{{ s.status }}]
            </option>
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="reqPunchIn">Requested Punch In</label>
            <input
              id="reqPunchIn"
              type="datetime-local"
              [(ngModel)]="newRequest.requestedPunchIn"
            />
          </div>
          <div class="form-group">
            <label for="reqPunchOut">Requested Punch Out</label>
            <input
              id="reqPunchOut"
              type="datetime-local"
              [(ngModel)]="newRequest.requestedPunchOut"
            />
          </div>
        </div>
        <div class="form-group">
          <label for="reason">Reason</label>
          <input
            id="reason"
            type="text"
            [(ngModel)]="newRequest.reason"
            placeholder="Why do you need this edit?"
          />
        </div>
        <button
          class="btn btn-primary"
          [disabled]="submitting"
          (click)="submitRequest()"
        >
          {{ submitting ? 'Submitting...' : 'Submit Request' }}
        </button>
      </div>

      <!-- Filter -->
      <div class="card filters">
        <div class="filter-row">
          <div class="filter-group">
            <label for="statusFilter">Status</label>
            <select
              id="statusFilter"
              [(ngModel)]="statusFilter"
              (change)="loadRequests()"
            >
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Requests Table -->
      <div class="card">
        <div *ngIf="loading" class="loading">Loading...</div>
        <div
          *ngIf="!loading && editRequests.length === 0"
          class="empty-state"
        >
          No edit requests found.
        </div>

        <table *ngIf="!loading && editRequests.length > 0">
          <thead>
            <tr>
              <th>Session</th>
              <th>Requested In</th>
              <th>Requested Out</th>
              <th>Reason</th>
              <th>Status</th>
              <th *ngIf="isAdmin">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let er of editRequests">
              <td>{{ getSessionLabel(er) }}</td>
              <td>{{ er.requestedPunchIn | istTime:'datetime' }}</td>
              <td>{{ er.requestedPunchOut | istTime:'datetime' }}</td>
              <td>{{ er.reason }}</td>
              <td>
                <span class="badge" [ngClass]="'badge-' + er.status">
                  {{ er.status }}
                </span>
              </td>
              <td *ngIf="isAdmin && er.status === 'pending'">
                <div class="action-btns">
                  <button
                    class="btn btn-success btn-sm"
                    (click)="review(er._id, 'approved')"
                  >
                    Approve
                  </button>
                  <button
                    class="btn btn-danger btn-sm"
                    (click)="review(er._id, 'rejected')"
                  >
                    Reject
                  </button>
                </div>
              </td>
              <td *ngIf="isAdmin && er.status !== 'pending'">
                {{ er.reviewNote || '-' }}
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Pagination -->
        <div
          class="pagination"
          *ngIf="pagination && pagination.totalPages > 1"
        >
          <button
            class="btn btn-outline"
            [disabled]="pagination.page <= 1"
            (click)="goToPage(pagination.page - 1)"
          >
            ← Prev
          </button>
          <span class="page-info">
            Page {{ pagination.page }} of {{ pagination.totalPages }}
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
    </div>
  `,
  styles: [`
    .edit-requests-page { max-width: 1000px; margin: 0 auto; }
    h1 { margin-bottom: 1rem; }
    h3 { margin-bottom: 1rem; }
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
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
    .session-id {
      font-family: monospace;
      font-size: 0.75rem;
      max-width: 100px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .action-btns {
      display: flex;
      gap: 0.5rem;
    }
    .btn-sm {
      padding: 0.25rem 0.75rem;
      font-size: 0.75rem;
    }
    .page-info {
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    .success-msg {
      color: var(--success);
      font-size: 0.875rem;
      margin-bottom: 0.75rem;
    }
  `],
})
export class EditRequestsComponent implements OnInit {
  editRequests: EditRequest[] = [];
  pagination: Pagination | null = null;
  statusFilter = '';
  loading = false;
  isAdmin = false;
  userSessions: Session[] = [];

  newRequest = {
    sessionId: '',
    requestedPunchIn: '',
    requestedPunchOut: '',
    reason: '',
  };
  submitting = false;
  formError = '';
  formSuccess = '';

  constructor(
    private readonly editRequestService: EditRequestService,
    private readonly sessionService: SessionService,
    private readonly authService: AuthService,
    private readonly route: ActivatedRoute,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.authService.getUser()?.role === 'admin';
    this.loadRequests();
    this.loadUserSessions();

    // Pre-select session from query param (e.g. navigated from Sessions page)
    this.route.queryParams.subscribe((params) => {
      if (params['sessionId']) {
        this.newRequest.sessionId = params['sessionId'];
      }
    });
  }

  private loadUserSessions(): void {
    this.sessionService.getSessions(1, 50).subscribe({
      next: (res) => {
        this.userSessions = res.sessions;
      },
    });
  }

  getSessionLabel(er: EditRequest): string {
    if (typeof er.sessionId === 'string') return er.sessionId.slice(-8);
    const s = er.sessionId;
    return `${s.istDate}`;
  }

  loadRequests(page: number = 1): void {
    this.loading = true;
    this.editRequestService
      .getEditRequests(page, 10, this.statusFilter || undefined)
      .subscribe({
        next: (res) => {
          this.editRequests = res.editRequests;
          this.pagination = res.pagination;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
        },
      });
  }

  goToPage(page: number): void {
    this.loadRequests(page);
  }

  submitRequest(): void {
    this.formError = '';
    this.formSuccess = '';

    if (!this.newRequest.sessionId || !this.newRequest.reason) {
      this.toast.warning('Please select a session and provide a reason');
      return;
    }

    this.submitting = true;
    const payload: any = {
      sessionId: this.newRequest.sessionId,
      reason: this.newRequest.reason,
    };
    if (this.newRequest.requestedPunchIn) {
      payload.requestedPunchIn = new Date(
        this.newRequest.requestedPunchIn
      ).toISOString();
    }
    if (this.newRequest.requestedPunchOut) {
      payload.requestedPunchOut = new Date(
        this.newRequest.requestedPunchOut
      ).toISOString();
    }

    this.editRequestService.create(payload).subscribe({
      next: () => {
        this.toast.success('Edit request submitted successfully');
        this.newRequest = {
          sessionId: '',
          requestedPunchIn: '',
          requestedPunchOut: '',
          reason: '',
        };
        this.submitting = false;
        this.loadRequests();
      },
      error: (err) => {
        this.toast.error(err.error?.error || 'Failed to submit request');
        this.submitting = false;
      },
    });
  }

  review(id: string, status: 'approved' | 'rejected'): void {
    this.editRequestService.review(id, status).subscribe({
      next: () => {
        this.toast.success(`Request ${status} successfully`);
        this.loadRequests();
      },
      error: (err) => {
        this.toast.error(err.error?.error || 'Review failed');
      },
    });
  }
}
