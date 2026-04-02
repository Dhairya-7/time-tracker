import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogConfigService } from '@core/services/log-config.service';
import { ToastService } from '@shared/services/toast.service';
import { LogConfig } from '@core/models/interfaces';

@Component({
  selector: 'app-log-config',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1>Log Configuration</h1>
    </div>

    <div class="error-banner" *ngIf="error">{{ error }}</div>

    <div class="loading" *ngIf="loading">Loading configuration...</div>

    <div *ngIf="config && !loading">
      <div class="card">
        <h3>General</h3>
        <div class="form-grid">
          <div class="form-group">
            <label>Log Level</label>
            <select [(ngModel)]="config.level">
              <option *ngFor="let lvl of levels" [value]="lvl">{{ lvl }}</option>
            </select>
            <small class="hint">Controls minimum severity of logged messages</small>
          </div>
          <div class="form-group">
            <label>File Logging</label>
            <div class="toggle-row">
              <label class="toggle">
                <input type="checkbox" [(ngModel)]="config.fileLoggingEnabled" />
                <span class="toggle-slider"></span>
              </label>
              <span class="toggle-label">{{ config.fileLoggingEnabled ? 'Enabled' : 'Disabled' }}</span>
            </div>
            <small class="hint">Toggle writing logs to files on disk</small>
          </div>
        </div>
      </div>

      <div class="card" *ngIf="config.fileLoggingEnabled">
        <h3>File Settings</h3>
        <div class="form-grid">
          <div class="form-group">
            <label>Log Directory</label>
            <input type="text" [(ngModel)]="config.logDir" placeholder="logs" />
            <small class="hint">Directory path for log files (relative to backend root)</small>
          </div>
          <div class="form-group">
            <label>Error Log File</label>
            <input type="text" [(ngModel)]="config.errorLogFile" placeholder="error.log" />
          </div>
          <div class="form-group">
            <label>Combined Log File</label>
            <input type="text" [(ngModel)]="config.combinedLogFile" placeholder="combined.log" />
          </div>
        </div>
      </div>

      <div class="card" *ngIf="config.fileLoggingEnabled">
        <h3>Rotation Settings</h3>
        <div class="form-grid">
          <div class="form-group">
            <label>Error Log Max Size</label>
            <div class="input-with-unit">
              <input type="number" [ngModel]="toMB(config.errorMaxSize)" (ngModelChange)="config.errorMaxSize = fromMB($event)" min="0.001" step="0.5" />
              <span class="unit">MB</span>
            </div>
            <small class="hint">Max file size before rotation (min 1 KB)</small>
          </div>
          <div class="form-group">
            <label>Error Log Max Files</label>
            <input type="number" [(ngModel)]="config.errorMaxFiles" min="1" max="100" />
            <small class="hint">Number of rotated files to keep (1–100)</small>
          </div>
          <div class="form-group">
            <label>Combined Log Max Size</label>
            <div class="input-with-unit">
              <input type="number" [ngModel]="toMB(config.combinedMaxSize)" (ngModelChange)="config.combinedMaxSize = fromMB($event)" min="0.001" step="0.5" />
              <span class="unit">MB</span>
            </div>
          </div>
          <div class="form-group">
            <label>Combined Log Max Files</label>
            <input type="number" [(ngModel)]="config.combinedMaxFiles" min="1" max="100" />
          </div>
        </div>
      </div>

      <div class="action-bar">
        <button class="btn btn-primary" (click)="save()" [disabled]="saving">
          {{ saving ? 'Saving...' : 'Save Configuration' }}
        </button>
        <button class="btn btn-outline" (click)="reload()" [disabled]="saving">
          Reset
        </button>
      </div>
    </div>
  `,
  styles: [`
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
    }
    .page-header h1 {
      font-size: 1.5rem;
      font-weight: 700;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 1.5rem;
      margin-bottom: 1rem;
    }
    .card h3 {
      margin: 0 0 1rem;
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--text);
    }
    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }
    .form-group label {
      font-weight: 500;
      font-size: 0.875rem;
      color: var(--text);
    }
    .form-group input,
    .form-group select {
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-size: 0.875rem;
      transition: border-color 0.2s;
    }
    .form-group input:focus,
    .form-group select:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 0 3px rgba(59,130,246,0.1);
    }
    .hint {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    .input-with-unit {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .input-with-unit input {
      flex: 1;
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg);
      color: var(--text);
      font-size: 0.875rem;
    }
    .input-with-unit input:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 0 3px rgba(59,130,246,0.1);
    }
    .unit {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--text-muted);
      min-width: 2rem;
    }
    .toggle-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .toggle {
      position: relative;
      display: inline-block;
      width: 44px;
      height: 24px;
      cursor: pointer;
    }
    .toggle input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .toggle-slider {
      position: absolute;
      inset: 0;
      background: var(--border);
      border-radius: 24px;
      transition: background 0.2s;
    }
    .toggle-slider::before {
      content: '';
      position: absolute;
      width: 18px;
      height: 18px;
      left: 3px;
      bottom: 3px;
      background: white;
      border-radius: 50%;
      transition: transform 0.2s;
    }
    .toggle input:checked + .toggle-slider {
      background: var(--primary);
    }
    .toggle input:checked + .toggle-slider::before {
      transform: translateX(20px);
    }
    .toggle-label {
      font-size: 0.875rem;
      font-weight: 500;
    }
    .action-bar {
      display: flex;
      gap: 0.75rem;
      margin-top: 0.5rem;
      margin-bottom: 2rem;
    }
    .error-banner {
      background: #fef2f2;
      color: #dc2626;
      padding: 0.75rem 1rem;
      border-radius: var(--radius);
      border: 1px solid #fecaca;
      margin-bottom: 1rem;
      font-size: 0.875rem;
    }
    .loading {
      text-align: center;
      padding: 3rem;
      color: var(--text-muted);
    }
    @media (max-width: 768px) {
      .form-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class LogConfigComponent implements OnInit {
  config: LogConfig | null = null;
  loading = true;
  saving = false;
  error = '';
  levels = ['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'];

  constructor(
    private readonly logConfigService: LogConfigService,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.loading = true;
    this.error = '';
    this.logConfigService.getConfig().subscribe({
      next: (res) => {
        this.config = { ...res.config };
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to load log configuration';
        this.loading = false;
      }
    });
  }

  save(): void {
    if (!this.config) return;
    this.saving = true;
    this.logConfigService.updateConfig(this.config).subscribe({
      next: (res) => {
        this.config = { ...res.config };
        this.toast.show('Log configuration updated successfully', 'success');
        this.saving = false;
      },
      error: (err) => {
        this.toast.show(err.error?.error || 'Failed to update log configuration', 'error');
        this.saving = false;
      }
    });
  }

  toMB(bytes: number): number {
    return Math.round((bytes / (1024 * 1024)) * 1000) / 1000;
  }

  fromMB(mb: number): number {
    return Math.round(mb * 1024 * 1024);
  }
}
