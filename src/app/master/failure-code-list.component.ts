import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { exportExcel } from '../shared/excel-io';
import { ExcelImportComponent } from '../shared/excel-import/excel-import.component';
import { ImportColumn } from '../shared/excel-import/import-view';
import { FAILURE_GROUPS, FailureGroup, FcImportRow, FcImportSummary, TypeRef, boundTypesLabel, fcChangesText, fcImportNote, groupLabel } from '../shared/failure-code';

interface FailureCode {
  id: number;
  group: FailureGroup;
  code: string;
  name: string;
  status: string; // use | inactive
  updatedAt: string;
  componentTypes: TypeRef[];
}

// Master data › Failure code (B4c, spec §5.2). Group is fixed after create; no delete
// (repair requests reference codes) — deactivate. No component type ticked = general code.
// Links to a deleted type are kept by the API even though the form can't show them.
@Component({
  selector: 'app-failure-code-list',
  standalone: true,
  imports: [FormsModule, ModalComponent, ExcelImportComponent],
  template: `
    <section class="card animate-fade-up p-5">
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <div class="flex gap-1 rounded-full bg-soft p-1" role="group" aria-label="กลุ่ม Failure code">
          @for (g of groups; track g.key) {
            <button
              type="button"
              class="h-9 cursor-pointer rounded-full px-4 text-sm font-semibold whitespace-nowrap transition"
              [class]="g.key === group ? 'bg-white text-ink shadow-card' : 'text-muted hover:text-ink'"
              [attr.aria-pressed]="g.key === group"
              (click)="group = g.key; load()"
            >
              {{ g.label }}
            </button>
          }
        </div>
        <input class="field h-11 min-w-[180px] flex-1" name="q" placeholder="ค้นหารหัส / ชื่อ" aria-label="ค้นหา Failure code" [(ngModel)]="q" (ngModelChange)="load()" />
        <label class="flex h-11 cursor-pointer items-center gap-2 px-2 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-primary" [(ngModel)]="includeInactive" (ngModelChange)="load()" />
          แสดงที่ปิดใช้งาน
        </label>
        @if (canEdit) {
          <div class="ml-auto flex flex-wrap gap-2">
            <!-- B38: all groups in one file; the export is also the import template -->
            <button type="button" class="btn-ghost h-11 text-sm" (click)="exportAll()">Export Excel</button>
            <button type="button" class="btn-ghost h-11 text-sm" (click)="importOpen = true">นำเข้า Excel</button>
            <button class="btn-primary h-11 text-sm" (click)="open()">+ เพิ่ม{{ label(group) }}</button>
          </div>
        }
      </div>
      <p class="mb-2 text-sm text-muted">{{ hint }} · ไม่ผูกประเภท = รหัสทั่วไป (แสดงกับทุก Component)</p>

      <div class="overflow-x-auto">
        <table class="table-soft">
          <thead>
            <tr><th class="py-2">รหัส</th><th>ชื่อ</th><th>ประเภท Component</th><th class="w-40"></th></tr>
          </thead>
          <tbody>
            @for (f of codes; track f.id) {
              <tr [class.opacity-60]="f.status !== 'use'">
                <td class="py-2 font-mono font-semibold whitespace-nowrap">{{ f.code }}</td>
                <td>
                  {{ f.name }}
                  @if (f.status !== 'use') {
                    <span class="badge ml-1 bg-neutral-tint text-neutral-ink">ปิดใช้งาน</span>
                  }
                </td>
                <td [class.text-muted]="!f.componentTypes.length">{{ types(f) }}</td>
                <td class="text-right whitespace-nowrap">
                  @if (canEdit) {
                    <button class="mr-3 cursor-pointer font-semibold text-primary hover:underline" (click)="open(f)">แก้ไข</button>
                    <button class="cursor-pointer font-semibold hover:underline" [class]="f.status === 'use' ? 'text-danger' : 'text-success'" (click)="toggleActive(f)">
                      {{ f.status === 'use' ? 'ปิดใช้งาน' : 'เปิดใช้งาน' }}
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="py-6 text-center text-muted">{{ q ? 'ไม่พบรหัสที่ค้นหา' : 'ยังไม่มีรหัสในกลุ่มนี้' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <app-modal [open]="showModal" [title]="(form.id ? 'แก้ไข' : 'เพิ่ม') + label(form.group)" (close)="showModal = false">
      <form class="space-y-3" (ngSubmit)="save()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">กลุ่ม @if (form.id) {<span class="font-normal text-muted">(เปลี่ยนไม่ได้หลังสร้าง)</span>}</span>
          <select class="field" name="group" [(ngModel)]="form.group" [disabled]="!!form.id">
            @for (g of groups; track g.key) {
              <option [value]="g.key">{{ g.label }}</option>
            }
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">รหัส</span>
          <input class="field font-mono" name="code" maxlength="20" placeholder="เช่น S-06" [(ngModel)]="form.code" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อ</span>
          <input class="field" name="name" maxlength="100" placeholder="เช่น รั่ว, สึกหรอ, เปลี่ยน" [(ngModel)]="form.name" />
        </label>
        <fieldset class="flex flex-col gap-1.5">
          <legend class="mb-1.5 text-sm font-semibold">ผูกกับประเภท Component <span class="font-normal text-muted">(ไม่เลือก = ทั่วไป)</span></legend>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-3 gap-y-2">
            @for (t of allTypes; track t.id) {
              <label class="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" class="h-4 w-4 accent-primary" [checked]="form.typeIds.has(t.id)" (change)="toggleType(t.id)" />
                {{ t.name }}
              </label>
            } @empty {
              <span class="text-sm text-muted">ยังไม่มีประเภท Component</span>
            }
          </div>
          @if (deletedLinks.length) {
            <p class="text-xs text-muted">ผูกกับประเภทที่ลบแล้วด้วย: {{ deletedLinks }} (คงไว้อัตโนมัติ)</p>
          }
        </fieldset>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="showModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
    </app-modal>
    <app-excel-import
      [open]="importOpen"
      title="นำเข้า Failure code จาก Excel"
      endpoint="/api/failure-code/import"
      fileLabel="เลือกไฟล์ Excel Failure code"
      [columns]="importColumns"
      [changesText]="importChanges"
      [note]="importNote"
      (close)="importOpen = false"
      (imported)="load()"
    >
      <p>คอลัมน์: <b>กลุ่ม</b> · <b>รหัส</b> · <b>ชื่อ</b> · <b>ประเภท Component</b> — แถวแรกเป็นหัวตาราง, ไม่เกิน 2000 แถว · ไฟล์ Export ใช้เป็นแม่แบบได้ (ดูค่าที่ใช้ได้ในชีตที่ 2)</p>
      <ul class="list-disc pl-5 text-muted">
        <li>กลุ่ม: อาการ / สาเหตุ / การแก้ไข — รหัสที่มีอยู่แล้วเปลี่ยนกลุ่มไม่ได้</li>
        <li>รหัสที่มีอยู่แล้ว = อัปเดตชื่อและประเภท Component ตามไฟล์ (ช่องว่าง หรือ "ทั่วไป" = ไม่ผูกประเภท ใช้ได้กับทุก Component)</li>
        <li>ชื่อประเภท Component ที่ยังไม่มี ระบบจะสร้างให้ — ตรวจตัวสะกดใน preview ก่อนกดนำเข้า</li>
        <li>ไม่เปลี่ยนสถานะเปิด/ปิดใช้งาน · แถวที่ผิดจะไม่ถูกนำเข้า — แก้ไฟล์แล้วนำเข้าซ้ำได้</li>
      </ul>
    </app-excel-import>
  `,
})
export class FailureCodeListComponent implements OnInit {
  readonly groups = FAILURE_GROUPS;
  group: FailureGroup = 'SYMPTOM';
  q = '';
  includeInactive = false;
  codes: FailureCode[] = [];
  allTypes: { id: number; name: string }[] = [];
  showModal = false;
  private seq = 0;
  form = this.blank();
  deletedLinks = '';
  importOpen = false;
  // B38/B39: the shared import dialog — columns of the preview (fields, not getters)
  readonly importColumns: ImportColumn<FcImportRow>[] = [
    { label: 'กลุ่ม', cell: (r) => groupLabel(r.group), cls: 'whitespace-nowrap' },
    { label: 'รหัส', cell: (r) => r.code, cls: 'font-mono whitespace-nowrap' },
    { label: 'ชื่อ', cell: (r) => r.name },
    { label: 'ประเภท Component', cell: (r) => r.typeNames.map((t) => ({ text: t, isNew: r.newTypes.includes(t) })), empty: (r) => (r.status === 'error' ? '—' : 'ทั่วไป') },
  ];
  readonly importChanges = (r: FcImportRow) => fcChangesText(r.changes);
  readonly importNote = (s: FcImportSummary, done: boolean) => fcImportNote(s.newTypes, done);

  constructor(private http: HttpClient, private auth: AuthService) {}

  exportAll() {
    exportExcel(this.http, config.apiServer + '/api/failure-code/export', 'failure_codes');
  }

  get canEdit() {
    return this.auth.hasPermission('master.manage');
  }

  get hint() {
    const g = FAILURE_GROUPS.find((x) => x.key === this.group)!;
    return `${g.label} — ${g.hint}`;
  }

  label = groupLabel;
  types = (f: FailureCode) => boundTypesLabel(f.componentTypes);

  ngOnInit() {
    this.load();
    this.http.get<{ results: { id: number; name: string }[] }>(config.apiServer + '/api/component-type/list').subscribe({
      next: (res) => (this.allTypes = res.results),
      error: (err) => this.error(err, 'โหลดประเภท Component ไม่สำเร็จ'),
    });
  }

  load() {
    const params: Record<string, string> = { group: this.group };
    if (this.q.trim()) params['q'] = this.q.trim();
    if (this.includeInactive) params['includeInactive'] = '1';
    const seq = ++this.seq; // B43: a slower older response never overwrites a newer filter's
    this.http.get<{ results: FailureCode[] }>(config.apiServer + '/api/failure-code/list', { params }).subscribe({
      next: (res) => {
        if (seq === this.seq) this.codes = res.results;
      },
      error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ'),
    });
  }

  private blank() {
    return { id: 0, group: this.group, code: '', name: '', typeIds: new Set<number>(), updatedAt: null as string | null };
  }

  open(f?: FailureCode) {
    if (f) {
      const active = f.componentTypes.filter((t) => t.status === 'use');
      this.form = { id: f.id, group: f.group, code: f.code, name: f.name, typeIds: new Set(active.map((t) => t.id)), updatedAt: f.updatedAt };
      this.deletedLinks = f.componentTypes.filter((t) => t.status !== 'use').map((t) => t.name).join(', ');
    } else {
      this.form = this.blank();
      this.deletedLinks = '';
    }
    this.showModal = true;
  }

  toggleType(id: number) {
    if (this.form.typeIds.has(id)) this.form.typeIds.delete(id);
    else this.form.typeIds.add(id);
  }

  save() {
    const { typeIds, ...rest } = this.form;
    const body = { ...rest, componentTypeIds: [...typeIds] };
    const req$ = this.form.id
      ? this.http.put(config.apiServer + '/api/failure-code/update', body)
      : this.http.post(config.apiServer + '/api/failure-code/create', body);
    req$.subscribe({
      next: () => {
        this.showModal = false;
        AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1200, showConfirmButton: false });
        // a new code of another group → jump there so the user sees it
        this.group = this.form.group;
        this.load();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async toggleActive(f: FailureCode) {
    const deactivate = f.status === 'use';
    const r = deactivate
      ? await DangerSwal.fire({
          title: `ปิดใช้งาน ${f.code}?`,
          text: 'รหัสจะไม่แสดงให้เลือกในใบแจ้งซ่อม แต่ใบที่เคยใช้รหัสนี้ยังแสดงเหมือนเดิม',
          confirmButtonText: 'ปิดใช้งาน',
        })
      : await AppSwal.fire({ title: `เปิดใช้งาน ${f.code}?`, icon: 'question', showCancelButton: true, confirmButtonText: 'เปิดใช้งาน' });
    if (!r.isConfirmed) return;
    this.http.put(config.apiServer + '/api/failure-code/status', { id: f.id, active: !deactivate }).subscribe({
      next: () => this.load(),
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
