import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, firstValueFrom } from 'rxjs';
import { NotificationService } from '../services/notification.service';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { AuthService } from '../services/auth.service';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { formatDuration } from '../shared/format-duration';
import { symptomText, waitLabel } from '../shared/repair';
import { Ref } from './repair-types';
import { PartLineView, partsSummary } from '../shared/repair-parts';

interface QueueRow {
  id: number;
  code: string;
  status: string;
  impact: string;
  detail?: string | null;
  priority: string;
  reportedAt: string;
  holdReason: string | null;
  waitingParts: PartLineView[];
  symptomOther: string | null;
  symptomCode: { name: string } | null;
  machine: { code: string; name: string };
  line: { code: string; name: string };
  primaryTech: Ref | null;
  helpers: Ref[];
  allowedActions: string[];
  myWorkingSince?: string | null;
  myManMin?: number;
}

const POLL_MS = 20_000;

// คิวงานช่าง (B8a, spec §10 #4 / §7) — phone-first. "รอรับงาน" = OPEN, everyone sees the same
// queue (no shifts); "งานของฉัน" = jobs I'm in. Order comes from the API (utils/repairQueue).
// Polls every 20 s (SSE = B10) — polling never counts as activity for the idle timeout.
@Component({
  selector: 'app-tech-queue',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="mx-auto flex max-w-2xl flex-col gap-4">
      <div class="animate-fade-up">
        <h2 class="page-title">สวัสดี คุณ{{ firstName }}</h2>
        <p class="text-muted">{{ open.length ? 'มีงานรอรับ ' + open.length + ' งาน' : 'ไม่มีงานรอรับ' }}</p>
      </div>

      <div class="grid animate-fade-up grid-cols-2 gap-2 rounded-[20px] bg-soft p-1" role="tablist">
        <button type="button" role="tab" class="h-11 rounded-2xl text-sm font-semibold" [class]="tab === 'open' ? 'bg-white shadow-sm' : 'text-muted'" [attr.aria-selected]="tab === 'open'" (click)="setTab('open')">
          รอรับงาน · {{ open.length }}
        </button>
        <button type="button" role="tab" class="h-11 rounded-2xl text-sm font-semibold" [class]="tab === 'mine' ? 'bg-white shadow-sm' : 'text-muted'" [attr.aria-selected]="tab === 'mine'" (click)="setTab('mine')">
          งานของฉัน · {{ mine.length }}
        </button>
      </div>

      @if (!loaded) {
        <p class="text-muted">กำลังโหลด...</p>
      } @else if (tab === 'open') {
        @for (r of open; track r.id) {
          <article class="card animate-fade-up p-4" [class]="r.impact === 'LINE_STOP' ? 'border-2 border-danger bg-danger-tint/40' : ''" [attr.aria-label]="r.code">
            <div class="flex flex-wrap items-center gap-2">
              @if (r.impact === 'LINE_STOP') {
                <span class="badge bg-danger text-white">เครื่องหยุด</span>
              } @else {
                <span class="badge" [class]="prio(r).cls">{{ prio(r).label }}</span>
              }
              <span class="text-sm" [class]="r.impact === 'LINE_STOP' ? 'font-semibold text-danger' : 'text-muted'">{{ wait(r.reportedAt) }}</span>
              <span class="ml-auto font-mono text-xs text-muted">{{ r.code }}</span>
            </div>
            <a class="mt-2 block" [routerLink]="['/app/repairs', r.id]">
              <p class="font-mono text-lg font-bold">{{ r.machine.code }}</p>
              <p class="text-sm text-muted">{{ symptom(r) }} · {{ r.line.code }} {{ r.line.name }}</p>
            </a>
            @if (r.allowedActions.includes('claim')) {
              <button type="button" class="mt-3 h-12 w-full text-base" [class]="r.impact === 'LINE_STOP' ? 'btn-primary bg-danger' : 'btn-primary'" [disabled]="busy === r.id" (click)="claim(r)">รับงานนี้</button>
            }
          </article>
        } @empty {
          <div class="card p-6 text-center text-muted">ไม่มีงานรอรับ</div>
        }
      } @else {
        @for (r of mine; track r.id) {
          <article class="card animate-fade-up p-4" [attr.aria-label]="r.code">
            <div class="flex flex-wrap items-center gap-2">
              <span class="badge" [class]="badge(r.status).cls">{{ badge(r.status).label }}</span>
              @if (r.impact === 'LINE_STOP') {
                <span class="badge bg-danger-tint text-danger">เครื่องหยุด</span>
              }
              @if (r.myWorkingSince) {
                <span class="flex items-center gap-1.5 text-sm font-semibold text-success-ink"><span class="h-2 w-2 rounded-full bg-success-dot"></span>{{ timer(r.myWorkingSince) }}</span>
              }
              <span class="ml-auto font-mono text-xs text-muted">{{ r.code }}</span>
            </div>
            <p class="mt-2 font-mono text-lg font-bold">{{ r.machine.code }}</p>
            <p class="text-sm text-muted">{{ symptom(r) }} · {{ team(r) }}</p>
            @if (r.status === 'ON_HOLD' && r.holdReason) {
              <p class="mt-2 rounded-xl bg-hold-tint px-3 py-1.5 text-sm text-hold-ink">รอ: {{ r.holdReason }}@if (r.waitingParts.length) {<span class="block">อะไหล่: {{ parts(r.waitingParts) }}</span>}</p>
            }
            <a class="btn-ghost mt-3 h-11 w-full text-sm" [routerLink]="['/app/job', r.id]">เปิดงาน →</a>
          </article>
        } @empty {
          <div class="card p-6 text-center text-muted">ยังไม่มีงานของคุณ — รับงานจากแท็บ "รอรับงาน"</div>
        }
      }
    </div>
  `,
})
export class TechQueueComponent implements OnInit, OnDestroy {
  parts = partsSummary;
  open: QueueRow[] = [];
  mine: QueueRow[] = [];
  loaded = false;
  tab: 'open' | 'mine' = 'open';
  busy: number | null = null;
  now = Date.now();
  private timers: ReturnType<typeof setInterval>[] = [];

  constructor(private notes: NotificationService, private http: HttpClient, private auth: AuthService, private router: Router, private route: ActivatedRoute) {}
  private sub?: Subscription;

  get firstName() {
    return (this.auth.currentUser?.name ?? '').split(' ')[0];
  }
  badge = repairStatusBadge;
  prio = (r: QueueRow) => priorityBadge(r.priority, r.impact === 'LINE_STOP');
  wait = (iso: string) => waitLabel(iso, this.now);
  timer = (iso: string) => formatDuration(this.now - Date.parse(iso));
  symptom = (r: QueueRow) => symptomText(r) || '—';
  team(r: QueueRow) {
    const me = this.auth.currentUser?.id;
    const names = [r.primaryTech, ...r.helpers].filter((u): u is Ref => !!u).map((u) => (u.id === me ? 'คุณ' : u.name.split(' ')[0]));
    return names.join(' + ') || '—';
  }

  ngOnInit() {
    this.sub = this.notes.fresh.subscribe(() => this.load()); // B10: a new notification → reload now
    this.tab = this.route.snapshot.queryParamMap.get('tab') === 'mine' ? 'mine' : 'open';
    this.load();
    this.timers.push(setInterval(() => this.load(), POLL_MS));
    this.timers.push(setInterval(() => (this.now = Date.now()), 1000));
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.timers.forEach(clearInterval);
  }

  setTab(t: 'open' | 'mine') {
    this.tab = t;
    this.router.navigate([], { queryParams: { tab: t === 'mine' ? 'mine' : null }, replaceUrl: true });
  }

  load() {
    this.http.get<{ open: QueueRow[]; mine: QueueRow[] }>(`${config.apiServer}/api/repair/queue`).subscribe({
      next: (res) => {
        this.open = res.open;
        this.mine = res.mine;
        this.loaded = true;
        this.now = Date.now();
      },
      error: (err) => {
        this.loaded = true;
        AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดคิวงานไม่สำเร็จ', icon: 'error' });
      },
    });
  }

  // Claim straight from the queue, then open the job page (spec §7: first to take it = primary).
  async claim(r: QueueRow) {
    const res = await AppSwal.fire({ title: 'รับงาน ' + r.machine.code, text: 'รับงานนี้ — คุณจะเป็นช่างหลัก', icon: 'question', showCancelButton: true, confirmButtonText: 'รับงาน', cancelButtonText: 'ยกเลิก' });
    if (!res.isConfirmed) return;
    this.busy = r.id;
    try {
      await firstValueFrom(this.http.post(`${config.apiServer}/api/repair/${r.id}/action`, { action: 'claim' }));
      this.router.navigate(['/app/job', r.id]);
    } catch (err: any) {
      // someone else took it first: 409 (same instant) or 403 (already ASSIGNED → no claim)
      const taken = err.status === 409 || err.status === 403;
      AppSwal.fire({ title: 'รับงานไม่สำเร็จ', text: taken ? 'มีช่างคนอื่นรับงานนี้ไปแล้ว' : err.error?.message || 'บันทึกไม่สำเร็จ', icon: 'warning' });
      this.load();
    } finally {
      this.busy = null;
    }
  }
}
