import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { Note, mergeNotifications, needsBeep, toastFor } from '../shared/notifications';
import { playBeep } from '../shared/beep';

const POLL_MS = 15_000; // spec §9.1: polling 15–30 s (SSE → Backlog)
const MAX_LIST = 30;
const SOUND_KEY = 'notify.sound'; // per device: a line tablet may want it off

const Toast = AppSwal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 5000, timerProgressBar: true });

// In-app notifications (B10). Started by the app shell while signed in. Polling is plain HTTP —
// IdleService counts only real user input, so it never keeps a session alive (B2c rule).
// Pages that show live lists (queue, line, board) subscribe to `fresh` and reload at once.
@Injectable({ providedIn: 'root' })
export class NotificationService {
  items: Note[] = [];
  unread = 0;
  readonly fresh = new Subject<Note[]>();
  private lastId: number | null = null;
  private timer?: ReturnType<typeof setInterval>;

  constructor(private http: HttpClient) {}

  get soundOn(): boolean {
    try {
      return localStorage.getItem(SOUND_KEY) !== '0';
    } catch {
      return true;
    }
  }
  set soundOn(on: boolean) {
    try {
      localStorage.setItem(SOUND_KEY, on ? '1' : '0');
    } catch {
      /* private mode — not remembered */
    }
  }

  start() {
    this.stop();
    this.lastId = null;
    this.poll();
    this.timer = setInterval(() => this.poll(), POLL_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  poll() {
    const first = this.lastId == null;
    const params: Record<string, string> = first ? {} : { after: String(this.lastId) };
    this.http.get<{ unread: number; latestId: number; items: Note[] }>(`${config.apiServer}/api/notification/poll`, { params }).subscribe({
      next: (res) => {
        this.unread = res.unread;
        this.items = first ? res.items : mergeNotifications(this.items, res.items, MAX_LIST);
        this.lastId = Math.max(this.lastId ?? 0, res.latestId);
        if (first || !res.items.length) return; // what was there before sign-in is not "new"
        const t = toastFor(res.items);
        if (t) Toast.fire({ icon: res.items.some((n) => n.sound) ? 'warning' : 'info', title: t.title, text: t.text });
        if (needsBeep(res.items, this.soundOn)) playBeep();
        this.fresh.next(res.items);
      },
      error: () => {
        /* offline for a moment — the next poll catches up (after=lastId) */
      },
    });
  }

  markRead(ids: number[]) {
    const unreadIds = ids.filter((id) => this.items.some((n) => n.id === id && !n.readAt));
    if (!unreadIds.length) return;
    this.http.post(`${config.apiServer}/api/notification/read`, { ids: unreadIds }).subscribe(() => {
      const now = new Date().toISOString();
      this.items = this.items.map((n) => (unreadIds.includes(n.id) ? { ...n, readAt: now } : n));
      this.unread = Math.max(0, this.unread - unreadIds.length);
    });
  }

  markAll() {
    this.http.post(`${config.apiServer}/api/notification/read`, { all: true }).subscribe(() => {
      const now = new Date().toISOString();
      this.items = this.items.map((n) => (n.readAt ? n : { ...n, readAt: now }));
      this.unread = 0;
    });
  }
}
