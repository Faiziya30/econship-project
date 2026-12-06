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
    items: OrderItem[],
    installmentCount?: number,
    payLaterDays?: number
  ): Observable<RealtimeScoreResponse> {
    const request: RealtimeScoreRequest = {
      cart: {
        items: items.map(({ productId, qty, name, price }) => ({
          productId,
          qty,
          name,
          price
        }))
      },
      paymentOption,
      ...(installmentCount ? { installmentConfig: { count: installmentCount } } : {}),
      ...(payLaterDays ? { payLaterDays } : {})
    };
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

  cancelOrder(orderId: string): Observable<{ success: boolean; order: OrderRecord }> {
    return this.http.post<{ success: boolean; order: OrderRecord }>(
      `${this.baseUrl}/${orderId}/cancel`,
      {}
    );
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
