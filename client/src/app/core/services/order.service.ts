import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  OrderItem,
  OrderRecord,
  PaymentOption,
  RealtimeScoreRequest,
  RealtimeScoreResponse
} from '../models/api.models';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly baseUrl = `${environment.apiUrl}/orders`;

  constructor(private readonly http: HttpClient) {}

  checkEligibility(
    paymentOption: PaymentOption,
    amount: number
  ): Observable<RealtimeScoreResponse> {
    const request: RealtimeScoreRequest = { cart: { amount }, paymentOption };
    return this.http.post<RealtimeScoreResponse>(
      `${environment.apiUrl}/score/realtime`,
      request
    );
  }

  createOrder(request: {
    items: OrderItem[];
    amount: number;
    paymentOption: PaymentOption;
    installmentConfig?: { count: number };
    payLaterDays?: number;
  }): Observable<{ success: boolean; order: OrderRecord }> {
    return this.http.post<{ success: boolean; order: OrderRecord }>(this.baseUrl, request);
  }

  requestReturn(orderId: string, reason: string): Observable<{ success: boolean; order: OrderRecord }> {
    return this.http.post<{ success: boolean; order: OrderRecord }>(
      `${this.baseUrl}/${orderId}/request-return`,
      { reason }
    );
  }

  pendingReturns(): Observable<{ success: boolean; orders: OrderRecord[] }> {
    return this.http.get<{ success: boolean; orders: OrderRecord[] }>(`${this.baseUrl}/returns/pending`);
  }

  resolveReturn(orderId: string, approved: boolean): Observable<{ success: boolean; order: OrderRecord }> {
    const action = approved ? 'approve-return' : 'reject-return';
    return this.http.post<{ success: boolean; order: OrderRecord }>(
      `${this.baseUrl}/${orderId}/${action}`,
      {}
    );
  }
}
