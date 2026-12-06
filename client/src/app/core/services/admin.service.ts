import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AdminUsersResponse, InstallmentPlan, OrderRecord, ScoreRecord } from '../models/api.models';
import { Observable } from 'rxjs';

export interface AdminUserDetail {
  _id?: string;
  id: string;
  name?: string;
  email: string;
  role?: string;
  isActive?: boolean;
  suspensionReason?: string;
  createdAt?: string;
  [key: string]: unknown;
}
export interface AdminUserDetailResponse { success: boolean; user: AdminUserDetail; customer?: Record<string, unknown> | null; orders: OrderRecord[]; scores: ScoreRecord[]; plans: InstallmentPlan[]; }
export interface AdminMerchant { _id: string; storeName?: string; email?: string; slug?: string; city?: string; status: 'pending' | 'approved' | 'suspended' | 'rejected'; productCount?: number; reviewNote?: string; }
export interface AdminOverview { gmv: number; users: number; activeUsers: number; merchants: number; approvedMerchants: number; pendingApplications: number; exposure: number; overduePlans: number; scoredUsers: number; orders: number; charts: { labels: string[]; gmv: number[]; orders: number[]; users: number[] }; }
export interface AdminOrder { _id: string; orderNumber?: string; amount?: number; total?: number; status?: string; paymentOption?: string; createdAt?: string; customerId?: { name?: string; email?: string } | string; merchantId?: { storeName?: string; name?: string } | string; statusHistory?: Array<{ status?: string; at?: string; by?: string; note?: string }>; }
export interface AdminRisk { _id: string; type: string; status: string; details?: Record<string, unknown>; createdAt: string; customerId?: { name?: string; email?: string } | string; }
export interface AdminSettings { creditTiers: Array<{ minScore: number; limit: number }>; fees: { payLaterRate: number; installmentRate: number; lateFeeRate: number }; }
export interface AdminLog { _id: string; action: string; resourceType: string; resourceId: string; actorId: string; actorRole: string; details?: Record<string, unknown>; createdAt: string; }
export interface RiskPrediction { probability: number; riskCategory: string; threshold: number; modelVersion: string; trainingTimestamp: string; disclaimer: string; contributions: Array<{ feature: string; rawValue: number; clippedValue: number; coefficient: number; contribution: number }>; }

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly baseUrl = `${environment.apiUrl}/admin`;
  constructor(private readonly http: HttpClient) {}
  private params(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== '') params = params.set(key, String(value)); });
    return params;
  }
  overview(): Observable<{ overview: AdminOverview }> { return this.http.get<{ overview: AdminOverview }>(`${this.baseUrl}/overview`); }
  users(filters: { q?: string; status?: string; page?: number; limit?: number } = {}): Observable<AdminUsersResponse & { pagination?: { total: number; pages: number; page: number } }> {
    return this.http.get<AdminUsersResponse & { pagination?: { total: number; pages: number; page: number } }>(`${this.baseUrl}/users`, { params: this.params(filters) });
  }
  userDetail(userId: string): Observable<AdminUserDetailResponse> { return this.http.get<AdminUserDetailResponse>(`${this.baseUrl}/users/${encodeURIComponent(userId)}`); }
  setUserStatus(userId: string, action: 'suspend' | 'reactivate', reason: string): Observable<{ success: boolean }> { return this.http.patch<{ success: boolean }>(`${this.baseUrl}/users/${encodeURIComponent(userId)}/status`, { action, reason }); }
  merchants(status?: string): Observable<{ merchants: AdminMerchant[] }> { return this.http.get<{ merchants: AdminMerchant[] }>(`${this.baseUrl}/merchants`, { params: this.params({ status }) }); }
  reviewMerchant(merchantId: string, action: 'approve' | 'suspend' | 'reject', note: string): Observable<{ success: boolean }> { return this.http.patch<{ success: boolean }>(`${this.baseUrl}/merchants/${encodeURIComponent(merchantId)}/review`, { action, note }); }
  orders(filters: { q?: string; status?: string } = {}): Observable<{ orders: AdminOrder[]; pagination?: { total: number } }> { return this.http.get<{ orders: AdminOrder[]; pagination?: { total: number } }>(`${this.baseUrl}/orders`, { params: this.params(filters) }); }
  cancelOrder(orderId: string, note: string): Observable<{ success: boolean }> { return this.http.patch<{ success: boolean }>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/cancel`, { note }); }
  riskActivities(filters: { status?: string; type?: string } = {}): Observable<{ activities: AdminRisk[] }> { return this.http.get<{ activities: AdminRisk[] }>(`${this.baseUrl}/risk/activities`, { params: this.params(filters) }); }
  updateRisk(id: string, action: 'resolve' | 'escalate', note: string): Observable<{ success: boolean }> { return this.http.patch<{ success: boolean }>(`${this.baseUrl}/risk/activities/${encodeURIComponent(id)}`, { action, note }); }
  auditLogs(filters: { actorId?: string; action?: string; resourceType?: string; from?: string; to?: string } = {}): Observable<{ logs: AdminLog[] }> { return this.http.get<{ logs: AdminLog[] }>(`${this.baseUrl}/audit-logs`, { params: this.params(filters) }); }
  settings(): Observable<{ settings: AdminSettings }> { return this.http.get<{ settings: AdminSettings }>(`${this.baseUrl}/settings`); }
  saveSettings(settings: AdminSettings): Observable<{ settings: AdminSettings }> { return this.http.put<{ settings: AdminSettings }>(`${this.baseUrl}/settings`, settings); }
  riskDataset(): Observable<{ success: boolean; dataset: Record<string, unknown> }> { return this.http.get<{ success: boolean; dataset: Record<string, unknown> }>(`${this.baseUrl}/risk-lab/dataset`); }
  riskSamples(): Observable<{ success: boolean; samples: Array<{ id: string; label: string; values: Record<string, number> }>; featureSchema: string[] }> { return this.http.get<{ success: boolean; samples: Array<{ id: string; label: string; values: Record<string, number> }>; featureSchema: string[] }>(`${this.baseUrl}/risk-lab/samples`); }
  riskMetrics(): Observable<{ success: boolean; metrics: Record<string, unknown>; threshold: number; modelVersion: string; trainingTimestamp: string }> { return this.http.get<{ success: boolean; metrics: Record<string, unknown>; threshold: number; modelVersion: string; trainingTimestamp: string }>(`${this.baseUrl}/risk-lab/metrics`); }
  riskModelInfo(): Observable<{ success: boolean; modelInfo: { modelVersion: string|null; trainingTimestamp: string|null; featureSchema: string[]; threshold: number|null; trainingStatus: string } }> { return this.http.get<any>(`${this.baseUrl}/risk-lab/model-info`); }
  trainRiskModel(): Observable<{ success: boolean; trainingStatus: Record<string, unknown> }> { return this.http.post<{ success: boolean; trainingStatus: Record<string, unknown> }>(`${this.baseUrl}/risk-lab/train`, {}); }
  riskTrainingStatus(): Observable<{ success: boolean; trainingStatus: Record<string, unknown> }> { return this.http.get<{ success: boolean; trainingStatus: Record<string, unknown> }>(`${this.baseUrl}/risk-lab/training-status`); }
  riskPredict(values: Record<string, number>): Observable<{ success: boolean; prediction: RiskPrediction }> { return this.http.post<{ success: boolean; prediction: RiskPrediction }>(`${this.baseUrl}/risk-lab/predict`, values); }
}
