import { ApplicationRef, Component, EnvironmentInjector, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { IconComponent } from '../shared/icon/icon.component';
import AppSwal, { ToastSwal } from '../shared/swal-theme';
import { KeyStroke, appendKey, cardNoOf, isCardSwipe } from '../shared/card-swipe';
import { safeReturnUrl } from '../shared/return-url';

// Mockup V2Login: card-tap panel (left) + employee-code/password panel (right), stacked on
// small screens with the form first (phones have no card reader).
// Card login (B2b): the USB reader "types" 10 digits + Enter. We listen to keystrokes on
// the whole page and treat a burst as a card only by speed (shared/card-swipe) — so it
// works even while a field has focus: the field is put back to what it held before the
// burst and the Enter is swallowed so the password form doesn't submit.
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
        <!-- B20 — public guide topics only (signed out) -->
        <button
          type="button"
          class="ml-auto inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold text-muted shadow-card hover:text-primary"
          (click)="openGuide()"
        >
          <app-icon name="help" class="h-5 w-5" />
          <span class="hidden sm:inline">วิธีใช้งาน</span>
          <span class="sr-only sm:hidden">วิธีใช้งาน</span>
        </button>
        <span class="inline-flex h-10 items-center rounded-full bg-ink px-4 font-semibold text-white tabular-nums">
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
          @if (cardLoading) {
            <span class="badge h-[38px] bg-primary-tint px-4 text-[15px] text-primary">กำลังตรวจสอบบัตร...</span>
          } @else {
            <span class="badge h-[38px] gap-2 bg-success-tint px-4 text-[15px] text-success-ink">
              <span class="h-2 w-2 rounded-full bg-success-dot"></span>
              พร้อมอ่านบัตร
            </span>
          }
          <p class="text-sm leading-relaxed text-muted">แตะบัตรได้เลย ไม่ต้องคลิกที่ช่องใด</p>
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
export class SignInComponent implements OnInit, OnDestroy {
  employeeCode = '';
  password = '';
  loading = false;
  cardLoading = false;
  now = new Date();
  private clock = setInterval(() => (this.now = new Date()), 10_000);
  private keys: KeyStroke[] = [];
  private beforeBurst = { employeeCode: '', password: '' };

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private appRef: ApplicationRef,
    private injector: EnvironmentInjector,
  ) {}

  async openGuide() {
    const { openGuide } = await import('../guide/guide-open'); // dynamic — not in the initial bundle
    await openGuide(this.appRef, this.injector, null, this.router.url);
  }

  ngOnInit() {
    // Capture phase: we must see (and possibly swallow) the reader's Enter before the
    // focused input turns it into a form submit.
    document.addEventListener('keydown', this.onKeydown, true);
  }

  ngOnDestroy() {
    clearInterval(this.clock);
    document.removeEventListener('keydown', this.onKeydown, true);
  }

  private onKeydown = (e: KeyboardEvent) => {
    this.keys = appendKey(this.keys, { key: e.key, t: e.timeStamp });
    if (this.keys.length === 1) {
      // First key of a new burst — remember the fields before the reader types into them.
      this.beforeBurst = { employeeCode: this.employeeCode, password: this.password };
    }
    if (e.key !== 'Enter' || !isCardSwipe(this.keys)) return;

    e.preventDefault();
    e.stopPropagation();
    const cardNo = cardNoOf(this.keys);
    this.keys = [];
    this.employeeCode = this.beforeBurst.employeeCode;
    this.password = this.beforeBurst.password;
    this.tapCard(cardNo);
  };

  private tapCard(cardNo: string) {
    if (this.cardLoading || this.loading) return;
    this.cardLoading = true;
    this.auth.cardLogin(cardNo).subscribe({
      next: () => {
        this.cardLoading = false;
        this.goBack();
      },
      error: (err) => {
        this.cardLoading = false;
        this.fail('แตะบัตรไม่สำเร็จ', err);
      },
    });
  }

  submit() {
    this.loading = true;
    this.auth.login(this.employeeCode, this.password).subscribe({
      next: () => {
        this.loading = false;
        this.goBack(); // authGuard redirects to /change-password if required
      },
      error: (err) => {
        this.loading = false;
        this.fail('เข้าสู่ระบบไม่สำเร็จ', err);
      },
    });
  }

  // Back to where the guard sent us from (e.g. a scanned machine QR), else /app.
  private goBack() {
    this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')));
    // user 2026-11-30: say it worked — a toast, so a card tap at the line stays quick
    ToastSwal.fire({ icon: 'success', title: `ยินดีต้อนรับ ${this.auth.currentUser?.name ?? ''}`.trim() });
  }

  private fail(title: string, err: { error?: { message?: string; error?: string } }) {
    AppSwal.fire({ title, text: err.error?.message || err.error?.error || 'กรุณาลองใหม่อีกครั้ง', icon: 'error' });
  }
}
