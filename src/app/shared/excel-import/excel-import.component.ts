import { Component, EventEmitter, Input, Output } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../../config';
import AppSwal from '../swal-theme';
import { ModalComponent } from '../modal/modal.component';
import { ImportColumn, ImportRowBase, ImportSummaryBase, cellParts, importBadge, importCount } from './import-view';

interface ImportRes {
  summary: ImportSummaryBase;
  rows: ImportRowBase[];
}

// Import from Excel — one dialog for every master (อะไหล่ B13a, Failure code B38, เครื่องจักร B39):
// pick → preview (API ?dryRun=1) → write the rows that are right → result. The API decides every row;
// the page passes its columns, its from → to text and a note (things the import will create).
// The help text (columns, rules) is the content: <app-excel-import ...> <p>…</p> </app-excel-import>.
// Pass [columns] / functions as fields, never getters that build a new array (input churn).
@Component({
  selector: 'app-excel-import',
  standalone: true,
  imports: [ModalComponent],
  template: `
    <app-modal [open]="open" [wide]="!!result" [title]="title" (close)="close.emit(); reset()">
      @if (!result) {
        <div class="flex flex-col gap-3 text-sm">
          <ng-content />
          <label class="btn-primary h-11 w-fit cursor-pointer px-5 text-sm" [class.pointer-events-none]="busy" [class.opacity-60]="busy">
            {{ busy ? 'กำลังตรวจไฟล์...' : 'เลือกไฟล์ .xlsx' }}
            <input type="file" class="sr-only" accept=".xlsx" [attr.aria-label]="fileLabel" (change)="pick($event)" />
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
          @if (note(result.summary, done); as n) {
            <p class="rounded-2xl bg-warn-tint px-4 py-2 text-sm text-warn-ink">{{ n }}</p>
          }
          <div class="max-h-[55vh] overflow-auto">
            <table class="table-soft">
              <thead>
                <tr>
                  <th class="py-2">แถว</th>
                  @for (c of columns; track c.label) {<th>{{ c.label }}</th>}
                  <th>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                @for (r of result.rows; track $index) {
                  <tr>
                    <td class="py-1.5 text-muted">{{ r.row ?? '—' }}</td>
                    @for (c of columns; track c.label) {
                      <td [class]="c.cls ?? ''">
                        @for (p of parts(c, r); track $index; let last = $last) {
                          <span [class.font-semibold]="p.isNew" [class.text-warn-ink]="p.isNew">{{ p.text }}{{ p.isNew ? ' (ใหม่)' : '' }}</span>{{ last ? '' : ', ' }}
                        } @empty {
                          <span [class.text-muted]="!!c.empty">{{ c.empty ? c.empty(r) : '—' }}</span>
                        }
                      </td>
                    }
                    <td>
                      <span class="badge whitespace-nowrap" [class]="badge(r).cls">{{ badge(r).label }}</span>
                      @if (changesText(r); as ch) {<span class="block text-xs text-muted">{{ ch }}</span>}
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
              <button type="button" class="btn-primary h-11 px-5 text-sm" [disabled]="busy || !count()" (click)="commit()">
                {{ busy ? 'กำลังนำเข้า...' : 'นำเข้า ' + count() + ' รายการ' }}
              </button>
            }
          </div>
        </div>
      }
    </app-modal>
  `,
})
export class ExcelImportComponent {
  @Input() open = false;
  @Input() title = '';
  @Input() endpoint = ''; // e.g. /api/spare-part/import — the preview adds ?dryRun=1
  @Input() fileLabel = 'เลือกไฟล์ Excel';
  @Input() columns: ImportColumn[] = [];
  @Input() changesText: (r: any) => string = () => '';
  @Input() note: (summary: any, done: boolean) => string = () => '';
  @Output() close = new EventEmitter<void>();
  @Output() imported = new EventEmitter<void>();

  result: ImportRes | null = null;
  done = false;
  busy = false;
  fileName = '';
  private file: File | null = null;

  badge = (r: ImportRowBase) => importBadge(r.status, this.done);
  parts = (c: ImportColumn, r: ImportRowBase) => cellParts(c.cell(r));
  count = () => (this.result ? importCount(this.result.summary) : 0);

  constructor(private http: HttpClient) {}

  async pick(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.busy = true;
    try {
      this.result = await firstValueFrom(this.http.post<ImportRes>(config.apiServer + this.endpoint + '?dryRun=1', this.form(file)));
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
      this.result = await firstValueFrom(this.http.post<ImportRes>(config.apiServer + this.endpoint, this.form(this.file)));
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
