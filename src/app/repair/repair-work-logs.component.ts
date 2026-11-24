import { Component, EventEmitter, Input, Output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { ModalComponent } from '../shared/modal/modal.component';
import { DateInputComponent } from '../shared/date-input/date-input.component';
import { minutesLabel, showDateTime } from '../shared/repair';
import { WorkLogRow, endEditDefault, endEditIso, workLogRows } from '../shared/work-log';
import { RepairDetail } from './repair-types';

// "บันทึกเวลาทำงาน" (B7c) — every WorkLog block with auto-cut / edited badges. Leaders /
// supervisors / admins (API canEditLogs) shorten a block's end with a reason; the API checks
// the rule (shorten only), this only collects the input.
@Component({
  selector: 'app-repair-work-logs',
  standalone: true,
  imports: [FormsModule, ModalComponent, DateInputComponent],
  template: `
    <section class="card animate-fade-up p-5" aria-label="บันทึกเวลาทำงาน">
      <details [open]="hasFlag">
        <summary class="flex cursor-pointer items-baseline justify-between gap-2">
          <h3 class="text-lg font-bold">บันทึกเวลาทำงาน</h3>
          <span class="text-sm text-muted">{{ rows.length }} ช่วง@if (hasFlag) {<span class="text-hold-ink"> · มีช่วงที่ตัดอัตโนมัติ</span>}</span>
        </summary>
        @for (l of rows; track l.id) {
          <div class="flex items-start gap-2 border-t border-line py-2 text-sm">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-semibold">{{ l.name }}</span>
                @for (b of l.badges; track b.label) {
                  <span class="badge" [class]="b.cls">{{ b.label }}</span>
                }
              </div>
              <div class="font-mono text-xs text-muted">{{ dt(l.startedAt) }} → {{ l.open ? 'กำลังทำ' : dt(l.endedAt) }} · {{ minutes(l.minutes) }}</div>
              @if (l.editInfo) {
                <div class="text-xs text-muted">{{ l.editInfo }}</div>
              }
            </div>
            @if (r.canEditLogs) {
              <button type="button" class="btn-ghost h-8 shrink-0 px-3 text-xs" [attr.aria-label]="'แก้เวลาสิ้นสุด ' + l.name" (click)="edit(l)">แก้เวลา</button>
            }
          </div>
        }
      </details>
    </section>

    <app-modal [open]="!!editing" title="แก้เวลาสิ้นสุด" (close)="editing = null">
      @if (editing; as l) {
        <form class="flex flex-col gap-4" (ngSubmit)="save(l)">
          <p class="text-sm text-muted">{{ l.name }} · เริ่ม {{ dt(l.startedAt) }} · ตอนนี้ {{ l.open ? 'กำลังทำ' : dt(l.endedAt) }}</p>
          <div class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">เวลาสิ้นสุดที่ถูกต้อง <span class="text-danger">*</span> <span class="font-normal text-muted">(แก้ได้เฉพาะให้เร็วขึ้น)</span></span>
            <div class="grid grid-cols-[minmax(0,1fr)_110px] items-start gap-2">
              <app-date-input label="วันที่สิ้นสุด" [value]="date" (valueChange)="date = $event" />
              <input class="field text-center font-mono" name="endTime" inputmode="numeric" placeholder="HH:mm" maxlength="5" aria-label="เวลาสิ้นสุด (24 ชม.)" [(ngModel)]="time" />
            </div>
          </div>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">เหตุผล <span class="text-danger">*</span></span>
            <input class="field" name="note" maxlength="200" placeholder="เช่น ลืมกดหยุด กลับบ้าน 17:00" [(ngModel)]="note" />
          </label>
          <div class="flex justify-end gap-2">
            <button type="button" class="btn-ghost" (click)="editing = null">ยกเลิก</button>
            <button type="submit" class="btn-primary" [disabled]="busy || !valid">บันทึก</button>
          </div>
        </form>
      }
    </app-modal>
  `,
})
export class RepairWorkLogsComponent {
  @Input({ required: true }) r!: RepairDetail;
  @Output() changed = new EventEmitter<void>();

  editing: WorkLogRow | null = null;
  date: string | null = null;
  time = '';
  note = '';
  busy = false;

  constructor(private http: HttpClient) {}

  minutes = minutesLabel;
  dt = (iso: string | null) => showDateTime(iso);

  get rows() {
    return workLogRows(this.r.workLogs, this.r.team, Date.now());
  }
  get hasFlag() {
    return this.r.workLogs.some((l) => l.autoCut);
  }
  get valid() {
    return !!endEditIso(this.date, this.time) && !!this.note.trim();
  }

  edit(l: WorkLogRow) {
    const d = endEditDefault(l, new Date());
    this.date = d.date;
    this.time = d.time;
    this.note = '';
    this.editing = l;
  }

  async save(l: WorkLogRow) {
    const endedAt = endEditIso(this.date, this.time);
    if (!endedAt || !this.note.trim()) return;
    this.busy = true;
    try {
      await firstValueFrom(this.http.put(`${config.apiServer}/api/repair/${this.r.id}/work-log/${l.id}`, { endedAt, note: this.note.trim() }));
      this.editing = null;
      AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
      this.changed.emit();
    } catch (err: any) {
      AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'บันทึกไม่สำเร็จ', icon: 'error' });
      if (err.status === 409) this.changed.emit();
    } finally {
      this.busy = false;
    }
  }
}
