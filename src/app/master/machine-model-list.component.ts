import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { ComponentTreeComponent, MachineRef } from './component-tree.component';
import { exportExcel } from '../shared/excel-io';
import { ExcelImportComponent } from '../shared/excel-import/excel-import.component';
import { ImportColumn } from '../shared/excel-import/import-view';
import { TemplateImportRow, templateChangesText, templateImportNote, templatePathText } from '../shared/model-template-import';

interface MachineModel {
  id: number;
  name: string;
  status: string; // use | inactive
  updatedAt: string;
  machineCount: number;
  templateCount: number; // active template nodes (B14b)
}

// Master data › รุ่นเครื่อง (B14a, spec §5.1) + แม่แบบ Component ต่อรุ่น (B14b): pick a model → edit its
// template tree (shared app-component-tree, mode="template"). A new machine of the model starts with
// a copy of the template; editing it never changes existing machines. No delete — deactivate.
@Component({
  selector: 'app-machine-model-list',
  standalone: true,
  imports: [FormsModule, ModalComponent, ComponentTreeComponent, ExcelImportComponent],
  template: `
    <section class="card animate-fade-up p-5">
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <label class="flex h-11 cursor-pointer items-center gap-2 px-2 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-primary" [(ngModel)]="includeInactive" (ngModelChange)="load()" />
          แสดงที่ปิดใช้งาน
        </label>
        @if (canEdit) {
          <span class="ml-auto flex flex-wrap gap-2">
            <!-- B40: every active model's template in one file; the export is also the import template -->
            <button type="button" class="btn-ghost h-11 text-sm" (click)="exportTemplates()">Export Excel</button>
            <button type="button" class="btn-ghost h-11 text-sm" (click)="importOpen = true">นำเข้า Excel</button>
            <button type="button" class="btn-primary h-11 text-sm" (click)="open()">+ เพิ่มรุ่น</button>
          </span>
        }
      </div>
      <div class="overflow-x-auto">
        <table class="table-soft">
          <thead><tr><th class="py-2">รุ่น</th><th class="text-right">เครื่อง</th><th class="text-right">แม่แบบ</th><th class="w-40"></th></tr></thead>
          <tbody>
            @for (m of models; track m.id) {
              <tr class="cursor-pointer" [class.opacity-60]="m.status !== 'use'" [class.bg-primary-tint]="m.id === owner?.id" (click)="pick(m)">
                <td class="py-2 font-semibold">
                  {{ m.name }}
                  @if (m.status !== 'use') {
                    <span class="badge ml-1 bg-neutral-tint font-normal text-neutral-ink">ปิดใช้งาน</span>
                  }
                </td>
                <td class="text-right tabular-nums">{{ m.machineCount }}</td>
                <td class="text-right whitespace-nowrap tabular-nums" [class.text-muted]="!m.templateCount">{{ m.templateCount ? m.templateCount + ' รายการ' : 'ยังไม่มี' }}</td>
                <td class="text-right whitespace-nowrap">
                  @if (canEdit) {
                    <button class="mr-3 cursor-pointer font-semibold text-primary hover:underline" [attr.aria-label]="'แก้ไข ' + m.name" (click)="open(m); $event.stopPropagation()">แก้ไข</button>
                    <button class="cursor-pointer font-semibold hover:underline" [class]="m.status === 'use' ? 'text-danger' : 'text-success'" [attr.aria-label]="(m.status === 'use' ? 'ปิดใช้งาน ' : 'เปิดใช้งาน ') + m.name" (click)="toggleActive(m); $event.stopPropagation()">
                      {{ m.status === 'use' ? 'ปิดใช้งาน' : 'เปิดใช้งาน' }}
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="py-6 text-center text-muted">ยังไม่มีรุ่นเครื่อง</td></tr>
            }
          </tbody>
        </table>
      </div>
      <p class="mt-2 text-sm text-muted">กดที่รุ่นเพื่อแก้แม่แบบ Component — เครื่องใหม่ของรุ่นนั้นจะได้ tree จากแม่แบบอัตโนมัติ (เครื่องเดิมไม่เปลี่ยน)</p>
    </section>

    @if (owner) {
      <div class="mt-4" aria-label="แม่แบบ Component">
        <app-component-tree mode="template" [machine]="owner" [machines]="machines" (changed)="load()" />
      </div>
    }

    <app-modal [open]="showModal" [title]="form.id ? 'แก้ไขรุ่นเครื่อง' : 'เพิ่มรุ่นเครื่อง'" (close)="showModal = false">
      <form class="space-y-3" (ngSubmit)="save()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อรุ่น</span>
          <input class="field" name="name" maxlength="100" placeholder="เช่น Press 200T" [(ngModel)]="form.name" />
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="showModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <app-excel-import
      [open]="importOpen"
      title="นำเข้าแม่แบบ Component จาก Excel"
      endpoint="/api/model-template/import"
      fileLabel="เลือกไฟล์ Excel แม่แบบ Component"
      [columns]="importColumns"
      [changesText]="importChanges"
      [note]="importNote"
      (close)="importOpen = false"
      (imported)="onImported()"
    >
      <p>คอลัมน์: <b>รุ่น</b> · <b>ชั้น 1</b> · <b>ชั้น 2</b> · <b>ชั้น 3</b> · <b>ประเภท Component</b> — แถวแรกเป็นหัวตาราง, 1 แถวต่อ 1 จุด, ไม่เกิน 2000 แถว · ไฟล์ Export ใช้เป็นแม่แบบได้ (ดูรุ่นและประเภทในชีตที่ 2)</p>
      <ul class="list-disc pl-5 text-muted">
        <li><b>ไฟล์คือแม่แบบทั้งหมดของรุ่น</b> — จุดของรุ่นนั้นที่ไม่มีในไฟล์จะถูกปิดใช้งาน · รุ่นที่ไม่อยู่ในไฟล์ไม่เปลี่ยน</li>
        <li>เปลี่ยนชื่อจุดในไฟล์ = ปิดจุดเดิม + เพิ่มจุดใหม่ · จุดแม่ที่ไม่มีแถวของตัวเอง ระบบสร้างให้ (ไม่มีประเภท)</li>
        <li>ชื่อรุ่น / ประเภทที่ยังไม่มี ระบบจะสร้างให้ · ประเภทว่าง = ไม่ระบุ</li>
        <li>รุ่นที่มีแถวผิดแม้แถวเดียวจะไม่ถูกนำเข้าทั้งรุ่น — แก้ไฟล์แล้วนำเข้าซ้ำได้</li>
        <li>มีผลกับเครื่องที่เพิ่มใหม่เท่านั้น — เครื่องที่มีอยู่แล้วไม่เปลี่ยน</li>
      </ul>
    </app-excel-import>
  `,
})
export class MachineModelListComponent implements OnInit {
  includeInactive = false;
  private seq = 0;
  models: MachineModel[] = [];
  showModal = false;
  form = { id: 0, name: '', updatedAt: null as string | null };
  owner: MachineRef | null = null; // the model whose template is open (code = model name)
  machines: MachineRef[] = []; // sources for "สร้างจากเครื่อง"
  importOpen = false;
  // B40: the shared import dialog — columns of the preview (fields, not getters)
  readonly importColumns: ImportColumn<TemplateImportRow>[] = [
    { label: 'รุ่น', cell: (r) => (r.modelName ? [{ text: r.modelName, isNew: !!r.newModel }] : ''), cls: 'whitespace-nowrap' },
    { label: 'จุด', cell: (r) => templatePathText(r.path) },
    { label: 'ประเภท', cell: (r) => (r.typeName ? [{ text: r.typeName, isNew: !!r.newType }] : ''), empty: (r) => (r.status === 'error' ? '—' : 'ไม่ระบุ') },
  ];
  readonly importChanges = (r: TemplateImportRow) => templateChangesText(r.changes);
  readonly importNote = templateImportNote;

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canEdit() {
    return this.auth.hasPermission('master.manage');
  }

  exportTemplates() {
    exportExcel(this.http, config.apiServer + '/api/model-template/export', 'model-templates');
  }

  // The open tree only reloads for another model — close it so the next pick shows the imported one.
  onImported() {
    this.owner = null;
    this.load();
  }

  ngOnInit() {
    this.load();
    this.http.get<{ results: MachineRef[] }>(config.apiServer + '/api/machine/list').subscribe({ next: (res) => (this.machines = res.results) });
  }

  pick(m: MachineModel) {
    this.owner = { id: m.id, code: m.name, name: 'แม่แบบ Component', componentCount: m.templateCount };
  }

  load() {
    const params: Record<string, string> = this.includeInactive ? { includeInactive: '1' } : {};
    const seq = ++this.seq; // B43: a slower older response never overwrites a newer filter's
    this.http.get<{ results: MachineModel[] }>(config.apiServer + '/api/machine-model/list', { params }).subscribe({
      next: (res) => {
        if (seq === this.seq) this.models = res.results;
      },
      error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ'),
    });
  }

  open(m?: MachineModel) {
    this.form = m ? { id: m.id, name: m.name, updatedAt: m.updatedAt } : { id: 0, name: '', updatedAt: null };
    this.showModal = true;
  }

  save() {
    const req$ = this.form.id ? this.http.put(config.apiServer + '/api/machine-model/update', this.form) : this.http.post(config.apiServer + '/api/machine-model/create', this.form);
    req$.subscribe({
      next: () => {
        this.showModal = false;
        AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1200, showConfirmButton: false });
        this.load();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async toggleActive(m: MachineModel) {
    const deactivate = m.status === 'use';
    const r = deactivate
      ? await DangerSwal.fire({ title: `ปิดใช้งาน ${m.name}?`, text: 'เครื่องที่เป็นรุ่นนี้ยังคงรุ่นไว้ แต่เลือกรุ่นนี้ให้เครื่องใหม่ไม่ได้', confirmButtonText: 'ปิดใช้งาน' })
      : await AppSwal.fire({ title: `เปิดใช้งาน ${m.name}?`, icon: 'question', showCancelButton: true, confirmButtonText: 'เปิดใช้งาน' });
    if (!r.isConfirmed) return;
    this.http.put(config.apiServer + '/api/machine-model/status', { id: m.id, active: !deactivate }).subscribe({
      next: () => this.load(),
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
