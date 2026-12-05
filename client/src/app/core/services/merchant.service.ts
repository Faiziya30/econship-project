import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  MerchantActionResponse,
  MerchantCustomer,
  MerchantCustomerDetailResponse,
  MerchantDashboardResponse
} from '../models/api.models';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MerchantService {
  private readonly baseUrl = `${environment.apiUrl}/merchants`;

  constructor(private readonly http: HttpClient) {}

  dashboard(merchantId: string): Observable<MerchantDashboardResponse> {
    return this.http.get<MerchantDashboardResponse>(`${this.baseUrl}/${merchantId}/dashboard`);
  }

  customers(merchantId: string, skip = 0, limit = 20): Observable<{ customers: MerchantCustomer[] }> {
    return this.http.get<{ customers: MerchantCustomer[] }>(
      `${this.baseUrl}/${merchantId}/customers`,
      { params: { skip, limit } }
    );
  }

  customerDetail(
    merchantId: string,
    customerId: string
  ): Observable<MerchantCustomerDetailResponse> {
    return this.http.get<MerchantCustomerDetailResponse>(
      `${this.baseUrl}/${merchantId}/customers/${customerId}/detail`
    );
  }

  suspicious(merchantId: string): Observable<{ success: boolean; activities: unknown[] }> {
    return this.http.get<{ success: boolean; activities: unknown[] }>(
      `${this.baseUrl}/${merchantId}/suspicious`
    );
  }

  customerAction(
    merchantId: string,
    customerId: string,
    action: 'approve' | 'require_deposit' | 'hold',
    reason: string
  ): Observable<MerchantActionResponse> {
    return this.http.post<MerchantActionResponse>(
      `${this.baseUrl}/${merchantId}/customers/${customerId}/action`,
      { action, reason }
    );
  }

  notifyCustomer(
    merchantId: string,
    customerId: string,
    message: string
  ): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(
      `${this.baseUrl}/${merchantId}/customers/${customerId}/notify`,
      { message }
    );
  }

  updateThreshold(threshold: number): Observable<{ success: boolean; merchant: { id: string; payLaterThreshold: number } }> {
    return this.http.post<{ success: boolean; merchant: { id: string; payLaterThreshold: number } }>(
      `${environment.apiUrl}/merchant/threshold`,
      { threshold }
    );
  }

  updateOrderStatus(
    orderId: string,
    status: 'returned' | 'chargeback' | 'failed' | 'paid',
    reason: string
  ): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(
      `${environment.apiUrl}/order-status/${orderId}/status`,
      { status, reason }
    );
  }
}
