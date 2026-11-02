import { Component, OnDestroy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { IconComponent } from '../shared/icon/icon.component';
import AppSwal from '../shared/swal-theme';

// Mockup V2Login: card-tap panel (left) + employee-code/password panel (right), stacked on
// small screens with the form first (phones have no card reader). The card side is visual
// only until Backlog B2 (RFID login) wires it up.
@Component({
  selector: 'app-sign-in',
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent],
  template: `
    <div class="flex min-h-screen flex-col gap-6 p-4 sm:px-8 sm:py-7">
      <header class="flex animate-fade-up items-center gap-3">
        <span class="flex h-11 w-11 items-center justify-center rounded-[14px] bg-primary text-white shadow-primary">
          <app-icon name="wrench" class="h-[22px] w-[22px]" />
        </span>
        <span class="flex flex-col leading-tight">
          <span class="text-lg font-bold">ระบบแจ้งซ่อม</span>
          <span class="text-[13px] text-muted">Maintenance Request</span>
        </span>
        <span class="ml-auto inline-flex h-10 items-center rounded-full bg-ink px-4 font-semibold text-white tabular-nums">
          {{ now | date: 'HH:mm' }}
        </span>
      </header>

      <main class="flex flex-1 flex-col gap-6 lg:flex-row">
        <section
          class="flex animate-fade-up flex-col items-center justify-center gap-4 rounded-[32px] bg-white p-8 text-center shadow-card [animation-delay:.05s] lg:flex-[1.3] lg:p-10"
        >
          <div class="flex h-[150px] w-[150px] items-center justify-center rounded-full bg-primary-tint lg:h-[190px] lg:w-[190px]">
            <span class="flex h-24 w-24 items-center justify-center rounded-full bg-primary/40 text-white lg:h-[120px] lg:w-[120px]">
              <app-icon name="card" class="h-12 w-12 lg:h-[60px] lg:w-[60px]" />
            </span>
          </div>
          <h1 class="mt-2 text-[28px] font-bold lg:text-4xl">แตะบัตรพนักงาน</h1>
          <p class="text-muted lg:text-lg">วางบัตรที่เครื่องอ่านด้านขวาของหน้าจอ</p>
          <span class="badge h-[38px] bg-neutral-tint px-4 text-[15px] text-neutral-ink">ยังไม่เปิดใช้งาน — ใช้รหัสพนักงานไปก่อน</span>
          <p class="text-sm leading-relaxed text-muted">
            เข้าด้วยบัตรทำงานประจำได้: แจ้งซ่อม · รับงาน · ยืนยันรับเครื่อง<br />
            งานตั้งค่าและ Master data ต้องเข้าด้วยรหัสผ่าน
          </p>
        </section>

        <form
          class="order-first flex animate-fade-up flex-col justify-center gap-5 rounded-[32px] bg-white p-8 shadow-card [animation-delay:.12s] lg:order-none lg:flex-1 lg:p-10"
          (ngSubmit)="submit()"
        >
          <div class="flex flex-col gap-1">
            <h2 class="text-[26px] font-bold">เข้าด้วยรหัสพนักงาน</h2>
            <p class="text-[15px] text-muted">กรณีไม่ได้นำบัตรพนักงานมา</p>
          </div>
          <label class="flex flex-col gap-2">
            <span class="text-sm font-semibold">รหัสพนักงาน</span>
            <input
              class="field h-14 text-lg"
              name="employeeCode"
              placeholder="เช่น 650123"
              [(ngModel)]="employeeCode"
              autocomplete="username"
            />
          </label>
          <label class="flex flex-col gap-2">
            <span class="text-sm font-semibold">รหัสผ่าน</span>
            <input
              class="field h-14 text-lg"
              name="password"
              type="password"
              [(ngModel)]="password"
              autocomplete="current-password"
            />
          </label>
          <button type="submit" class="btn-primary h-[60px] rounded-[18px] text-lg font-bold" [disabled]="loading">
            {{ loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ' }}
          </button>
          <p class="text-center text-sm text-muted">ลืมรหัสผ่าน? ติดต่อหัวหน้าหรือ Admin เพื่อรีเซ็ต</p>
        </form>
      </main>
    </div>
  `,
})
export class SignInComponent implements OnDestroy {
  employeeCode = '';
  password = '';
  loading = false;
  now = new Date();
  private clock = setInterval(() => (this.now = new Date()), 10_000);

  constructor(private auth: AuthService, private router: Router) {}

  ngOnDestroy() {
    clearInterval(this.clock);
  }

  submit() {
    this.loading = true;
    this.auth.login(this.employeeCode, this.password).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/app']); // authGuard redirects to /change-password if required
      },
      error: (err) => {
        this.loading = false;
        AppSwal.fire({ title: 'เข้าสู่ระบบไม่สำเร็จ', text: err.error?.message || err.error?.error || 'กรุณาลองใหม่อีกครั้ง', icon: 'error' });
      },
    });
  }
}
