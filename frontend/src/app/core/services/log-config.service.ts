import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { LogConfig } from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class LogConfigService {
  private readonly baseUrl = `${environment.apiUrl}/log-config`;

  constructor(private readonly http: HttpClient) {}

  getConfig(): Observable<{ config: LogConfig }> {
    return this.http.get<{ config: LogConfig }>(this.baseUrl);
  }

  updateConfig(data: Partial<LogConfig>): Observable<{ config: LogConfig; message: string }> {
    return this.http.patch<{ config: LogConfig; message: string }>(this.baseUrl, data);
  }
}
