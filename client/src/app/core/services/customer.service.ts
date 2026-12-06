import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  BoosterTask,
  CustomerProfileResponse,
  InstallmentPlan,
  NotificationRecord
} from '../models/api.models';
import { map, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly baseUrl = `${environment.apiUrl}/customers`;

  constructor(private readonly http: HttpClient) {}

  profile(customerId: string): Observable<CustomerProfileResponse> {
    return this.http.get<CustomerProfileResponse>(`${this.baseUrl}/${customerId}/profile`);
  }

  installments(customerId: string): Observable<InstallmentPlan[]> {
    return this.http
      .get<{ data: InstallmentPlan[] }>(`${this.baseUrl}/${customerId}/installments`)
      .pipe(map((response) => response.data));
  }

  scoreDetails(customerId: string): Observable<{
    success: boolean;
    score: number;
    level: string;
    reasons: string[];
    reasonsRule?: unknown[];
    features?: Record<string, number>;
  }> {
    return this.http.get<{
      success: boolean;
      score: number;
      level: string;
      reasons: string[];
      reasonsRule?: unknown[];
      features?: Record<string, number>;
    }>(`${this.baseUrl}/${customerId}/score`);
  }

  payInstallment(planId: string, index: number): Observable<{ success: boolean; plan: InstallmentPlan }> {
    return this.http.post<{ success: boolean; plan: InstallmentPlan }>(
      `${environment.apiUrl}/installments/${planId}/pay`,
      { index }
    );
  }

  updateBooster(customerId: string, key: string, completed: boolean): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${this.baseUrl}/${customerId}/boosters`, {
      key,
      completed
    });
  }

  markAllNotificationsRead(customerId: string): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${this.baseUrl}/${customerId}/notifications/read-all`, {});
  }

  markNotificationRead(
    customerId: string,
    notificationId: string
  ): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(
      `${this.baseUrl}/${customerId}/notifications/${notificationId}/read`,
      {}
    );
  }
}
