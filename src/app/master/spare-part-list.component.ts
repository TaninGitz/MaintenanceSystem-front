import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { exportExcel } from '../shared/excel-io';
import { boundTypesLabel } from '../shared/failure-code';
import { PartImportRow, SparePart, partChangesText } from '../shared/spare-part';
import { ExcelImportComponent } from '../shared/excel-import/excel-import.component';
import { ImportColumn } from '../shared/excel-import/import-view';

// Master data › อะไหล่ (B13a, spec §5.3): reference list (code, name, unit) — no stock. No delete
// (repair requests reference parts from B13b) — deactivate. No component type ticked = general part;
// links to a deleted type are kept by the API. Copied from FailureCodeListComponent.
@Component({
  selector: 'app-spare-part-list',
  standalone: true,
  imports: [FormsModule, ModalComponent, ExcelImportComponent],
  template: `
    <section class="card animate-fade-up p-5">
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input class="field h-11 min-w-[180px] flex-1" name="q" placeholder="ค้นหารหัส / ชื่อ" aria-label="ค้นหาอะไหล่" [(ngModel)]="q" (ngModelChange)="loadSoon()" />
        <label class="flex h-11 cursor-pointer items-center gap-2 px-2 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-primary" [(ngModel)]="includeInactive" (ngModelChange)="load()" />
          แสดงที่ปิดใช้งาน
        </label>
        @if (canEdit) {
          <div class="ml-auto flex flex-wrap gap-2">
            <button type="button" class="btn-ghost h-11 text-sm" (click)="exportAll()">Export Excel</button>
            <button type="button" class="btn-ghost h-11 text-sm" (click)="importOpen = true">นำเข้า Excel</button>
            <button type="button" class="btn-primary h-11 text-sm" (click)="open()">+ เพิ่มอะไหล่</button>
          </div>
        }
      </div>
      <p class="mb-2 text-sm text-muted">รายการอ้างอิง (ไม่ตัดสต็อก) · ไม่ผูกประเภท = ใช้ได้กับทุก Component · {{ parts.length }} รายการ</p>

      <div class="overflow-x-auto">
        <table class="table-soft">
          <thead>
            <tr><th class="py-2">รหัส</th><th>ชื่อ</th><th>หน่วย</th><th>ประเภท Component</th><th class="w-40"></th></tr>
          </thead>
          <tbody>
            @for (p of parts; track p.id) {
              <tr [class.opacity-60]="p.status !== 'use'">
                <td class="py-2 font-mono font-semibold whitespace-nowrap">{{ p.code }}</td>
                <td>
                  {{ p.name }}
                  @if (p.status !== 'use') {
                    <span class="badge ml-1 bg-neutral-tint text-neutral-ink">ปิดใช้งาน</span>
                  }
                </td>
                <td class="whitespace-nowrap">{{ p.unit }}</td>
                <td [class.text-muted]="!p.componentTypes.length">{{ types(p) }}</td>
                <td class="text-right whitespace-nowrap">
                  @if (canEdit) {
                    <button class="mr-3 cursor-pointer font-semibold text-primary hover:underline" [attr.aria-label]="'แก้ไข ' + p.code" (click)="open(p)">แก้ไข</button>
                    <button class="cursor-pointer font-semibold hover:underline" [class]="p.status === 'use' ? 'text-danger' : 'text-success'" [attr.aria-label]="(p.status === 'use' ? 'ปิดใช้งาน ' : 'เปิดใช้งาน ') + p.code" (click)="toggleActive(p)">
                      {{ p.status === 'use' ? 'ปิดใช้งาน' : 'เปิดใช้งาน' }}
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="py-6 text-center text-muted">{{ q ? 'ไม่พบอะไหล่ที่ค้นหา' : 'ยังไม่มีอะไหล่' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <app-modal [open]="showModal" [title]="form.id ? 'แก้ไขอะไหล่' : 'เพิ่มอะไหล่'" (close)="showModal = false">
      <form class="space-y-3" (ngSubmit)="save()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">รหัส</span>
          <input class="field font-mono" name="code" maxlength="30" placeholder="เช่น BRG-6205" [(ngModel)]="form.code" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อ</span>
          <input class="field" name="name" maxlength="100" placeholder="เช่น ลูกปืน 6205-2RS" [(ngModel)]="form.name" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">หน่วย</span>
          <input class="field" name="unit" maxlength="20" placeholder="เช่น ตัว, ชิ้น, เมตร" [(ngModel)]="form.unit" />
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
          @if (deletedLinks) {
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
      title="นำเข้าอะไหล่จาก Excel"
      endpoint="/api/spare-part/import"
      fileLabel="เลือกไฟล์ Excel อะไหล่"
      [columns]="importColumns"
      [changesText]="importChanges"
      (close)="importOpen = false"
      (imported)="load()"
    >
      <p>คอลัมน์: <b>รหัส</b> · <b>ชื่อ</b> · <b>หน่วย</b> — แถวแรกเป็นหัวตาราง, ไม่เกิน 2000 แถว · ไฟล์ Export ใช้เป็นแม่แบบได้ (คอลัมน์ที่เกินจะไม่ถูกอ่าน)</p>
      <ul class="list-disc pl-5 text-muted">
        <li>รหัสที่มีอยู่แล้ว = อัปเดตชื่อและหน่วย (ไม่เปลี่ยนสถานะ และไม่แตะการผูกประเภท Component)</li>
        <li>แถวที่ผิดจะไม่ถูกนำเข้า — แก้ไฟล์แล้วนำเข้าซ้ำได้</li>
      </ul>
    </app-excel-import>
  `,
})
export class SparePartListComponent implements OnInit {
  q = '';
  includeInactive = false;
  parts: SparePart[] = [];
  allTypes: { id: number; name: string }[] = [];
  showModal = false;
  importOpen = false;
  // B39: the shared import dialog — columns of the preview (fields, not getters)
  readonly importColumns: ImportColumn<PartImportRow>[] = [
    { label: 'รหัส', cell: (r) => r.code, cls: 'font-mono whitespace-nowrap' },
    { label: 'ชื่อ', cell: (r) => r.name },
    { label: 'หน่วย', cell: (r) => r.unit, cls: 'whitespace-nowrap' },
  ];
  readonly importChanges = (r: PartImportRow) => partChangesText(r.changes);
  form = this.blank();
  deletedLinks = '';
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canEdit() {
    return this.auth.hasPermission('master.manage');
  }

  types = (p: SparePart) => boundTypesLabel(p.componentTypes);

  ngOnInit() {
    this.load();
    this.http.get<{ results: { id: number; name: string }[] }>(config.apiServer + '/api/component-type/list').subscribe({
      next: (res) => (this.allTypes = res.results),
      error: (err) => this.error(err, 'โหลดประเภท Component ไม่สำเร็จ'),
    });
  }

  loadSoon() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(), 300);
  }

  load() {
    const params: Record<string, string> = {};
    if (this.q.trim()) params['q'] = this.q.trim();
    if (this.includeInactive) params['includeInactive'] = '1';
    const seq = ++this.seq;
    this.http.get<{ results: SparePart[] }>(config.apiServer + '/api/spare-part/list', { params }).subscribe({
      next: (res) => {
        if (seq === this.seq) this.parts = res.results;
      },
      error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ'),
    });
  }

  exportAll() {
    exportExcel(this.http, config.apiServer + '/api/spare-part/export', 'spare_parts');
  }

  private blank() {
    return { id: 0, code: '', name: '', unit: '', typeIds: new Set<number>(), updatedAt: null as string | null };
  }

  open(p?: SparePart) {
    if (p) {
      const active = p.componentTypes.filter((t) => t.status === 'use');
      this.form = { id: p.id, code: p.code, name: p.name, unit: p.unit, typeIds: new Set(active.map((t) => t.id)), updatedAt: p.updatedAt };
      this.deletedLinks = p.componentTypes.filter((t) => t.status !== 'use').map((t) => t.name).join(', ');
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
    const req$ = this.form.id ? this.http.put(config.apiServer + '/api/spare-part/update', body) : this.http.post(config.apiServer + '/api/spare-part/create', body);
    req$.subscribe({
      next: () => {
        this.showModal = false;
        AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1200, showConfirmButton: false });
        this.load();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async toggleActive(p: SparePart) {
    const deactivate = p.status === 'use';
    const r = deactivate
      ? await DangerSwal.fire({ title: `ปิดใช้งาน ${p.code}?`, text: 'อะไหล่จะไม่แสดงให้เลือกในใบซ่อม แต่ใบที่เคยใช้ยังแสดงเหมือนเดิม', confirmButtonText: 'ปิดใช้งาน' })
      : await AppSwal.fire({ title: `เปิดใช้งาน ${p.code}?`, icon: 'question', showCancelButton: true, confirmButtonText: 'เปิดใช้งาน' });
    if (!r.isConfirmed) return;
    this.http.put(config.apiServer + '/api/spare-part/status', { id: p.id, active: !deactivate }).subscribe({
      next: () => this.load(),
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
