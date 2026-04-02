import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminService } from '../../../core/services/admin.service';
import { AdminOverview, UserWithStats, Pagination } from '../../../core/models/interfaces';
import { DurationPipe } from '../../../shared/pipes/duration.pipe';
import { ToastService } from '../../../shared/services/toast.service';
import { ConfirmService } from '../../../shared/services/confirm.service';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, DurationPipe],
  template: `
    <div class="admin-page">
      <h1>Admin Panel</h1>

      <!-- Overview Cards -->
      <div class="overview-grid" *ngIf="overview">
        <div class="card stat-card">
          <div class="stat-value">{{ overview.totalUsers }}</div>
          <div class="stat-label">Total Users</div>
        </div>
        <div class="card stat-card">
          <div class="stat-value">{{ overview.activeUsers }}</div>
          <div class="stat-label">Active Users</div>
        </div>
        <div class="card stat-card">
          <div class="stat-value">{{ overview.inactiveUsers }}</div>
          <div class="stat-label">Inactive Users</div>
        </div>
        <div class="card stat-card highlight" *ngIf="overview.pendingApprovals > 0">
          <div class="stat-value">{{ overview.pendingApprovals }}</div>
          <div class="stat-label">Pending Approvals</div>
        </div>
        <div class="card stat-card">
          <div class="stat-value">{{ overview.pendingRequests }}</div>
          <div class="stat-label">Pending Edit Requests</div>
        </div>
        <div class="card stat-card">
          <div class="stat-value">{{ overview.activeSessions }}</div>
          <div class="stat-label">Active Sessions Now</div>
        </div>
      </div>

      <!-- Create User -->
      <div class="card">
        <div class="section-header" (click)="showCreateForm = !showCreateForm">
          <h3>➕ Create New User</h3>
          <span class="toggle-icon">{{ showCreateForm ? '▲' : '▼' }}</span>
        </div>
        <div class="create-form" *ngIf="showCreateForm">
          <div class="form-row">
            <div class="form-group">
              <label for="newName">Name</label>
              <input id="newName" type="text" [(ngModel)]="newUser.name" placeholder="Full name" />
            </div>
            <div class="form-group">
              <label for="newEmail">Email</label>
              <input id="newEmail" type="email" [(ngModel)]="newUser.email" placeholder="user@example.com" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="newPassword">Password</label>
              <input id="newPassword" type="password" [(ngModel)]="newUser.password" placeholder="Min 8 characters" />
            </div>
            <div class="form-group">
              <label for="newRole">Role</label>
              <select id="newRole" [(ngModel)]="newUser.role">
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          <button
            class="btn btn-primary"
            [disabled]="creatingUser"
            (click)="createUser()"
          >
            {{ creatingUser ? 'Creating...' : 'Create User' }}
          </button>
        </div>
      </div>

      <!-- User Management Table -->
      <div class="card">
        <div class="table-header">
          <h3>User Management</h3>
          <div class="search-box">
            <input
              type="text"
              placeholder="Search by name..."
              [(ngModel)]="searchTerm"
              (keyup.enter)="onSearch()"
            />
            <button class="btn btn-primary btn-sm" (click)="onSearch()">Search</button>
            <button class="btn btn-outline btn-sm" *ngIf="searchTerm" (click)="clearSearch()">Clear</button>
          </div>
        </div>
        <div *ngIf="loading" class="loading">Loading...</div>

        <table *ngIf="!loading && users.length > 0">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Approval</th>
              <th>Status</th>
              <th>Pending Edits</th>
              <th>Active Session</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let u of users" [class.pending-row]="!u.isApproved">
              <td>
                <span *ngIf="editingUserId !== u._id" class="editable-name" (click)="startEditUserName(u)">
                  {{ u.name }} <span class="edit-hint">✏️</span>
                </span>
                <span *ngIf="editingUserId === u._id" class="edit-name-inline">
                  <input
                    type="text"
                    [(ngModel)]="editUserNameValue"
                    (keyup.enter)="saveUserName(u)"
                    (keyup.escape)="cancelEditUserName()"
                    maxlength="100"
                    class="inline-name-input"
                  />
                  <button class="btn btn-primary btn-xs" [disabled]="savingUserName" (click)="saveUserName(u)">✓</button>
                  <button class="btn btn-outline btn-xs" (click)="cancelEditUserName()">✕</button>
                </span>
              </td>
              <td>{{ u.email || '—' }}</td>
              <td>
                <span class="badge" [ngClass]="u.role === 'admin' ? 'badge-admin' : 'badge-user'">
                  {{ u.role }}
                </span>
              </td>
              <td>
                <span class="badge" [ngClass]="u.isApproved ? 'badge-approved' : 'badge-pending'">
                  {{ u.isApproved ? 'Approved' : 'Pending' }}
                </span>
              </td>
              <td>
                <span class="badge" [ngClass]="u.isActive ? 'badge-approved' : 'badge-rejected'">
                  {{ u.isActive ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td>
                <span *ngIf="u.pendingEditRequests > 0" class="badge badge-pending">
                  {{ u.pendingEditRequests }}
                </span>
                <span *ngIf="u.pendingEditRequests === 0">0</span>
              </td>
              <td>
                <span class="indicator" [class.active]="u.hasActiveSession">●</span>
                {{ u.hasActiveSession ? 'Yes' : 'No' }}
              </td>
              <td>
                <div class="action-btns">
                  <!-- Approve/Reject for pending users -->
                  <ng-container *ngIf="!u.isApproved">
                    <button
                      class="btn btn-success btn-sm"
                      (click)="approveUser(u, true)"
                      title="Approve user"
                    >
                      ✓ Approve
                    </button>
                    <button
                      class="btn btn-danger btn-sm"
                      (click)="approveUser(u, false)"
                      title="Reject user"
                    >
                      ✕ Reject
                    </button>
                  </ng-container>

                  <!-- Normal actions for approved users -->
                  <ng-container *ngIf="u.isApproved">
                    <button
                      class="btn btn-outline btn-sm"
                      (click)="viewReport(u)"
                      title="View report"
                    >
                      📊 Report
                    </button>
                    <button
                      class="btn btn-sm"
                      [ngClass]="u.role === 'admin' ? 'btn-outline' : 'btn-primary'"
                      (click)="toggleRole(u)"
                      title="Toggle role"
                    >
                      {{ u.role === 'admin' ? 'Demote' : 'Promote' }}
                    </button>
                    <button
                      class="btn btn-sm"
                      [ngClass]="u.isActive ? 'btn-warning' : 'btn-success'"
                      (click)="toggleStatus(u)"
                      title="Toggle active status"
                    >
                      {{ u.isActive ? 'Deactivate' : 'Activate' }}
                    </button>
                    <button
                      class="btn btn-danger btn-sm"
                      (click)="deleteUser(u)"
                      title="Delete user"
                    >
                      Delete
                    </button>
                  </ng-container>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <div *ngIf="!loading && users.length === 0" class="no-data">
          No users found{{ searchTerm ? ' matching "' + searchTerm + '"' : '' }}.
        </div>

        <!-- Pagination -->
        <div class="pagination" *ngIf="pagination && pagination.totalPages > 1">
          <button
            class="btn btn-outline btn-sm"
            [disabled]="pagination.page <= 1"
            (click)="goToPage(1)"
          >
            « First
          </button>
          <button
            class="btn btn-outline btn-sm"
            [disabled]="pagination.page <= 1"
            (click)="goToPage(pagination.page - 1)"
          >
            ‹ Prev
          </button>

          <span class="page-info">
            Page {{ pagination.page }} of {{ pagination.totalPages }}
            ({{ pagination.total }} users)
          </span>

          <button
            class="btn btn-outline btn-sm"
            [disabled]="pagination.page >= pagination.totalPages"
            (click)="goToPage(pagination.page + 1)"
          >
            Next ›
          </button>
          <button
            class="btn btn-outline btn-sm"
            [disabled]="pagination.page >= pagination.totalPages"
            (click)="goToPage(pagination.totalPages)"
          >
            Last »
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .admin-page { max-width: 1200px; margin: 0 auto; }
    h1 { margin-bottom: 1.5rem; }
    h3 { margin-bottom: 1rem; }
    .overview-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .stat-card {
      text-align: center;
      padding: 1.25rem;
    }
    .stat-value {
      font-size: 2rem;
      font-weight: 700;
      color: var(--primary);
    }
    .stat-label {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      margin-top: 0.25rem;
    }
    .loading {
      color: var(--text-muted);
      padding: 1rem 0;
      font-size: 0.875rem;
    }
    .success-msg {
      color: var(--success);
      font-size: 0.875rem;
      margin-bottom: 0.75rem;
    }
    .error-msg {
      color: var(--danger);
      font-size: 0.875rem;
      margin-bottom: 0.75rem;
    }
    .badge-admin {
      background: #ede9fe;
      color: #7c3aed;
    }
    .badge-user {
      background: #e0f2fe;
      color: #0369a1;
    }
    .indicator {
      color: var(--text-muted);
      font-size: 0.75rem;
    }
    .indicator.active {
      color: var(--success);
    }
    .action-btns {
      display: flex;
      gap: 0.375rem;
      flex-wrap: wrap;
    }
    .btn-sm {
      padding: 0.25rem 0.625rem;
      font-size: 0.7rem;
    }
    .btn-warning {
      background: var(--warning);
      color: white;
    }
    .btn-success {
      background: var(--success, #16a34a);
      color: white;
    }
    .table-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .table-header h3 { margin: 0; }
    .search-box {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }
    .search-box input {
      padding: 0.375rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: 6px;
      font-size: 0.8rem;
      width: 200px;
    }
    .no-data {
      text-align: center;
      color: var(--text-muted);
      padding: 2rem 0;
    }
    .pagination {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 0.5rem;
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px solid var(--border);
    }
    .page-info {
      font-size: 0.8rem;
      color: var(--text-muted);
      padding: 0 0.5rem;
    }
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
      user-select: none;
    }
    .section-header h3 { margin: 0; }
    .toggle-icon {
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    .create-form {
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px solid var(--border);
    }
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
      margin-bottom: 0.75rem;
    }
    .form-group label {
      display: block;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      margin-bottom: 0.375rem;
    }
    .form-group input,
    .form-group select {
      width: 100%;
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: 6px;
      font-size: 0.875rem;
    }
    .pending-row {
      background: #fffbeb;
    }
    .highlight {
      border: 2px solid #fbbf24;
    }
    .highlight .stat-value {
      color: #d97706;
    }
    .editable-name {
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }
    .edit-hint {
      font-size: 0.65rem;
      opacity: 0;
      transition: opacity 0.2s;
    }
    .editable-name:hover .edit-hint {
      opacity: 0.7;
    }
    .edit-name-inline {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }
    .inline-name-input {
      padding: 0.2rem 0.5rem;
      border: 1px solid var(--border);
      border-radius: 4px;
      font-size: 0.8rem;
      width: 140px;
    }
    .btn-xs {
      padding: 0.15rem 0.4rem;
      font-size: 0.65rem;
      line-height: 1;
    }
  `],
})
export class AdminUsersComponent implements OnInit {
  users: UserWithStats[] = [];
  overview: AdminOverview | null = null;
  pagination: Pagination | null = null;
  loading = false;
  searchTerm = '';
  private currentPage = 1;
  private readonly pageSize = 20;

  showCreateForm = false;
  creatingUser = false;
  newUser = { name: '', email: '', password: '', role: 'user' as 'user' | 'admin' };

  editingUserId: string | null = null;
  editUserNameValue = '';
  savingUserName = false;

  constructor(
    private readonly adminService: AdminService,
    private readonly router: Router,
    private readonly toast: ToastService,
    private readonly confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.loading = true;
    this.adminService.getOverview().subscribe({
      next: (data: AdminOverview) => (this.overview = data),
    });
    this.adminService.getUsers(this.currentPage, this.pageSize, this.searchTerm).subscribe({
      next: (res) => {
        this.users = res.users;
        this.pagination = res.pagination;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadData();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.currentPage = 1;
    this.loadData();
  }

  goToPage(page: number): void {
    this.currentPage = page;
    this.loadData();
  }

  createUser(): void {
    if (!this.newUser.name || !this.newUser.email || !this.newUser.password) {
      this.toast.warning('All fields are required');
      return;
    }
    if (this.newUser.password.length < 8) {
      this.toast.warning('Password must be at least 8 characters');
      return;
    }
    this.creatingUser = true;
    this.adminService.createUser(this.newUser).subscribe({
      next: (res: { message: string }) => {
        this.toast.success(res.message);
        this.newUser = { name: '', email: '', password: '', role: 'user' };
        this.creatingUser = false;
        this.showCreateForm = false;
        this.loadData();
      },
      error: (err: any) => {
        this.toast.error(err.error?.error || 'Failed to create user');
        this.creatingUser = false;
      },
    });
  }

  async approveUser(user: UserWithStats, approved: boolean): Promise<void> {
    const action = approved ? 'approve' : 'reject';
    const ok = await this.confirm.confirm({
      title: `${approved ? 'Approve' : 'Reject'} User`,
      message: approved
        ? `Approve ${user.name} (${user.email || 'email pending'})? They will be able to log in.`
        : `Reject ${user.name}? This will permanently delete the pending account.`,
      confirmText: approved ? 'Approve' : 'Reject',
      type: approved ? 'info' : 'danger',
    });
    if (!ok) return;
    this.adminService.approveUser(user._id, approved).subscribe({
      next: (res: { message: string }) => {
        this.toast.success(res.message);
        this.loadData();
      },
      error: (err: any) => this.toast.error(err.error?.error || `Failed to ${action} user`),
    });
  }

  viewReport(user: UserWithStats): void {
    this.router.navigate(['/admin/report', user._id]);
  }

  startEditUserName(user: UserWithStats): void {
    this.editingUserId = user._id;
    this.editUserNameValue = user.name;
  }

  cancelEditUserName(): void {
    this.editingUserId = null;
    this.editUserNameValue = '';
  }

  saveUserName(user: UserWithStats): void {
    const trimmed = this.editUserNameValue.trim();
    if (!trimmed) {
      this.toast.warning('Name cannot be empty');
      return;
    }
    if (trimmed === user.name) {
      this.cancelEditUserName();
      return;
    }
    this.savingUserName = true;
    this.adminService.updateUserName(user._id, trimmed).subscribe({
      next: (res: { message: string }) => {
        this.toast.success(res.message);
        this.savingUserName = false;
        this.cancelEditUserName();
        this.loadData();
      },
      error: (err: any) => {
        this.toast.error(err.error?.error || 'Failed to update name');
        this.savingUserName = false;
      },
    });
  }

  async toggleRole(user: UserWithStats): Promise<void> {
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    if (newRole === 'user') {
      const ok = await this.confirm.confirm({
        title: 'Demote User',
        message: `Are you sure you want to demote ${user.name} from admin?`,
        confirmText: 'Demote',
        type: 'warning',
      });
      if (!ok) return;
    }
    this.adminService.updateRole(user._id, newRole).subscribe({
      next: (res: { message: string }) => {
        this.toast.success(res.message);
        this.loadData();
      },
      error: (err: any) => this.toast.error(err.error?.error || 'Failed to update role'),
    });
  }

  async toggleStatus(user: UserWithStats): Promise<void> {
    const newStatus = !user.isActive;
    const action = newStatus ? 'Activate' : 'Deactivate';
    const ok = await this.confirm.confirm({
      title: `${action} User`,
      message: `Are you sure you want to ${action.toLowerCase()} ${user.name}?`,
      confirmText: action,
      type: newStatus ? 'info' : 'warning',
    });
    if (!ok) return;
    this.adminService.toggleStatus(user._id, newStatus).subscribe({
      next: (res: { message: string }) => {
        this.toast.success(res.message);
        this.loadData();
      },
      error: (err: any) => this.toast.error(err.error?.error || 'Failed to update status'),
    });
  }

  async deleteUser(user: UserWithStats): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Delete User',
      message: `DELETE ${user.name} (${user.email})? This will remove all their sessions and data. This cannot be undone.`,
      confirmText: 'Delete',
      type: 'danger',
    });
    if (!ok) return;
    this.adminService.deleteUser(user._id).subscribe({
      next: (res: { message: string }) => {
        this.toast.success(res.message);
        this.loadData();
      },
      error: (err: any) => this.toast.error(err.error?.error || 'Failed to delete user'),
    });
  }
}
