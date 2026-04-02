import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TicketService } from '@core/services/ticket.service';
import { ProjectService } from '@core/services/project.service';
import { SprintService } from '@core/services/sprint.service';
import { ToastService } from '@shared/services/toast.service';
import { ConfirmService } from '@shared/services/confirm.service';
import { AuthService } from '@core/services/auth.service';
import { Ticket, Project, Sprint, Pagination, User } from '@core/models/interfaces';
import { AdminService } from '@core/services/admin.service';

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1>Tickets</h1>
      <button class="btn btn-primary btn-sm" (click)="showCreate = !showCreate">{{ showCreate ? 'Cancel' : '+ New Ticket' }}</button>
    </div>

    <!-- Filters -->
    <div class="card">
      <div class="filter-row">
        <div class="form-group compact">
          <label>Project</label>
          <select [(ngModel)]="filters.projectId" (ngModelChange)="onProjectChange()">
            <option value="">All</option>
            <option *ngFor="let p of projects" [value]="p._id">{{ p.key }}</option>
          </select>
        </div>
        <div class="form-group compact">
          <label>Sprint</label>
          <select [(ngModel)]="filters.sprintId" (ngModelChange)="loadTickets()">
            <option value="">All</option>
            <option value="none">Backlog (no sprint)</option>
            <option *ngFor="let s of sprints" [value]="s._id">{{ s.name }}</option>
          </select>
        </div>
        <div class="form-group compact">
          <label>Status</label>
          <select [(ngModel)]="filters.status" (ngModelChange)="loadTickets()">
            <option value="">All</option>
            <option value="backlog">Backlog</option>
            <option value="todo">Todo</option>
            <option value="in-progress">In Progress</option>
            <option value="review">Review</option>
            <option value="done">Done</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div class="form-group compact">
          <label>Search</label>
          <input type="text" [(ngModel)]="filters.keyword" (keydown.enter)="loadTickets()" placeholder="Keyword..." />
        </div>
        <button class="btn btn-primary btn-sm" (click)="loadTickets()">Search</button>
      </div>
    </div>

    <!-- Create ticket -->
    <div class="card" *ngIf="showCreate">
      <h3>Create Ticket</h3>
      <div class="form-grid">
        <div class="form-group">
          <label>Project *</label>
          <select [(ngModel)]="newTicket.projectId" (ngModelChange)="onNewTicketProjectChange()">
            <option value="">Select Project</option>
            <option *ngFor="let p of projects" [value]="p._id">{{ p.key }} - {{ p.name }}</option>
          </select>
        </div>
        <div class="form-group">
          <label>Sprint</label>
          <select [(ngModel)]="newTicket.sprintId">
            <option value="">None</option>
            <option *ngFor="let s of createSprints" [value]="s._id">{{ s.name }}</option>
          </select>
        </div>
        <div class="form-group">
          <label>Priority</label>
          <select [(ngModel)]="newTicket.priority">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div class="form-group">
          <label>Story Points</label>
          <input type="number" [(ngModel)]="newTicket.storyPoints" min="0" />
        </div>
        <div class="form-group">
          <label>Fix Version</label>
          <input type="text" [(ngModel)]="newTicket.fixVersion" placeholder="e.g. v1.2.0" />
        </div>
      </div>
      <div class="form-group">
        <label>Title *</label>
        <input type="text" [(ngModel)]="newTicket.title" placeholder="Ticket title" />
      </div>
      <div class="form-group">
        <label>Description</label>
        <textarea [(ngModel)]="newTicket.description" rows="2" placeholder="Details..."></textarea>
      </div>
      <button class="btn btn-primary" (click)="createTicket()" [disabled]="!newTicket.projectId || !newTicket.title">Create</button>
    </div>

    <!-- Ticket list -->
    <div class="card">
      <div class="table-responsive" *ngIf="tickets.length > 0; else noTickets">
        <table>
          <thead>
            <tr>
              <th>Key</th>
              <th>Title</th>
              <th>Status</th>
              <th>Priority</th>
              <th>Points</th>
              <th>Assignee</th>
              <th>Version</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let t of tickets" class="ticket-row">
              <td><strong class="ticket-key">{{ t.ticketKey }}</strong></td>
              <td class="ticket-title">{{ t.title }}</td>
              <td>
                <select class="inline-select" [ngModel]="t.status" (ngModelChange)="quickUpdateStatus(t, $event)">
                  <option value="backlog">Backlog</option>
                  <option value="todo">Todo</option>
                  <option value="in-progress">In Progress</option>
                  <option value="review">Review</option>
                  <option value="done">Done</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </td>
              <td><span class="badge" [ngClass]="'badge-' + t.priority">{{ t.priority }}</span></td>
              <td>{{ t.storyPoints }}</td>
              <td>{{ t.assignee ? t.assignee.name : 'Unassigned' }}</td>
              <td>{{ t.fixVersion || '-' }}</td>
              <td class="actions">
                <button class="btn btn-sm btn-danger" (click)="deleteTicket(t)">Del</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ng-template #noTickets><p class="text-muted">No tickets found.</p></ng-template>

      <div class="pagination" *ngIf="pagination && pagination.totalPages > 1">
        <button class="btn btn-sm btn-outline" (click)="loadTickets(pagination.page - 1)" [disabled]="pagination.page <= 1">Prev</button>
        <span>Page {{ pagination.page }} of {{ pagination.totalPages }}</span>
        <button class="btn btn-sm btn-outline" (click)="loadTickets(pagination.page + 1)" [disabled]="pagination.page >= pagination.totalPages">Next</button>
      </div>
    </div>
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-header h1 { font-size: 1.5rem; }
    .filter-row { display: flex; gap: 0.75rem; align-items: flex-end; flex-wrap: wrap; }
    .form-group.compact { margin-bottom: 0; }
    .form-group.compact label { font-size: 0.75rem; margin-bottom: 0.125rem; }
    .form-group.compact input, .form-group.compact select { padding: 0.375rem 0.5rem; font-size: 0.8rem; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem; }
    h3 { margin-bottom: 0.75rem; font-size: 1rem; }
    textarea { width: 100%; }
    .ticket-key { color: var(--primary); font-size: 0.8rem; }
    .ticket-title { max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .inline-select { padding: 0.125rem 0.25rem; font-size: 0.75rem; border-radius: 4px; border: 1px solid var(--border); background: var(--surface); color: var(--text); }
    .actions { white-space: nowrap; }
    .text-muted { color: var(--text-muted); }
    .badge-low { background: #e0e7ff; color: #3730a3; }
    .badge-medium { background: #fef3c7; color: #b45309; }
    .badge-high { background: #fed7aa; color: #c2410c; }
    .badge-critical { background: #fee2e2; color: #dc2626; }
    @media (max-width: 768px) {
      .filter-row { flex-direction: column; align-items: stretch; }
    }
  `],
})
export class TicketsComponent implements OnInit {
  projects: Project[] = [];
  sprints: Sprint[] = [];
  createSprints: Sprint[] = [];
  tickets: Ticket[] = [];
  pagination: Pagination | null = null;
  showCreate = false;

  filters = { projectId: '', sprintId: '', status: '', keyword: '' };
  newTicket = { projectId: '', sprintId: '', title: '', description: '', priority: 'medium', storyPoints: 0, fixVersion: '' };

  constructor(
    private readonly ticketService: TicketService,
    private readonly projectService: ProjectService,
    private readonly sprintService: SprintService,
    private readonly toast: ToastService,
    private readonly confirm: ConfirmService,
  ) {}

  ngOnInit(): void {
    this.projectService.getProjects().subscribe({ next: (r) => (this.projects = r.projects) });
    this.loadTickets();
  }

  onProjectChange(): void {
    if (this.filters.projectId) {
      this.sprintService.getSprints(this.filters.projectId).subscribe({ next: (r) => (this.sprints = r.sprints) });
    } else {
      this.sprints = [];
    }
    this.loadTickets();
  }

  onNewTicketProjectChange(): void {
    if (this.newTicket.projectId) {
      this.sprintService.getSprints(this.newTicket.projectId).subscribe({ next: (r) => (this.createSprints = r.sprints) });
    }
  }

  loadTickets(page = 1): void {
    this.ticketService.getTickets({ ...this.filters, page }).subscribe({
      next: (r) => { this.tickets = r.tickets; this.pagination = r.pagination; },
      error: () => this.toast.error('Failed to load tickets'),
    });
  }

  createTicket(): void {
    this.ticketService.createTicket(this.newTicket as any).subscribe({
      next: (r) => {
        this.toast.success(r.message);
        this.showCreate = false;
        this.newTicket = { projectId: '', sprintId: '', title: '', description: '', priority: 'medium', storyPoints: 0, fixVersion: '' };
        this.loadTickets();
      },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  quickUpdateStatus(ticket: Ticket, status: string): void {
    this.ticketService.updateTicket(ticket._id, { status } as any).subscribe({
      next: () => this.toast.success('Status updated'),
      error: (e) => { this.toast.error(e.error?.error || 'Failed'); this.loadTickets(); },
    });
  }

  async deleteTicket(ticket: Ticket): Promise<void> {
    const ok = await this.confirm.confirm({ title: 'Delete Ticket', message: `Delete ${ticket.ticketKey}?`, type: 'danger' });
    if (!ok) return;
    this.ticketService.deleteTicket(ticket._id).subscribe({
      next: (r) => { this.toast.success(r.message); this.loadTickets(); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }
}
