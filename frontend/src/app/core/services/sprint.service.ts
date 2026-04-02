import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Sprint, Ticket, BurndownPoint } from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class SprintService {
  private readonly baseUrl = `${environment.apiUrl}/sprints`;

  constructor(private readonly http: HttpClient) {}

  getSprints(projectId?: string, status?: string): Observable<{ sprints: Sprint[] }> {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    if (status) params = params.set('status', status);
    return this.http.get<{ sprints: Sprint[] }>(this.baseUrl, { params });
  }

  getSprint(id: string): Observable<{ sprint: Sprint; tickets: Ticket[] }> {
    return this.http.get<{ sprint: Sprint; tickets: Ticket[] }>(`${this.baseUrl}/${id}`);
  }

  createSprint(data: Partial<Sprint>): Observable<{ sprint: Sprint; message: string }> {
    return this.http.post<{ sprint: Sprint; message: string }>(this.baseUrl, data);
  }

  updateSprint(id: string, data: Partial<Sprint>): Observable<{ sprint: Sprint; message: string }> {
    return this.http.patch<{ sprint: Sprint; message: string }>(`${this.baseUrl}/${id}`, data);
  }

  deleteSprint(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }

  getBurndown(id: string): Observable<{
    totalPoints: number;
    burndown: BurndownPoint[];
    activityByDay: { _id: string; totalHours: number }[];
  }> {
    return this.http.get<any>(`${this.baseUrl}/${id}/burndown`);
  }
}
