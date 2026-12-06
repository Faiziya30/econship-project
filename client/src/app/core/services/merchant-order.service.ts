import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OrderRecord } from '../models/api.models';

export interface MerchantOrderPage {
  orders: OrderRecord[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export interface MerchantOrderDetail {
  success: boolean;
  order: OrderRecord;
  creditPanel: {
    customer?: { name?: string; email?: string; creditLimit?: number; availableCredit?: number; paymentSuccessRate?: number; returnRate?: number };
    score: number;
    level: string;
    creditLimit: number;
    availableCredit: number;
    onTimePaymentRate: number;
    returnRate: number;
    scoreEvents: Array<{ eventType?: string; createdAt?: string; payload?: Record<string, unknown> }>;
    previousOrders: OrderRecord[];
    reasons: Array<{ code: string; message: string; severity: string }>;
    recommendation: string;
  };
}

@Injectable({ providedIn: 'root' })
export class MerchantOrderService {
  private readonly baseUrl = `${environment.apiUrl}/merchant/orders`;

  constructor(private readonly http: HttpClient) {}

  list(page = 1, status?: string, query?: string): Observable<MerchantOrderPage> {
    let params = new HttpParams().set('page', page).set('limit', 20);
    if (status) params = params.set('status', status);
    if (query?.trim()) params = params.set('q', query.trim());
    return this.http.get<MerchantOrderPage>(this.baseUrl, { params });
  }

  detail(orderId: string): Observable<MerchantOrderDetail> {
    return this.http.get<MerchantOrderDetail>(`${this.baseUrl}/${encodeURIComponent(orderId)}`);
  }

  transition(
    orderId: string,
    action: 'accept' | 'reject' | 'pack' | 'ship' | 'deliver',
    payload: { reason?: string; note?: string; trackingId?: string; carrier?: string } = {}
  ): Observable<{ success: boolean; order: OrderRecord }> {
    return this.http.post<{ success: boolean; order: OrderRecord }>(
      `${this.baseUrl}/${encodeURIComponent(orderId)}/${action}`,
      payload
    );
  }
}
