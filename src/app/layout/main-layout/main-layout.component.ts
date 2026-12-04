import { ApplicationRef, Component, EnvironmentInjector, OnDestroy, OnInit } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { UserAvatarComponent } from '../../shared/user-avatar/user-avatar.component';
import { roleLabel } from '../../shared/roles';
import { NavLink, visibleNavLinks } from '../../shared/nav-links';
import { IdleService } from '../../services/idle.service';
import { formatCountdown, shouldShowCountdown } from '../../shared/idle-countdown';
import { NotificationService } from '../../services/notification.service';
import { NotificationBellComponent } from '../notification-bell.component';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../../config';
import AppSwal, { ToastSwal } from '../../shared/swal-theme';
import { logoutWarning } from '../../shared/logout';

// App shell (mockup V2Board/V2Master): white rounded sidebar 216px on PC (lg+), collapsing
// to a top bar + slide-in drawer below lg. The nav is driven by shared/nav-links.ts
// (NAV_GROUPS) — declare a feature there once and it appears here, permission-gated.
@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, IconComponent, NotificationBellComponent, UserAvatarComponent],
  template: `
    <ng-template #navPanel>
      <div class="flex shrink-0 items-center gap-2.5 px-2 pb-5">
        <span class="flex h-[42px] w-[42px] items-center justify-center rounded-[14px] bg-primary text-white shadow-primary">
          <app-icon name="wrench" class="h-[21px] w-[21px]" />
        </span>
        <span class="flex flex-col leading-tight">
          <span class="font-bold">แจ้งซ่อม</span>
          <span class="text-xs text-muted">Maintenance</span>
        </span>
        @if (!menuOpen) {
          <!-- PC sidebar (the drawer copy hides it: the top bar has one) -->
          <app-notification-bell class="ml-auto" />
        }
      </div>

      <!-- the menu scrolls inside the panel on short screens — header, guide and user card stay put -->
      <nav class="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1">
        @for (link of links; track link.path) {
          <a
            [routerLink]="link.path"
            routerLinkActive="!bg-primary-tint !text-primary font-semibold"
            class="flex h-[46px] items-center gap-2.5 rounded-[14px] px-3 text-[15px] text-muted transition-colors hover:bg-soft hover:text-primary"
            (click)="menuOpen = false"
          >
            <app-icon [name]="link.icon" class="h-5 w-5" />
            {{ link.labelTh || link.label }}
          </a>
        }
      </nav>

      <!-- B20 — guide for the page you're on (lazy: guide/guide-open.ts) -->
      <button
        type="button"
        class="mt-2 mb-2 flex h-[46px] shrink-0 cursor-pointer items-center gap-2.5 rounded-[14px] px-3 text-[15px] text-muted transition-colors hover:bg-soft hover:text-primary"
        (click)="menuOpen = false; openGuide()"
      >
        <app-icon name="help" class="h-5 w-5" />
        วิธีใช้งาน
      </button>

      <div class="flex shrink-0 items-center gap-2.5 rounded-[18px] bg-soft p-2.5">
        @if (auth.currentUser; as me) {
          <app-user-avatar [userId]="me.id" [name]="me.name" [hasPhoto]="me.hasPhoto" class="h-[38px] w-[38px] bg-[#FFE6D5] text-[13px] text-[#9A3D0B]" />
        }
        <span class="flex min-w-0 flex-col leading-tight">
          <span class="truncate text-sm font-semibold" [title]="auth.currentUser?.name ?? ''">{{ auth.currentUser?.name }}</span>
          <span class="truncate text-xs text-muted">{{ userRole }}</span>
          @if (isCardSession) {
            <span class="text-xs font-semibold text-warn-ink tabular-nums" title="ออกจากระบบอัตโนมัติเมื่อไม่มีการใช้งาน">
              ออกใน {{ countdown }}
            </span>
          }
        </span>
        <button
          type="button"
          class="ml-auto flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-white hover:text-danger"
          title="ออกจากระบบ"
          aria-label="ออกจากระบบ"
          (click)="logout()"
        >
          <app-icon name="logout" class="h-[18px] w-[18px]" />
        </button>
      </div>
    </ng-template>

    <div class="flex min-h-screen gap-5 p-3 sm:p-5">
      <!-- PC sidebar. z-30: sticky makes its own stacking context — without it the bell's fixed
           panel (inside) would sit under page content that animates (transform) on the right. -->
      <aside class="sticky top-5 z-30 hidden h-[calc(100vh-2.5rem)] w-[216px] shrink-0 flex-col rounded-[26px] bg-white px-3 py-5 shadow-card lg:flex">
        <ng-container [ngTemplateOutlet]="navPanel" />
      </aside>

      <div class="flex min-w-0 flex-1 flex-col gap-4">
        <!-- Small-screen top bar -->
        <header class="flex items-center gap-3 rounded-[22px] bg-white px-3 py-2 shadow-card lg:hidden">
          <button
            type="button"
            class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-soft"
            aria-label="เปิดเมนู"
            (click)="menuOpen = true"
          >
            <app-icon name="menu" class="h-5 w-5" />
          </button>
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
            <app-icon name="wrench" class="h-[18px] w-[18px]" />
          </span>
          <span class="font-bold">แจ้งซ่อม</span>
          @if (isCardSession) {
            <!-- spec §4.2: shared line PC — who is in + time left, always visible -->
            <span class="badge ml-auto min-w-0 gap-1.5 bg-warn-tint text-warn-ink tabular-nums">
              <span class="truncate">{{ auth.currentUser?.name }}</span>
              <span>· {{ countdown }}</span>
            </span>
          }
          <app-notification-bell [class.ml-auto]="!isCardSession" />
          <button
            type="button"
            class="-ml-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-soft hover:text-primary"
            aria-label="วิธีใช้งาน"
            title="วิธีใช้งาน"
            (click)="openGuide()"
          >
            <app-icon name="help" class="h-[22px] w-[22px]" />
          </button>
        </header>

        @if (showIdleWarning) {
          <div
            role="alert"
            class="flex flex-wrap items-center gap-3 rounded-[22px] bg-warn-tint px-4 py-3 text-warn-ink shadow-card"
          >
            <span class="font-semibold">
              ไม่มีการใช้งาน — จะออกจากระบบอัตโนมัติใน <span class="tabular-nums">{{ countdown }}</span>
            </span>
            <button type="button" class="btn-ghost ml-auto h-11" (click)="idle.touch()">ใช้งานต่อ</button>
          </div>
        }

        <main class="min-w-0 flex-1">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>

    <!-- Small-screen drawer -->
    @if (menuOpen) {
      <div class="fixed inset-0 z-40 bg-ink/40 lg:hidden" (click)="menuOpen = false"></div>
      <aside class="fixed inset-y-3 left-3 z-50 flex w-[240px] animate-fade-up flex-col rounded-[26px] bg-white px-3 py-5 shadow-card lg:hidden">
        <ng-container [ngTemplateOutlet]="navPanel" />
      </aside>
    }
  `,
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  links: NavLink[];
  menuOpen = false;

  constructor(
    public auth: AuthService,
    public idle: IdleService,
    private router: Router,
    private notifications: NotificationService,
    private http: HttpClient,
    private appRef: ApplicationRef,
    private injector: EnvironmentInjector,
  ) {
    this.links = visibleNavLinks(this.auth);
  }

  // The layout only renders while signed in, so it owns the idle timer's lifetime.
  ngOnInit() {
    this.idle.start();
    this.notifications.start(); // B10 — polls while signed in
  }

  ngOnDestroy() {
    this.idle.stop();
    this.notifications.stop();
  }

  async openGuide() {
    const { openGuide } = await import('../../guide/guide-open'); // dynamic — keeps the guide out of the initial bundle
    await openGuide(this.appRef, this.injector, this.auth, this.router.url);
  }

  get isCardSession(): boolean {
    return this.auth.currentUser?.loginMethod === 'card';
  }

  get countdown(): string {
    return formatCountdown(this.idle.remaining);
  }

  get showIdleWarning(): boolean {
    const user = this.auth.currentUser;
    return user?.loginMethod === 'password' && shouldShowCountdown('password', this.idle.remaining);
  }

  get userRole(): string {
    return roleLabel(this.auth.currentUser?.roles[0]);
  }

  // user 2026-11-30: ask first (warn if my work timer is still running), then confirm it happened.
  async logout() {
    const warn = this.auth.hasPermission('repair.work') ? await this.runningWorkWarning() : null;
    const res = await AppSwal.fire({
      title: 'ออกจากระบบ?',
      text: warn ?? undefined,
      icon: warn ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: 'ออกจากระบบ',
      cancelButtonText: 'ยกเลิก',
    });
    if (!res.isConfirmed) return;
    this.auth.logout().subscribe(() => {
      this.router.navigate(['/sign-in']);
      ToastSwal.fire({ icon: 'success', title: 'ออกจากระบบแล้ว' });
    });
  }

  // Technicians: is a WorkLog of mine still running? (my jobs from the queue) — best effort.
  private async runningWorkWarning(): Promise<string | null> {
    try {
      const q = await firstValueFrom(this.http.get<{ mine: { code: string; myWorkingSince?: string | null }[] }>(config.apiServer + '/api/repair/queue'));
      return logoutWarning(q.mine ?? []);
    } catch {
      return null; // can't tell — still let them sign out
    }
  }
}
