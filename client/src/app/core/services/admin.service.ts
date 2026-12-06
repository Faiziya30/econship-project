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

export interface AdminMerchant {
  _id: string;
  storeName?: string;
  email?: string;
  slug?: string;
  city?: string;
  status: 'pending' | 'approved' | 'suspended';
  productCount?: number;
  reviewNote?: string;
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

  merchants(status?: string): Observable<{ merchants: AdminMerchant[] }> {
    return this.http.get<{ merchants: AdminMerchant[] }>(`${environment.apiUrl}/admin/merchants`, {
      params: status ? { status } : {}
    });
  }

  reviewMerchant(
    merchantId: string,
    action: 'approve' | 'suspend' | 'reject',
    note: string
  ): Observable<{ success: boolean }> {
    return this.http.patch<{ success: boolean }>(
      `${environment.apiUrl}/admin/merchants/${encodeURIComponent(merchantId)}/review`,
      { action, note }
    );
  }
}
