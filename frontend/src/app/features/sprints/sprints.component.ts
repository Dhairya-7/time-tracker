import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SprintService } from '@core/services/sprint.service';
import { ProjectService } from '@core/services/project.service';
import { TicketService } from '@core/services/ticket.service';
import { ToastService } from '@shared/services/toast.service';
import { ConfirmService } from '@shared/services/confirm.service';
import { AuthService } from '@core/services/auth.service';
import { Sprint, Project, Ticket } from '@core/models/interfaces';

@Component({
  selector: 'app-sprints',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="page-header">
      <h1>Sprint Management</h1>
      <button class="btn btn-primary btn-sm" *ngIf="isAdmin" (click)="showCreate = !showCreate">{{ showCreate ? 'Cancel' : '+ New Sprint' }}</button>
    </div>

    <!-- Project filter -->
    <div class="card">
      <div class="filter-row">
        <div class="form-group compact">
          <label>Project</label>
          <select [(ngModel)]="selectedProjectId" (ngModelChange)="loadSprints()">
            <option value="">All Projects</option>
            <option *ngFor="let p of projects" [value]="p._id">{{ p.key }} - {{ p.name }}</option>
          </select>
        </div>
        <div class="form-group compact">
          <label>Status</label>
          <select [(ngModel)]="selectedStatus" (ngModelChange)="loadSprints()">
            <option value="">All</option>
            <option value="planning">Planning</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Create sprint form (admin only) -->
    <div class="card" *ngIf="showCreate && isAdmin">
      <h3>Create Sprint</h3>
      <div class="form-grid">
        <div class="form-group">
          <label>Project</label>
          <select [(ngModel)]="newSprint.projectId">
            <option value="">Select project</option>
            <option *ngFor="let p of projects" [value]="p._id">{{ p.key }} - {{ p.name }}</option>
          </select>
        </div>
        <div class="form-group">
          <label>Name</label>
          <input type="text" [(ngModel)]="newSprint.name" placeholder="Sprint 1" />
        </div>
        <div class="form-group">
          <label>Start Date</label>
          <input type="date" [(ngModel)]="newSprint.startDate" />
        </div>
        <div class="form-group">
          <label>End Date</label>
          <input type="date" [(ngModel)]="newSprint.endDate" />
        </div>
      </div>
      <div class="form-group">
        <label>Goal</label>
        <textarea [(ngModel)]="newSprint.goal" rows="2" placeholder="Sprint goal..."></textarea>
      </div>
      <button class="btn btn-primary" (click)="createSprint()" [disabled]="!newSprint.projectId || !newSprint.name || !newSprint.startDate || !newSprint.endDate">Create Sprint</button>
    </div>

    <!-- Sprint cards -->
    <div *ngIf="sprints.length > 0; else noSprints">
      <div class="sprint-card card" *ngFor="let sprint of sprints">
        <div class="sprint-header">
          <div>
            <h3 class="sprint-name">{{ sprint.name }}</h3>
            <span class="badge" [ngClass]="'badge-sprint-' + sprint.status">{{ sprint.status }}</span>
          </div>
          <div class="sprint-actions" *ngIf="isAdmin">
            <select class="status-select" [ngModel]="sprint.status" (ngModelChange)="updateStatus(sprint, $event)">
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button class="btn btn-sm btn-danger" (click)="deleteSprint(sprint)">Delete</button>
          </div>
        </div>
        <p class="sprint-goal" *ngIf="sprint.goal">{{ sprint.goal }}</p>
        <div class="sprint-dates">
          {{ sprint.startDate | date:'mediumDate' }} — {{ sprint.endDate | date:'mediumDate' }}
          <span class="days-remaining" *ngIf="sprint.daysRemaining! > 0">· {{ sprint.daysRemaining }} days left</span>
        </div>
        <div class="sprint-stats">
          <div class="stat">
            <span class="stat-value">{{ sprint.ticketCount || 0 }}</span>
            <span class="stat-label">Tickets</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ sprint.doneCount || 0 }}</span>
            <span class="stat-label">Done</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ sprint.totalPoints || 0 }}</span>
            <span class="stat-label">Points</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ sprint.donePoints || 0 }}</span>
            <span class="stat-label">Velocity</span>
          </div>
        </div>
        <div class="progress-bar" *ngIf="sprint.ticketCount">
          <div class="progress-fill" [style.width.%]="(sprint.doneCount || 0) / sprint.ticketCount! * 100"></div>
        </div>
      </div>
    </div>
    <ng-template #noSprints><div class="card"><p class="text-muted">No sprints found.</p></div></ng-template>
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-header h1 { font-size: 1.5rem; }
    .filter-row { display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: flex-end; }
    .form-group.compact { margin-bottom: 0; }
    .form-group.compact label { font-size: 0.75rem; margin-bottom: 0.125rem; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem; }
    textarea { width: 100%; }
    h3 { margin-bottom: 0.75rem; font-size: 1rem; }
    .sprint-card { position: relative; }
    .sprint-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; flex-wrap: wrap; }
    .sprint-name { display: inline; margin-right: 0.5rem; }
    .sprint-actions { display: flex; gap: 0.5rem; align-items: center; }
    .status-select { padding: 0.25rem 0.375rem; font-size: 0.75rem; border-radius: var(--radius); border: 1px solid var(--border); background: var(--surface); color: var(--text); }
    .sprint-goal { color: var(--text-muted); font-size: 0.875rem; margin: 0.375rem 0; }
    .sprint-dates { font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.75rem; }
    .days-remaining { color: var(--warning); font-weight: 600; }
    .sprint-stats { display: flex; gap: 1.5rem; margin-bottom: 0.5rem; }
    .stat { display: flex; flex-direction: column; align-items: center; }
    .stat-value { font-size: 1.25rem; font-weight: 700; color: var(--primary); }
    .stat-label { font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; }
    .progress-bar { height: 6px; background: var(--border); border-radius: 3px; overflow: hidden; }
    .progress-fill { height: 100%; background: var(--success); border-radius: 3px; transition: width 0.3s; }
    .text-muted { color: var(--text-muted); }
    .badge-sprint-planning { background: #e0e7ff; color: #4338ca; }
    .badge-sprint-active { background: #dbeafe; color: #2563eb; }
    .badge-sprint-completed { background: #d1fae5; color: #059669; }
    .badge-sprint-cancelled { background: #fee2e2; color: #dc2626; }
    @media (max-width: 768px) {
      .sprint-stats { gap: 1rem; }
      .filter-row { flex-direction: column; }
    }
  `],
})
export class SprintsComponent implements OnInit {
  projects: Project[] = [];
  sprints: Sprint[] = [];
  selectedProjectId = '';
  selectedStatus = '';
  showCreate = false;
  isAdmin = false;
  newSprint = { projectId: '', name: '', goal: '', startDate: '', endDate: '' };

  constructor(
    private readonly sprintService: SprintService,
    private readonly projectService: ProjectService,
    private readonly toast: ToastService,
    private readonly confirm: ConfirmService,
    private readonly auth: AuthService,
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.auth.getUser()?.role === 'admin';
    this.projectService.getProjects().subscribe({ next: (r) => (this.projects = r.projects) });
    this.loadSprints();
  }

  loadSprints(): void {
    this.sprintService.getSprints(this.selectedProjectId || undefined, this.selectedStatus || undefined).subscribe({
      next: (r) => (this.sprints = r.sprints),
      error: () => this.toast.error('Failed to load sprints'),
    });
  }

  createSprint(): void {
    this.sprintService.createSprint(this.newSprint as any).subscribe({
      next: (r) => {
        this.toast.success(r.message);
        this.showCreate = false;
        this.newSprint = { projectId: '', name: '', goal: '', startDate: '', endDate: '' };
        this.loadSprints();
      },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  updateStatus(sprint: Sprint, status: string): void {
    this.sprintService.updateSprint(sprint._id, { status } as any).subscribe({
      next: () => { this.toast.success('Sprint status updated'); this.loadSprints(); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  async deleteSprint(sprint: Sprint): Promise<void> {
    const ok = await this.confirm.confirm({ title: 'Delete Sprint', message: `Delete "${sprint.name}"? Tickets will be unassigned.`, type: 'danger' });
    if (!ok) return;
    this.sprintService.deleteSprint(sprint._id).subscribe({
      next: (r) => { this.toast.success(r.message); this.loadSprints(); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }
}
