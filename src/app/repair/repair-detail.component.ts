import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { departmentLabel, lineLabel } from '../shared/master-label';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { ACTION_LABELS, TEAM_ACTIONS, impactLabel, isOnJob, minutesLabel, showDateTime } from '../shared/repair';
import { formatDMY } from '../shared/date-format';
import { deductedLabel } from '../shared/calendar-day';
import { RepairDetail } from './repair-types';
import { RepairActionsComponent } from './repair-actions.component';
import { RepairTeamCardComponent } from './repair-team-card.component';

const TEAM = new Set<string>(TEAM_ACTIONS);

// รายละเอียดใบแจ้งซ่อม (B6b) — info, Downtime (2 values + deducted days), result, photos,
// team (B7), status timeline and the buttons the API allows (repairFlow.allowedActions).
// Actions + modals live in app-repair-actions (shared with the job page, B8a).
@Component({
  selector: 'app-repair-detail',
  standalone: true,
  imports: [RouterLink, RepairActionsComponent, RepairTeamCardComponent],
  template: `
    @if (r; as r) {
      <div class="flex flex-col gap-4">
        <div class="flex animate-fade-up flex-wrap items-center gap-3">
          <a routerLink="/app/repairs" class="btn-ghost h-10 w-10 p-0" aria-label="กลับ">‹</a>
          <h2 class="page-title font-mono">{{ r.code }}</h2>
          <span class="badge" [class]="status.cls">{{ status.label }}</span>
          <span class="badge" [class]="prio.cls">{{ prio.label }}</span>
          @if (r.reworkCount) {
            <span class="badge bg-danger-tint text-danger">ตีกลับ {{ r.reworkCount }} ครั้ง</span>
          }
          @if (inJob) {
            <a class="btn-ghost ml-auto h-10 px-4 text-sm" [routerLink]="['/app/job', r.id]">เปิดหน้ากำลังซ่อม →</a>
          }
        </div>

        @if (topActions.length) {
          <div class="flex animate-fade-up flex-wrap gap-2" aria-label="การดำเนินการ">
            @for (a of topActions; track a) {
              <button type="button" class="h-11 px-5 text-sm" [class]="mainAction(a) ? 'btn-primary' : a === 'cancel' || a === 'rework' ? 'btn-ghost text-danger' : 'btn-ghost'" (click)="acts.run(a)">
                {{ label(a) }}
              </button>
            }
          </div>
        }

        <div class="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div class="flex flex-col gap-5">
            <section class="card animate-fade-up p-5">
              <h3 class="mb-3 text-lg font-bold">ข้อมูลที่แจ้ง</h3>
              <dl class="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <div><dt class="text-muted">เครื่องจักร</dt><dd><span class="font-mono font-semibold">{{ r.machine.code }}</span> · {{ r.machine.name }}</dd></div>
                <div><dt class="text-muted">ไลน์ / แผนกที่แจ้ง</dt><dd>{{ lineText }} · {{ deptText }}</dd></div>
                <div><dt class="text-muted">ผลกระทบ</dt><dd [class.font-semibold]="r.impact === 'LINE_STOP'" [class.text-danger]="r.impact === 'LINE_STOP'">{{ impact(r.impact) }}</dd></div>
                <div><dt class="text-muted">อาการ</dt><dd>{{ r.symptomCode?.name || r.symptomOther }}@if (!r.symptomCode) {<span class="text-muted"> (อื่นๆ)</span>}</dd></div>
                <div><dt class="text-muted">เวลาเครื่องหยุด</dt><dd>{{ when(r.stoppedAt) }}</dd></div>
                <div><dt class="text-muted">แจ้งเมื่อ / ผู้แจ้ง</dt><dd>{{ when(r.reportedAt) }} · {{ r.reportedBy.name }}</dd></div>
                <div><dt class="text-muted">จุดที่เสียที่แจ้ง</dt><dd>{{ r.reportedComponent?.name || '—' }}</dd></div>
                <div><dt class="text-muted">ช่างหลัก</dt><dd>{{ r.primaryTech?.name || '—' }}</dd></div>
                @if (r.detail) {
                  <div class="sm:col-span-2"><dt class="text-muted">รายละเอียด</dt><dd class="whitespace-pre-line">{{ r.detail }}</dd></div>
                }
                @if (r.status === 'ON_HOLD' && r.holdReason) {
                  <div class="sm:col-span-2 rounded-2xl bg-hold-tint px-4 py-2 text-hold-ink"><dt class="font-semibold">กำลังรอ</dt><dd>{{ r.holdReason }}</dd></div>
                }
              </dl>
            </section>

            @if (r.actualComponent || r.causeCode || r.causeOther) {
              <section class="card animate-fade-up p-5">
                <h3 class="mb-3 text-lg font-bold">ผลการซ่อม</h3>
                <dl class="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <div><dt class="text-muted">จุดเสียจริง</dt><dd>{{ r.actualComponent?.name || '—' }}</dd></div>
                  <div><dt class="text-muted">สาเหตุ</dt><dd>{{ r.causeCode?.name || r.causeOther || '—' }}</dd></div>
                  <div><dt class="text-muted">การแก้ไข</dt><dd>{{ r.actionCode?.name || r.actionOther || '—' }}</dd></div>
                  <div><dt class="text-muted">ซ่อมเสร็จล่าสุด</dt><dd>{{ when(r.lastDoneAt) }}</dd></div>
                  @if (r.prevention) {
                    <div class="sm:col-span-2"><dt class="text-muted">มาตรการป้องกัน</dt><dd class="whitespace-pre-line">{{ r.prevention }}</dd></div>
                  }
                </dl>
              </section>
            }

            @if (photoUrls.length) {
              <section class="card animate-fade-up p-5">
                <h3 class="mb-3 text-lg font-bold">รูป</h3>
                <div class="flex flex-wrap gap-3">
                  @for (p of photoUrls; track p.id) {
                    <a [href]="p.url" target="_blank" class="block">
                      <img [src]="p.url" alt="" class="h-28 w-28 rounded-xl object-cover" />
                      <span class="mt-1 block text-center text-xs text-muted">{{ p.stage === 'DONE' ? 'หลังซ่อม' : 'ตอนแจ้ง' }}</span>
                    </a>
                  }
                </div>
              </section>
            }
          </div>

          <div class="flex flex-col gap-5">
            @if (r.team.length || r.allowedActions.includes('join')) {
              <app-repair-team-card [r]="r" (act)="acts.run($event)" (remove)="acts.removeHelper($event)" />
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
                <p class="mt-2 text-xs text-muted">{{ d.isFinal ? 'เวลาเครื่องหยุด → ซ่อมเสร็จครั้งล่าสุด' : 'ยังไม่ซ่อมเสร็จ — นับถึงตอนนี้' }}@if (!d.countsAsDowntime) { · ไม่นับใน KPI Downtime (ไม่ใช่ Line stop)}</p>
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
              <h3 class="mb-3 text-lg font-bold">ประวัติสถานะ</h3>
              <ol class="relative ml-2 border-l-2 border-line">
                @for (l of r.statusLogs; track l.id) {
                  <li class="mb-3 ml-4">
                    <span class="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-primary"></span>
                    <span class="badge" [class]="badge(l.toStatus).cls">{{ badge(l.toStatus).label }}</span>
                    <span class="ml-1 text-xs text-muted">{{ when(l.at) }} · {{ l.actor?.name || 'ระบบ' }}</span>
                    @if (l.note) {
                      <p class="mt-1 text-sm whitespace-pre-line">{{ l.note }}</p>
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
  `,
})
export class RepairDetailComponent implements OnInit, OnDestroy {
  r: RepairDetail | null = null;
  notFound = false;
  photoUrls: { id: number; stage: string; url: string }[] = [];
  private id = 0;

  constructor(private http: HttpClient, private route: ActivatedRoute) {}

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
  label = (a: string) => ACTION_LABELS[a] ?? a;
  mainAction = (a: string) => ['claim', 'start', 'resume', 'done', 'confirm'].includes(a);
  badge = repairStatusBadge;
  impact = impactLabel;
  when = showDateTime;
  dmy = formatDMY;
  deductedLabel = deductedLabel;
  minutes = minutesLabel;

  ngOnInit() {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    this.load();
  }

  ngOnDestroy() {
    this.photoUrls.forEach((p) => URL.revokeObjectURL(p.url));
  }

  load() {
    this.http.get<{ result: RepairDetail }>(`${config.apiServer}/api/repair/${this.id}`).subscribe({
      next: (res) => {
        this.r = res.result;
        this.loadPhotos();
      },
      error: (err) => {
        if (err.status === 404) this.notFound = true;
        else AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดข้อมูลไม่สำเร็จ', icon: 'error' });
      },
    });
  }

  // Photos need the auth header → fetch as blobs (an <img src> can't send it).
  private loadPhotos() {
    const have = new Set(this.photoUrls.map((p) => p.id));
    for (const a of this.r!.attachments.filter((x) => !have.has(x.id))) {
      this.http.get(`${config.apiServer}/api/repair/attachment/${a.id}`, { responseType: 'blob' }).subscribe({
        next: (blob) => (this.photoUrls = [...this.photoUrls, { id: a.id, stage: a.stage, url: URL.createObjectURL(blob) }].sort((x, y) => x.id - y.id)),
      });
    }
  }
}
