import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { catchError, map, of, switchMap } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { readLastActivity } from '../services/activity-store';
import { remainingMs } from '../shared/idle-countdown';
import { urlPath } from '../shared/return-url';

// Route guard: allow if logged in (else bounce to /sign-in), and force the password
// change flow while the flag is set. On a fresh page load there's no in-memory user
// yet, so we try a silent refresh first — then drop it again if the last recorded
// activity is already past the idle limit (reopened tab after lunch, B2c).
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const decide = () => {
    const user = authService.currentUser;
    if (!user) {
      // Come back here after signing in (QR scan → sign-in → that machine, B4a).
      router.navigate(['/sign-in'], { queryParams: { returnUrl: state.url } });
      return false;
    }
    // B28: carry the page along (QR scan → sign-in → forced change → that machine).
    // Compare paths — the target itself has ?returnUrl=…, a full-url compare would loop.
    if (user.mustChangePassword && urlPath(state.url) !== '/change-password') {
      router.navigate(['/change-password'], { queryParams: { returnUrl: state.url } });
      return false;
    }
    return true;
  };

  if (authService.currentUser) {
    return decide();
  }
  return authService.refresh().pipe(
    switchMap((ok) => {
      const user = authService.currentUser;
      const last = readLastActivity();
      // No stamp (storage blocked/cleared) = unknown, not stale — the server expiry still bounds it.
      if (ok && user && last != null && remainingMs(last, Date.now(), user.idleTimeoutMs) === 0) {
        return authService.logout().pipe(
          map(() => false),
          catchError(() => of(false)) // session is cleared locally either way
        );
      }
      return of(true);
    }),
    map(() => decide())
  );
};
