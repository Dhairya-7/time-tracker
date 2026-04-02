import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Ticket, Pagination } from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class TicketService {
  private readonly baseUrl = `${environment.apiUrl}/tickets`;

  constructor(private readonly http: HttpClient) {}

  getTickets(filters: {
    projectId?: string;
    sprintId?: string;
    status?: string;
    assignee?: string;
    keyword?: string;
    fixVersion?: string;
    page?: number;
    limit?: number;
  } = {}): Observable<{ tickets: Ticket[]; pagination: Pagination }> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<{ tickets: Ticket[]; pagination: Pagination }>(this.baseUrl, { params });
  }

  getTicket(id: string): Observable<{ ticket: Ticket }> {
    return this.http.get<{ ticket: Ticket }>(`${this.baseUrl}/${id}`);
  }

  createTicket(data: Partial<Ticket>): Observable<{ ticket: Ticket; message: string }> {
    return this.http.post<{ ticket: Ticket; message: string }>(this.baseUrl, data);
  }

  updateTicket(id: string, data: Partial<Ticket>): Observable<{ ticket: Ticket; message: string }> {
    return this.http.patch<{ ticket: Ticket; message: string }>(`${this.baseUrl}/${id}`, data);
  }

  deleteTicket(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }

  bulkMove(ticketIds: string[], sprintId: string | null): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`${this.baseUrl}/bulk-move`, { ticketIds, sprintId });
  }
}
