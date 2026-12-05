import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ScoringEventRecord } from '../models/api.models';
import { environment } from '../../../environments/environment';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ScoreService {
  constructor(private readonly http: HttpClient) {}

  events(customerId: string): Observable<{ count: number; events: ScoringEventRecord[] }> {
    return this.http.get<{ count: number; events: ScoringEventRecord[] }>(
      `${environment.apiUrl}/score/events`,
      { params: { customerId } }
    );
  }
}
