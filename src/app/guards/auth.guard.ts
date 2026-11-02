import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';

// Route guard: allow if logged in (else bounce to /sign-in), and force the password
// change flow while the flag is set. On a fresh page load there's no in-memory user
// yet, so we try a silent refresh first.
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const decide = () => {
    const user = authService.currentUser;
    if (!user) {
      router.navigate(['/sign-in']);
      return false;
    }
    if (user.mustChangePassword && state.url !== '/change-password') {
      router.navigate(['/change-password']);
      return false;
    }
    return true;
  };

  if (authService.currentUser) {
    return decide();
  }
  return authService.refresh().pipe(map(() => decide()));
};
