import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { SavedFilter } from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class SavedFilterService {
  private readonly baseUrl = `${environment.apiUrl}/saved-filters`;

  constructor(private readonly http: HttpClient) {}

  getFilters(): Observable<{ filters: SavedFilter[] }> {
    return this.http.get<{ filters: SavedFilter[] }>(this.baseUrl);
  }

  createFilter(name: string, filters: SavedFilter['filters']): Observable<{ filter: SavedFilter; message: string }> {
    return this.http.post<{ filter: SavedFilter; message: string }>(this.baseUrl, { name, filters });
  }

  deleteFilter(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }
}
