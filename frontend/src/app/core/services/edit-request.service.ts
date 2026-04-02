import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { EditRequest, EditRequestsResponse } from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class EditRequestService {
  private readonly baseUrl = `${environment.apiUrl}/edit-requests`;

  constructor(private readonly http: HttpClient) {}

  create(data: {
    sessionId: string;
    requestedPunchIn?: string;
    requestedPunchOut?: string;
    reason: string;
  }): Observable<{ editRequest: EditRequest }> {
    return this.http.post<{ editRequest: EditRequest }>(this.baseUrl, data);
  }

  getEditRequests(
    page: number = 1,
    limit: number = 10,
    status?: string
  ): Observable<EditRequestsResponse> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString());
    if (status) params = params.set('status', status);
    return this.http.get<EditRequestsResponse>(this.baseUrl, { params });
  }

  review(
    id: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ): Observable<{ editRequest: EditRequest }> {
    return this.http.patch<{ editRequest: EditRequest }>(
      `${this.baseUrl}/${id}/review`,
      { status, reviewNote }
    );
  }
}
