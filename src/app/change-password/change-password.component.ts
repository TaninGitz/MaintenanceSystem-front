import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { safeReturnUrl } from '../shared/return-url';
import AppSwal from '../shared/swal-theme';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="flex min-h-screen items-center justify-center p-4">
      <form class="flex w-full max-w-md animate-fade-up flex-col gap-5 rounded-[32px] bg-white p-8 shadow-card" (ngSubmit)="submit()">
        <div class="flex flex-col gap-1">
          <h1 class="text-[26px] font-bold">เปลี่ยนรหัสผ่าน</h1>
          <p class="text-[15px] text-muted">ต้องตั้งรหัสผ่านใหม่ก่อนเข้าใช้งานครั้งแรก</p>
        </div>
        <label class="flex flex-col gap-2">
          <span class="text-sm font-semibold">รหัสผ่านปัจจุบัน</span>
          <input class="field" name="old" type="password" [(ngModel)]="oldPassword" autocomplete="current-password" />
        </label>
        <label class="flex flex-col gap-2">
          <span class="text-sm font-semibold">รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</span>
          <input class="field" name="new" type="password" [(ngModel)]="newPassword" autocomplete="new-password" />
        </label>
        <button type="submit" class="btn-primary">บันทึกรหัสผ่านใหม่</button>
      </form>
    </div>
  `,
})
export class ChangePasswordComponent {
  oldPassword = '';
  newPassword = '';

  constructor(private auth: AuthService, private router: Router, private route: ActivatedRoute) {}

  submit() {
    this.auth.changePassword(this.oldPassword, this.newPassword).subscribe({
      next: () => {
        // B28: back to the page the guard sent us from (e.g. a scanned machine QR), else /app
        const back = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
        AppSwal.fire({ title: 'เปลี่ยนรหัสผ่านแล้ว', icon: 'success', timer: 1500, showConfirmButton: false }).then(() =>
          this.router.navigateByUrl(back)
        );
      },
      error: (err) => AppSwal.fire({ title: 'ไม่สำเร็จ', text: err.error?.message || 'เปลี่ยนรหัสผ่านไม่สำเร็จ', icon: 'error' }),
    });
  }
}
