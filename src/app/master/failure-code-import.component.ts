import { Component, EventEmitter, Input, Output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { ModalComponent } from '../shared/modal/modal.component';
import { partImportBadge } from '../shared/spare-part';
import { FcImportRow, FcImportSummary, fcChangesText, fcImportNote, groupLabel } from '../shared/failure-code';

interface ImportRes {
  summary: FcImportSummary;
  rows: FcImportRow[];
}

// Import Failure code from Excel (B38): pick → preview (API dryRun) → write the rows that are right.
// Decisions (user 2026-12-08): an existing code updates name + component types (the file is the truth),
// status is not read, unknown type names become new types. The API decides; this shows its rows.
// Same shape as master/spare-part-import (B13a) on purpose — merge into one if a third one comes (B39/B40).
@Component({
  selector: 'app-failure-code-import',
  standalone: true,
  imports: [ModalComponent],
  template: `
    <app-modal [open]="open" [wide]="!!result" title="นำเข้า Failure code จาก Excel" (close)="close.emit(); reset()">
      @if (!result) {
        <div class="flex flex-col gap-3 text-sm">
          <p>คอลัมน์: <b>กลุ่ม</b> · <b>รหัส</b> · <b>ชื่อ</b> · <b>ประเภท Component</b> — แถวแรกเป็นหัวตาราง, ไม่เกิน 2000 แถว · ไฟล์ Export ใช้เป็นแม่แบบได้ (ดูค่าที่ใช้ได้ในชีตที่ 2)</p>
          <ul class="list-disc pl-5 text-muted">
            <li>กลุ่ม: อาการ / สาเหตุ / การแก้ไข — รหัสที่มีอยู่แล้วเปลี่ยนกลุ่มไม่ได้</li>
            <li>รหัสที่มีอยู่แล้ว = อัปเดตชื่อและประเภท Component ตามไฟล์ (ช่องว่าง หรือ "ทั่วไป" = ไม่ผูกประเภท ใช้ได้กับทุก Component)</li>
            <li>ชื่อประเภท Component ที่ยังไม่มี ระบบจะสร้างให้ — ตรวจตัวสะกดใน preview ก่อนกดนำเข้า</li>
            <li>ไม่เปลี่ยนสถานะเปิด/ปิดใช้งาน · แถวที่ผิดจะไม่ถูกนำเข้า — แก้ไฟล์แล้วนำเข้าซ้ำได้</li>
          </ul>
          <label class="btn-primary h-11 w-fit cursor-pointer px-5 text-sm" [class.pointer-events-none]="busy" [class.opacity-60]="busy">
            {{ busy ? 'กำลังตรวจไฟล์...' : 'เลือกไฟล์ .xlsx' }}
            <input type="file" class="sr-only" accept=".xlsx" aria-label="เลือกไฟล์ Excel Failure code" (change)="pick($event)" />
          </label>
        </div>
      } @else {
        <div class="flex flex-col gap-3">
          <p class="text-sm" role="status">
            @if (done) {
              เพิ่มแล้ว <b class="text-success-ink">{{ result.summary.new }}</b> · อัปเดตแล้ว <b class="text-primary">{{ result.summary.update }}</b> · เหมือนเดิม {{ result.summary.same }} · ไม่ได้นำเข้า <b [class.text-danger]="result.summary.error">{{ result.summary.error }}</b>
            } @else {
              <span class="font-semibold">{{ fileName }}</span> — ใหม่ <b class="text-success-ink">{{ result.summary.new }}</b> · อัปเดต <b class="text-primary">{{ result.summary.update }}</b> · เหมือนเดิม {{ result.summary.same }} · ผิด <b [class.text-danger]="result.summary.error">{{ result.summary.error }}</b>
              @if (result.summary.error) {<span class="text-muted"> (แถวที่ผิดจะไม่ถูกนำเข้า)</span>}
            }
          </p>
          @if (note()) {
            <p class="rounded-2xl bg-warn-tint px-4 py-2 text-sm text-warn-ink">{{ note() }}</p>
          }
          <div class="max-h-[55vh] overflow-auto">
            <table class="table-soft">
              <thead><tr><th class="py-2">แถว</th><th>กลุ่ม</th><th>รหัส</th><th>ชื่อ</th><th>ประเภท Component</th><th>สถานะ</th></tr></thead>
              <tbody>
                @for (r of result.rows; track r.row) {
                  <tr>
                    <td class="py-1.5 text-muted">{{ r.row }}</td>
                    <td class="whitespace-nowrap">{{ group(r.group) || '—' }}</td>
                    <td class="font-mono whitespace-nowrap">{{ r.code || '—' }}</td>
                    <td>{{ r.name || '—' }}</td>
                    <td>
                      @for (t of r.typeNames; track t; let last = $last) {
                        <span [class.font-semibold]="isNew(r, t)" [class.text-warn-ink]="isNew(r, t)">{{ t }}{{ isNew(r, t) ? ' (ใหม่)' : '' }}</span>{{ last ? '' : ', ' }}
                      } @empty {
                        <span class="text-muted">{{ r.status === 'error' ? '—' : 'ทั่วไป' }}</span>
                      }
                    </td>
                    <td>
                      <span class="badge whitespace-nowrap" [class]="badge(r).cls">{{ badge(r).label }}</span>
                      @if (changes(r)) {<span class="block text-xs text-muted">{{ changes(r) }}</span>}
                      @if (r.message && r.status !== 'same') {<span class="block text-xs" [class]="r.status === 'error' ? 'text-danger' : 'text-hold-ink'">{{ r.message }}</span>}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
            @if (done) {
              <button type="button" class="btn-ghost h-11 px-5 text-sm" (click)="reset()">นำเข้าไฟล์อื่น</button>
              <button type="button" class="btn-primary h-11 px-5 text-sm" (click)="close.emit(); reset()">ปิด</button>
            } @else {
              <button type="button" class="btn-ghost h-11 px-5 text-sm" [disabled]="busy" (click)="reset()">เลือกไฟล์ใหม่</button>
              <button type="button" class="btn-primary h-11 px-5 text-sm" [disabled]="busy || !(result.summary.new + result.summary.update)" (click)="commit()">
                {{ busy ? 'กำลังนำเข้า...' : 'นำเข้า ' + (result.summary.new + result.summary.update) + ' รายการ' }}
              </button>
            }
          </div>
        </div>
      }
    </app-modal>
  `,
})
export class FailureCodeImportComponent {
  @Input() open = false;
  @Output() close = new EventEmitter<void>();
  @Output() imported = new EventEmitter<void>();

  result: ImportRes | null = null;
  done = false;
  busy = false;
  fileName = '';
  private file: File | null = null;

  badge = (r: FcImportRow) => partImportBadge(r.status, this.done);
  changes = (r: FcImportRow) => fcChangesText(r.changes);
  group = (g: string) => groupLabel(g);
  isNew = (r: FcImportRow, t: string) => r.newTypes.includes(t);
  note = () => (this.result ? fcImportNote(this.result.summary.newTypes, this.done) : '');

  constructor(private http: HttpClient) {}

  async pick(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.busy = true;
    try {
      this.result = await firstValueFrom(this.http.post<ImportRes>(config.apiServer + '/api/failure-code/import?dryRun=1', this.form(file)));
      this.file = file;
      this.fileName = file.name;
    } catch (err: any) {
      this.error(err, 'อ่านไฟล์ไม่สำเร็จ');
    } finally {
      this.busy = false;
    }
  }

  async commit() {
    if (!this.file) return;
    this.busy = true;
    try {
      this.result = await firstValueFrom(this.http.post<ImportRes>(config.apiServer + '/api/failure-code/import', this.form(this.file)));
      this.done = true;
      this.imported.emit();
    } catch (err: any) {
      this.error(err, 'นำเข้าไม่สำเร็จ');
    } finally {
      this.busy = false;
    }
  }

  reset() {
    this.result = null;
    this.done = false;
    this.file = null;
    this.fileName = '';
  }

  private form(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return fd;
  }

  private error(err: { error?: { message?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || fallback, icon: 'error' });
  }
}
