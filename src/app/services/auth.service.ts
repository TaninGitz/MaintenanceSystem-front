import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { LoginMethod } from '../shared/idle-countdown';
import { writeLastActivity } from './activity-store';

export interface CurrentUser {
  id: number;
  employeeCode: string;
  name: string;
  departmentId: number | null;
  departmentIds: number[]; // B25 — home + looked-after departments (report scope text)
  hasPhoto: boolean; // B19 — the photo itself: UserPhotoService
  roles: string[]; // exactly one role per user (spec §3) — roles[0]
  permissions: string[];
  mustChangePassword: boolean;
  loginMethod: LoginMethod;
  idleTimeoutMs: number; // auto-logout after this much inactivity (server decides, B2c)
}

interface AuthResponse {
  message: string;
  accessToken: string;
  user: { id: number; employeeCode: string; name: string; departmentId: number | null; departmentIds?: number[]; roles: string[]; hasPhoto?: boolean };
  mustChangePassword: boolean;
  loginMethod: LoginMethod;
  idleTimeoutSec: number;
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
  /** When the server last (re)issued the session = last slide of the refresh expiry. */
  sessionIssuedAt = 0;

  constructor(private http: HttpClient) {}

  private applySession(res: AuthResponse) {
    this.accessToken = res.accessToken;
    this.sessionIssuedAt = Date.now();
    const { permissions } = decodeAccessToken(res.accessToken);
    this.currentUserSubject.next({
      id: res.user.id,
      employeeCode: res.user.employeeCode,
      name: res.user.name,
      departmentId: res.user.departmentId,
      departmentIds: res.user.departmentIds ?? (res.user.departmentId ? [res.user.departmentId] : []),
      hasPhoto: !!res.user.hasPhoto,
      roles: res.user.roles,
      permissions,
      mustChangePassword: res.mustChangePassword,
      loginMethod: res.loginMethod,
      idleTimeoutMs: res.idleTimeoutSec * 1000,
    });
  }

  private clearSession() {
    this.accessToken = null;
    this.currentUserSubject.next(null);
  }

  /** B19 — an ADMIN changed their own photo on the users page. */
  setHasPhoto(hasPhoto: boolean) {
    const u = this.currentUserSubject.value;
    if (u) this.currentUserSubject.next({ ...u, hasPhoto });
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
    return this.startSession('/api/auth/login', { employeeCode, password });
  }

  /** Tap-to-login (B2b) — cardNo is the 10 digits the reader typed. */
  cardLogin(cardNo: string): Observable<AuthResponse> {
    return this.startSession('/api/auth/card-login', { cardNo });
  }

  private startSession(path: string, body: object): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(config.apiServer + path, body, { withCredentials: true }).pipe(
      tap((res) => {
        // Fresh login = fresh idle clock (else a previous user's stale stamp logs us out).
        writeLastActivity(Date.now());
        this.applySession(res);
      })
    );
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

  // Clears the local session even if the call fails — on a shared line PC a network
  // blip must not leave the previous person signed in. tap (not finalize): subscribers
  // such as authGuard must already see currentUser === null when they get the result.
  logout(): Observable<unknown> {
    return this.http
      .post(config.apiServer + '/api/auth/logout', {}, { withCredentials: true })
      .pipe(tap({ next: () => this.clearSession(), error: () => this.clearSession() }));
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
          this.clearSession();
          return of(false);
        }),
        tap(() => (this.refreshInFlight$ = null)),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }
}
