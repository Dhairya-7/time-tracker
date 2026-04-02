import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SessionService } from '../../core/services/session.service';
import { AuthService } from '../../core/services/auth.service';
import { Session, DailyTotal } from '../../core/models/interfaces';
import { DurationPipe } from '../../shared/pipes/duration.pipe';
import { IstTimePipe } from '../../shared/pipes/ist-time.pipe';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DurationPipe, IstTimePipe],
  template: `
    <div class="dashboard">
      <h1>Dashboard</h1>
      <div class="welcome-row">
        <p class="welcome" *ngIf="!editingName">Welcome, {{ userName }}
          <button class="btn-edit-name" (click)="startEditName()" title="Edit name">✏️</button>
        </p>
        <div class="edit-name-row" *ngIf="editingName">
          <input
            type="text"
            [(ngModel)]="editNameValue"
            (keyup.enter)="saveName()"
            (keyup.escape)="cancelEditName()"
            maxlength="100"
            class="edit-name-input"
          />
          <button class="btn btn-primary btn-sm" [disabled]="savingName" (click)="saveName()">
            {{ savingName ? 'Saving...' : 'Save' }}
          </button>
          <button class="btn btn-outline btn-sm" (click)="cancelEditName()">Cancel</button>
        </div>
      </div>

      <!-- Real-time clock -->
      <div class="card clock-card">
        <div class="clock-label">Current Time (IST)</div>
        <div class="clock">{{ currentTimeIST }}</div>
      </div>

      <!-- Punch Toggle + Timer -->
      <div class="card punch-card">
        <div class="timer-section">
          <div class="timer-label">
            {{ activeSession ? 'Session Active' : 'No Active Session' }}
          </div>
          <div class="timer" [class.active]="activeSession">
            {{ activeSession ? (elapsedSeconds | duration) : '00:00:00' }}
          </div>
          <div class="session-start" *ngIf="activeSession">
            Started at {{ activeSession.punchIn | istTime:'time' }} IST
          </div>
        </div>

        <button
          class="btn btn-lg"
          [class.btn-primary]="!activeSession"
          [class.btn-danger]="!!activeSession"
          [disabled]="punching"
          (click)="togglePunch()"
        >
          {{ punching ? 'Processing...' : (activeSession ? '⏹ Punch Out' : '▶ Punch In') }}
        </button>

        <div class="error-msg" *ngIf="error">{{ error }}</div>
      </div>

      <!-- Today's Summary -->
      <div class="card">
        <h3>Today's Sessions</h3>
        <div *ngIf="todaySessions.length === 0" class="empty-state">
          No sessions today yet.
        </div>
        <table *ngIf="todaySessions.length > 0">
          <thead>
            <tr>
              <th>#</th>
              <th>Punch In</th>
              <th>Punch Out</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let s of todaySessions; let i = index">
              <td>{{ i + 1 }}</td>
              <td>{{ s.punchIn | istTime:'time' }}</td>
              <td>{{ s.punchOut | istTime:'time' }}</td>
              <td>{{ s.duration | duration }}</td>
              <td>
                <span class="badge" [ngClass]="'badge-' + s.status">
                  {{ s.status }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="today-total" *ngIf="todayTotal > 0">
          Total today: <strong>{{ todayTotal | duration }}</strong>
        </div>
      </div>

      <!-- Weekly Totals -->
      <div class="card">
        <h3>This Week</h3>
        <div *ngIf="weeklyTotals.length === 0" class="empty-state">
          No data this week.
        </div>
        <table *ngIf="weeklyTotals.length > 0">
          <thead>
            <tr>
              <th>Date</th>
              <th>Sessions</th>
              <th>Total Duration</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let d of weeklyTotals">
              <td>{{ d.date }}</td>
              <td>{{ d.sessionCount }}</td>
              <td>{{ d.totalDuration | duration }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .dashboard { max-width: 800px; margin: 0 auto; }
    h1 { margin-bottom: 0.25rem; }
    .welcome {
      color: var(--text-muted);
      margin-bottom: 0;
      font-size: 0.875rem;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }
    .welcome-row {
      margin-bottom: 1.5rem;
    }
    .btn-edit-name {
      background: none;
      border: none;
      cursor: pointer;
      font-size: 0.8rem;
      padding: 0.125rem 0.25rem;
      border-radius: 4px;
      opacity: 0.6;
      transition: opacity 0.2s;
    }
    .btn-edit-name:hover {
      opacity: 1;
    }
    .edit-name-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .edit-name-input {
      padding: 0.375rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: 6px;
      font-size: 0.875rem;
      width: 220px;
    }
    .btn-sm {
      padding: 0.25rem 0.625rem;
      font-size: 0.75rem;
    }
    .clock-card {
      text-align: center;
      padding: 1rem;
    }
    .clock-label {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      margin-bottom: 0.25rem;
    }
    .clock {
      font-size: 2rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .punch-card {
      text-align: center;
      padding: 2rem;
    }
    .timer-section {
      margin-bottom: 1.5rem;
    }
    .timer-label {
      font-size: 0.875rem;
      color: var(--text-muted);
      margin-bottom: 0.25rem;
    }
    .timer {
      font-size: 3rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--text-muted);
    }
    .timer.active {
      color: var(--primary);
    }
    .session-start {
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }
    h3 { margin-bottom: 1rem; }
    .empty-state {
      color: var(--text-muted);
      font-size: 0.875rem;
      padding: 1rem 0;
    }
    .today-total {
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border);
      text-align: right;
      font-size: 0.875rem;
    }
  `],
})
export class DashboardComponent implements OnInit, OnDestroy {
  currentTimeIST = '';
  activeSession: Session | null = null;
  elapsedSeconds = 0;
  todaySessions: Session[] = [];
  todayTotal = 0;
  weeklyTotals: DailyTotal[] = [];
  punching = false;
  error = '';
  userName = '';
  editingName = false;
  editNameValue = '';
  savingName = false;

  private clockInterval?: ReturnType<typeof setInterval>;
  private timerInterval?: ReturnType<typeof setInterval>;

  private static readonly IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

  constructor(
    private readonly sessionService: SessionService,
    private readonly authService: AuthService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.userName = this.authService.getUser()?.name || '';
    this.startClock();
    this.loadActiveSession();
    this.loadTodaySessions();
    this.loadWeeklyTotals();
  }

  ngOnDestroy(): void {
    if (this.clockInterval) clearInterval(this.clockInterval);
    if (this.timerInterval) clearInterval(this.timerInterval);
  }

  private startClock(): void {
    const updateClock = () => {
      const now = new Date();
      const ist = new Date(now.getTime() + DashboardComponent.IST_OFFSET_MS);
      const h = ist.getUTCHours().toString().padStart(2, '0');
      const m = ist.getUTCMinutes().toString().padStart(2, '0');
      const s = ist.getUTCSeconds().toString().padStart(2, '0');
      this.currentTimeIST = `${h}:${m}:${s}`;
    };
    updateClock();
    this.clockInterval = setInterval(updateClock, 1000);
  }

  private startTimer(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (!this.activeSession) return;

    const updateElapsed = () => {
      if (!this.activeSession) return;
      const start = new Date(this.activeSession.punchIn).getTime();
      this.elapsedSeconds = Math.floor((Date.now() - start) / 1000);
    };
    updateElapsed();
    this.timerInterval = setInterval(updateElapsed, 1000);
  }

  private stopTimer(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.elapsedSeconds = 0;
  }

  private loadActiveSession(): void {
    this.sessionService.getActiveSession().subscribe({
      next: (res) => {
        this.activeSession = res.session;
        if (this.activeSession) {
          this.startTimer();
        }
      },
    });
  }

  private getTodayISTDate(): string {
    const now = new Date();
    const ist = new Date(now.getTime() + DashboardComponent.IST_OFFSET_MS);
    const y = ist.getUTCFullYear();
    const m = (ist.getUTCMonth() + 1).toString().padStart(2, '0');
    const d = ist.getUTCDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private loadTodaySessions(): void {
    const today = this.getTodayISTDate();
    this.sessionService.getSessions(1, 50, today).subscribe({
      next: (res) => {
        this.todaySessions = res.sessions;
        this.todayTotal = res.sessions
          .filter((s) => s.status === 'closed' && s.duration != null)
          .reduce((sum, s) => sum + (s.duration || 0), 0);
      },
    });
  }

  private loadWeeklyTotals(): void {
    const now = new Date();
    const ist = new Date(now.getTime() + DashboardComponent.IST_OFFSET_MS);
    const dayOfWeek = ist.getUTCDay();
    const monday = new Date(ist);
    monday.setUTCDate(ist.getUTCDate() - ((dayOfWeek + 6) % 7));
    const startDate = `${monday.getUTCFullYear()}-${(monday.getUTCMonth() + 1).toString().padStart(2, '0')}-${monday.getUTCDate().toString().padStart(2, '0')}`;
    const endDate = this.getTodayISTDate();

    this.sessionService.getDailyTotals(startDate, endDate).subscribe({
      next: (res) => {
        this.weeklyTotals = res.dailyTotals;
      },
    });
  }

  startEditName(): void {
    this.editNameValue = this.userName;
    this.editingName = true;
  }

  cancelEditName(): void {
    this.editingName = false;
    this.editNameValue = '';
  }

  saveName(): void {
    const trimmed = this.editNameValue.trim();
    if (!trimmed) {
      this.toast.warning('Name cannot be empty');
      return;
    }
    if (trimmed === this.userName) {
      this.editingName = false;
      return;
    }
    this.savingName = true;
    this.authService.updateProfile(trimmed).subscribe({
      next: (res) => {
        this.userName = res.user.name;
        this.toast.success(res.message);
        this.savingName = false;
        this.editingName = false;
      },
      error: (err) => {
        this.toast.error(err.error?.error || 'Failed to update name');
        this.savingName = false;
      },
    });
  }

  togglePunch(): void {
    this.punching = true;
    this.error = '';

    if (this.activeSession) {
      this.sessionService.punchOut().subscribe({
        next: () => {
          this.activeSession = null;
          this.stopTimer();
          this.punching = false;
          this.loadTodaySessions();
          this.loadWeeklyTotals();
        },
        error: (err) => {
          this.error = err.error?.error || 'Punch out failed';
          this.punching = false;
        },
      });
    } else {
      this.sessionService.punchIn().subscribe({
        next: (res) => {
          this.activeSession = res.session;
          this.startTimer();
          this.punching = false;
          this.loadTodaySessions();
        },
        error: (err) => {
          this.error = err.error?.error || 'Punch in failed';
          this.punching = false;
        },
      });
    }
  }
}
