import { ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Subscription, firstValueFrom } from 'rxjs';
import { NotificationService } from '../services/notification.service';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { formatDuration } from '../shared/format-duration';
import { UserAvatarComponent } from '../shared/user-avatar/user-avatar.component';
import { roleLabel } from '../shared/roles';
import { boardCardMeta } from '../shared/repair';
import { PartLineView, partsSummary } from '../shared/repair-parts';
import { Ref, RepairDetail } from './repair-types';
import { RepairActionsComponent } from './repair-actions.component';

interface Card {
  id: number;
  code: string;
  status: string;
  impact: string;
  priority: string;
  reportedAt: string;
  stoppedAt: string;
  lastDoneAt: string | null;
  reworkCount: number;
  holdReason: string | null;
  waitingParts: PartLineView[];
  symptomOther: string | null;
  symptomCode: { name: string } | null;
  machine: { code: string; name: string };
  line: { code: string; name: string };
  primaryTech: Ref | null;
  helpers: Ref[];
  workingIds: number[];
  allowedActions: string[];
}
interface TechLoad {
  user: Ref;
  role: string | null;
  holding: number;
  primaryCount: number;
  helperCount: number;
  working: { requestId: number; code: string } | null;
}
interface Board {
  escalateMin: number;
  summary: { stopped: { count: number; longestSince: string | null }; open: { count: number; overdue: number }; working: { repair: number; hold: number }; done: { count: number } };
  columns: { open: Card[]; working: Card[]; hold: Card[]; done: Card[] };
  technicians: TechLoad[];
  photoIds: number[]; // B19 — users on this board who have a photo
}

const POLL_MS = 20_000;
const COLUMNS = [
  { key: 'open', label: 'รอรับเรื่อง' },
  { key: 'working', label: 'กำลังซ่อม' },
  { key: 'hold', label: 'รออะไหล่' },
  { key: 'done', label: 'รอยืนยัน' },
] as const;

// บอร์ดงานซ่อม (B9a, spec §10 #6) — leader / supervisor, PC or big screen. Columns by status in
// queue order (API: utils/repairBoard), technician load, assign / transfer by button (shared
// app-repair-actions modal) or by dragging a card onto a technician. Polls every 20 s (B10: SSE).
@Component({
  selector: 'app-repair-board',
  standalone: true,
  imports: [RouterLink, CdkDropListGroup, CdkDropList, CdkDrag, RepairActionsComponent, UserAvatarComponent],
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">บอร์ดงานซ่อม</h2>
        <span class="badge gap-1.5 bg-success-tint text-success-ink"><span class="h-2 w-2 rounded-full bg-success-dot"></span>อัปเดตทุก 20 วินาที</span>
        <a class="btn-primary ml-auto h-11 px-5" routerLink="/app/repairs/new">+ แจ้งซ่อม</a>
      </div>

      @if (b; as b) {
        <div class="grid animate-fade-up grid-cols-2 gap-3 lg:grid-cols-4" aria-label="สรุป">
          <div class="rounded-[22px] p-4" [class]="b.summary.stopped.count ? 'bg-danger text-white' : 'card'">
            <p class="text-3xl font-bold">{{ b.summary.stopped.count }}</p>
            <p class="font-semibold">เครื่องหยุด</p>
            <p class="text-xs opacity-80">{{ b.summary.stopped.longestSince ? 'นานสุด ' + timer(b.summary.stopped.longestSince) : 'ไม่มีเครื่องหยุด' }}</p>
          </div>
          <div class="card p-4">
            <p class="text-3xl font-bold">{{ b.summary.open.count }}</p>
            <p class="font-semibold">รอรับเรื่อง</p>
            <p class="text-xs" [class]="b.summary.open.overdue ? 'font-semibold text-danger' : 'text-muted'">{{ b.summary.open.overdue ? b.summary.open.overdue + ' งานเกิน ' + b.escalateMin + ' นาที' : 'ไม่มีงานค้างนาน' }}</p>
          </div>
          <div class="card p-4">
            <p class="text-3xl font-bold">{{ b.summary.working.repair + b.summary.working.hold }}</p>
            <p class="font-semibold">กำลังดำเนินการ</p>
            <p class="text-xs text-muted">ซ่อม {{ b.summary.working.repair }} · รออะไหล่ {{ b.summary.working.hold }}</p>
          </div>
          <div class="card p-4">
            <p class="text-3xl font-bold">{{ b.summary.done.count }}</p>
            <p class="font-semibold">รอยืนยัน</p>
            <p class="text-xs text-muted">จากหัวหน้าไลน์</p>
          </div>
        </div>

        <div class="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_280px]" cdkDropListGroup>
          <!-- phone: one column at a time, swipe sideways (spec §10) -->
          <div class="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
            @for (col of columns; track col.key) {
              <section class="flex w-[85%] shrink-0 snap-start flex-col gap-2 rounded-[24px] bg-soft p-3 lg:w-auto" [attr.aria-label]="col.label"
                cdkDropList [cdkDropListData]="col.key" [cdkDropListSortingDisabled]="true" [cdkDropListEnterPredicate]="noDrop">
                <h3 class="flex items-center gap-2 px-1 font-bold">{{ col.label }} <span class="badge bg-white text-muted">{{ b.columns[col.key].length }}</span></h3>
                @for (c of b.columns[col.key]; track c.id) {
                  <article class="card cursor-grab p-3 text-sm" [class]="c.impact === 'LINE_STOP' && c.status !== 'DONE' ? 'border-2 border-danger' : ''" [attr.aria-label]="c.code"
                    cdkDrag [cdkDragData]="c" [cdkDragDisabled]="!c.allowedActions.includes('assign')" (cdkDragStarted)="dragging = true" (cdkDragEnded)="dragging = false">
                    <p class="truncate text-xs font-semibold" [class]="c.impact === 'LINE_STOP' && c.status !== 'DONE' ? 'text-danger' : overdue(c) ? 'text-danger' : 'text-muted'">{{ meta(c) }}</p>
                    <a class="mt-1 block" [routerLink]="['/app/repairs', c.id]">
                      <span class="flex items-baseline gap-2">
                        <span class="font-mono font-bold">{{ c.machine.code }}</span>
                        <span class="ml-auto font-mono text-[11px] whitespace-nowrap text-muted">{{ c.code }}</span>
                      </span>
                      <span class="block truncate text-xs text-muted">{{ c.symptomCode?.name || c.symptomOther }} · {{ c.line.code }}</span>
                    </a>
                    @if (c.status === 'ON_HOLD' && c.holdReason) {
                      <p class="mt-1 truncate rounded-lg bg-hold-tint px-2 py-1 text-xs text-hold-ink" [title]="holdText(c)">{{ holdText(c) }}</p>
                    }
                    @if (team(c).length || c.allowedActions.includes('assign')) {
                      <div class="mt-2 flex items-center gap-1">
                        @for (u of team(c); track u.id) {
                          <app-user-avatar [userId]="u.id" [name]="u.name" [hasPhoto]="hasPhoto(u.id)" class="h-7 w-7 text-[11px]" [class]="c.workingIds.includes(u.id) ? 'bg-success-tint text-success-ink ring-2 ring-success-dot' : 'bg-primary-tint text-primary'" />
                        }
                        @if (c.allowedActions.includes('assign') && c.status !== 'DONE') {
                          <button type="button" class="btn-ghost ml-auto h-8 px-3 text-xs" (click)="assign(c)">{{ c.status === 'OPEN' ? 'มอบหมายช่าง' : 'โอนงาน' }}</button>
                        }
                      </div>
                    }
                  </article>
                } @empty {
                  <p class="px-1 text-xs text-muted">ไม่มีงาน</p>
                }
              </section>
            }
          </div>

          <section class="card p-4" aria-label="ภาระงานของช่าง">
            <h3 class="mb-1 font-bold">ภาระงานของช่าง</h3>
            <p class="mb-2 text-xs text-muted">ลากการ์ดมาวางที่ชื่อช่างเพื่อมอบหมาย / โอนงาน</p>
            @for (t of b.technicians; track t.user.id) {
              <div class="flex items-center gap-2 rounded-2xl border-2 border-transparent p-2" [attr.aria-label]="t.user.name"
                cdkDropList [cdkDropListData]="t" [cdkDropListSortingDisabled]="true" (cdkDropListDropped)="dropOnTech($event, t)">
                <app-user-avatar [userId]="t.user.id" [name]="t.user.name" [hasPhoto]="hasPhoto(t.user.id)" class="h-9 w-9 text-xs" [class]="t.working ? 'bg-success-tint text-success-ink ring-2 ring-success-dot' : 'bg-soft text-muted'" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold">{{ t.user.name }}</span>
                  <span class="block truncate text-xs text-muted">{{ loadLabel(t) }}</span>
                </span>
              </div>
            }
          </section>
        </div>

        @if (selected) {
          <app-repair-actions #acts [r]="selected" (changed)="afterAction()" />
        }
      } @else {
        <p class="text-muted">กำลังโหลด...</p>
      }
    </div>
  `,
  styles: [
    `
      .cdk-drag-preview { box-shadow: 0 18px 36px rgba(28, 34, 51, 0.2); border-radius: 20px; }
      .cdk-drag-placeholder { opacity: 0.35; }
      [aria-label='ภาระงานของช่าง'] .cdk-drop-list-receiving { border-color: var(--color-primary); border-style: dashed; }
      [aria-label='ภาระงานของช่าง'] .cdk-drop-list-dragging { border-color: var(--color-primary); background: var(--color-primary-tint); }
    `,
  ],
})
export class RepairBoardComponent implements OnInit, OnDestroy {
  holdText = (c: { holdReason: string | null; waitingParts?: PartLineView[] }) => [c.holdReason, partsSummary(c.waitingParts ?? [])].filter(Boolean).join(' · รอ: ');
  @ViewChild('acts') acts?: RepairActionsComponent;
  readonly columns = COLUMNS;
  b: Board | null = null;
  selected: RepairDetail | null = null;
  dragging = false;
  now = Date.now();
  private timers: ReturnType<typeof setInterval>[] = [];

  constructor(private notes: NotificationService, private http: HttpClient, private cdr: ChangeDetectorRef) {}
  private sub?: Subscription;

  meta = (c: Card) => boardCardMeta(c, this.now);
  timer = (iso: string) => formatDuration(this.now - Date.parse(iso));
  hasPhoto = (id: number) => !!this.b?.photoIds?.includes(id);
  noDrop = () => false; // columns only give cards away; they never receive
  overdue = (c: Card) => !!this.b && c.status === 'OPEN' && this.now - Date.parse(c.reportedAt) > this.b.escalateMin * 60000;
  team = (c: Card) => [c.primaryTech, ...c.helpers].filter((u): u is Ref => !!u);
  loadLabel(t: TechLoad) {
    const role = t.role && t.role !== 'TECHNICIAN' ? roleLabel(t.role) + ' · ' : '';
    const now = t.working ? `กำลังทำ ${t.working.code} · ` : '';
    return `${role}${now}${t.holding ? 'ถือ ' + t.holding + ' งาน' : 'ว่าง'}`;
  }

  ngOnInit() {
    this.sub = this.notes.fresh.subscribe(() => !this.dragging && !this.acts?.modal && this.fetch()); // B10: a new notification → reload now
    this.fetch();
    this.timers.push(setInterval(() => !this.dragging && !this.acts?.modal && this.fetch(), POLL_MS));
    this.timers.push(setInterval(() => (this.now = Date.now()), 1000));
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.timers.forEach(clearInterval);
  }

  fetch() {
    this.http.get<Board>(`${config.apiServer}/api/repair/board`).subscribe({
      next: (res) => {
        this.b = res;
        this.now = Date.now();
      },
      error: (err) => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || 'โหลดบอร์ดไม่สำเร็จ', icon: 'error' }),
    });
  }

  // Button: the same assign / transfer modal as the detail page (needs the full request).
  async assign(c: Card) {
    try {
      const res = await firstValueFrom(this.http.get<{ result: RepairDetail }>(`${config.apiServer}/api/repair/${c.id}`));
      this.selected = res.result;
      this.cdr.detectChanges();
      this.acts?.run('assign');
    } catch (err: any) {
      AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดใบไม่สำเร็จ', icon: 'error' });
    }
  }

  afterAction() {
    this.selected = null;
    this.fetch();
  }

  // Drag: card → technician. OPEN = assign; otherwise a transfer that asks whether the current
  // primary stays on as a helper (same choice as the modal, B7).
  async dropOnTech(ev: CdkDragDrop<TechLoad>, t: TechLoad) {
    const c = ev.item.data as Card;
    this.dragging = false;
    if (!c || c.primaryTech?.id === t.user.id) return;
    const transfer = c.status !== 'OPEN' && !!c.primaryTech;
    const res = await AppSwal.fire({
      title: transfer ? `โอน ${c.machine.code} ให้ ${t.user.name}` : `มอบหมาย ${c.machine.code} ให้ ${t.user.name}`,
      text: transfer ? `ช่างหลักตอนนี้: ${c.primaryTech!.name}` : c.code,
      icon: 'question',
      ...(transfer ? { input: 'checkbox' as const, inputValue: 0, inputPlaceholder: `ให้ ${c.primaryTech!.name} อยู่ต่อเป็นผู้ช่วย` } : {}),
      showCancelButton: true,
      confirmButtonText: transfer ? 'โอนงาน' : 'มอบหมาย',
      cancelButtonText: 'ยกเลิก',
    });
    if (!res.isConfirmed) return;
    try {
      await firstValueFrom(this.http.post(`${config.apiServer}/api/repair/${c.id}/action`, { action: 'assign', techId: t.user.id, keepAsHelper: transfer && res.value === 1 }));
      AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
    } catch (err: any) {
      AppSwal.fire({ title: 'บันทึกไม่สำเร็จ', text: err.error?.message || 'บันทึกไม่สำเร็จ', icon: 'error' });
    }
    this.fetch();
  }
}
