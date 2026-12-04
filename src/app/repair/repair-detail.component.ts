import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { departmentLabel, lineLabel } from '../shared/master-label';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { ACTION_LABELS, TEAM_ACTIONS, impactLabel, isOnJob, minutesLabel, photoStageLabel, segmentStyle, segmentTotals, segmentWidths, showDateTime, stepIndex, timelineText } from '../shared/repair';
import { ModalComponent } from '../shared/modal/modal.component';
import { formatDMY } from '../shared/date-format';
import { deductedLabel } from '../shared/calendar-day';
import { RepairDetail } from './repair-types';
import { RepairActionsComponent } from './repair-actions.component';
import { RepairTeamCardComponent } from './repair-team-card.component';
import { RepairWorkLogsComponent } from './repair-work-logs.component';
import { partLineText, partsSummary } from '../shared/repair-parts';
import { UserAvatarComponent } from '../shared/user-avatar/user-avatar.component';
import { exportExcel } from '../shared/excel-io';

const TEAM = new Set<string>(TEAM_ACTIONS);

// รายละเอียดใบแจ้งซ่อม (B6b) — info, Downtime (2 values + deducted days), result, photos,
// team (B7), status timeline and the buttons the API allows (repairFlow.allowedActions).
// Actions + modals live in app-repair-actions (shared with the job page, B8a).
@Component({
  selector: 'app-repair-detail',
  standalone: true,
  imports: [RouterLink, RepairActionsComponent, RepairTeamCardComponent, RepairWorkLogsComponent, ModalComponent, UserAvatarComponent],
  template: `
    @if (r; as r) {
      <div class="flex flex-col gap-4">
        <div class="flex animate-fade-up flex-wrap items-center gap-3">
          <button type="button" class="btn-ghost h-10 w-10 p-0" aria-label="กลับ" (click)="back()">‹</button>
          <h2 class="page-title font-mono">{{ r.code }}</h2>
          <span class="badge" [class]="status.cls">{{ status.label }}</span>
          <span class="badge" [class]="prio.cls">{{ prio.label }}</span>
          @if (r.reworkCount) {
            <span class="badge bg-danger-tint text-danger">ตีกลับ {{ r.reworkCount }} ครั้ง</span>
          }
          <!-- B26: this request as .xlsx / an A4 page to print or save as PDF (new tab) -->
          <span class="ml-auto flex flex-wrap gap-2">
            <button type="button" class="btn-ghost h-10 px-4 text-sm" (click)="exportExcel()">Export Excel</button>
            <a class="btn-ghost h-10 px-4 text-sm" [href]="'print/repair/' + r.id" target="_blank" rel="noopener">พิมพ์ / PDF</a>
            @if (inJob) {
              <a class="btn-ghost h-10 px-4 text-sm" [routerLink]="['/app/job', r.id]">เปิดหน้ากำลังซ่อม →</a>
            }
          </span>
        </div>

        @if (topActions.length) {
          <div class="flex animate-fade-up flex-wrap gap-2" aria-label="การดำเนินการ">
            @for (a of topActions; track a) {
              <button type="button" class="h-11 px-5 text-sm" [class]="mainAction(a) ? 'btn-primary' : a === 'cancel' || a === 'rework' ? 'btn-danger' : 'btn-ghost'" (click)="acts.run(a)">
                {{ label(a) }}
              </button>
            }
          </div>
        }

        <div class="grid animate-fade-up grid-cols-2 gap-3 md:grid-cols-4" aria-label="สรุปเวลา">
          <div class="rounded-[22px] p-4" [class]="r.downtime?.countsAsDowntime ? 'bg-danger-tint text-danger' : 'card'">
            <p class="text-xs" [class.text-muted]="!r.downtime?.countsAsDowntime">{{ r.downtime?.countsAsDowntime ? 'Downtime สุทธิ' : 'ระยะเวลาซ่อม' }}</p>
            <p class="text-2xl font-bold">{{ r.downtime ? minutes(r.downtime.netMin) : '—' }}</p>
            <p class="text-xs opacity-80">{{ r.downtime?.isFinal ? 'หยุด → ซ่อมเสร็จล่าสุด' : r.downtime ? 'นับถึงตอนนี้' : 'ยกเลิก' }}</p>
          </div>
          <div class="card p-4">
            <p class="text-xs text-muted">Response time</p>
            <p class="text-2xl font-bold">{{ r.timing.responseMin == null ? '—' : minutes(r.timing.responseMin) }}</p>
            <p class="text-xs text-muted">{{ r.firstAssignedAt ? 'แจ้ง ' + hhmm(r.reportedAt) + ' → รับ ' + hhmm(r.firstAssignedAt) : 'ยังไม่มีคนรับ' }}</p>
          </div>
          <div class="card p-4">
            <p class="text-xs text-muted">Man-hour รวม</p>
            <p class="text-2xl font-bold">{{ minutes(r.manHourMin) }}</p>
            <p class="text-xs text-muted">ช่าง {{ r.team.length }} คน</p>
          </div>
          <div class="card p-4">
            <p class="text-xs text-muted">รอบการซ่อม</p>
            <p class="text-2xl font-bold">{{ r.timing.rounds }} รอบ</p>
            <p class="text-xs text-muted">{{ r.reworkCount ? 'ตีกลับ ' + r.reworkCount + ' ครั้ง' : 'ไม่มีตีกลับ' }}@if (r.timing.holdMin) { · รออะไหล่ {{ minutes(r.timing.holdMin) }}}</p>
          </div>
        </div>

        <div class="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div class="flex flex-col gap-5">
            <section class="card animate-fade-up p-5">
              <h3 class="mb-3 text-lg font-bold">ข้อมูลที่แจ้ง</h3>
              <dl class="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <div><dt class="text-muted">เครื่องจักร</dt><dd><span class="font-mono font-semibold">{{ r.machine.code }}</span> · {{ r.machine.name }}</dd></div>
                <div><dt class="text-muted">ไลน์ / แผนกที่แจ้ง</dt><dd>{{ lineText }} · {{ deptText }}</dd></div>
                <div><dt class="text-muted">ผลกระทบ</dt><dd [class.font-semibold]="r.impact === 'LINE_STOP'" [class.text-danger]="r.impact === 'LINE_STOP'">{{ impact(r.impact) }}</dd></div>
                @if (r.impact === 'MODIFY') {
                  <div><dt class="text-muted">Breakdown</dt><dd class="text-muted">ไม่คิด (Job modify)</dd></div>
                } @else {
                  <div><dt class="text-muted">อาการ</dt><dd>{{ r.symptomCode?.name || r.symptomOther }}@if (!r.symptomCode) {<span class="text-muted"> (อื่นๆ)</span>}</dd></div>
                  <div><dt class="text-muted">เวลาเครื่องหยุด</dt><dd>{{ when(r.stoppedAt) }}</dd></div>
                }
                <div><dt class="text-muted">แจ้งเมื่อ / ผู้แจ้ง</dt><dd class="flex flex-wrap items-center gap-x-1.5">{{ when(r.reportedAt) }} · <app-user-avatar [userId]="r.reportedBy.id" [name]="r.reportedBy.name" [hasPhoto]="hasPhoto(r.reportedBy.id)" class="h-6 w-6 bg-primary-tint text-[10px] text-primary" />{{ r.reportedBy.name }}</dd></div>
                <div><dt class="text-muted">{{ r.impact === 'MODIFY' ? 'จุดที่ติดตั้ง' : 'จุดที่เสียที่แจ้ง' }}</dt><dd>{{ r.reportedComponent?.name || '—' }}</dd></div>
                <div><dt class="text-muted">ช่างหลัก</dt><dd class="flex items-center gap-1.5">@if (r.primaryTech; as t) {<app-user-avatar [userId]="t.id" [name]="t.name" [hasPhoto]="hasPhoto(t.id)" class="h-6 w-6 bg-primary-tint text-[10px] text-primary" />{{ t.name }}} @else {—}</dd></div>
                @if (r.detail) {
                  <div class="sm:col-span-2"><dt class="text-muted">{{ r.impact === 'MODIFY' ? 'รายละเอียดงาน' : 'รายละเอียด' }}</dt><dd class="whitespace-pre-line">{{ r.detail }}</dd></div>
                }
                @if (r.status === 'ON_HOLD' && r.holdReason) {
                  <div class="sm:col-span-2 rounded-2xl bg-hold-tint px-4 py-2 text-hold-ink"><dt class="font-semibold">กำลังรอ</dt><dd>{{ r.holdReason }}</dd>@if (r.waitingParts.length) {<dd class="mt-1 text-sm">อะไหล่: {{ partsSummary(r.waitingParts) }}</dd>}</div>
                }
              </dl>
            </section>

            @if (r.actualComponent || r.causeCode || r.causeOther || r.actionOther) {
              <section class="card animate-fade-up p-5">
                <h3 class="mb-3 text-lg font-bold">{{ r.impact === 'MODIFY' ? 'ผลการทำงาน' : 'ผลการซ่อม' }}</h3>
                <dl class="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  @if (r.impact === 'MODIFY') {
                    <div><dt class="text-muted">จุดที่ติดตั้ง</dt><dd>{{ r.actualComponent?.name || '—' }}</dd></div>
                    <div class="sm:col-span-2"><dt class="text-muted">สิ่งที่ทำ</dt><dd class="whitespace-pre-line">{{ r.actionOther || '—' }}</dd></div>
                  } @else {
                    <div><dt class="text-muted">จุดเสียจริง</dt><dd>{{ r.actualComponent?.name || '—' }}</dd></div>
                    <div><dt class="text-muted">สาเหตุ</dt><dd>{{ r.causeCode?.name || r.causeOther || '—' }}</dd></div>
                    <div><dt class="text-muted">การแก้ไข</dt><dd>{{ r.actionCode?.name || r.actionOther || '—' }}</dd></div>
                  }
                  <div><dt class="text-muted">ซ่อมเสร็จล่าสุด</dt><dd>{{ when(r.lastDoneAt) }}</dd></div>
                  @if (r.prevention) {
                    <div class="sm:col-span-2"><dt class="text-muted">มาตรการป้องกัน</dt><dd class="whitespace-pre-line">{{ r.prevention }}</dd></div>
                  }
                </dl>
              </section>
            }

            @if (r.parts.used.length || r.parts.waitingRounds.length) {
              <section class="card animate-fade-up p-5" aria-label="อะไหล่">
                <h3 class="mb-3 text-lg font-bold">อะไหล่</h3>
                <p class="text-sm font-semibold">ที่ใช้</p>
                @if (r.parts.used.length) {
                  <ul class="mb-3 list-disc pl-5 text-sm">
                    @for (l of r.parts.used; track l.id) {
                      <li>{{ partText(l) }}</li>
                    }
                  </ul>
                } @else {
                  <p class="mb-3 text-sm text-muted">{{ r.lastDoneAt ? 'ไม่ได้ใช้อะไหล่' : 'ยังไม่ได้บันทึก (บันทึกตอนซ่อมเสร็จ)' }}</p>
                }
                @if (r.parts.waitingRounds.length) {
                  <p class="text-sm font-semibold">ที่รอ ({{ r.parts.waitingRounds.length }} ครั้ง)</p>
                  <ol class="flex flex-col gap-2 text-sm">
                    @for (w of r.parts.waitingRounds; track w.statusLogId) {
                      <li class="rounded-xl bg-soft px-3 py-2">
                        <span class="text-xs text-muted">{{ when(w.at) }}{{ w.note ? ' · ' + w.note : '' }}</span>
                        <span class="block">{{ partsSummary(w.lines) }}</span>
                      </li>
                    }
                  </ol>
                }
              </section>
            }

            @if (photoUrls.length) {
              <section class="card animate-fade-up p-5">
                <h3 class="mb-3 text-lg font-bold">รูป</h3>
                <div class="flex flex-wrap gap-3">
                  <!-- click = viewer modal (user 2026-11-30); full size → new tab from inside the viewer -->
                  @for (p of photoUrls; track p.id; let i = $index) {
                    <button type="button" class="block cursor-pointer text-left" [attr.aria-label]="'ดูรูป ' + (i + 1) + ' ' + stageLabel(p.stage)" (click)="viewer = i">
                      <img [src]="p.url" alt="" class="h-28 w-28 rounded-xl object-cover transition hover:ring-2 hover:ring-primary/50" />
                      <span class="mt-1 block text-center text-xs text-muted">{{ stageLabel(p.stage) }}</span>
                    </button>
                  }
                </div>
              </section>
            }
          </div>

          <div class="flex flex-col gap-5">
            @if (r.team.length || r.allowedActions.includes('join')) {
              <app-repair-team-card [r]="r" (act)="acts.run($event)" (remove)="acts.removeHelper($event)" />
            }
            @if (r.workLogs.length) {
              <app-repair-work-logs [r]="r" (changed)="load()" />
            }

            @if (r.downtime; as d) {
              <section class="card animate-fade-up p-5">
                <h3 class="mb-3 text-lg font-bold">{{ d.countsAsDowntime ? 'Downtime' : 'ระยะเวลาซ่อม' }}</h3>
                <div class="grid grid-cols-2 gap-3">
                  <div class="rounded-2xl bg-soft p-3">
                    <p class="text-xs text-muted">ตามปฏิทิน</p>
                    <p class="text-xl font-bold">{{ minutes(d.grossMin) }}</p>
                  </div>
                  <div class="rounded-2xl p-3" [class]="d.countsAsDowntime ? 'bg-danger-tint text-danger' : 'bg-soft'">
                    <p class="text-xs" [class.text-muted]="!d.countsAsDowntime">สุทธิ (หักวันหยุด)</p>
                    <p class="text-xl font-bold">{{ minutes(d.netMin) }}</p>
                  </div>
                </div>
                <p class="mt-2 text-xs text-muted">{{ d.isFinal ? 'เวลาเครื่องหยุด → ซ่อมเสร็จครั้งล่าสุด' : 'ยังไม่ซ่อมเสร็จ — นับถึงตอนนี้' }}@if (!d.countsAsDowntime) { · ไม่นับใน KPI Downtime ({{ r.impact === 'MODIFY' ? 'Job modify' : 'ไม่ใช่ Line stop' }})}</p>
                @if (r.segments.length) {
                  <p class="mt-3 text-sm font-semibold">เวลาหายไปตรงไหน <span class="font-normal text-muted">(ตามปฏิทิน)</span></p>
                  <div class="mt-1.5 flex h-3 w-full overflow-hidden rounded-full bg-soft" aria-label="แถบเวลา">
                    @for (s of r.segments; track $index) {
                      <span class="h-full" [class]="seg(s.kind).cls" [style.width.%]="widths[$index]" [attr.title]="seg(s.kind).label + ' ' + minutes(s.minutes)"></span>
                    }
                  </div>
                  <ul class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    @for (s of totals; track s.kind) {
                      <li class="flex items-center gap-1.5"><span class="h-2 w-2 shrink-0 rounded-full" [class]="seg(s.kind).cls"></span>{{ seg(s.kind).label }} <span class="ml-auto text-muted">{{ minutes(s.minutes) }}</span></li>
                    }
                  </ul>
                }
                @if (d.deducted.length) {
                  <p class="mt-3 text-sm font-semibold">หักออก</p>
                  @for (x of d.deducted; track x.date) {
                    <p class="flex justify-between border-t border-line py-1.5 text-sm">
                      <span>{{ dmy(x.date) }} · {{ deductedLabel(x) }}</span>
                      <span class="text-muted">−{{ minutes(x.minutes) }}</span>
                    </p>
                  }
                }
              </section>
            }

            <section class="card animate-fade-up p-5">
              <h3 class="mb-3 text-lg font-bold">ประวัติ</h3>
              <ol class="relative ml-2 border-l-2 border-line" aria-label="ประวัติ">
                @for (e of r.timeline; track $index) {
                  <li class="mb-3 ml-4">
                    <span class="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full" [class]="e.kind === 'stopped' ? 'bg-danger' : e.kind === 'status' ? 'bg-primary' : 'bg-line-strong'"></span>
                    @if (e.kind === 'status') {
                      <span class="badge" [class]="badge(e.toStatus).cls">{{ text(e).title }}</span>
                    } @else {
                      <span class="text-sm font-semibold" [class.text-danger]="e.kind === 'stopped'">{{ text(e).title }}</span>
                    }
                    <span class="ml-1 text-xs text-muted">{{ when(e.at) }}@if (text(e).detail) { · {{ text(e).detail }}}</span>
                    @if (e.note) {
                      <p class="mt-1 text-sm whitespace-pre-line">{{ e.note }}</p>
                    }
                    @if (e.downtimeEnd) {
                      <p class="mt-1 text-xs font-semibold text-danger">จุดสิ้นสุด Downtime</p>
                    }
                  </li>
                }
              </ol>
            </section>
          </div>
        </div>
      </div>

      <app-repair-actions #acts [r]="r" (changed)="load()" />
    } @else if (notFound) {
      <div class="card mx-auto max-w-lg p-6">
        <h2 class="page-title">ไม่พบใบแจ้งซ่อม</h2>
        <p class="mt-2 text-muted">ใบนี้ไม่มีอยู่ หรือคุณไม่มีสิทธิ์ดู</p>
        <a routerLink="/app/repairs" class="btn-ghost mt-4">กลับไปรายการ</a>
      </div>
    } @else {
      <p class="text-muted">กำลังโหลด...</p>
    }

    <!-- photo viewer: ‹ › (and arrow keys) step through, full size opens in a new tab -->
    <app-modal [open]="viewer !== null" [wide]="true" [title]="viewerTitle" (close)="viewer = null">
      @if (viewer !== null && photoUrls[viewer]; as p) {
        <div class="relative flex items-center justify-center rounded-2xl bg-soft">
          <img [src]="p.url" [alt]="viewerTitle" class="max-h-[70vh] w-auto max-w-full rounded-2xl object-contain" />
          @if (photoUrls.length > 1) {
            <button type="button" class="absolute top-1/2 left-2 h-11 w-11 -translate-y-1/2 cursor-pointer rounded-full bg-ink/60 text-2xl text-white hover:bg-ink/80" aria-label="รูปก่อนหน้า" (click)="step(-1)">‹</button>
            <button type="button" class="absolute top-1/2 right-2 h-11 w-11 -translate-y-1/2 cursor-pointer rounded-full bg-ink/60 text-2xl text-white hover:bg-ink/80" aria-label="รูปถัดไป" (click)="step(1)">›</button>
          }
        </div>
        <div class="mt-4 flex justify-end">
          <a class="btn-ghost h-10 px-4 text-sm" [href]="p.url" target="_blank" rel="noopener">เปิดภาพเต็มในแท็บใหม่ ↗</a>
        </div>
      }
    </app-modal>
  `,
})
export class RepairDetailComponent implements OnInit, OnDestroy {
  partsSummary = partsSummary;
  partText = partLineText;
  exportExcel() {
    if (this.r) exportExcel(this.http, `${config.apiServer}/api/repair/${this.r.id}/export`, this.r.code);
  }
  r: RepairDetail | null = null;
  hasPhoto = (id: number) => !!this.r?.photoIds?.includes(id);
  notFound = false;
  photoUrls: { id: number; stage: string; url: string }[] = [];
  viewer: number | null = null; // index in photoUrls shown in the viewer modal
  stageLabel = photoStageLabel;
  private id = 0;

  get viewerTitle() {
    const p = this.viewer !== null ? this.photoUrls[this.viewer] : null;
    return p ? `รูป ${this.viewer! + 1} / ${this.photoUrls.length} · ${photoStageLabel(p.stage)}` : '';
  }
  step(delta: number) {
    if (this.viewer !== null) this.viewer = stepIndex(this.viewer, delta, this.photoUrls.length);
  }
  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    if (this.viewer === null) return;
    if (e.key === 'ArrowLeft') this.step(-1);
    else if (e.key === 'ArrowRight') this.step(1);
  }

  constructor(private http: HttpClient, private route: ActivatedRoute, private router: Router, private location: Location) {}

  // Came from somewhere in the app (list tab, board, queue, line…) → go back there with its state;
  // opened directly (link / notification in a new tab) → the list.
  back() {
    if (this.router.lastSuccessfulNavigation?.previousNavigation) this.location.back();
    else this.router.navigate(['/app/repairs']);
  }

  get status() {
    return repairStatusBadge(this.r?.status);
  }
  get prio() {
    return priorityBadge(this.r?.priority, this.r?.impact === 'LINE_STOP');
  }
  get lineText() {
    return lineLabel(this.r?.line);
  }
  get deptText() {
    return departmentLabel(this.r?.department);
  }
  get topActions() {
    return this.r?.allowedActions.filter((a) => !TEAM.has(a)) ?? [];
  }
  // I'm on the team of a job that still needs work → offer the mobile job page
  get inJob() {
    return !!this.r && isOnJob(this.r.status, this.r.allowedActions);
  }
  get widths() {
    return segmentWidths(this.r?.segments ?? []);
  }
  get totals() {
    return segmentTotals(this.r?.segments ?? []);
  }
  seg = segmentStyle;
  text = timelineText;
  hhmm = (iso: string | null) => (iso ? showDateTime(iso).slice(-5) : '—');
  label = (a: string) => ACTION_LABELS[a] ?? a;
  mainAction = (a: string) => ['claim', 'start', 'resume', 'done', 'confirm'].includes(a);
  badge = repairStatusBadge;
  impact = impactLabel;
  when = showDateTime;
  dmy = formatDMY;
  deductedLabel = deductedLabel;
  minutes = minutesLabel;

  // Subscribe (not snapshot): a link to another request from this page (e.g. "ตอนนี้คุณกำลังทำ
  // MR-…" in the team card) reuses this component — only the :id param changes.
  ngOnInit() {
    this.route.paramMap.subscribe((p) => {
      this.id = Number(p.get('id'));
      this.r = null;
      this.notFound = false;
      this.viewer = null;
      this.clearPhotos();
      this.load();
    });
  }

  ngOnDestroy() {
    this.clearPhotos();
  }

  private clearPhotos() {
    this.photoUrls.forEach((p) => URL.revokeObjectURL(p.url));
    this.photoUrls = [];
  }

  // Responses for a request we've already navigated away from are dropped (`id !== this.id`).
  load() {
    const id = this.id;
    this.http.get<{ result: RepairDetail }>(`${config.apiServer}/api/repair/${id}`).subscribe({
      next: (res) => {
        if (id !== this.id) return;
        this.r = res.result;
        this.loadPhotos();
      },
      error: (err) => {
        if (id !== this.id) return;
        if (err.status === 404) this.notFound = true;
        else AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดข้อมูลไม่สำเร็จ', icon: 'error' });
      },
    });
  }

  // Photos need the auth header → fetch as blobs (an <img src> can't send it).
  private loadPhotos() {
    const id = this.id;
    const have = new Set(this.photoUrls.map((p) => p.id));
    for (const a of this.r!.attachments.filter((x) => !have.has(x.id))) {
      this.http.get(`${config.apiServer}/api/repair/attachment/${a.id}`, { responseType: 'blob' }).subscribe({
        next: (blob) => {
          if (id !== this.id) return;
          this.photoUrls = [...this.photoUrls, { id: a.id, stage: a.stage, url: URL.createObjectURL(blob) }].sort((x, y) => x.id - y.id);
        },
      });
    }
  }
}
