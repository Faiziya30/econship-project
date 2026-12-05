import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  AdminUsersResponse,
  InstallmentPlan,
  OrderRecord,
  ScoreRecord
} from '../models/api.models';
import { Observable } from 'rxjs';

export interface AdminUserDetail {
  id: string;
  name?: string;
  email: string;
}

export interface AdminUserDetailResponse {
  success: boolean;
  user: AdminUserDetail;
  orders: OrderRecord[];
  scores: ScoreRecord[];
  plans: InstallmentPlan[];
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly baseUrl = `${environment.apiUrl}/admin/users`;

  constructor(private readonly http: HttpClient) {}

  users(): Observable<AdminUsersResponse> {
    return this.http.get<AdminUsersResponse>(this.baseUrl);
  }

  userDetail(userId: string): Observable<AdminUserDetailResponse> {
    return this.http.get<AdminUserDetailResponse>(`${this.baseUrl}/${userId}`);
  }
}
