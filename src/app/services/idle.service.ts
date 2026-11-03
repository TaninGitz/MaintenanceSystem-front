import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { readLastActivity, writeLastActivity } from './activity-store';
import { remainingMs, shouldExtendSession } from '../shared/idle-countdown';
import AppSwal from '../shared/swal-theme';

// Only these count as "someone is using the app" — HTTP traffic (polling) never does.
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'];

// Idle auto-logout (spec §4.2, B2c): 5 min for card logins, 8 h for password — the
// timeout comes from the server per session. Started by MainLayout (only rendered while
// logged in). Real activity also slides the server-side refresh expiry, so a tab closed
// without logging out still dies on the server.
@Injectable({ providedIn: 'root' })
export class IdleService implements OnDestroy {
  /** ms until auto-logout; MainLayout renders the countdown from this. */
  remaining = 0;

  private timer: ReturnType<typeof setInterval> | null = null;
  private lastActivity = 0; // this tab's copy, in case localStorage is blocked

  constructor(private auth: AuthService, private router: Router, private zone: NgZone) {}

  start() {
    if (this.timer) return;
    this.lastActivity = readLastActivity() ?? Date.now();
    // Listeners outside Angular — a mousewheel shouldn't trigger change detection.
    this.zone.runOutsideAngular(() => {
      for (const ev of ACTIVITY_EVENTS) document.addEventListener(ev, this.onActivity, { capture: true, passive: true });
    });
    this.timer = setInterval(this.tick, 1000);
    this.tick();
  }

  stop() {
    for (const ev of ACTIVITY_EVENTS) document.removeEventListener(ev, this.onActivity, { capture: true });
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  ngOnDestroy() {
    this.stop();
  }

  /** "ใช้งานต่อ" button — same as any other activity. */
  touch() {
    this.onActivity();
    this.tick();
  }

  private onActivity = () => {
    const now = Date.now();
    if (now - this.lastActivity < 1000) return; // events fire in bursts
    this.lastActivity = now;
    writeLastActivity(now);

    const user = this.auth.currentUser;
    if (user && shouldExtendSession(now, this.auth.sessionIssuedAt, user.idleTimeoutMs)) {
      this.zone.run(() => this.auth.refresh().subscribe());
    }
  };

  private tick = () => {
    const user = this.auth.currentUser;
    if (!user) return;
    // Another tab may have seen newer activity — take whichever is latest.
    const last = Math.max(readLastActivity() ?? 0, this.lastActivity);
    this.remaining = remainingMs(last, Date.now(), user.idleTimeoutMs);
    if (this.remaining === 0) this.expire();
  };

  private expire() {
    this.stop();
    const done = () => {
      this.router.navigate(['/sign-in']);
      AppSwal.fire({ title: 'ออกจากระบบอัตโนมัติ', text: 'ไม่มีการใช้งานเกินเวลาที่กำหนด กรุณาเข้าสู่ระบบใหม่', icon: 'info' });
    };
    this.auth.logout().subscribe({ next: done, error: done });
  }
}
