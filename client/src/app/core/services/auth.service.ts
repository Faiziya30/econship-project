import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, AuthUser, UserRole } from '../models/api.models';

interface StoredSession {
  token: string;
  user: AuthUser;
  customerId: string | null;
}

const SESSION_KEY = 'tradetrust.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly sessionState = signal<StoredSession | null>(this.restoreSession());
  readonly user = computed(() => this.sessionState()?.user ?? null);
  readonly token = computed(() => this.sessionState()?.token ?? null);
  readonly customerId = computed(() => this.sessionState()?.customerId ?? null);
  readonly isAuthenticated = computed(() => Boolean(this.sessionState()?.token));

  constructor(private readonly http: HttpClient) {}

  login(credentials: { email: string; password: string }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/login`, credentials)
      .pipe(tap((response) => this.saveSession(response)));
  }

  signup(details: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${environment.apiUrl}/auth/signup`, details)
      .pipe(tap((response) => this.saveSession(response)));
  }

  hasRole(roles: readonly string[]): boolean {
    return roles.includes(this.user()?.role ?? '');
  }

  useSession(response: AuthResponse): void {
    this.saveSession(response);
  }

  logout(): void {
    localStorage.removeItem(SESSION_KEY);
    this.sessionState.set(null);
  }

  private saveSession(response: AuthResponse): void {
    const session: StoredSession = {
      token: response.token,
      user: response.user,
      customerId: response.customerId ?? null
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.sessionState.set(session);
  }

  private restoreSession(): StoredSession | null {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      const session: unknown = JSON.parse(raw);
      if (typeof session !== 'object' || session === null) throw new TypeError('Session data must be an object.');
      const value = session as Record<string, unknown>;
      if (typeof value['token'] !== 'string' || typeof value['user'] !== 'object' || value['user'] === null) {
        throw new TypeError('Session data is missing authentication details.');
      }
      const savedUser = value['user'] as Record<string, unknown>;
      const role = savedUser['role'];
      if (
        typeof savedUser['email'] !== 'string' ||
        (role !== 'customer' && role !== 'merchant' && role !== 'admin')
      ) {
        throw new TypeError('Session user data is invalid.');
      }
      const customerId = value['customerId'];
      return {
        token: value['token'],
        user: {
          email: savedUser['email'],
          role,
          ...(typeof savedUser['name'] === 'string' ? { name: savedUser['name'] } : {}),
          ...(typeof savedUser['_id'] === 'string' ? { _id: savedUser['_id'] } : {}),
          ...(typeof savedUser['id'] === 'string' ? { id: savedUser['id'] } : {})
        },
        customerId: typeof customerId === 'string' ? customerId : null
      };
    } catch (error) {
      console.warn('Clearing invalid saved TradeTrust session.', error);
    }
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}
