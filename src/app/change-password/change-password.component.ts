import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import AppSwal from '../shared/swal-theme';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <form class="w-full max-w-sm space-y-4 rounded-xl bg-white p-8 shadow" (ngSubmit)="submit()">
        <h1 class="text-center text-2xl font-bold text-slate-800">Change password</h1>
        <input
          class="w-full rounded border border-slate-300 px-3 py-2 focus:border-sky-500 focus:outline-none"
          name="old" type="password" placeholder="Current password" [(ngModel)]="oldPassword"
        />
        <input
          class="w-full rounded border border-slate-300 px-3 py-2 focus:border-sky-500 focus:outline-none"
          name="new" type="password" placeholder="New password (min 6)" [(ngModel)]="newPassword"
        />
        <button type="submit" class="w-full rounded bg-sky-700 py-2 font-medium text-white hover:bg-sky-800">
          Update password
        </button>
      </form>
    </div>
  `,
})
export class ChangePasswordComponent {
  oldPassword = '';
  newPassword = '';

  constructor(private auth: AuthService, private router: Router) {}

  submit() {
    this.auth.changePassword(this.oldPassword, this.newPassword).subscribe({
      next: () => {
        AppSwal.fire({ title: 'Success', icon: 'success', timer: 1500, showConfirmButton: false }).then(() =>
          this.router.navigate(['/app'])
        );
      },
      error: (err) => AppSwal.fire({ title: 'Error', text: err.error?.message || 'Failed', icon: 'error' }),
    });
  }
}
