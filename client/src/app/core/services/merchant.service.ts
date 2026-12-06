import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  MerchantActionResponse,
  MerchantCustomer,
  MerchantCustomerDetailResponse,
  MerchantDashboardResponse,
  MerchantCreditPolicy,
  PolicySimulationRates
} from '../models/api.models';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MerchantService {
  private readonly baseUrl = `${environment.apiUrl}/merchants`;

  constructor(private readonly http: HttpClient) {}

  creditPolicy(): Observable<{ success: boolean; policy: MerchantCreditPolicy }> {
    return this.http.get<{ success: boolean; policy: MerchantCreditPolicy }>(`${environment.apiUrl}/merchant/policy`);
  }

  updateCreditPolicy(policy: Partial<MerchantCreditPolicy>): Observable<{ success: boolean; policy: MerchantCreditPolicy }> {
    return this.http.put<{ success: boolean; policy: MerchantCreditPolicy }>(`${environment.apiUrl}/merchant/policy`, policy);
  }

  simulateCreditPolicy(policy: Partial<MerchantCreditPolicy>): Observable<{ success: boolean; before: PolicySimulationRates; after: PolicySimulationRates }> {
    return this.http.post<{ success: boolean; before: PolicySimulationRates; after: PolicySimulationRates }>(`${environment.apiUrl}/merchant/policy/simulate`, policy);
  }

  dashboard(merchantId: string): Observable<MerchantDashboardResponse> {
    return this.http.get<MerchantDashboardResponse>(`${this.baseUrl}/${merchantId}/dashboard`);
  }

  customers(merchantId: string, skip = 0, limit = 20): Observable<{ customers: MerchantCustomer[] }> {
    return this.http.get<{ customers: MerchantCustomer[] }>(
      `${this.baseUrl}/${merchantId}/customers`,
      { params: { skip, limit } }
    );
  }

  customerProfiles(): Observable<{ success: boolean; customers: MerchantCustomer[] }> {
    return this.http.get<{ success: boolean; customers: MerchantCustomer[] }>(`${environment.apiUrl}/merchant/customers`);
  }

  updateCustomerProfile(
    customerId: string,
    profile: { tag?: 'Trusted' | 'Watch' | 'Blocked'; notes?: string; blocked?: boolean }
  ): Observable<{ success: boolean; profile: { tag: string; notes: string; blocked: boolean } }> {
    return this.http.patch<{ success: boolean; profile: { tag: string; notes: string; blocked: boolean } }>(
      `${environment.apiUrl}/merchant/customers/${encodeURIComponent(customerId)}/profile`,
      profile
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

  payouts(): Observable<{ success: boolean; payouts: Array<{orderId:string;orderNumber:string;settledAt:string;gross:number;platformFee:number;net:number;status:string;refundStatus:string}>; summary: {gross:number;fees:number;net:number;feePercent:number} }> {
    return this.http.get<any>(`${environment.apiUrl}/merchant/payouts`);
  }

  analytics(range = '30d'): Observable<{ success: boolean; analytics: { range:string; revenueByDay:Array<{_id:string;revenue:number;orders:number}>; byStatus:Array<{_id:string;count:number}>; paymentSplit:Array<{_id:string;count:number;revenue:number}>; topProducts:Array<{_id:string;name:string;quantity:number;revenue:number}> } }> {
    return this.http.get<any>(`${environment.apiUrl}/merchant/analytics`, { params: { range } });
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
