import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  OrderItem,
  OrderRecord,
  CheckoutResponse,
  DeliveryAddress,
  PaymentOption,
  RealtimeScoreRequest,
  RealtimeScoreResponse
} from '../models/api.models';
import { Observable, Subject } from 'rxjs';
import { Socket, io } from 'socket.io-client';

@Injectable({ providedIn: 'root' })
export class OrderService {
  readonly statusUpdates = new Subject<{ orderId: string; status: string }>();
  private trackingSocket: Socket | null = null;
  private readonly baseUrl = `${environment.apiUrl}/orders`;

  constructor(private readonly http: HttpClient) {}

  checkEligibility(
    paymentOption: PaymentOption,
    items: OrderItem[],
    installmentCount?: number,
    payLaterDays?: number,
    couponCode?: string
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
      ...(payLaterDays ? { payLaterDays } : {}),
      ...(couponCode ? { couponCode } : {})
    };
    return this.http.post<RealtimeScoreResponse>(
      `${environment.apiUrl}/checkout/preview`,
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

  addresses(): Observable<{ success: boolean; addresses: DeliveryAddress[] }> {
    return this.http.get<{ success: boolean; addresses: DeliveryAddress[] }>(`${environment.apiUrl}/addresses`);
  }

  saveAddress(address: DeliveryAddress): Observable<{ success: boolean; address: DeliveryAddress }> {
    return this.http.post<{ success: boolean; address: DeliveryAddress }>(`${environment.apiUrl}/addresses`, address);
  }

  createCheckout(request: {
    items: OrderItem[];
    paymentOption: PaymentOption;
    installmentConfig?: { count: number };
    payLaterDays?: number;
    addressId: string;
    couponCode?: string;
    paymentMethod: 'card' | 'upi' | 'netbanking';
  }, idempotencyKey: string): Observable<CheckoutResponse> {
    return this.http.post<CheckoutResponse>(`${environment.apiUrl}/checkout`, request, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey })
    });
  }

  confirmPayment(intentId: string, cardNumber: string): Observable<{ success: boolean; paymentIntent: CheckoutResponse['paymentIntent']; orders?: OrderRecord[] }> {
    return this.http.post<{ success: boolean; paymentIntent: CheckoutResponse['paymentIntent']; orders?: OrderRecord[] }>(
      `${environment.apiUrl}/payments/${encodeURIComponent(intentId)}/confirm`,
      { cardNumber }
    );
  }

  checkoutGroup(groupId: string): Observable<{ success: boolean; orders: OrderRecord[] }> {
    return this.http.get<{ success: boolean; orders: OrderRecord[] }>(
      `${this.baseUrl}/checkout/${encodeURIComponent(groupId)}`
    );
  }

  cancelOrder(orderId: string, reason = ''): Observable<{ success: boolean; order: OrderRecord }> {
    return this.http.post<{ success: boolean; order: OrderRecord }>(
      `${this.baseUrl}/${orderId}/cancel`,
      { reason }
    );
  }

  tracking(orderId: string): Observable<{ success: boolean; tracking: OrderRecord }> {
    return this.http.get<{ success: boolean; tracking: OrderRecord }>(`${this.baseUrl}/${orderId}/tracking`);
  }

  invoice(orderId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${orderId}/invoice`, { responseType: 'blob' });
  }

  connectTracking(token: string): void {
    this.trackingSocket?.disconnect();
    this.trackingSocket = io(environment.socketUrl, { auth: { token }, transports: ['websocket', 'polling'] });
    this.trackingSocket.on('order:updated', (update: { orderId: string; status: string }) => this.statusUpdates.next(update));
  }

  disconnectTracking(): void { this.trackingSocket?.disconnect(); this.trackingSocket = null; }

  requestReturn(orderId: string, reason: string, photos: string[] = []): Observable<{ success: boolean; order: OrderRecord }> {
    return this.http.post<{ success: boolean; order: OrderRecord }>(
      `${this.baseUrl}/${orderId}/request-return`,
      { reason, photos }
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
