export interface User {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  isActive: boolean;
  isApproved: boolean;
}

export interface UserWithStats extends User {
  _id: string;
  pendingEditRequests: number;
  hasActiveSession: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  pendingApprovals: number;
  pendingRequests: number;
  activeSessions: number;
}

export interface PaginatedUsers {
  users: UserWithStats[];
  pagination: Pagination;
}

export interface UserReport {
  user: User;
  period: string;
  report: {
    dailyTotals: DailyTotal[];
    overallTotalDuration: number;
    totalSessions: number;
    averageDailyDuration: number;
  };
  pendingEdits: EditRequest[];
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Session {
  _id: string;
  userId: string;
  punchIn: string;
  punchOut: string | null;
  duration: number | null;
  status: 'open' | 'closed';
  istDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SessionsResponse {
  sessions: Session[];
  pagination: Pagination;
}

export interface DailyTotal {
  date: string;
  totalDuration: number;
  sessionCount: number;
}

export interface DailyTotalsResponse {
  dailyTotals: DailyTotal[];
}

export interface EditRequest {
  _id: string;
  sessionId: Session | string;
  userId: User | string;
  requestedPunchIn: string | null;
  requestedPunchOut: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EditRequestsResponse {
  editRequests: EditRequest[];
  pagination: Pagination;
}

// ─── Activity Logging & Analytics ────────────────────────────────────

export interface Project {
  _id: string;
  name: string;
  key: string;
  description: string;
  owner: { _id: string; name: string } | string;
  members: { _id: string; name: string }[] | string[];
  loggingEnabled: boolean;
  loggingLevel: 'basic' | 'detailed';
  retentionDays: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SprintStatus = 'planning' | 'active' | 'completed' | 'cancelled';

export interface Sprint {
  _id: string;
  projectId: string;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  status: SprintStatus;
  createdBy: { _id: string; name: string } | string;
  ticketCount?: number;
  doneCount?: number;
  totalPoints?: number;
  donePoints?: number;
  daysRemaining?: number;
  velocity?: number;
  createdAt: string;
  updatedAt: string;
}

export type TicketStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done' | 'cancelled';
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';

export interface Ticket {
  _id: string;
  projectId: { _id: string; name: string; key: string } | string;
  sprintId: { _id: string; name: string; status: string } | string | null;
  ticketKey: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignee: { _id: string; name: string } | null;
  reporter: { _id: string; name: string } | string;
  fixVersion: string;
  storyPoints: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  _id: string;
  projectId: { _id: string; name: string; key: string } | string;
  ticketId: { _id: string; ticketKey: string; title: string } | string | null;
  sprintId: string | null;
  userId: { _id: string; name: string } | string;
  date: string;
  startTime: string;
  hours: number;
  task: string;
  notes: string;
  status: 'logged' | 'in-progress' | 'completed';
  entryType: 'text' | 'form' | 'grid';
  createdAt: string;
  updatedAt: string;
}

export interface SavedFilter {
  _id: string;
  userId: string;
  name: string;
  filters: {
    projectId?: string;
    sprintId?: string;
    fixVersion?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    assignee?: string;
    keyword?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BurndownPoint {
  date: string;
  ideal: number;
  actual: number;
}

export interface TimePerTask {
  task: string;
  totalHours: number;
  count: number;
}

export interface TeamWorkload {
  _id: string;
  userName: string;
  totalHours: number;
  logCount: number;
}

export interface VelocityPoint {
  sprintId: string;
  sprintName: string;
  startDate: string;
  endDate: string;
  completedPoints: number;
  completedCount: number;
}

export interface HeatmapPoint {
  date: string;
  hours: number;
  logCount: number;
}

export interface PersonalProductivity {
  dailyLogs: { date: string; hours: number; logCount: number }[];
  sessionsByDay: { date: string; duration: number; sessionCount: number }[];
  summary: {
    totalLogHours: number;
    totalSessionHours: number;
    avgDailyLogHours: number;
    ticketsByStatus: Record<string, number>;
  };
}

export interface ProjectHealth {
  ticketsByStatus: Record<string, { count: number; points: number }>;
  completionRate: number;
  activeSprint: { name: string; endDate: string } | null;
  recentActivityCount: number;
  totalHoursLogged: number;
}

// ─── Log Configuration ──────────────────────────────────────────────

export interface LogConfig {
  level: string;
  logDir: string;
  errorLogFile: string;
  combinedLogFile: string;
  errorMaxSize: number;
  errorMaxFiles: number;
  combinedMaxSize: number;
  combinedMaxFiles: number;
  fileLoggingEnabled: boolean;
}
