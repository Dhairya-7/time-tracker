import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import {
  Session,
  SessionsResponse,
  DailyTotalsResponse,
} from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly baseUrl = `${environment.apiUrl}/sessions`;

  constructor(private readonly http: HttpClient) {}

  punchIn(): Observable<{ session: Session }> {
    return this.http.post<{ session: Session }>(`${this.baseUrl}/punch-in`, {});
  }

  punchOut(): Observable<{ session: Session }> {
    return this.http.post<{ session: Session }>(
      `${this.baseUrl}/punch-out`,
      {}
    );
  }

  getActiveSession(): Observable<{ session: Session | null }> {
    return this.http.get<{ session: Session | null }>(
      `${this.baseUrl}/active`
    );
  }

  getSessions(
    page: number = 1,
    limit: number = 10,
    date?: string
  ): Observable<SessionsResponse> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString());
    if (date) {
      params = params.set('date', date);
    }
    return this.http.get<SessionsResponse>(this.baseUrl, { params });
  }

  getDailyTotals(
    startDate?: string,
    endDate?: string
  ): Observable<DailyTotalsResponse> {
    let params = new HttpParams();
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    return this.http.get<DailyTotalsResponse>(`${this.baseUrl}/daily-totals`, {
      params,
    });
  }
}
