import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { Project } from '../models/interfaces';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly baseUrl = `${environment.apiUrl}/projects`;

  constructor(private readonly http: HttpClient) {}

  getProjects(): Observable<{ projects: Project[] }> {
    return this.http.get<{ projects: Project[] }>(this.baseUrl);
  }

  getProject(id: string): Observable<{ project: Project }> {
    return this.http.get<{ project: Project }>(`${this.baseUrl}/${id}`);
  }

  createProject(data: Partial<Project>): Observable<{ project: Project; message: string }> {
    return this.http.post<{ project: Project; message: string }>(this.baseUrl, data);
  }

  updateProject(id: string, data: Partial<Project>): Observable<{ project: Project; message: string }> {
    return this.http.patch<{ project: Project; message: string }>(`${this.baseUrl}/${id}`, data);
  }

  deleteProject(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }

  getUsers(): Observable<{ users: { _id: string; name: string; email: string }[] }> {
    return this.http.get<{ users: { _id: string; name: string; email: string }[] }>(`${this.baseUrl}/users`);
  }
}
