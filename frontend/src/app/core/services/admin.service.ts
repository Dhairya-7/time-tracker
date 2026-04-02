import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import {
  UserWithStats,
  AdminOverview,
  UserReport,
  PaginatedUsers,
} from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly baseUrl = `${environment.apiUrl}/admin`;

  constructor(private readonly http: HttpClient) {}

  getOverview(): Observable<AdminOverview> {
    return this.http.get<AdminOverview>(`${this.baseUrl}/overview`);
  }

  getUsers(page = 1, limit = 20, search = ''): Observable<PaginatedUsers> {
    const params: Record<string, string> = {
      page: String(page),
      limit: String(limit),
    };
    if (search) {
      params['search'] = search;
    }
    return this.http.get<PaginatedUsers>(`${this.baseUrl}/users`, { params });
  }

  getUserReport(
    userId: string,
    period: 'day' | 'week' | 'month' = 'week'
  ): Observable<UserReport> {
    return this.http.get<UserReport>(
      `${this.baseUrl}/users/${userId}/report`,
      { params: { period } }
    );
  }

  updateRole(
    userId: string,
    role: 'user' | 'admin'
  ): Observable<{ user: UserWithStats; message: string }> {
    return this.http.patch<{ user: UserWithStats; message: string }>(
      `${this.baseUrl}/users/${userId}/role`,
      { role }
    );
  }

  toggleStatus(
    userId: string,
    isActive: boolean
  ): Observable<{ user: UserWithStats; message: string }> {
    return this.http.patch<{ user: UserWithStats; message: string }>(
      `${this.baseUrl}/users/${userId}/status`,
      { isActive }
    );
  }

  deleteUser(userId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.baseUrl}/users/${userId}`
    );
  }

  createUser(data: {
    email: string;
    password: string;
    name: string;
    role?: 'user' | 'admin';
  }): Observable<{ user: UserWithStats; message: string }> {
    return this.http.post<{ user: UserWithStats; message: string }>(
      `${this.baseUrl}/users`,
      data
    );
  }

  approveUser(
    userId: string,
    approved: boolean
  ): Observable<{ user?: UserWithStats; message: string }> {
    return this.http.patch<{ user?: UserWithStats; message: string }>(
      `${this.baseUrl}/users/${userId}/approve`,
      { approved }
    );
  }

  updateUserName(
    userId: string,
    name: string
  ): Observable<{ user: UserWithStats; message: string }> {
    return this.http.patch<{ user: UserWithStats; message: string }>(
      `${this.baseUrl}/users/${userId}/name`,
      { name }
    );
  }
}
