import { Component, EventEmitter, Input, Output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { ModalComponent } from '../shared/modal/modal.component';
import { exportExcel } from '../shared/excel-io';
import { downloadBlob, buildExportFilename } from '../shared/file-download';
import { rolesText } from '../shared/users';
import { base64ToBlob, importRowBadge, ImportRow, ImportSummary } from '../shared/user-import';

interface ImportRes {
  summary: ImportSummary;
  rows: ImportRow[];
  passwordFile?: string | null;
}

// นำเข้าผู้ใช้จาก Excel (B12c) — user.manage (ADMIN). Pick file → preview (API dryRun) → import the
// 'new' rows (bad rows skipped, user 2026-11-30) → the temp passwords download once. The API decides
// everything; this modal shows its rows and messages.
@Component({
  selector: 'app-user-import',
  standalone: true,
  imports: [ModalComponent],
  template: `
    <app-modal [open]="open" [wide]="!!result" title="นำเข้าผู้ใช้จาก Excel" (close)="tryClose()">
      @if (!result) {
        <div class="flex flex-col gap-3 text-sm">
          <p>
            คอลัมน์: <b>รหัสพนักงาน</b> · <b>ชื่อ</b> · <b>รหัสแผนก</b> · <b>Role</b> (รหัสหรือชื่อไทย คั่นด้วย ,) · <b>เลขบัตร</b> (ไม่บังคับ, 10 หลัก) — แถวแรกเป็นหัวตาราง, ไม่เกิน 500 แถว
          </p>
          <ul class="list-disc pl-5 text-muted">
            <li>รหัสพนักงานที่มีในระบบแล้วจะถูกข้าม (ไม่แก้ไขข้อมูลเดิม)</li>
            <li>แถวที่ผิดจะไม่ถูกนำเข้า — แก้ไฟล์แล้วนำเข้าซ้ำได้</li>
            <li>ทุกคนได้รหัสผ่านชั่วคราว (ต้องเปลี่ยนตอน login ครั้งแรก) ดาวน์โหลดเป็น Excel ได้ครั้งเดียวหลังนำเข้า</li>
          </ul>
          <div class="flex flex-wrap items-center gap-2 pt-1">
            <button type="button" class="btn-ghost h-11 px-4 text-sm" (click)="template()">ดาวน์โหลดแม่แบบ</button>
            <label class="btn-primary h-11 cursor-pointer px-5 text-sm" [class.pointer-events-none]="busy" [class.opacity-60]="busy">
              {{ busy ? 'กำลังตรวจไฟล์...' : 'เลือกไฟล์ .xlsx' }}
              <input type="file" class="sr-only" accept=".xlsx" aria-label="เลือกไฟล์ Excel" (change)="pick($event)" />
            </label>
          </div>
        </div>
      } @else {
        <div class="flex flex-col gap-3">
          <p class="text-sm" role="status">
            @if (done) {
              นำเข้าแล้ว <b class="text-success-ink">{{ result.summary.new }} คน</b> · ข้าม {{ result.summary.skip }} · ไม่ได้นำเข้า <b [class.text-danger]="result.summary.error">{{ result.summary.error }}</b>
            } @else {
              <span class="font-semibold">{{ fileName }}</span> — ใหม่ <b class="text-success-ink">{{ result.summary.new }}</b> · ข้าม {{ result.summary.skip }} · ผิด <b [class.text-danger]="result.summary.error">{{ result.summary.error }}</b>
              @if (result.summary.error) {<span class="text-muted"> (แถวที่ผิดจะไม่ถูกนำเข้า)</span>}
            }
          </p>

          @if (passwordBlob) {
            <div class="flex flex-wrap items-center gap-3 rounded-2xl bg-hold-tint p-3 text-sm">
              <span class="text-hold-ink"><b>รหัสผ่านชั่วคราว</b> อยู่ในไฟล์นี้เท่านั้น — ปิดหน้าต่างแล้วจะดาวน์โหลดอีกไม่ได้ (ต้อง Reset รหัสรายคน)</span>
              <button type="button" class="btn-primary ml-auto h-10 px-4 text-sm" (click)="downloadPasswords()">ดาวน์โหลดรหัสชั่วคราว</button>
            </div>
          }

          <div class="max-h-[55vh] overflow-auto">
            <table class="table-soft">
              <thead>
                <tr><th class="py-2">แถว</th><th>รหัสพนักงาน</th><th>ชื่อ</th><th>แผนก</th><th>Role</th><th>เลขบัตร</th><th>สถานะ</th></tr>
              </thead>
              <tbody>
                @for (r of result.rows; track r.row) {
                  <tr>
                    <td class="py-1.5 text-muted">{{ r.row }}</td>
                    <td class="font-mono whitespace-nowrap">{{ r.employeeCode || '—' }}</td>
                    <td>{{ r.name || '—' }}</td>
                    <td class="whitespace-nowrap">{{ r.departmentCode || '—' }}</td>
                    <td class="max-w-[200px]">{{ rolesText(r.roles) }}</td>
                    <td class="font-mono whitespace-nowrap">{{ r.cardNo || '—' }}</td>
                    <td>
                      <span class="badge whitespace-nowrap" [class]="badge(r).cls">{{ badge(r).label }}</span>
                      @if (r.message) {<span class="block text-xs" [class]="r.status === 'error' ? 'text-danger' : 'text-muted'">{{ r.message }}</span>}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
            @if (done) {
              <button type="button" class="btn-ghost h-11 px-5 text-sm" (click)="reset()">นำเข้าไฟล์อื่น</button>
              <button type="button" class="btn-primary h-11 px-5 text-sm" (click)="tryClose()">ปิด</button>
            } @else {
              <button type="button" class="btn-ghost h-11 px-5 text-sm" [disabled]="busy" (click)="reset()">เลือกไฟล์ใหม่</button>
              <button type="button" class="btn-primary h-11 px-5 text-sm" [disabled]="busy || !result.summary.new" (click)="commit()">
                {{ busy ? 'กำลังนำเข้า... (อาจใช้เวลาถึง 1 นาที)' : 'นำเข้า ' + result.summary.new + ' คน' }}
              </button>
            }
          </div>
        </div>
      }
    </app-modal>
  `,
})
export class UserImportComponent {
  @Input() open = false;
  @Output() close = new EventEmitter<void>();
  @Output() imported = new EventEmitter<void>();

  result: ImportRes | null = null;
  done = false;
  busy = false;
  fileName = '';
  passwordBlob: Blob | null = null;
  private file: File | null = null;
  private downloaded = false;

  rolesText = rolesText;
  badge = (r: ImportRow) => importRowBadge(r.status, this.done);

  template() {
    exportExcel(this.http, config.apiServer + '/api/user/import/template', 'user_import_template');
  }

  constructor(private http: HttpClient) {}

  async pick(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // the same file again still fires (change)
    if (!file) return;
    this.busy = true;
    try {
      this.result = await firstValueFrom(this.http.post<ImportRes>(config.apiServer + '/api/user/import?dryRun=1', this.form(file)));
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
      const res = await firstValueFrom(this.http.post<ImportRes>(config.apiServer + '/api/user/import', this.form(this.file)));
      this.result = res;
      this.done = true;
      this.passwordBlob = res.passwordFile ? base64ToBlob(res.passwordFile) : null;
      if (this.passwordBlob) this.downloadPasswords();
      this.imported.emit();
    } catch (err: any) {
      this.error(err, 'นำเข้าไม่สำเร็จ');
    } finally {
      this.busy = false;
    }
  }

  downloadPasswords() {
    if (!this.passwordBlob) return;
    downloadBlob(this.passwordBlob, buildExportFilename('temp_passwords', [], 'xlsx'));
    this.downloaded = true;
  }

  async tryClose() {
    if (this.busy) return;
    if (this.passwordBlob && !this.downloaded) {
      const ok = await AppSwal.fire({ title: 'ยังไม่ได้ดาวน์โหลดรหัสชั่วคราว', text: 'ปิดแล้วจะดาวน์โหลดอีกไม่ได้', icon: 'warning', showCancelButton: true, confirmButtonText: 'ปิดเลย', cancelButtonText: 'กลับไปดาวน์โหลด' });
      if (!ok.isConfirmed) return;
    }
    this.reset();
    this.close.emit();
  }

  reset() {
    this.result = null;
    this.done = false;
    this.file = null;
    this.fileName = '';
    this.passwordBlob = null;
    this.downloaded = false;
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
