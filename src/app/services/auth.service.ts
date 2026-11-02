import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import config from '../../config';

export interface CurrentUser {
  id: number;
  employeeCode: string;
  name: string;
  departmentId: number | null;
  roles: string[]; // exactly one role per user (spec §3) — roles[0]
  permissions: string[];
  mustChangePassword: boolean;
}

interface AuthResponse {
  message: string;
  accessToken: string;
  user: { id: number; employeeCode: string; name: string; departmentId: number | null; roles: string[] };
  mustChangePassword: boolean;
}

// The access token is a JWT; the permission list lives in its payload. We decode it
// client-side only to drive UI (never for trust — the server re-checks every request).
function decodeAccessToken(token: string): { permissions: string[] } {
  const payload = token.split('.')[1];
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(base64));
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Access token is kept in memory only (not localStorage) — refresh is a httpOnly
  // cookie, so an XSS can't read the long-lived credential.
  private accessToken: string | null = null;
  private currentUserSubject = new BehaviorSubject<CurrentUser | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();
  // A single in-flight refresh shared by everyone (so a burst of 401s triggers ONE
  // /refresh, not one per request). See interceptor.
  private refreshInFlight$: Observable<boolean> | null = null;

  constructor(private http: HttpClient) {}

  private applySession(res: AuthResponse) {
    this.accessToken = res.accessToken;
    const { permissions } = decodeAccessToken(res.accessToken);
    this.currentUserSubject.next({
      id: res.user.id,
      employeeCode: res.user.employeeCode,
      name: res.user.name,
      departmentId: res.user.departmentId,
      roles: res.user.roles,
      permissions,
      mustChangePassword: res.mustChangePassword,
    });
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  get currentUser(): CurrentUser | null {
    return this.currentUserSubject.value;
  }

  hasPermission(code: string): boolean {
    return this.currentUserSubject.value?.permissions.includes(code) ?? false;
  }

  login(employeeCode: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(config.apiServer + '/api/auth/login', { employeeCode, password }, { withCredentials: true })
      .pipe(tap((res) => this.applySession(res)));
  }

  changePassword(oldPassword: string, newPassword: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        config.apiServer + '/api/auth/change-password',
        { oldPassword, newPassword },
        { withCredentials: true }
      )
      .pipe(tap((res) => this.applySession(res)));
  }

  logout(): Observable<unknown> {
    return this.http.post(config.apiServer + '/api/auth/logout', {}, { withCredentials: true }).pipe(
      tap(() => {
        this.accessToken = null;
        this.currentUserSubject.next(null);
      })
    );
  }

  /** Silently obtain a new access token from the refresh cookie (on reload or 401). */
  refresh(): Observable<boolean> {
    if (this.refreshInFlight$) return this.refreshInFlight$;

    this.refreshInFlight$ = this.http
      .post<AuthResponse>(config.apiServer + '/api/auth/refresh', {}, { withCredentials: true })
      .pipe(
        tap((res) => this.applySession(res)),
        map(() => true),
        catchError(() => {
          this.accessToken = null;
          this.currentUserSubject.next(null);
          return of(false);
        }),
        tap(() => (this.refreshInFlight$ = null)),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }
}
