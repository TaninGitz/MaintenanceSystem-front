import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { ModalComponent } from '../shared/modal/modal.component';
import { ACTION_LABELS, PRIORITY_OPTIONS, TeamMember, helperChoices, switchWarning } from '../shared/repair';
import { photosForm } from './photo-compress';
import { RepairDoneFormComponent } from './repair-done-form.component';
import { DoneFields, RepairDetail, Tech } from './repair-types';
import { PartLinesComponent } from './part-lines.component';
import { PartRow, rowsToBody } from '../shared/repair-parts';

const SIMPLE_CONFIRM: Record<string, string> = {
  claim: 'รับงานนี้ — คุณจะเป็นช่างหลัก',
  start: 'เริ่มซ่อมงานนี้ — เริ่มจับเวลาของคุณ',
  resume: 'กลับมาซ่อมต่อ — เริ่มจับเวลาของคุณ',
  confirm: 'ยืนยันว่าเครื่องใช้งานได้แล้ว — ปิดงาน',
  join: 'เข้าร่วมงานนี้ในฐานะผู้ช่วย',
  leave: 'ออกจากงานนี้ — เวลาที่ทำไปแล้วยังนับอยู่',
  // user 2026-11-30: confirm the timer buttons too (startWork used to do nothing without another job running)
  startWork: 'เริ่มจับเวลาของคุณในงานนี้',
  stopWork: 'หยุดจับเวลาของคุณในงานนี้ — กด "เริ่มทำ" ใหม่ได้ภายหลัง',
};
const REASON_LABEL: Record<string, string> = { hold: 'รออะไหล่ / ผู้รับเหมา — ระบุสิ่งที่รอ', rework: 'เหตุผลที่ตีกลับ', cancel: 'เหตุผลที่ยกเลิก' };

// Runs repair actions (B8a: lifted out of the detail page so the job page shares it) — the
// confirm prompts, the reason / assign / helper / priority / done modals, POST …/action, and
// the "work on another job stops" warning. Emits (changed) with the action name after every
// attempt that changed or may have changed the request (the parent reloads).
@Component({
  selector: 'app-repair-actions',
  standalone: true,
  imports: [FormsModule, ModalComponent, RepairDoneFormComponent, PartLinesComponent],
  template: `
    <app-modal [open]="modal === 'reason'" [title]="label(action)" (close)="modal = null">
      <form class="space-y-3" (ngSubmit)="sendReason()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ reasonLabel }} <span class="text-danger">*</span></span>
          <textarea class="field min-h-[90px] py-3" name="reason" maxlength="1000" [(ngModel)]="reason"></textarea>
        </label>
        @if (action === 'hold') {
          <app-part-lines [rows]="holdRows" [componentTypeId]="r.reportedComponent?.componentTypeId ?? null" label="อะไหล่ที่รอ" />
        }
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="modal = null">ยกเลิก</button>
          <button type="submit" class="btn-primary" [disabled]="busy">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <app-modal [open]="modal === 'assign'" [title]="r.primaryTech ? 'เปลี่ยนช่างหลัก / โอนงาน' : 'มอบหมายช่างหลัก'" (close)="modal = null">
      <form class="space-y-3" (ngSubmit)="send({ action: 'assign', techId, keepAsHelper })">
        <select class="field" name="tech" [(ngModel)]="techId" aria-label="ช่าง">
          <option [ngValue]="null" disabled>— เลือกช่าง —</option>
          @for (t of technicians; track t.id) {
            <option [ngValue]="t.id" [disabled]="t.id === r.primaryTech?.id">{{ t.name }} ({{ t.employeeCode }}){{ techNote(t.id) }}</option>
          }
        </select>
        @if (r.primaryTech) {
          <label class="flex items-start gap-2 text-sm">
            <input type="checkbox" class="mt-1" name="keep" [(ngModel)]="keepAsHelper" />
            <span>ให้ <b>{{ r.primaryTech.name }}</b> อยู่ต่อเป็นผู้ช่วย<br /><span class="text-xs text-muted">ไม่ติ๊ก = โอนงาน: คนเดิมออกจากงานและหยุดจับเวลา (ประวัติและ Man-hour ยังอยู่)</span></span>
          </label>
        }
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="modal = null">ยกเลิก</button>
          <button type="submit" class="btn-primary" [disabled]="busy || !techId">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <app-modal [open]="modal === 'addHelper'" title="เพิ่มผู้ช่วย" (close)="modal = null">
      <form class="space-y-3" (ngSubmit)="send({ action: 'addHelper', techId })">
        <select class="field" name="helper" [(ngModel)]="techId" aria-label="ผู้ช่วย">
          <option [ngValue]="null" disabled>— เลือกช่าง —</option>
          @for (t of helperOptions; track t.id) {
            <option [ngValue]="t.id">{{ t.name }} ({{ t.employeeCode }})</option>
          }
        </select>
        @if (!helperOptions.length) {
          <p class="text-xs text-muted">ช่างทุกคนอยู่ในงานนี้แล้ว</p>
        }
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="modal = null">ยกเลิก</button>
          <button type="submit" class="btn-primary" [disabled]="busy || !techId">เพิ่ม</button>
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
      @if (modal === 'done') {
        <app-repair-done-form
          [prefill]="r"
          [withPhotos]="action === 'done'"
          [busy]="busy"
          [submitLabel]="action === 'done' ? 'ซ่อมเสร็จ' : 'บันทึก'"
          (submitted)="submitDone(action, $event)"
          (cancelled)="modal = null"
        />
      }
    </app-modal>
  `,
})
export class RepairActionsComponent {
  @Input({ required: true }) r!: RepairDetail;
  @Output() changed = new EventEmitter<string>();

  readonly priorities = PRIORITY_OPTIONS;
  modal: 'reason' | 'assign' | 'addHelper' | 'priority' | 'done' | null = null;
  action = '';
  reason = '';
  busy = false;
  technicians: Tech[] = [];
  techId: number | null = null;
  keepAsHelper = false;
  priority = 'NORMAL';
  holdRows: PartRow[] = []; // B13b: parts waited for in this hold round

  constructor(private http: HttpClient) {}

  label = (a: string) => ACTION_LABELS[a] ?? a;
  get reasonLabel() {
    return REASON_LABEL[this.action] ?? 'เหตุผล';
  }
  get helperOptions() {
    return helperChoices(this.technicians, this.r.team);
  }
  techNote(id: number) {
    const m = this.r.team.find((x) => x.active && x.user.id === id);
    return m?.role === 'PRIMARY' ? ' — ช่างหลักปัจจุบัน' : m?.role === 'HELPER' ? ' — ผู้ช่วย' : '';
  }

  async run(a: string) {
    this.action = a;
    const warn = switchWarning(a, this.r.myActiveWork, this.r.id);
    if (SIMPLE_CONFIRM[a] || warn) {
      const text = [SIMPLE_CONFIRM[a], warn].filter(Boolean).join('\n\n');
      const res = await AppSwal.fire({ title: this.label(a), text, icon: warn ? 'warning' : 'question', showCancelButton: true, confirmButtonText: this.label(a), cancelButtonText: 'ยกเลิก' });
      if (res.isConfirmed) this.send({ action: a });
    } else if (REASON_LABEL[a]) {
      this.reason = '';
      this.holdRows = [];
      this.modal = 'reason';
    } else if (a === 'assign' || a === 'addHelper') {
      this.techId = null;
      this.keepAsHelper = false;
      this.http.get<{ results: Tech[] }>(`${config.apiServer}/api/repair/technicians`).subscribe({
        next: (res) => {
          this.technicians = res.results;
          this.modal = a;
        },
        error: (err) => this.error(err, 'โหลดรายชื่อช่างไม่สำเร็จ'),
      });
    } else if (a === 'priority') {
      this.priority = this.r.priority;
      this.modal = 'priority';
    } else if (a === 'done' || a === 'editDone') {
      this.modal = 'done';
    }
  }

  async removeHelper(m: TeamMember) {
    const res = await DangerSwal.fire({ title: 'เอาผู้ช่วยออก', text: `เอา ${m.user.name} ออกจากงานนี้ — เวลาที่ทำไปแล้วยังนับอยู่`, showCancelButton: true, confirmButtonText: 'เอาออก', cancelButtonText: 'ยกเลิก' });
    if (res.isConfirmed) {
      this.action = 'removeHelper';
      this.send({ action: 'removeHelper', techId: m.user.id });
    }
  }

  // done (with photos after it) or editDone — also called by the job page's inline form.
  async submitDone(action: string, { fields, photos }: { fields: DoneFields; photos: File[] }) {
    this.action = action;
    const ok = await this.send({ action, updatedAt: this.r.updatedAt, ...fields }, action !== 'done' || !photos.length);
    if (!ok || action !== 'done' || !photos.length) return ok;
    try {
      await firstValueFrom(this.http.post(`${config.apiServer}/api/repair/${this.r.id}/attachment?stage=DONE`, await photosForm(photos)));
    } catch (e: any) {
      AppSwal.fire({ title: 'ซ่อมเสร็จแล้ว แต่แนบรูปไม่สำเร็จ', text: e?.error?.message || e?.message, icon: 'warning' });
    }
    this.changed.emit(action);
    return ok;
  }

  sendReason() {
    const body: Record<string, any> = { action: this.action, reason: this.reason };
    if (this.action === 'hold') body['parts'] = rowsToBody(this.holdRows);
    return this.send(body);
  }

  // emit = false when the caller emits after its own follow-up (photos).
  async send(body: Record<string, any>, emit = true): Promise<boolean> {
    this.busy = true;
    try {
      const res = await firstValueFrom(this.http.post<{ stopped?: string[] }>(`${config.apiServer}/api/repair/${this.r.id}/action`, body));
      this.modal = null;
      const stopped = res?.stopped ?? [];
      if (stopped.length) AppSwal.fire({ title: 'บันทึกแล้ว', text: `หยุดเวลางาน ${stopped.join(', ')} แล้ว`, icon: 'success', timer: 2200, showConfirmButton: false });
      else AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
      if (emit) this.changed.emit(body['action']);
      return true;
    } catch (err: any) {
      this.error(err, 'บันทึกไม่สำเร็จ');
      if (err.status === 409 || err.status === 403) this.changed.emit(''); // someone else moved it — show the fresh state
      return false;
    } finally {
      this.busy = false;
    }
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
