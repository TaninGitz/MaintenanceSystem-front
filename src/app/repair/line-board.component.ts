import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { Subscription, firstValueFrom } from 'rxjs';
import { NotificationService } from '../services/notification.service';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { AuthService } from '../services/auth.service';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { formatDuration } from '../shared/format-duration';
import { machineTile, showDateTime, symptomText } from '../shared/repair';
import { Ref } from './repair-types';

interface LineRef { id: number; code: string; name: string }
interface Tile { id: number; code: string; name: string; status: string; requestId: number | null; since: string | null; onHold: boolean }
interface Row {
  id: number;
  code: string;
  status: string;
  impact: string;
  detail?: string | null;
  priority: string;
  reportedAt: string;
  lastDoneAt: string | null;
  symptomOther: string | null;
  symptomCode: { name: string } | null;
  causeCode?: { name: string } | null;
  causeOther?: string | null;
  actionCode?: { name: string } | null;
  actionOther?: string | null;
  machine: { code: string; name: string };
  primaryTech: Ref | null;
  helpers: Ref[];
  allowedActions?: string[];
}
interface Board { lines: LineRef[]; line: LineRef | null; machines: Tile[]; awaitingConfirm: Row[]; today: Row[] }

const POLL_MS = 20_000;
const FINISHED_SHOWN = 5; // closed / cancelled today shown before "แสดงทั้งหมด"
const LINE_KEY = 'lineBoard.lineId'; // per-device: a line tablet stays on its line

// หน้าไลน์ (B8b, spec §10 #2) — tablet at the line: report, confirm / rework finished repairs,
// today's requests of the line, machine tiles (status from the API, utils/lineBoard). Shows
// every request on the department's lines, whoever reported it (user 2026-11-21).
@Component({
  selector: 'app-line-board',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">{{ board?.line ? 'Line ' + board!.line!.code + ' · ' + board!.line!.name : 'หน้าไลน์' }}</h2>
        <a class="btn-ghost h-11 text-sm" routerLink="/app/layout">ผังโรงงาน</a>
        @if ((board?.lines?.length ?? 0) > 1) {
          <select class="field ml-auto h-11 w-auto" name="line" aria-label="เลือกไลน์" [ngModel]="board?.line?.id" (ngModelChange)="pickLine($event)">
            @for (l of board!.lines; track l.id) {
              <option [ngValue]="l.id">{{ l.code }} · {{ l.name }}</option>
            }
          </select>
        }
      </div>

      @if (!board) {
        <p class="text-muted">กำลังโหลด...</p>
      } @else if (!board.line) {
        <div class="card p-6 text-muted">แผนกของคุณยังไม่มีไลน์ — ให้ผู้ดูแลระบบเพิ่มที่ Master data</div>
      } @else {
        @if (canReport) {
          <a class="btn-primary h-16 animate-fade-up rounded-[22px] text-xl font-bold" routerLink="/app/repairs/new" [queryParams]="{ from: 'line' }">แจ้งซ่อม</a>
        }

        @if (board.awaitingConfirm.length) {
          <section class="card animate-fade-up p-5" aria-label="รอยืนยันรับเครื่อง">
            <h3 class="text-lg font-bold">รอยืนยันรับเครื่อง · {{ board.awaitingConfirm.length }}</h3>
            @for (r of board.awaitingConfirm; track r.id) {
              <div class="mt-3 rounded-2xl border border-line p-4" [attr.aria-label]="r.code">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono text-lg font-bold">{{ r.machine.code }}</span>
                  <a class="font-mono text-xs text-muted underline" [routerLink]="['/app/repairs', r.id]">{{ r.code }}</a>
                </div>
                <p class="mt-1 text-sm">ช่างกดซ่อมเสร็จ {{ hhmm(r.lastDoneAt) }} · {{ fix(r) }}</p>
                <p class="text-xs text-muted">{{ team(r) }}</p>
                @if (r.allowedActions?.includes('confirm')) {
                  <div class="mt-3 grid grid-cols-2 gap-2">
                    <button type="button" class="btn-danger h-12" [disabled]="busy === r.id" (click)="rework(r)">ตีกลับ</button>
                    <button type="button" class="btn-primary h-12" [disabled]="busy === r.id" (click)="confirm(r)">ยืนยัน ปิดงาน</button>
                  </div>
                } @else {
                  <p class="mt-2 text-xs text-muted">รอหัวหน้าแผนกเจ้าของไลน์ หรือ หัวหน้าแผนกที่แจ้ง เป็นผู้ยืนยัน</p>
                }
              </div>
            }
          </section>
        }

        <div class="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section class="card animate-fade-up p-5" aria-label="สถานะเครื่อง">
            <h3 class="mb-3 text-lg font-bold">สถานะเครื่อง</h3>
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
              @for (m of board.machines; track m.id) {
                <button type="button" class="flex min-h-[88px] flex-col items-start justify-between rounded-2xl p-3 text-left" [class]="tile(m).cls" [attr.aria-label]="m.code" (click)="openMachine(m)">
                  <span class="font-mono text-sm font-bold">{{ m.code }}</span>
                  <span class="text-sm font-semibold">{{ tile(m).label }}</span>
                  @if (m.status === 'STOPPED' && m.since) {
                    <span class="font-mono text-xs tabular-nums">{{ timer(m.since) }}</span>
                  }
                </button>
              } @empty {
                <p class="col-span-full text-sm text-muted">ไลน์นี้ยังไม่มีเครื่องจักร</p>
              }
            </div>
            <p class="mt-3 text-xs text-muted">แตะเครื่องเพื่อเปิดใบที่ค้างอยู่ หรือแจ้งซ่อมเครื่องนั้นทันที</p>
          </section>

          <section class="card animate-fade-up p-5" aria-label="งานซ่อมของไลน์วันนี้">
            <h3 class="mb-2 text-lg font-bold">งานซ่อมของไลน์วันนี้ <span class="text-sm font-normal text-muted">{{ board.today.length }} รายการ</span></h3>
            @for (r of todayShown; track r.id) {
              <a class="flex items-center gap-3 border-t border-line py-2.5" [routerLink]="['/app/repairs', r.id]">
                <span class="badge shrink-0" [class]="r.impact === 'LINE_STOP' ? 'bg-danger text-white' : prio(r).cls">{{ r.impact === 'LINE_STOP' ? 'หยุด' : prio(r).label }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block font-mono text-sm font-bold">{{ r.machine.code }}</span>
                  <span class="block truncate text-xs text-muted">{{ symptom(r) }} · แจ้ง {{ hhmm(r.reportedAt) }}</span>
                </span>
                <span class="badge shrink-0" [class]="badge(r.status).cls">{{ badge(r.status).label }}</span>
              </a>
            } @empty {
              <p class="text-sm text-muted">วันนี้ยังไม่มีงานซ่อม</p>
            }
            @if (todayHidden) {
              <button type="button" class="btn-ghost mt-2 h-10 w-full text-sm" (click)="showAllToday = true">แสดงงานที่ปิดแล้วทั้งหมด (อีก {{ todayHidden }} รายการ)</button>
            }
          </section>
        </div>
      }
    </div>
  `,
})
export class LineBoardComponent implements OnInit, OnDestroy {
  board: Board | null = null;
  busy: number | null = null;
  now = Date.now();
  private lineId: number | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];

  constructor(private notes: NotificationService, private http: HttpClient, private router: Router, private auth: AuthService) {}
  private sub?: Subscription;

  // every open request + the latest few finished ones (a busy day shouldn't push the page long)
  showAllToday = false;
  private get finishedToday() {
    return (this.board?.today ?? []).filter((r) => r.status === 'CLOSED' || r.status === 'CANCELLED');
  }
  get todayHidden() {
    return this.showAllToday ? 0 : Math.max(0, this.finishedToday.length - FINISHED_SHOWN);
  }
  get todayShown() {
    const today = this.board?.today ?? [];
    if (!this.todayHidden) return today;
    const keep = new Set(this.finishedToday.slice(0, FINISHED_SHOWN).map((r) => r.id));
    return today.filter((r) => !(r.status === 'CLOSED' || r.status === 'CANCELLED') || keep.has(r.id));
  }

  get canReport() {
    return this.auth.hasPermission('repair.create');
  }
  tile = (m: Tile) => machineTile(m.status, m.onHold);
  badge = repairStatusBadge;
  symptom = symptomText;
  prio = (r: Row) => priorityBadge(r.priority, r.impact === 'LINE_STOP');
  timer = (iso: string) => formatDuration(this.now - Date.parse(iso));
  hhmm = (iso: string | null) => (iso ? showDateTime(iso).slice(-5) : '—');
  fix = (r: Row) => [r.causeCode?.name || r.causeOther, r.actionCode?.name || r.actionOther].filter(Boolean).join(' · ') || '—';
  team(r: Row) {
    const helpers = r.helpers.map((h) => h.name).join(', ');
    return `ช่างหลัก ${r.primaryTech?.name ?? '—'}${helpers ? ' · ผู้ช่วย ' + helpers : ''}`;
  }

  ngOnInit() {
    this.sub = this.notes.fresh.subscribe(() => this.load()); // B10: a new notification → reload now
    try {
      this.lineId = Number(localStorage.getItem(LINE_KEY)) || null;
    } catch {
      this.lineId = null;
    }
    this.load();
    this.timers.push(setInterval(() => this.load(), POLL_MS));
    this.timers.push(setInterval(() => (this.now = Date.now()), 1000));
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.timers.forEach(clearInterval);
  }

  pickLine(id: number) {
    this.lineId = id;
    try {
      localStorage.setItem(LINE_KEY, String(id));
    } catch {
      /* private mode — the choice just isn't remembered */
    }
    this.load();
  }

  load() {
    const params: Record<string, string> = this.lineId ? { lineId: String(this.lineId) } : {};
    this.http.get<Board>(`${config.apiServer}/api/repair/line-board`, { params }).subscribe({
      next: (res) => {
        this.board = res;
        this.now = Date.now();
      },
      error: (err) => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || 'โหลดหน้าไลน์ไม่สำเร็จ', icon: 'error' }),
    });
  }

  // a machine with an open request → that request; otherwise report it straight away
  openMachine(m: Tile) {
    if (m.requestId) this.router.navigate(['/app/repairs', m.requestId]);
    else if (this.canReport) this.router.navigate(['/app/repairs/new'], { queryParams: { machine: m.code, from: 'line' } });
  }

  async confirm(r: Row) {
    const res = await AppSwal.fire({ title: 'ยืนยันรับเครื่อง ' + r.machine.code, text: 'เครื่องใช้งานได้แล้ว — ปิดงาน', icon: 'question', showCancelButton: true, confirmButtonText: 'ยืนยัน ปิดงาน', cancelButtonText: 'ยกเลิก' });
    if (res.isConfirmed) this.send(r, { action: 'confirm' }, 'ปิดงานแล้ว');
  }

  async rework(r: Row) {
    const res = await AppSwal.fire({
      title: 'ตีกลับ ' + r.machine.code,
      input: 'textarea',
      inputLabel: 'เหตุผลที่ตีกลับ',
      inputAttributes: { maxlength: '1000' },
      showCancelButton: true,
      confirmButtonText: 'ส่งตีกลับ',
      cancelButtonText: 'ยกเลิก',
      inputValidator: (v) => (v?.trim() ? null : 'กรุณาระบุเหตุผล'),
    });
    if (res.isConfirmed) this.send(r, { action: 'rework', reason: res.value }, 'ส่งกลับให้ช่างแล้ว');
  }

  private async send(r: Row, body: Record<string, unknown>, okText: string) {
    this.busy = r.id;
    try {
      await firstValueFrom(this.http.post(`${config.apiServer}/api/repair/${r.id}/action`, body));
      AppSwal.fire({ title: okText, icon: 'success', timer: 1300, showConfirmButton: false });
    } catch (err: any) {
      AppSwal.fire({ title: 'บันทึกไม่สำเร็จ', text: err.error?.message || 'บันทึกไม่สำเร็จ', icon: 'error' });
    } finally {
      this.busy = null;
      this.load();
    }
  }
}
