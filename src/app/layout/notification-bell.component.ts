import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from '../shared/icon/icon.component';
import { NotificationService } from '../services/notification.service';
import { Note, noteTime } from '../shared/notifications';
import { playBeep } from '../shared/beep';

// กระดิ่งแจ้งเตือน (B10, spec §9.1) — unread count + a panel with the latest 30. Clicking one marks
// it read and opens the request. Sound on/off is per device (line tablet vs. maintenance PC).
@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [IconComponent],
  template: `
    <button
      type="button"
      class="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-soft hover:text-primary"
      [attr.aria-label]="'แจ้งเตือน' + (n.unread ? ' ยังไม่อ่าน ' + n.unread : '')"
      (click)="open = !open"
    >
      <app-icon name="bell" class="h-5 w-5" />
      @if (n.unread) {
        <span class="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white" aria-hidden="true">{{ n.unread > 99 ? '99+' : n.unread }}</span>
      }
    </button>

    @if (open) {
      <div class="fixed inset-0 z-40" (click)="open = false"></div>
      <section class="fixed top-3 right-3 z-50 flex max-h-[80vh] w-[360px] max-w-[calc(100vw-24px)] animate-fade-up flex-col rounded-[22px] bg-white shadow-xl" aria-label="รายการแจ้งเตือน">
        <div class="flex items-center gap-2 border-b border-line px-4 py-3">
          <h3 class="font-bold">แจ้งเตือน</h3>
          <button type="button" class="ml-auto text-xs font-semibold text-primary disabled:text-muted" [disabled]="!n.unread" (click)="n.markAll()">อ่านทั้งหมด</button>
          <button type="button" class="h-8 w-8 rounded-full text-xl text-muted hover:bg-soft" aria-label="ปิด" (click)="open = false">&times;</button>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto">
          @for (x of n.items; track x.id) {
            <button type="button" class="flex w-full gap-2.5 border-b border-line px-4 py-3 text-left hover:bg-soft" [class.bg-primary-tint]="!x.readAt" (click)="go(x)">
              <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" [class]="x.sound ? 'bg-danger' : x.readAt ? 'bg-line' : 'bg-primary'"></span>
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-semibold">{{ x.title }}</span>
                @if (x.body) {
                  <span class="block truncate text-xs text-muted">{{ x.body }}</span>
                }
                <span class="block text-[11px] text-muted">{{ when(x.createdAt) }}</span>
              </span>
            </button>
          } @empty {
            <p class="px-4 py-8 text-center text-sm text-muted">ยังไม่มีแจ้งเตือน</p>
          }
        </div>
        <label class="flex items-center gap-2 border-t border-line px-4 py-3 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-primary" [checked]="n.soundOn" (change)="toggleSound($event)" />
          เสียงเตือนงานเครื่องหยุด (เครื่องนี้)
        </label>
      </section>
    }
  `,
})
export class NotificationBellComponent {
  open = false;
  when = noteTime;

  constructor(public n: NotificationService, private router: Router) {}

  go(x: Note) {
    this.n.markRead([x.id]);
    this.open = false;
    if (x.requestId) this.router.navigate(['/app/repairs', x.requestId]);
  }

  toggleSound(ev: Event) {
    const on = (ev.target as HTMLInputElement).checked;
    this.n.soundOn = on;
    if (on) playBeep(); // a click is a user gesture → also unlocks audio for later alerts
  }
}
