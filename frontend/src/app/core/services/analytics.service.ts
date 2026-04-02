import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import {
  TimePerTask,
  TeamWorkload,
  VelocityPoint,
  PersonalProductivity,
  HeatmapPoint,
  ProjectHealth,
} from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly baseUrl = `${environment.apiUrl}/analytics`;

  constructor(private readonly http: HttpClient) {}

  getTimePerTask(projectId?: string, startDate?: string, endDate?: string): Observable<{ data: TimePerTask[] }> {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    return this.http.get<{ data: TimePerTask[] }>(`${this.baseUrl}/time-per-task`, { params });
  }

  getTeamWorkload(projectId?: string, startDate?: string, endDate?: string): Observable<{ data: TeamWorkload[] }> {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    return this.http.get<{ data: TeamWorkload[] }>(`${this.baseUrl}/team-workload`, { params });
  }

  getVelocity(projectId?: string): Observable<{ data: VelocityPoint[] }> {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    return this.http.get<{ data: VelocityPoint[] }>(`${this.baseUrl}/velocity`, { params });
  }

  getPersonalProductivity(startDate?: string, endDate?: string): Observable<PersonalProductivity> {
    let params = new HttpParams();
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    return this.http.get<PersonalProductivity>(`${this.baseUrl}/personal-productivity`, { params });
  }

  getHeatmap(startDate?: string, endDate?: string, userId?: string): Observable<{ data: HeatmapPoint[] }> {
    let params = new HttpParams();
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    if (userId) params = params.set('userId', userId);
    return this.http.get<{ data: HeatmapPoint[] }>(`${this.baseUrl}/heatmap`, { params });
  }

  getResolutionTime(projectId?: string): Observable<{ data: any[]; avgResolutionDays: number }> {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    return this.http.get<{ data: any[]; avgResolutionDays: number }>(`${this.baseUrl}/resolution-time`, { params });
  }

  getProjectHealth(projectId: string): Observable<ProjectHealth> {
    return this.http.get<ProjectHealth>(`${this.baseUrl}/project-health`, {
      params: { projectId },
    });
  }
}
