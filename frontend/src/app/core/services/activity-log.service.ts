import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { ActivityLog, Pagination } from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class ActivityLogService {
  private readonly baseUrl = `${environment.apiUrl}/activity-logs`;

  constructor(private readonly http: HttpClient) {}

  getLogs(filters: {
    projectId?: string;
    sprintId?: string;
    startDate?: string;
    endDate?: string;
    userId?: string;
    keyword?: string;
    page?: number;
    limit?: number;
  } = {}): Observable<{ logs: ActivityLog[]; pagination: Pagination }> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<{ logs: ActivityLog[]; pagination: Pagination }>(this.baseUrl, { params });
  }

  createLog(data: Partial<ActivityLog>): Observable<{ log: ActivityLog; message: string }> {
    return this.http.post<{ log: ActivityLog; message: string }>(this.baseUrl, data);
  }

  createBulk(entries: Partial<ActivityLog>[]): Observable<{ logs: ActivityLog[]; message: string }> {
    return this.http.post<{ logs: ActivityLog[]; message: string }>(`${this.baseUrl}/bulk`, { entries });
  }

  updateLog(id: string, data: Partial<ActivityLog>): Observable<{ log: ActivityLog; message: string }> {
    return this.http.patch<{ log: ActivityLog; message: string }>(`${this.baseUrl}/${id}`, data);
  }

  deleteLog(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }
}
