import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AnalyticsService } from '@core/services/analytics.service';
import { ProjectService } from '@core/services/project.service';
import { SprintService } from '@core/services/sprint.service';
import { ToastService } from '@shared/services/toast.service';
import { AuthService } from '@core/services/auth.service';
import {
  Project, Sprint, TimePerTask, TeamWorkload, VelocityPoint,
  PersonalProductivity, HeatmapPoint, ProjectHealth, BurndownPoint,
} from '@core/models/interfaces';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1>Analytics</h1>
      <div class="tab-bar">
        <button *ngFor="let tab of tabs" class="tab" [class.active]="activeTab === tab.key" (click)="activeTab = tab.key; loadTab()">
          {{ tab.label }}
        </button>
      </div>
    </div>

    <!-- Shared filters -->
    <div class="card filter-card">
      <div class="filter-row">
        <div class="form-group compact">
          <label>Project</label>
          <select [(ngModel)]="projectId" (ngModelChange)="loadTab()">
            <option value="">All Projects</option>
            <option *ngFor="let p of projects" [value]="p._id">{{ p.key }} - {{ p.name }}</option>
          </select>
        </div>
        <div class="form-group compact">
          <label>From</label>
          <input type="date" [(ngModel)]="startDate" (change)="loadTab()" />
        </div>
        <div class="form-group compact">
          <label>To</label>
          <input type="date" [(ngModel)]="endDate" (change)="loadTab()" />
        </div>
        <div class="form-group compact" *ngIf="activeTab === 'burndown'">
          <label>Sprint</label>
          <select [(ngModel)]="sprintId" (ngModelChange)="loadBurndown()">
            <option value="">Select sprint</option>
            <option *ngFor="let s of sprints" [value]="s._id">{{ s.name }}</option>
          </select>
        </div>
      </div>
    </div>

    <!-- PERSONAL PRODUCTIVITY -->
    <div *ngIf="activeTab === 'personal'" class="fade-in">
      <div class="stats-row" *ngIf="productivity">
        <div class="stat-card card">
          <div class="stat-value">{{ productivity.summary.totalLogHours }}h</div>
          <div class="stat-label">Total Logged</div>
        </div>
        <div class="stat-card card">
          <div class="stat-value">{{ productivity.summary.totalSessionHours }}h</div>
          <div class="stat-label">Session Hours</div>
        </div>
        <div class="stat-card card">
          <div class="stat-value">{{ productivity.summary.avgDailyLogHours }}h</div>
          <div class="stat-label">Avg Daily</div>
        </div>
      </div>
      <div class="card" *ngIf="productivity && productivity.dailyLogs.length">
        <h3>Daily Activity (hours)</h3>
        <div class="bar-chart">
          <div class="bar-row" *ngFor="let d of productivity.dailyLogs.slice(0, 14).reverse()">
            <span class="bar-label">{{ d.date.slice(5) }}</span>
            <div class="bar-track">
              <div class="bar-fill" [style.width.%]="barPercent(d.hours, maxDailyHours)"></div>
            </div>
            <span class="bar-val">{{ d.hours }}h</span>
          </div>
        </div>
      </div>
      <div class="card" *ngIf="productivity">
        <h3>Tickets by Status</h3>
        <div class="pie-legend" *ngIf="ticketStatusEntries.length">
          <div class="legend-row" *ngFor="let e of ticketStatusEntries; let i = index">
            <span class="legend-dot" [style.background]="pieColors[i % pieColors.length]"></span>
            <span>{{ e[0] }}: <strong>{{ e[1] }}</strong></span>
          </div>
        </div>
        <p *ngIf="!ticketStatusEntries.length" class="text-muted">No tickets assigned.</p>
      </div>
    </div>

    <!-- TIME PER TASK -->
    <div *ngIf="activeTab === 'timePerTask'" class="fade-in">
      <div class="card" *ngIf="timePerTask.length; else noData">
        <h3>Time Spent per Task</h3>
        <div class="bar-chart">
          <div class="bar-row" *ngFor="let d of timePerTask">
            <span class="bar-label task-label">{{ d.task }}</span>
            <div class="bar-track">
              <div class="bar-fill primary" [style.width.%]="barPercent(d.totalHours, maxTaskHours)"></div>
            </div>
            <span class="bar-val">{{ d.totalHours }}h</span>
          </div>
        </div>
      </div>
    </div>

    <!-- TEAM WORKLOAD -->
    <div *ngIf="activeTab === 'workload'" class="fade-in">
      <div class="card" *ngIf="teamWorkload.length; else noData">
        <h3>Team Workload Distribution</h3>
        <div class="bar-chart">
          <div class="bar-row" *ngFor="let d of teamWorkload; let i = index">
            <span class="bar-label">{{ d.userName }}</span>
            <div class="bar-track">
              <div class="bar-fill" [style.width.%]="barPercent(d.totalHours, maxWorkloadHours)" [style.background]="pieColors[i % pieColors.length]"></div>
            </div>
            <span class="bar-val">{{ d.totalHours }}h ({{ d.logCount }} logs)</span>
          </div>
        </div>
      </div>
    </div>

    <!-- VELOCITY -->
    <div *ngIf="activeTab === 'velocity'" class="fade-in">
      <div class="card" *ngIf="velocity.length; else noData">
        <h3>Sprint Velocity (Story Points)</h3>
        <div class="bar-chart">
          <div class="bar-row" *ngFor="let v of velocity">
            <span class="bar-label">{{ v.sprintName }}</span>
            <div class="bar-track">
              <div class="bar-fill success" [style.width.%]="barPercent(v.completedPoints, maxVelocity)"></div>
            </div>
            <span class="bar-val">{{ v.completedPoints }} pts ({{ v.completedCount }} tickets)</span>
          </div>
        </div>
      </div>
    </div>

    <!-- BURNDOWN -->
    <div *ngIf="activeTab === 'burndown'" class="fade-in">
      <div class="card" *ngIf="burndown.length; else noData">
        <h3>Burndown Chart — {{ burndownTotalPoints }} total points</h3>
        <div class="burndown-chart">
          <div class="burndown-row" *ngFor="let b of burndown">
            <span class="bar-label">{{ b.date.slice(5) }}</span>
            <div class="burndown-bars">
              <div class="bd-ideal" [style.width.%]="barPercent(b.ideal, burndownTotalPoints)"></div>
              <div class="bd-actual" [style.width.%]="barPercent(b.actual, burndownTotalPoints)"></div>
            </div>
            <span class="bar-val">{{ b.actual | number:'1.0-0' }}</span>
          </div>
        </div>
        <div class="legend-row" style="margin-top: 0.5rem">
          <span class="legend-dot" style="background: var(--text-muted)"></span> Ideal
          <span class="legend-dot" style="background: var(--primary); margin-left: 1rem"></span> Actual
        </div>
      </div>
    </div>

    <!-- HEATMAP -->
    <div *ngIf="activeTab === 'heatmap'" class="fade-in">
      <div class="card" *ngIf="heatmapData.length; else noData">
        <h3>Activity Heatmap</h3>
        <div class="heatmap-grid">
          <div *ngFor="let d of heatmapData" class="heatmap-cell" [style.background]="heatColor(d.hours)" [title]="d.date + ': ' + d.hours + 'h'">
            <span class="hm-label">{{ d.date.slice(8) }}</span>
          </div>
        </div>
        <div class="heatmap-legend">
          <span>Less</span>
          <div class="hm-scale">
            <div *ngFor="let c of heatmapScale" class="hm-swatch" [style.background]="c"></div>
          </div>
          <span>More</span>
        </div>
      </div>
    </div>

    <!-- PROJECT HEALTH -->
    <div *ngIf="activeTab === 'health'" class="fade-in">
      <div *ngIf="projectId && health; else selectProject">
        <div class="stats-row">
          <div class="stat-card card">
            <div class="stat-value">{{ health.completionRate }}%</div>
            <div class="stat-label">Completion</div>
          </div>
          <div class="stat-card card">
            <div class="stat-value">{{ health.totalHoursLogged }}h</div>
            <div class="stat-label">Hours Logged</div>
          </div>
          <div class="stat-card card">
            <div class="stat-value">{{ health.recentActivityCount }}</div>
            <div class="stat-label">Activity (7d)</div>
          </div>
        </div>
        <div class="card" *ngIf="health.activeSprint">
          <h3>Active Sprint: {{ health.activeSprint.name }}</h3>
          <p class="text-muted">Ends {{ health.activeSprint.endDate | date:'mediumDate' }}</p>
        </div>
        <div class="card">
          <h3>Tickets by Status</h3>
          <div class="pie-legend">
            <div class="legend-row" *ngFor="let s of healthStatusEntries; let i = index">
              <span class="legend-dot" [style.background]="pieColors[i % pieColors.length]"></span>
              {{ s[0] }}: <strong>{{ s[1].count }}</strong> ({{ s[1].points }} pts)
            </div>
          </div>
        </div>
      </div>
      <ng-template #selectProject>
        <div class="card"><p class="text-muted">Select a project to view health metrics.</p></div>
      </ng-template>
    </div>

    <ng-template #noData><div class="card"><p class="text-muted">No data available for the selected filters.</p></div></ng-template>
  `,
  styles: [`
    .page-header { margin-bottom: 1rem; }
    .page-header h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
    .tab-bar { display: flex; gap: 0.25rem; flex-wrap: wrap; }
    .tab { padding: 0.375rem 0.75rem; font-size: 0.8rem; font-weight: 500; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); color: var(--text-muted); cursor: pointer; transition: all 0.2s; }
    .tab.active { background: var(--primary); color: white; border-color: var(--primary); }
    .filter-card { margin-bottom: 1rem; }
    .filter-row { display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: flex-end; }
    .form-group.compact { margin-bottom: 0; }
    .form-group.compact label { font-size: 0.75rem; margin-bottom: 0.125rem; }
    .form-group.compact input, .form-group.compact select { padding: 0.375rem 0.5rem; font-size: 0.8rem; }
    h3 { font-size: 1rem; margin-bottom: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .stats-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.75rem; margin-bottom: 1rem; }
    .stat-card { text-align: center; padding: 1rem; }
    .stat-value { font-size: 1.75rem; font-weight: 700; color: var(--primary); }
    .stat-label { font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; }

    /* Bar chart */
    .bar-chart { display: flex; flex-direction: column; gap: 0.375rem; }
    .bar-row { display: flex; align-items: center; gap: 0.5rem; }
    .bar-label { width: 80px; font-size: 0.75rem; text-align: right; color: var(--text-muted); flex-shrink: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .task-label { width: 150px; }
    .bar-track { flex: 1; height: 20px; background: var(--border); border-radius: 4px; overflow: hidden; }
    .bar-fill { height: 100%; background: var(--primary); border-radius: 4px; transition: width 0.5s ease; min-width: 2px; }
    .bar-fill.primary { background: var(--primary); }
    .bar-fill.success { background: var(--success); }
    .bar-val { font-size: 0.75rem; width: 100px; flex-shrink: 0; color: var(--text-muted); }

    /* Burndown */
    .burndown-chart { display: flex; flex-direction: column; gap: 0.25rem; }
    .burndown-row { display: flex; align-items: center; gap: 0.5rem; }
    .burndown-bars { flex: 1; height: 16px; position: relative; background: var(--border); border-radius: 4px; overflow: hidden; }
    .bd-ideal { position: absolute; top: 0; left: 0; height: 100%; background: var(--text-muted); opacity: 0.3; border-radius: 4px; }
    .bd-actual { position: absolute; top: 0; left: 0; height: 100%; background: var(--primary); border-radius: 4px; }

    /* Heatmap */
    .heatmap-grid { display: flex; flex-wrap: wrap; gap: 3px; }
    .heatmap-cell { width: 28px; height: 28px; border-radius: 4px; display: flex; align-items: center; justify-content: center; font-size: 0.6rem; color: rgba(255,255,255,0.8); cursor: default; }
    .hm-label { pointer-events: none; }
    .heatmap-legend { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.5rem; font-size: 0.75rem; color: var(--text-muted); }
    .hm-scale { display: flex; gap: 2px; }
    .hm-swatch { width: 16px; height: 16px; border-radius: 3px; }

    .legend-row { display: flex; align-items: center; gap: 0.375rem; font-size: 0.8rem; margin-bottom: 0.25rem; }
    .legend-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .pie-legend { display: flex; flex-direction: column; gap: 0.25rem; }

    @media (max-width: 768px) {
      .tab-bar { gap: 0.125rem; }
      .tab { font-size: 0.7rem; padding: 0.25rem 0.5rem; }
      .filter-row { flex-direction: column; align-items: stretch; }
      .bar-label { width: 60px; font-size: 0.65rem; }
      .stats-row { grid-template-columns: repeat(2, 1fr); }
    }
  `],
})
export class AnalyticsComponent implements OnInit {
  allTabs = [
    { key: 'personal', label: 'My Productivity', adminOnly: false },
    { key: 'timePerTask', label: 'Time/Task', adminOnly: false },
    { key: 'heatmap', label: 'Heatmap', adminOnly: false },
    { key: 'workload', label: 'Team Workload', adminOnly: true },
    { key: 'velocity', label: 'Velocity', adminOnly: true },
    { key: 'burndown', label: 'Burndown', adminOnly: true },
    { key: 'health', label: 'Project Health', adminOnly: true },
  ];
  tabs: { key: string; label: string; adminOnly: boolean }[] = [];
  isAdmin = false;
  activeTab = 'personal';
  projects: Project[] = [];
  sprints: Sprint[] = [];
  projectId = '';
  startDate = '';
  endDate = '';
  sprintId = '';

  productivity: PersonalProductivity | null = null;
  timePerTask: TimePerTask[] = [];
  teamWorkload: TeamWorkload[] = [];
  velocity: VelocityPoint[] = [];
  burndown: BurndownPoint[] = [];
  burndownTotalPoints = 0;
  heatmapData: HeatmapPoint[] = [];
  health: ProjectHealth | null = null;

  maxDailyHours = 0;
  maxTaskHours = 0;
  maxWorkloadHours = 0;
  maxVelocity = 0;
  maxHeatmapHours = 0;
  ticketStatusEntries: [string, number][] = [];
  healthStatusEntries: [string, { count: number; points: number }][] = [];

  pieColors = ['#6366f1', '#34d399', '#fbbf24', '#f87171', '#22d3ee', '#a78bfa', '#f472b6', '#2dd4bf'];
  heatmapScale = ['#f3f4f6', '#bbf7d0', '#6ee7b7', '#34d399', '#059669'];

  constructor(
    private readonly analytics: AnalyticsService,
    private readonly projectService: ProjectService,
    private readonly sprintService: SprintService,
    private readonly toast: ToastService,
    readonly auth: AuthService,
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.auth.getUser()?.role === 'admin';
    this.tabs = this.allTabs.filter(t => !t.adminOnly || this.isAdmin);
    this.projectService.getProjects().subscribe({ next: (r) => (this.projects = r.projects) });
    // Default date range: last 30 days
    const now = new Date();
    this.endDate = now.toISOString().slice(0, 10);
    const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    this.startDate = past.toISOString().slice(0, 10);
    this.loadTab();
  }

  loadTab(): void {
    // Reload sprints when project changes
    if (this.projectId) {
      this.sprintService.getSprints(this.projectId).subscribe({ next: (r) => (this.sprints = r.sprints) });
    }

    switch (this.activeTab) {
      case 'personal': this.loadPersonal(); break;
      case 'timePerTask': this.loadTimePerTask(); break;
      case 'workload': this.loadWorkload(); break;
      case 'velocity': this.loadVelocity(); break;
      case 'burndown': this.loadBurndown(); break;
      case 'heatmap': this.loadHeatmap(); break;
      case 'health': this.loadHealth(); break;
    }
  }

  private loadPersonal(): void {
    this.analytics.getPersonalProductivity(this.startDate, this.endDate).subscribe({
      next: (r) => {
        this.productivity = r;
        this.maxDailyHours = Math.max(...r.dailyLogs.map((d) => d.hours), 1);
        this.ticketStatusEntries = Object.entries(r.summary.ticketsByStatus);
      },
      error: () => this.toast.error('Failed to load productivity data'),
    });
  }

  private loadTimePerTask(): void {
    this.analytics.getTimePerTask(this.projectId, this.startDate, this.endDate).subscribe({
      next: (r) => {
        this.timePerTask = r.data;
        this.maxTaskHours = Math.max(...r.data.map((d) => d.totalHours), 1);
      },
    });
  }

  private loadWorkload(): void {
    this.analytics.getTeamWorkload(this.projectId, this.startDate, this.endDate).subscribe({
      next: (r) => {
        this.teamWorkload = r.data;
        this.maxWorkloadHours = Math.max(...r.data.map((d) => d.totalHours), 1);
      },
    });
  }

  private loadVelocity(): void {
    this.analytics.getVelocity(this.projectId).subscribe({
      next: (r) => {
        this.velocity = r.data;
        this.maxVelocity = Math.max(...r.data.map((d) => d.completedPoints), 1);
      },
    });
  }

  loadBurndown(): void {
    if (!this.sprintId) return;
    this.sprintService.getBurndown(this.sprintId).subscribe({
      next: (r) => {
        this.burndown = r.burndown;
        this.burndownTotalPoints = r.totalPoints;
      },
    });
  }

  private loadHeatmap(): void {
    this.analytics.getHeatmap(this.startDate, this.endDate).subscribe({
      next: (r) => {
        this.heatmapData = r.data;
        this.maxHeatmapHours = Math.max(...r.data.map((d) => d.hours), 1);
      },
    });
  }

  private loadHealth(): void {
    if (!this.projectId) { this.health = null; return; }
    this.analytics.getProjectHealth(this.projectId).subscribe({
      next: (r) => {
        this.health = r;
        this.healthStatusEntries = Object.entries(r.ticketsByStatus);
      },
    });
  }

  barPercent(value: number, max: number): number {
    return max > 0 ? Math.min((value / max) * 100, 100) : 0;
  }

  heatColor(hours: number): string {
    if (hours <= 0) return this.heatmapScale[0];
    const ratio = Math.min(hours / Math.max(this.maxHeatmapHours, 1), 1);
    const idx = Math.min(Math.floor(ratio * (this.heatmapScale.length - 1)) + 1, this.heatmapScale.length - 1);
    return this.heatmapScale[idx];
  }
}
