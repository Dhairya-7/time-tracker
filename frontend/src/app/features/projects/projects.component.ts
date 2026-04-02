import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProjectService } from '@core/services/project.service';
import { ToastService } from '@shared/services/toast.service';
import { ConfirmService } from '@shared/services/confirm.service';
import { AuthService } from '@core/services/auth.service';
import { Project } from '@core/models/interfaces';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1>Projects</h1>
      <button class="btn btn-primary btn-sm" *ngIf="isAdmin" (click)="showCreate = !showCreate">
        {{ showCreate ? 'Cancel' : '+ New Project' }}
      </button>
    </div>

    <!-- Create form (admin) -->
    <div class="card" *ngIf="showCreate">
      <h3>Create Project</h3>
      <div class="form-grid">
        <div class="form-group">
          <label>Name</label>
          <input type="text" [(ngModel)]="newProject.name" placeholder="Project Name" />
        </div>
        <div class="form-group">
          <label>Key (2-10 letters)</label>
          <input type="text" [(ngModel)]="newProject.key" placeholder="PRJ" maxlength="10" style="text-transform: uppercase" />
        </div>
        <div class="form-group">
          <label>Logging Level</label>
          <select [(ngModel)]="newProject.loggingLevel">
            <option value="basic">Basic</option>
            <option value="detailed">Detailed</option>
          </select>
        </div>
        <div class="form-group">
          <label>Retention (days, 0=forever)</label>
          <input type="number" [(ngModel)]="newProject.retentionDays" min="0" />
        </div>
      </div>
      <div class="form-group">
        <label>Description</label>
        <textarea [(ngModel)]="newProject.description" rows="2" placeholder="Project description..."></textarea>
      </div>
      <div class="form-group">
        <label>
          <input type="checkbox" [(ngModel)]="newProject.loggingEnabled" /> Activity Logging Enabled
        </label>
      </div>
      <button class="btn btn-primary" (click)="createProject()" [disabled]="!newProject.name || !newProject.key">Create</button>
    </div>

    <!-- Project cards -->
    <div *ngIf="projects.length > 0; else noProjects">
      <div class="project-card card" *ngFor="let p of projects">
        <div class="project-header">
          <div>
            <span class="project-key badge badge-info">{{ p.key }}</span>
            <strong class="project-name">{{ p.name }}</strong>
            <span class="badge" [class.badge-approved]="p.isActive" [class.badge-rejected]="!p.isActive">
              {{ p.isActive ? 'Active' : 'Inactive' }}
            </span>
          </div>
          <div class="project-actions" *ngIf="isAdmin">
            <button class="btn btn-sm btn-outline" (click)="toggleLogging(p)">
              {{ p.loggingEnabled ? 'Disable Logging' : 'Enable Logging' }}
            </button>
            <select class="level-select" [ngModel]="p.loggingLevel" (ngModelChange)="updateLevel(p, $event)">
              <option value="basic">Basic</option>
              <option value="detailed">Detailed</option>
            </select>
            <button class="btn btn-sm btn-outline" (click)="openMemberPanel(p)">Members</button>
            <button class="btn btn-sm btn-danger" (click)="deleteProject(p)">Delete</button>
          </div>
        </div>
        <p class="project-desc" *ngIf="p.description">{{ p.description }}</p>
        <div class="project-meta">
          <span>📋 Logging: <strong>{{ p.loggingEnabled ? p.loggingLevel : 'Off' }}</strong></span>
          <span>📅 Retention: <strong>{{ p.retentionDays > 0 ? p.retentionDays + ' days' : 'Forever' }}</strong></span>
          <span>👤 Owner: {{ getOwnerName(p) }}</span>
          <span>👥 Members: <strong>{{ getMemberCount(p) }}</strong></span>
        </div>

        <!-- Member management panel -->
        <div class="member-panel" *ngIf="memberPanelProjectId === p._id">
          <h4>Manage Members</h4>
          <div class="member-list">
            <div class="member-chip" *ngFor="let m of getMembers(p)">
              <span>{{ m.name }}</span>
              <button class="chip-remove" *ngIf="m._id !== getOwnerId(p)" (click)="removeMember(p, m._id)" title="Remove member">&times;</button>
              <span class="chip-owner" *ngIf="m._id === getOwnerId(p)">owner</span>
            </div>
            <div class="text-muted" *ngIf="getMembers(p).length === 0">No members yet</div>
          </div>
          <div class="add-member-row">
            <select [(ngModel)]="newMemberId">
              <option value="">Select user to add...</option>
              <option *ngFor="let u of getAvailableUsers(p)" [value]="u._id">{{ u.name }} ({{ u.email }})</option>
            </select>
            <button class="btn btn-primary btn-sm" (click)="addMember(p)" [disabled]="!newMemberId">Add</button>
          </div>
        </div>
      </div>
    </div>
    <ng-template #noProjects>
      <div class="card"><p class="text-muted">No projects yet. {{ isAdmin ? 'Create one to get started.' : 'Ask an admin to create a project.' }}</p></div>
    </ng-template>
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
    .page-header h1 { font-size: 1.5rem; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem; }
    h3 { font-size: 1rem; margin-bottom: 0.75rem; }
    textarea { width: 100%; }
    .project-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; flex-wrap: wrap; }
    .project-key { margin-right: 0.5rem; }
    .project-name { font-size: 1.05rem; }
    .project-actions { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
    .level-select { padding: 0.25rem 0.375rem; font-size: 0.75rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); color: var(--text); }
    .project-desc { color: var(--text-muted); font-size: 0.875rem; margin: 0.375rem 0; }
    .project-meta { display: flex; gap: 1rem; font-size: 0.8rem; color: var(--text-muted); flex-wrap: wrap; margin-top: 0.375rem; }
    .text-muted { color: var(--text-muted); }
    .badge-info { background: #dbeafe; color: #1d4ed8; }
    .member-panel {
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border);
    }
    .member-panel h4 { font-size: 0.9rem; font-weight: 600; margin: 0 0 0.5rem; }
    .member-list { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; }
    .member-chip {
      display: inline-flex; align-items: center; gap: 0.35rem;
      background: var(--bg); border: 1px solid var(--border); border-radius: 9999px;
      padding: 0.25rem 0.65rem; font-size: 0.8rem;
    }
    .chip-remove {
      background: none; border: none; cursor: pointer; font-size: 1rem; line-height: 1;
      color: var(--text-muted); padding: 0 0.1rem;
    }
    .chip-remove:hover { color: #ef4444; }
    .chip-owner { font-size: 0.65rem; color: var(--primary); font-weight: 600; text-transform: uppercase; }
    .add-member-row { display: flex; gap: 0.5rem; align-items: center; }
    .add-member-row select { flex: 1; padding: 0.375rem 0.5rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg); color: var(--text); font-size: 0.8rem; }
    @media (max-width: 768px) {
      .project-actions { flex-direction: column; align-items: flex-start; }
      .project-meta { flex-direction: column; gap: 0.25rem; }
      .add-member-row { flex-direction: column; }
      .add-member-row select { width: 100%; }
    }
  `],
})
export class ProjectsComponent implements OnInit {
  projects: Project[] = [];
  allUsers: { _id: string; name: string; email: string }[] = [];
  showCreate = false;
  isAdmin = false;
  memberPanelProjectId = '';
  newMemberId = '';
  newProject = { name: '', key: '', description: '', loggingEnabled: true, loggingLevel: 'basic' as const, retentionDays: 0 };

  constructor(
    private readonly projectService: ProjectService,
    private readonly toast: ToastService,
    private readonly confirm: ConfirmService,
    private readonly auth: AuthService,
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.auth.getUser()?.role === 'admin';
    this.loadProjects();
    if (this.isAdmin) {
      this.projectService.getUsers().subscribe({
        next: (r) => (this.allUsers = r.users),
        error: () => {},
      });
    }
  }

  loadProjects(): void {
    this.projectService.getProjects().subscribe({
      next: (r) => (this.projects = r.projects),
      error: () => this.toast.error('Failed to load projects'),
    });
  }

  createProject(): void {
    this.projectService.createProject(this.newProject as any).subscribe({
      next: (r) => {
        this.toast.success(r.message);
        this.showCreate = false;
        this.newProject = { name: '', key: '', description: '', loggingEnabled: true, loggingLevel: 'basic', retentionDays: 0 };
        this.loadProjects();
      },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  toggleLogging(p: Project): void {
    this.projectService.updateProject(p._id, { loggingEnabled: !p.loggingEnabled } as any).subscribe({
      next: () => { p.loggingEnabled = !p.loggingEnabled; this.toast.success('Logging ' + (p.loggingEnabled ? 'enabled' : 'disabled')); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  updateLevel(p: Project, level: string): void {
    this.projectService.updateProject(p._id, { loggingLevel: level } as any).subscribe({
      next: () => { p.loggingLevel = level as any; this.toast.success('Logging level updated'); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  async deleteProject(p: Project): Promise<void> {
    // Alert user about cascading deletion
    const ok = await this.confirm.confirm({ title: 'Delete Project', message: `Deleting project "${p.name}" will also delete all related tickets, sprints, activity logs, sessions, saved filters, and edit requests for this project.\n\nThis cannot be undone.`, type: 'danger' });
    if (!ok) return;

    this.projectService.deleteProject(p._id).subscribe({
      next: (r) => { this.toast.success(r.message); this.loadProjects(); },
      error: (e) => this.toast.error(e.error?.error || 'Failed'),
    });
  }

  getOwnerName(p: Project): string {
    return typeof p.owner === 'object' ? p.owner.name : 'Unknown';
  }

  getOwnerId(p: Project): string {
    return typeof p.owner === 'object' ? p.owner._id : (p.owner as string);
  }

  getMembers(p: Project): { _id: string; name: string }[] {
    if (!p.members) return [];
    return p.members.filter((m): m is { _id: string; name: string } => typeof m === 'object' && m !== null);
  }

  getMemberCount(p: Project): number {
    return this.getMembers(p).length;
  }

  getAvailableUsers(p: Project): { _id: string; name: string; email: string }[] {
    const memberIds = new Set(this.getMembers(p).map(m => m._id));
    return this.allUsers.filter(u => !memberIds.has(u._id));
  }

  openMemberPanel(p: Project): void {
    this.memberPanelProjectId = this.memberPanelProjectId === p._id ? '' : p._id;
    this.newMemberId = '';
  }

  addMember(p: Project): void {
    if (!this.newMemberId) return;
    const currentIds = this.getMembers(p).map(m => m._id);
    const updatedMembers = [...currentIds, this.newMemberId];
    this.projectService.updateProject(p._id, { members: updatedMembers } as any).subscribe({
      next: () => {
        this.toast.success('Member added');
        this.newMemberId = '';
        this.loadProjects();
      },
      error: (e) => this.toast.error(e.error?.error || 'Failed to add member'),
    });
  }

  removeMember(p: Project, userId: string): void {
    const currentIds = this.getMembers(p).map(m => m._id);
    const updatedMembers = currentIds.filter(id => id !== userId);
    this.projectService.updateProject(p._id, { members: updatedMembers } as any).subscribe({
      next: () => {
        this.toast.success('Member removed');
        this.loadProjects();
      },
      error: (e) => this.toast.error(e.error?.error || 'Failed to remove member'),
    });
  }
}
