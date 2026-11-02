import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import config from '../../config';

// Attaches the bearer token to API calls, and on a 401 does a single shared refresh
// then retries the original request. Non-API URLs and the auth endpoints are passed
// through untouched (so a failed /refresh doesn't loop).
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(config.apiServer)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const router = inject(Router);

  const token = authService.getAccessToken();
  const authReq = req.clone({
    withCredentials: true,
    setHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  });

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthEndpoint = req.url.startsWith(config.apiServer + '/api/auth/');
      if (error.status !== 401 || isAuthEndpoint) {
        return throwError(() => error);
      }

      return authService.refresh().pipe(
        switchMap((success) => {
          if (!success) {
            router.navigate(['/sign-in']);
            return throwError(() => error);
          }
          const retryToken = authService.getAccessToken();
          return next(req.clone({ withCredentials: true, setHeaders: { Authorization: `Bearer ${retryToken}` } }));
        })
      );
    })
  );
};
