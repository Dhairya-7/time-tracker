import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then(
        (m) => m.LoginComponent
      ),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/auth/register/register.component').then(
        (m) => m.RegisterComponent
      ),
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent
      ),
  },
  {
    path: 'sessions',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/sessions/sessions.component').then(
        (m) => m.SessionsComponent
      ),
  },
  {
    path: 'edit-requests',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/edit-requests/edit-requests.component').then(
        (m) => m.EditRequestsComponent
      ),
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    loadComponent: () =>
      import('./features/admin/admin-users/admin-users.component').then(
        (m) => m.AdminUsersComponent
      ),
  },
  {
    path: 'admin/report/:id',
    canActivate: [authGuard, adminGuard],
    loadComponent: () =>
      import('./features/admin/admin-report/admin-report.component').then(
        (m) => m.AdminReportComponent
      ),
  },
  {
    path: 'projects',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/projects/projects.component').then(
        (m) => m.ProjectsComponent
      ),
  },
  {
    path: 'activity-logs',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/activity-logs/activity-logs.component').then(
        (m) => m.ActivityLogsComponent
      ),
  },
  {
    path: 'sprints',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/sprints/sprints.component').then(
        (m) => m.SprintsComponent
      ),
  },
  {
    path: 'tickets',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/tickets/tickets.component').then(
        (m) => m.TicketsComponent
      ),
  },
  {
    path: 'analytics',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/analytics/analytics.component').then(
        (m) => m.AnalyticsComponent
      ),
  },
  {
    path: 'exports',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/exports/exports.component').then(
        (m) => m.ExportsComponent
      ),
  },
  {
    path: 'log-config',
    canActivate: [authGuard, adminGuard],
    loadComponent: () =>
      import('./features/log-config/log-config.component').then(
        (m) => m.LogConfigComponent
      ),
  },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: '**', redirectTo: 'dashboard' },
];
