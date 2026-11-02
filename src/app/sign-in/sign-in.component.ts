import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import AppSwal from '../shared/swal-theme';

@Component({
  selector: 'app-sign-in',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <form
        class="w-full max-w-sm overflow-hidden rounded-xl bg-white shadow"
        (ngSubmit)="submit()"
      >
        <div class="accent-bar"></div>
        <div class="space-y-4 p-8">
          <h1 class="text-center text-2xl font-bold text-slate-800">Sign in</h1>
          <input
            class="field"
            name="username"
            placeholder="Username"
            [(ngModel)]="username"
            autocomplete="username"
          />
          <input
            class="field"
            name="password"
            type="password"
            placeholder="Password"
            [(ngModel)]="password"
            autocomplete="current-password"
          />
          <button
            type="submit"
            class="w-full rounded bg-sky-700 py-2 font-medium text-white hover:bg-sky-800 disabled:opacity-50"
            [disabled]="loading"
          >
            {{ loading ? 'Signing in...' : 'Sign in' }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class SignInComponent {
  username = '';
  password = '';
  loading = false;

  constructor(private auth: AuthService, private router: Router) {}

  submit() {
    this.loading = true;
    this.auth.login(this.username, this.password).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/app']); // authGuard redirects to /change-password if required
      },
      error: (err) => {
        this.loading = false;
        AppSwal.fire({ title: 'Error', text: err.error?.message || 'Login failed', icon: 'error' });
      },
    });
  }
}
