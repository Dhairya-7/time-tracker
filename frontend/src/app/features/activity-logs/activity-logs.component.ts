import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivityLogService } from '@core/services/activity-log.service';
import { ProjectService } from '@core/services/project.service';
import { SprintService } from '@core/services/sprint.service';
import { TicketService } from '@core/services/ticket.service';
import { ToastService } from '@shared/services/toast.service';
import { ConfirmService } from '@shared/services/confirm.service';
import { AuthService } from '@core/services/auth.service';
import { ActivityLog, Project, Sprint, Ticket, Pagination } from '@core/models/interfaces';

interface GridRow {
  date: string;
  startTime: string;
  task: string;
  hours: number;
  status: string;
  notes: string;
  ticketId: string;
}

@Component({
  selector: 'app-activity-logs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1>Activity Logs</h1>
      <div class="view-toggle">
        <button class="btn btn-sm" [class.btn-primary]="viewMode === 'form'" (click)="viewMode = 'form'">Form</button>
        <button class="btn btn-sm" [class.btn-primary]="viewMode === 'text'" (click)="viewMode = 'text'">Quick Text</button>
        <button class="btn btn-sm" [class.btn-primary]="viewMode === 'grid'" (click)="viewMode = 'grid'">Grid</button>
      </div>
    </div>

    <!-- Project selector -->
    <div class="card" *ngIf="projects.length > 0">
      <div class="filter-row">
        <div class="form-group compact">
          <label>Project</label>
          <select [(ngModel)]="selectedProjectId" (ngModelChange)="onProjectChange()">
            <option value="">Select project</option>
            <option *ngFor="let p of projects" [value]="p._id">{{ p.key }} - {{ p.name }}</option>
          </select>
        </div>
        <div class="form-group compact" *ngIf="sprints.length > 0">
          <label>Sprint</label>
          <select [(ngModel)]="selectedSprintId">
            <option value="">All sprints</option>
            <option *ngFor="let s of sprints" [value]="s._id">{{ s.name }}</option>
          </select>
        </div>
        <div class="form-group compact">
          <label>From</label>
          <input type="date" [(ngModel)]="filterStartDate" />
        </div>
        <div class="form-group compact">
          <label>To</label>
          <input type="date" [(ngModel)]="filterEndDate" />
        </div>
        <button class="btn btn-primary btn-sm" (click)="loadLogs()">Filter</button>
      </div>
    </div>

    <!-- FORM VIEW -->
    <div class="card" *ngIf="viewMode === 'form' && selectedProjectId">
      <h3>{{ editingLogId ? 'Edit Entry' : 'New Activity Log' }}</h3>
      <div class="form-grid">
        <div class="form-group">
          <label>Date</label>
          <input type="date" [(ngModel)]="formData.date" />
        </div>
        <div class="form-group">
          <label>Start Time</label>
          <input type="time" [(ngModel)]="formData.startTime" />
        </div>
        <div class="form-group">
          <label>Hours</label>
          <input type="number" [(ngModel)]="formData.hours" min="0" max="24" step="0.25" />
        </div>
        <div class="form-group">
          <label>Status</label>
          <select [(ngModel)]="formData.status">
            <option value="logged">Logged</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div class="form-group" *ngIf="tickets.length > 0">
          <label>Ticket</label>
          <select [(ngModel)]="formData.ticketId">
            <option value="">None</option>
            <option *ngFor="let t of tickets" [value]="t._id">{{ t.ticketKey }} - {{ t.title }}</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Task</label>
        <input type="text" [(ngModel)]="formData.task" placeholder="What did you work on?" />
      </div>
      <div class="form-group">
        <label>Notes</label>
        <textarea [(ngModel)]="formData.notes" rows="2" placeholder="Additional details..."></textarea>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" (click)="submitForm()" [disabled]="!formData.task || !formData.date || !formData.hours">
          {{ editingLogId ? 'Update' : 'Log Activity' }}
        </button>
        <button class="btn btn-outline" *ngIf="editingLogId" (click)="cancelEdit()">Cancel</button>
      </div>
    </div>

    <!-- TEXT VIEW (quick inline) -->
    <div class="card" *ngIf="viewMode === 'text' && selectedProjectId">
      <h3>Quick Log</h3>
      <div class="quick-entry">
        <input type="text" [(ngModel)]="quickText" placeholder="e.g. 2h Fixed login bug" (keydown.enter)="submitQuickText()" class="quick-input" />
        <input type="date" [(ngModel)]="quickDate" class="quick-date" />
        <button class="btn btn-primary" (click)="submitQuickText()" [disabled]="!quickText">Log</button>
      </div>
      <p class="hint">Format: [hours]h [task description] — e.g. "2.5h Updated API documentation"</p>
    </div>

    <!-- GRID VIEW (Excel-like) -->
    <div class="card" *ngIf="viewMode === 'grid' && selectedProjectId">
      <h3>Bulk Entry</h3>
      <div class="table-responsive">
        <table class="grid-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Time</th>
              <th>Task</th>
              <th>Hours</th>
              <th>Status</th>
              <th>Notes</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let row of gridRows; let i = index">
              <td><input type="date" [(ngModel)]="row.date" class="grid-input" /></td>
              <td><input type="time" [(ngModel)]="row.startTime" class="grid-input sm" /></td>
              <td><input type="text" [(ngModel)]="row.task" class="grid-input" placeholder="Task" /></td>
              <td><input type="number" [(ngModel)]="row.hours" class="grid-input sm" min="0" step="0.25" /></td>
              <td>
                <select [(ngModel)]="row.status" class="grid-input sm">
                  <option value="logged">Logged</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </td>
              <td><input type="text" [(ngModel)]="row.notes" class="grid-input" placeholder="Notes" /></td>
              <td><button class="btn btn-sm btn-danger" (click)="removeGridRow(i)">✕</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="btn-row" style="margin-top: 0.75rem">
        <button class="btn btn-outline btn-sm" (click)="addGridRow()">+ Add Row</button>
        <button class="btn btn-primary btn-sm" (click)="submitGrid()" [disabled]="!hasValidGridRows()">Save All</button>
      </div>
    </div>

    <!-- LOGS TABLE -->
    <div class="card" *ngIf="selectedProjectId">
      <h3>Activity History</h3>
      <div class="table-responsive" *ngIf="logs.length > 0; else noLogs">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Time</th>
              <th>Task</th>
              <th>Hours</th>
              <th>Ticket</th>
              <th>Status</th>
              <th>User</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let log of logs">
              <td>{{ log.date }}</td>
              <td>{{ log.startTime || '-' }}</td>
              <td>{{ log.task }}</td>
              <td><strong>{{ log.hours }}h</strong></td>
              <td>
                <span class="badge badge-info" *ngIf="asTicketObj(log.ticketId) as t">{{ t.ticketKey }}</span>
                <span *ngIf="!log.ticketId">-</span>
              </td>
              <td><span class="badge" [ngClass]="'badge-' + log.status">{{ log.status }}</span></td>
              <td>{{ asUserObj(log.userId)?.name || '-' }}</td>
              <td class="actions">
                <button class="btn btn-sm btn-outline" (click)="editLog(log)" *ngIf="canEdit(log)">Edit</button>
                <button class="btn btn-sm btn-danger" (click)="deleteLog(log)" *ngIf="canEdit(log)">Del</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ng-template #noLogs><p class="text-muted">No activity logs found.</p></ng-template>

      <div class="pagination" *ngIf="pagination && pagination.totalPages > 1">
        <button class="btn btn-sm btn-outline" (click)="loadLogs(pagination.page - 1)" [disabled]="pagination.page <= 1">Prev</button>
        <span>Page {{ pagination.page }} of {{ pagination.totalPages }}</span>
        <button class="btn btn-sm btn-outline" (click)="loadLogs(pagination.page + 1)" [disabled]="pagination.page >= pagination.totalPages">Next</button>
      </div>
    </div>

    <div class="card" *ngIf="!selectedProjectId">
      <p class="text-muted">Select a project to start logging activities.</p>
    </div>
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem; }
    .page-header h1 { font-size: 1.5rem; }
    .view-toggle { display: flex; gap: 0.25rem; }
    .filter-row { display: flex; gap: 0.75rem; align-items: flex-end; flex-wrap: wrap; }
    .form-group.compact { margin-bottom: 0; }
    .form-group.compact label { font-size: 0.75rem; margin-bottom: 0.125rem; }
    .form-group.compact input, .form-group.compact select { padding: 0.375rem 0.5rem; font-size: 0.8rem; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem; }
    .btn-row { display: flex; gap: 0.5rem; margin-top: 0.75rem; }
    .quick-entry { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
    .quick-input { flex: 1; min-width: 200px; }
    .quick-date { width: 150px; }
    .hint { font-size: 0.75rem; color: var(--text-muted); margin-top: 0.5rem; }
    .grid-table input, .grid-table select { border: 1px solid var(--border); border-radius: 4px; padding: 0.25rem 0.375rem; font-size: 0.8rem; width: 100%; background: var(--surface); color: var(--text); }
    .grid-input.sm { max-width: 100px; }
    .actions { white-space: nowrap; }
    .actions .btn { margin-right: 0.25rem; }
    .text-muted { color: var(--text-muted); }
    h3 { margin-bottom: 0.75rem; font-size: 1rem; }
    textarea { width: 100%; }
    .badge-info { background: #dbeafe; color: #1d4ed8; }
    .badge-logged { background: #e0e7ff; color: #3730a3; }
    .badge-in-progress { background: #fef3c7; color: #b45309; }
    .badge-completed { background: #dcfce7; color: #15803d; }
    @media (max-width: 768px) {
      .filter-row { flex-direction: column; align-items: stretch; }
      .form-grid { grid-template-columns: 1fr 1fr; }
      .quick-entry { flex-direction: column; align-items: stretch; }
      .quick-input, .quick-date { width: 100%; }
    }
  `],
})
export class ActivityLogsComponent implements OnInit {
  viewMode: 'form' | 'text' | 'grid' = 'form';
  projects: Project[] = [];
  sprints: Sprint[] = [];
  tickets: Ticket[] = [];
  logs: ActivityLog[] = [];
  pagination: Pagination | null = null;

  selectedProjectId = '';
  selectedSprintId = '';
  filterStartDate = '';
  filterEndDate = '';
  editingLogId = '';

  formData = { date: this.todayStr(), startTime: '', hours: 1, task: '', notes: '', status: 'logged', ticketId: '' };
  quickText = '';
  quickDate = this.todayStr();
  gridRows: GridRow[] = [this.emptyRow()];

  constructor(
    private readonly logService: ActivityLogService,
    private readonly projectService: ProjectService,
    private readonly sprintService: SprintService,
    private readonly ticketService: TicketService,
    private readonly toast: ToastService,
    private readonly confirm: ConfirmService,
    private readonly auth: AuthService,
  ) {}

  ngOnInit(): void {
    this.projectService.getProjects().subscribe({
      next: (res) => { this.projects = res.projects; },
      error: () => this.toast.error('Failed to load projects'),
    });
  }

  onProjectChange(): void {
    if (this.selectedProjectId) {
      this.sprintService.getSprints(this.selectedProjectId).subscribe({ next: (r) => (this.sprints = r.sprints) });
      this.ticketService.getTickets({ projectId: this.selectedProjectId, limit: 100 }).subscribe({ next: (r) => (this.tickets = r.tickets) });
      this.loadLogs();
    }
  }

  loadLogs(page = 1): void {
    this.logService.getLogs({
      projectId: this.selectedProjectId,
      sprintId: this.selectedSprintId || undefined,
      startDate: this.filterStartDate || undefined,
      endDate: this.filterEndDate || undefined,
      page,
    }).subscribe({
      next: (r) => { this.logs = r.logs; this.pagination = r.pagination; },
      error: () => this.toast.error('Failed to load logs'),
    });
  }

  submitForm(): void {
    const data: any = {
      projectId: this.selectedProjectId,
      sprintId: this.selectedSprintId || undefined,
      ...this.formData,
      entryType: 'form',
    };
    if (!data.ticketId) delete data.ticketId;

    if (this.editingLogId) {
      this.logService.updateLog(this.editingLogId, data).subscribe({
        next: (r) => { this.toast.success(r.message); this.cancelEdit(); this.loadLogs(); },
        error: (e) => this.toast.error(e.error?.error || 'Failed'),
      });
    } else {
      this.logService.createLog(data).subscribe({
        next: (r) => { this.toast.success(r.message); this.resetForm(); this.loadLogs(); },
        error: (e) => this.toast.error(e.error?.error || 'Failed'),
      });
    }
  }

  submitQuickText(): void {
    const match = this.quickText.match(/^(\d+\.?\d*)\s*h\s+(.+)$/i);
    if (!match) {
      this.toast.warning('Format: [hours]h [task] — e.g. "2h Fixed bug"');
      return;
    }
    this.logService.createLog({
      projectId: this.selectedProjectId,
      sprintId: this.selectedSprintId || undefined,
      date: this.quickDate,
      hours: parseFloat(match[1]),
      task: match[2].trim(),
      entryType: 'text',
    } as any).subscribe({
      next: (r) => { this.toast.success(r.message); this.quickText = ''; this.loadLogs(); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  submitGrid(): void {
    const entries = this.gridRows
      .filter((r) => r.task && r.hours > 0 && r.date)
      .map((r) => ({
        projectId: this.selectedProjectId,
        sprintId: this.selectedSprintId || undefined,
        ...r,
        ticketId: r.ticketId || undefined,
      }));
    if (entries.length === 0) { this.toast.warning('No valid rows'); return; }

    this.logService.createBulk(entries as any).subscribe({
      next: (r) => { this.toast.success(r.message); this.gridRows = [this.emptyRow()]; this.loadLogs(); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  editLog(log: ActivityLog): void {
    this.viewMode = 'form';
    this.editingLogId = log._id;
    this.formData = {
      date: log.date,
      startTime: log.startTime,
      hours: log.hours,
      task: log.task,
      notes: log.notes,
      status: log.status,
      ticketId: typeof log.ticketId === 'object' && log.ticketId ? (log.ticketId as any)._id : '',
    };
  }

  async deleteLog(log: ActivityLog): Promise<void> {
    const ok = await this.confirm.confirm({ title: 'Delete Log', message: `Delete this activity entry?`, type: 'danger' });
    if (!ok) return;
    this.logService.deleteLog(log._id).subscribe({
      next: (r) => { this.toast.success(r.message); this.loadLogs(); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  cancelEdit(): void {
    this.editingLogId = '';
    this.resetForm();
  }

  canEdit(log: ActivityLog): boolean {
    const userId = typeof log.userId === 'object' ? (log.userId as any)._id : log.userId;
    return userId === this.auth.getUser()?.id || this.auth.getUser()?.role === 'admin';
  }

  addGridRow(): void { this.gridRows.push(this.emptyRow()); }
  removeGridRow(i: number): void { this.gridRows.splice(i, 1); if (this.gridRows.length === 0) this.addGridRow(); }
  hasValidGridRows(): boolean { return this.gridRows.some((r) => r.task && r.hours > 0 && r.date); }

  asTicketObj(t: any): { ticketKey: string } | null { return t && typeof t === 'object' ? t : null; }
  asUserObj(u: any): { name: string } | null { return u && typeof u === 'object' ? u : null; }

  private todayStr(): string { return new Date().toISOString().slice(0, 10); }
  private emptyRow(): GridRow { return { date: this.todayStr(), startTime: '', task: '', hours: 0, status: 'logged', notes: '', ticketId: '' }; }
  private resetForm(): void { this.formData = { date: this.todayStr(), startTime: '', hours: 1, task: '', notes: '', status: 'logged', ticketId: '' }; }
}
