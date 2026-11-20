import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { ModalComponent } from '../shared/modal/modal.component';
import { departmentLabel, lineLabel } from '../shared/master-label';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { ACTION_LABELS, ComponentNode, PRIORITY_OPTIONS, componentPaths, impactLabel, minutesLabel, showDateTime } from '../shared/repair';
import { MAX_PHOTOS, photosForm } from './photo-compress';
import { formatDMY } from '../shared/date-format';
import { DayReason, deductedLabel } from '../shared/calendar-day';

interface Ref { id: number; name: string; employeeCode?: string }
interface Code { id: number; code: string; name: string; status?: string }
interface Detail {
  id: number;
  code: string;
  status: string;
  impact: string;
  priority: string;
  stoppedAt: string;
  reportedAt: string;
  firstAssignedAt: string | null;
  lastDoneAt: string | null;
  closedAt: string | null;
  updatedAt: string;
  machineId: number;
  detail: string | null;
  symptomOther: string | null;
  causeOther: string | null;
  actionOther: string | null;
  prevention: string | null;
  holdReason: string | null;
  reworkCount: number;
  actualComponentId: number | null;
  causeCodeId: number | null;
  actionCodeId: number | null;
  machine: { code: string; name: string };
  line: { code: string; name: string; status: string };
  department: { code: string; name: string; status: string } | null;
  reportedBy: Ref;
  closedBy: Ref | null;
  primaryTech: Ref | null;
  symptomCode: Code | null;
  causeCode: Code | null;
  actionCode: Code | null;
  reportedComponent: { name: string } | null;
  actualComponent: { name: string } | null;
  statusLogs: { id: number; fromStatus: string | null; toStatus: string; at: string; note: string | null; actor: Ref | null }[];
  attachments: { id: number; stage: string }[];
  downtime: { grossMin: number; netMin: number; deducted: { date: string; minutes: number; reason: DayReason; name: string | null }[]; isFinal: boolean; countsAsDowntime: boolean } | null;
  allowedActions: string[];
}

interface DoneForm {
  actualComponentId: number | null;
  causeCodeId: number | null;
  causeOther: string;
  actionCodeId: number | null;
  actionOther: string;
  prevention: string;
}

const OTHER = -1;
const SIMPLE_CONFIRM: Record<string, string> = {
  claim: 'รับงานนี้ — คุณจะเป็นช่างหลัก',
  start: 'เริ่มซ่อมงานนี้',
  resume: 'กลับมาซ่อมต่อ',
  confirm: 'ยืนยันว่าเครื่องใช้งานได้แล้ว — ปิดงาน',
};
const REASON_LABEL: Record<string, string> = { hold: 'รออะไหล่ / ผู้รับเหมา — ระบุสิ่งที่รอ', rework: 'เหตุผลที่ตีกลับ', cancel: 'เหตุผลที่ยกเลิก' };

// รายละเอียดใบแจ้งซ่อม (B6b, basic) — info, Downtime (2 values + deducted days), result,
// photos, status timeline and the buttons the API allows (repairFlow.allowedActions).
@Component({
  selector: 'app-repair-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, ModalComponent],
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
        </div>

        @if (r.allowedActions.length) {
          <div class="flex animate-fade-up flex-wrap gap-2" aria-label="การดำเนินการ">
            @for (a of r.allowedActions; track a) {
              <button type="button" class="h-11 px-5 text-sm" [class]="mainAction(a) ? 'btn-primary' : a === 'cancel' || a === 'rework' ? 'btn-ghost text-danger' : 'btn-ghost'" (click)="run(a)">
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

      <app-modal [open]="modal === 'reason'" [title]="label(action)" (close)="modal = null">
        <form class="space-y-3" (ngSubmit)="submitReason()">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">{{ reasonLabel }} <span class="text-danger">*</span></span>
            <textarea class="field min-h-[90px] py-3" name="reason" maxlength="1000" [(ngModel)]="reason"></textarea>
          </label>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn-ghost" (click)="modal = null">ยกเลิก</button>
            <button type="submit" class="btn-primary" [disabled]="busy">บันทึก</button>
          </div>
        </form>
      </app-modal>

      <app-modal [open]="modal === 'assign'" title="มอบหมายช่างหลัก" (close)="modal = null">
        <form class="space-y-3" (ngSubmit)="send({ action: 'assign', techId })">
          <select class="field" name="tech" [(ngModel)]="techId" aria-label="ช่าง">
            <option [ngValue]="null" disabled>— เลือกช่าง —</option>
            @for (t of technicians; track t.id) {
              <option [ngValue]="t.id" [disabled]="t.id === r.primaryTech?.id">{{ t.name }} ({{ t.employeeCode }}){{ t.id === r.primaryTech?.id ? ' — ช่างหลักปัจจุบัน' : '' }}</option>
            }
          </select>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn-ghost" (click)="modal = null">ยกเลิก</button>
            <button type="submit" class="btn-primary" [disabled]="busy || !techId">มอบหมาย</button>
          </div>
        </form>
      </app-modal>

      <app-modal [open]="modal === 'priority'" title="ปรับ Priority" (close)="modal = null">
        <form class="space-y-3" (ngSubmit)="send({ action: 'priority', priority })">
          <select class="field" name="priority" [(ngModel)]="priority" aria-label="Priority">
            @for (p of priorities; track p.key) {
              <option [ngValue]="p.key">{{ p.label }}</option>
            }
          </select>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn-ghost" (click)="modal = null">ยกเลิก</button>
            <button type="submit" class="btn-primary" [disabled]="busy">บันทึก</button>
          </div>
        </form>
      </app-modal>

      <app-modal [open]="modal === 'done'" [title]="action === 'done' ? 'บันทึกซ่อมเสร็จ' : 'แก้ข้อมูลซ่อม'" (close)="modal = null">
        <form class="space-y-3" (ngSubmit)="submitDone()">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">จุดเสียจริง <span class="text-danger">*</span></span>
            <select class="field" name="actual" [(ngModel)]="done.actualComponentId" (ngModelChange)="loadDoneCodes()">
              <option [ngValue]="null" disabled>— เลือก Component —</option>
              @for (c of components; track c.id) {
                <option [ngValue]="c.id">{{ c.label }}</option>
              }
            </select>
            @if (!components.length) {
              <span class="text-xs text-danger">เครื่องนี้ยังไม่มี Component — ให้ Supervisor เพิ่มที่ Master data ก่อน</span>
            }
          </label>
          @for (g of doneGroups; track g.key) {
            <div class="flex flex-col gap-1.5">
              <label class="text-sm font-semibold" [attr.for]="'code-' + g.key">{{ g.label }} <span class="text-danger">*</span></label>
              <select class="field" [id]="'code-' + g.key" [name]="g.key" [(ngModel)]="done[g.codeKey]">
                <option [ngValue]="null" disabled>— เลือก{{ g.label }} —</option>
                @for (c of doneCodes[g.key]; track c.id) {
                  <option [ngValue]="c.id">{{ c.name }}</option>
                }
                <option [ngValue]="OTHER">อื่นๆ (พิมพ์เอง)</option>
              </select>
              @if (done[g.codeKey] === OTHER) {
                <input class="field" [name]="g.key + 'Other'" maxlength="200" [(ngModel)]="done[g.otherKey]" [placeholder]="'ระบุ' + g.label" />
              }
            </div>
          }
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">มาตรการป้องกันการเกิดซ้ำ</span>
            <textarea class="field min-h-[70px] py-3" name="prevention" maxlength="1000" [(ngModel)]="done.prevention"></textarea>
          </label>
          @if (action === 'done') {
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">รูปหลังซ่อม <span class="font-normal text-muted">(ไม่เกิน {{ maxPhotos }} รูป)</span></span>
              <input type="file" class="text-sm" accept="image/*" multiple (change)="pickDonePhotos($event)" />
            </label>
          }
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn-ghost" (click)="modal = null">ยกเลิก</button>
            <button type="submit" class="btn-primary" [disabled]="busy">{{ action === 'done' ? 'ซ่อมเสร็จ' : 'บันทึก' }}</button>
          </div>
        </form>
      </app-modal>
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
  readonly OTHER = OTHER;
  readonly priorities = PRIORITY_OPTIONS;
  readonly maxPhotos = MAX_PHOTOS;
  readonly doneGroups = [
    { key: 'CAUSE', label: 'สาเหตุ', codeKey: 'causeCodeId', otherKey: 'causeOther' },
    { key: 'ACTION', label: 'การแก้ไข', codeKey: 'actionCodeId', otherKey: 'actionOther' },
  ] as const;
  r: Detail | null = null;
  notFound = false;
  photoUrls: { id: number; stage: string; url: string }[] = [];
  modal: 'reason' | 'assign' | 'priority' | 'done' | null = null;
  action = '';
  reason = '';
  busy = false;
  technicians: { id: number; name: string; employeeCode: string }[] = [];
  techId: number | null = null;
  priority = 'NORMAL';
  components: { id: number; label: string; componentTypeId: number | null }[] = [];
  doneCodes: Record<string, Code[]> = { CAUSE: [], ACTION: [] };
  done: DoneForm = { actualComponentId: null, causeCodeId: null, causeOther: '', actionCodeId: null, actionOther: '', prevention: '' };
  donePhotos: File[] = [];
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
  get reasonLabel() {
    return REASON_LABEL[this.action] ?? 'เหตุผล';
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
    this.http.get<{ result: Detail }>(`${config.apiServer}/api/repair/${this.id}`).subscribe({
      next: (res) => {
        this.r = res.result;
        this.loadPhotos();
      },
      error: (err) => {
        if (err.status === 404) this.notFound = true;
        else this.error(err, 'โหลดข้อมูลไม่สำเร็จ');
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

  async run(a: string) {
    this.action = a;
    if (SIMPLE_CONFIRM[a]) {
      const r = await AppSwal.fire({ title: this.label(a), text: SIMPLE_CONFIRM[a], icon: 'question', showCancelButton: true, confirmButtonText: this.label(a), cancelButtonText: 'ยกเลิก' });
      if (r.isConfirmed) this.send({ action: a });
    } else if (REASON_LABEL[a]) {
      this.reason = '';
      this.modal = 'reason';
    } else if (a === 'assign') {
      this.techId = null;
      this.http.get<{ results: { id: number; name: string; employeeCode: string }[] }>(`${config.apiServer}/api/repair/technicians`).subscribe({
        next: (res) => {
          this.technicians = res.results;
          this.modal = 'assign';
        },
        error: (err) => this.error(err, 'โหลดรายชื่อช่างไม่สำเร็จ'),
      });
    } else if (a === 'priority') {
      this.priority = this.r!.priority;
      this.modal = 'priority';
    } else if (a === 'done' || a === 'editDone') {
      this.openDone();
    }
  }

  submitReason() {
    this.send({ action: this.action, reason: this.reason });
  }

  private openDone() {
    const r = this.r!;
    this.donePhotos = [];
    this.done = {
      actualComponentId: r.actualComponentId,
      causeCodeId: r.causeCodeId ?? (r.causeOther ? OTHER : null),
      causeOther: r.causeOther ?? '',
      actionCodeId: r.actionCodeId ?? (r.actionOther ? OTHER : null),
      actionOther: r.actionOther ?? '',
      prevention: r.prevention ?? '',
    };
    this.http.get<{ results: ComponentNode[] }>(`${config.apiServer}/api/component/list`, { params: { machineId: String(r.machineId) } }).subscribe({
      next: (res) => {
        this.components = componentPaths(res.results);
        this.loadDoneCodes();
        this.modal = 'done';
      },
      error: (err) => this.error(err, 'โหลด Component ไม่สำเร็จ'),
    });
  }

  // cause / action dropdowns follow the actual component's type (B4c pickOptions)
  loadDoneCodes() {
    const typeId = this.components.find((c) => c.id === this.done.actualComponentId)?.componentTypeId;
    for (const g of this.doneGroups) {
      const params: Record<string, string> = { pick: '1', group: g.key };
      if (typeId) params['componentTypeId'] = String(typeId);
      this.http.get<{ results: Code[] }>(`${config.apiServer}/api/failure-code/list`, { params }).subscribe({
        next: (res) => {
          this.doneCodes = { ...this.doneCodes, [g.key]: res.results };
          const cur = this.done[g.codeKey];
          if (cur != null && cur !== OTHER && !res.results.some((c) => c.id === cur)) this.done[g.codeKey] = null;
        },
      });
    }
  }

  pickDonePhotos(ev: Event) {
    this.donePhotos = Array.from((ev.target as HTMLInputElement).files ?? []).filter((f) => f.type.startsWith('image/')).slice(0, MAX_PHOTOS);
  }

  async submitDone() {
    const d = this.done;
    const body: Record<string, unknown> = { action: this.action, updatedAt: this.r!.updatedAt, actualComponentId: d.actualComponentId, prevention: d.prevention };
    for (const g of this.doneGroups) {
      body[g.codeKey] = d[g.codeKey] === OTHER ? null : d[g.codeKey];
      body[g.otherKey] = d[g.codeKey] === OTHER ? d[g.otherKey] : null;
    }
    const ok = await this.send(body);
    if (ok && this.action === 'done' && this.donePhotos.length) {
      try {
        await firstValueFrom(this.http.post(`${config.apiServer}/api/repair/${this.id}/attachment?stage=DONE`, await photosForm(this.donePhotos)));
        this.load();
      } catch (e: any) {
        AppSwal.fire({ title: 'ซ่อมเสร็จแล้ว แต่แนบรูปไม่สำเร็จ', text: e?.error?.message || e?.message, icon: 'warning' });
      }
    }
  }

  async send(body: Record<string, any>): Promise<boolean> {
    this.busy = true;
    try {
      await firstValueFrom(this.http.post(`${config.apiServer}/api/repair/${this.id}/action`, body));
      this.modal = null;
      AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
      this.load();
      return true;
    } catch (err: any) {
      this.error(err, 'บันทึกไม่สำเร็จ');
      if (err.status === 409 || err.status === 403) this.load(); // someone else moved it — show the fresh state
      return false;
    } finally {
      this.busy = false;
    }
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
