import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

@Injectable({ providedIn: 'root' })
export class ExportService {
  private readonly baseUrl = `${environment.apiUrl}/exports`;

  constructor(private readonly http: HttpClient) {}

  exportActivityLogs(format: 'csv' | 'json', projectId?: string, startDate?: string, endDate?: string): Observable<any> {
    let params = new HttpParams().set('format', format);
    if (projectId) params = params.set('projectId', projectId);
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);

    if (format === 'csv') {
      return this.http.get(`${this.baseUrl}/activity-logs`, { params, responseType: 'text' as any });
    }
    return this.http.get(`${this.baseUrl}/activity-logs`, { params });
  }

  exportTickets(format: 'csv' | 'json', projectId?: string, sprintId?: string): Observable<any> {
    let params = new HttpParams().set('format', format);
    if (projectId) params = params.set('projectId', projectId);
    if (sprintId) params = params.set('sprintId', sprintId);

    if (format === 'csv') {
      return this.http.get(`${this.baseUrl}/tickets`, { params, responseType: 'text' as any });
    }
    return this.http.get(`${this.baseUrl}/tickets`, { params });
  }

  exportSprintReport(sprintId: string, format: 'csv' | 'json'): Observable<any> {
    const params = new HttpParams().set('format', format);
    if (format === 'csv') {
      return this.http.get(`${this.baseUrl}/sprint-report/${sprintId}`, { params, responseType: 'text' as any });
    }
    return this.http.get(`${this.baseUrl}/sprint-report/${sprintId}`, { params });
  }

  /**
   * Download helper — triggers browser file download
   */
  downloadCsv(content: string, filename: string): void {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  downloadJson(data: any, filename: string): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
}
