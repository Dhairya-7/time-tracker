import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExportService } from '@core/services/export.service';
import { ProjectService } from '@core/services/project.service';
import { SprintService } from '@core/services/sprint.service';
import { SavedFilterService } from '@core/services/saved-filter.service';
import { ToastService } from '@shared/services/toast.service';
import { ConfirmService } from '@shared/services/confirm.service';
import { Project, Sprint, SavedFilter } from '@core/models/interfaces';

@Component({
  selector: 'app-exports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1>Export & Filters</h1>
    </div>

    <div class="grid-2">
      <!-- Export section -->
      <div class="card">
        <h3>Export Data</h3>
        <div class="form-group">
          <label>Export Type</label>
          <select [(ngModel)]="exportType">
            <option value="activity-logs">Activity Logs</option>
            <option value="tickets">Tickets</option>
            <option value="sprint-report">Sprint Report</option>
          </select>
        </div>
        <div class="form-group">
          <label>Format</label>
          <select [(ngModel)]="exportFormat">
            <option value="csv">CSV</option>
            <option value="json">JSON</option>
          </select>
        </div>
        <div class="form-group">
          <label>Project</label>
          <select [(ngModel)]="exportProjectId" (ngModelChange)="onExportProjectChange()">
            <option value="">All Projects</option>
            <option *ngFor="let p of projects" [value]="p._id">{{ p.key }} - {{ p.name }}</option>
          </select>
        </div>
        <div class="form-group" *ngIf="exportType === 'activity-logs'">
          <label>Date Range</label>
          <div class="date-row">
            <input type="date" [(ngModel)]="exportStartDate" />
            <span>to</span>
            <input type="date" [(ngModel)]="exportEndDate" />
          </div>
        </div>
        <div class="form-group" *ngIf="exportType === 'sprint-report' || exportType === 'tickets'">
          <label>Sprint</label>
          <select [(ngModel)]="exportSprintId">
            <option value="">{{ exportType === 'sprint-report' ? 'Select sprint' : 'All Sprints' }}</option>
            <option *ngFor="let s of exportSprints" [value]="s._id">{{ s.name }}</option>
          </select>
        </div>
        <button class="btn btn-primary" (click)="doExport()" [disabled]="exportType === 'sprint-report' && !exportSprintId">
          Download {{ exportFormat.toUpperCase() }}
        </button>
      </div>

      <!-- Saved filters -->
      <div class="card">
        <h3>Saved Filter Presets</h3>
        <div class="form-group">
          <label>Save Current Filter</label>
          <div class="save-row">
            <input type="text" [(ngModel)]="newFilterName" placeholder="Filter name" />
            <button class="btn btn-primary btn-sm" (click)="saveFilter()" [disabled]="!newFilterName">Save</button>
          </div>
        </div>
        <div class="filter-builder card-inner" *ngIf="true">
          <h4>Filter Builder</h4>
          <div class="form-grid-2">
            <div class="form-group compact">
              <label>Project</label>
              <select [(ngModel)]="filterBuilder.projectId">
                <option value="">Any</option>
                <option *ngFor="let p of projects" [value]="p._id">{{ p.key }}</option>
              </select>
            </div>
            <div class="form-group compact">
              <label>Status</label>
              <select [(ngModel)]="filterBuilder.status">
                <option value="">Any</option>
                <option value="backlog">Backlog</option>
                <option value="todo">Todo</option>
                <option value="in-progress">In Progress</option>
                <option value="review">Review</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div class="form-group compact">
              <label>Start Date</label>
              <input type="date" [(ngModel)]="filterBuilder.startDate" />
            </div>
            <div class="form-group compact">
              <label>End Date</label>
              <input type="date" [(ngModel)]="filterBuilder.endDate" />
            </div>
            <div class="form-group compact">
              <label>Fix Version</label>
              <input type="text" [(ngModel)]="filterBuilder.fixVersion" placeholder="e.g. v1.0" />
            </div>
            <div class="form-group compact">
              <label>Keyword</label>
              <input type="text" [(ngModel)]="filterBuilder.keyword" placeholder="Search..." />
            </div>
          </div>
        </div>

        <div *ngIf="savedFilters.length > 0" class="saved-list">
          <h4>Your Saved Filters</h4>
          <div class="filter-item" *ngFor="let f of savedFilters">
            <div class="filter-info">
              <strong>{{ f.name }}</strong>
              <span class="filter-detail" *ngIf="f.filters && f.filters.projectId">Project: {{ getProjectKey(f.filters.projectId) }}</span>
              <span class="filter-detail" *ngIf="f.filters && f.filters.status">Status: {{ f.filters.status }}</span>
              <span class="filter-detail" *ngIf="f.filters && f.filters.keyword">Keyword: {{ f.filters.keyword }}</span>
            </div>
            <div class="filter-actions">
              <button class="btn btn-sm btn-outline" (click)="applyFilter(f)">Apply</button>
              <button class="btn btn-sm btn-danger" (click)="deleteFilter(f)">Del</button>
            </div>
          </div>
        </div>
        <p *ngIf="savedFilters.length === 0" class="text-muted">No saved filters yet.</p>
      </div>
    </div>
  `,
  styles: [`
    .page-header { margin-bottom: 1rem; }
    .page-header h1 { font-size: 1.5rem; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    h3 { font-size: 1rem; margin-bottom: 0.75rem; }
    h4 { font-size: 0.875rem; margin: 0.75rem 0 0.5rem; color: var(--text-muted); }
    .date-row { display: flex; align-items: center; gap: 0.5rem; }
    .date-row input { flex: 1; }
    .save-row { display: flex; gap: 0.5rem; }
    .save-row input { flex: 1; }
    .card-inner { background: var(--bg); border-radius: var(--radius); padding: 0.75rem; margin-top: 0.5rem; }
    .form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
    .form-group.compact { margin-bottom: 0; }
    .form-group.compact label { font-size: 0.7rem; margin-bottom: 0; }
    .form-group.compact input, .form-group.compact select { padding: 0.25rem 0.375rem; font-size: 0.8rem; }
    .saved-list { margin-top: 0.75rem; }
    .filter-item { display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0; border-bottom: 1px solid var(--border); gap: 0.5rem; }
    .filter-info { display: flex; flex-direction: column; gap: 0.125rem; }
    .filter-detail { font-size: 0.7rem; color: var(--text-muted); }
    .filter-actions { display: flex; gap: 0.25rem; }
    .text-muted { color: var(--text-muted); }
    @media (max-width: 768px) {
      .grid-2 { grid-template-columns: 1fr; }
      .form-grid-2 { grid-template-columns: 1fr; }
    }
  `],
})
export class ExportsComponent implements OnInit {
  projects: Project[] = [];
  exportSprints: Sprint[] = [];
  savedFilters: SavedFilter[] = [];

  exportType: 'activity-logs' | 'tickets' | 'sprint-report' = 'activity-logs';
  exportFormat: 'csv' | 'json' = 'csv';
  exportProjectId = '';
  exportSprintId = '';
  exportStartDate = '';
  exportEndDate = '';

  newFilterName = '';
  filterBuilder: SavedFilter['filters'] = {};

  constructor(
    private readonly exportService: ExportService,
    private readonly projectService: ProjectService,
    private readonly sprintService: SprintService,
    private readonly filterService: SavedFilterService,
    private readonly toast: ToastService,
    private readonly confirm: ConfirmService,
  ) {}

  ngOnInit(): void {
    this.projectService.getProjects().subscribe({ next: (r) => (this.projects = r.projects) });
    this.filterService.getFilters().subscribe({ next: (r) => (this.savedFilters = r.filters) });
  }

  onExportProjectChange(): void {
    if (this.exportProjectId) {
      this.sprintService.getSprints(this.exportProjectId).subscribe({ next: (r) => (this.exportSprints = r.sprints) });
    } else {
      this.exportSprints = [];
    }
  }

  doExport(): void {
    switch (this.exportType) {
      case 'activity-logs':
        this.exportService.exportActivityLogs(this.exportFormat, this.exportProjectId, this.exportStartDate, this.exportEndDate).subscribe({
          next: (data) => {
            if (this.exportFormat === 'csv') {
              this.exportService.downloadCsv(data, 'activity-logs.csv');
            } else {
              this.exportService.downloadJson(data, 'activity-logs.json');
            }
            this.toast.success('Export downloaded');
          },
          error: () => this.toast.error('Export failed'),
        });
        break;
      case 'tickets':
        this.exportService.exportTickets(this.exportFormat, this.exportProjectId, this.exportSprintId).subscribe({
          next: (data) => {
            if (this.exportFormat === 'csv') {
              this.exportService.downloadCsv(data, 'tickets.csv');
            } else {
              this.exportService.downloadJson(data, 'tickets.json');
            }
            this.toast.success('Export downloaded');
          },
          error: () => this.toast.error('Export failed'),
        });
        break;
      case 'sprint-report':
        if (!this.exportSprintId) return;
        this.exportService.exportSprintReport(this.exportSprintId, this.exportFormat).subscribe({
          next: (data) => {
            if (this.exportFormat === 'csv') {
              this.exportService.downloadCsv(data, 'sprint-report.csv');
            } else {
              this.exportService.downloadJson(data, 'sprint-report.json');
            }
            this.toast.success('Export downloaded');
          },
          error: () => this.toast.error('Export failed'),
        });
        break;
    }
  }

  saveFilter(): void {
    this.filterService.createFilter(this.newFilterName, this.filterBuilder).subscribe({
      next: (r) => {
        this.toast.success(r.message);
        this.savedFilters.unshift(r.filter);
        this.newFilterName = '';
      },
      error: (e) => this.toast.error(e.error?.error || 'Failed to save filter'),
    });
  }

  applyFilter(f: SavedFilter): void {
    this.filterBuilder = { ...f.filters };
    this.toast.info(`Applied filter "${f.name}"`);
  }

  async deleteFilter(f: SavedFilter): Promise<void> {
    const ok = await this.confirm.confirm({ title: 'Delete Filter', message: `Delete "${f.name}"?`, type: 'danger' });
    if (!ok) return;
    this.filterService.deleteFilter(f._id).subscribe({
      next: () => {
        this.savedFilters = this.savedFilters.filter((s) => s._id !== f._id);
        this.toast.success('Filter deleted');
      },
    });
  }

  getProjectKey(id: string): string {
    return this.projects.find((p) => p._id === id)?.key || id;
  }
}
