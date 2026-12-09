import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import { departmentLabel, lineLabel, MasterRef } from '../shared/master-label';
import { DEACTIVATE_REASONS, InactiveReason, ModelRef, REASON_TEXT_MAX, deactivateReasonLabel, deactivateReasonMissing, groupByLine, inactiveReasonText, modelOptions } from '../shared/machine';
import { showDateTime } from '../shared/repair';
import AppSwal from '../shared/swal-theme';
import { ComponentTreeComponent } from './component-tree.component';
import { exportExcel } from '../shared/excel-io';
import { ExcelImportComponent } from '../shared/excel-import/excel-import.component';
import { ImportColumn } from '../shared/excel-import/import-view';
import { MachineImportRow, machineChangesText, machineImportNote } from '../shared/machine';

interface LineOpt extends MasterRef {
  id: number;
  department: MasterRef;
}
interface Machine {
  id: number;
  code: string;
  name: string;
  model: ModelRef | null; // B14a รุ่นเครื่อง
  lineId: number;
  status: string; // use | inactive
  updatedAt: string;
  line: LineOpt;
  componentCount: number; // active components
  inactive?: Reason | null; // B32 why it's off now (list ?includeInactive=1); null = no reason recorded
}
// B32 a machine_status_logs row
interface Reason extends InactiveReason {
  id: number;
  action?: 'DEACTIVATE' | 'ACTIVATE';
  createdAt: string;
  actor: { id: number; name: string } | null;
}
interface Form {
  id: number; // 0 = create
  code: string;
  name: string;
  modelId: number | null;
  lineId: number | null;
  updatedAt: string | null;
}

// Master data › เครื่องจักร (B4a, mockup V2Master left list). Machines grouped by line,
// search, show deactivated, select → print QR labels. No delete — deactivate (spec §5.1).
// Writes need master.manage; the API enforces it, the buttons just hide.
@Component({
  selector: 'app-machine-list',
  standalone: true,
  imports: [FormsModule, ModalComponent, ComponentTreeComponent, ExcelImportComponent],
  template: `
    <!-- minmax(0,…): grid items default to min-width:auto and would push the page wider than a phone -->
    <div class="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(420px,520px)_minmax(0,1fr)]">
    <section class="card animate-fade-up p-5">
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input
          class="field h-11 min-w-[200px] flex-1"
          name="q"
          placeholder="ค้นหารหัส / ชื่อเครื่อง"
          aria-label="ค้นหาเครื่องจักร"
          [(ngModel)]="q"
          (ngModelChange)="load()"
        />
        <label class="flex h-11 cursor-pointer items-center gap-2 px-2 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-primary" [(ngModel)]="includeInactive" (ngModelChange)="load()" />
          แสดงที่ปิดใช้งาน
        </label>
        <span class="ml-auto flex flex-wrap gap-2">
          <button class="btn-ghost h-11 text-sm" [disabled]="!selected.size" (click)="printQr()">
            พิมพ์ QR{{ selected.size ? ' (' + selected.size + ')' : '' }}
          </button>
          @if (canEdit) {
            <!-- B39: every machine in one file; the export is also the import template -->
            <button type="button" class="btn-ghost h-11 text-sm" (click)="exportAll()">Export Excel</button>
            <button type="button" class="btn-ghost h-11 text-sm" (click)="importOpen = true">นำเข้า Excel</button>
            <button class="btn-primary h-11 text-sm" (click)="open()">+ เพิ่มเครื่องจักร</button>
          }
        </span>
      </div>

      @for (g of groups; track g.line.id) {
        <div class="mt-3 mb-1 flex items-center gap-2 px-1">
          <input
            type="checkbox"
            class="h-4 w-4 accent-primary"
            [attr.aria-label]="'เลือกทั้งไลน์ ' + g.line.code"
            [checked]="allSelected(g.machines)"
            (change)="toggleAll(g.machines)"
          />
          <span class="text-xs font-bold tracking-wide text-muted uppercase">{{ lineText(g.line) }}</span>
        </div>
        @for (m of g.machines; track m.id) {
          <div
            class="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl px-3 py-2"
            [class]="m.id === activeId ? 'bg-primary-tint' : 'hover:bg-soft'"
            [class.opacity-60]="m.status !== 'use'"
            (click)="activeId = m.id"
          >
            <input type="checkbox" class="h-4 w-4 accent-primary" [attr.aria-label]="'เลือก ' + m.code" [checked]="selected.has(m.code)" (click)="$event.stopPropagation()" (change)="toggle(m.code)" />
            <span class="flex min-w-0 flex-col">
              <span class="font-mono font-semibold" [class.text-primary]="m.id === activeId">{{ m.code }}</span>
              <span class="truncate text-sm text-muted">{{ m.name }}{{ m.model ? ' · ' + m.model.name : '' }} · {{ m.componentCount }} components</span>
              @if (m.status !== 'use') {
                <span class="text-xs text-ink" [attr.aria-label]="'เหตุผลปิดใช้งาน ' + m.code">
                  @if (m.inactive) {
                    <span class="text-muted">ปิด {{ dmy(m.inactive.createdAt) }} ·</span>
                  }
                  {{ reasonLine(m.inactive) }}
                  @if (canEdit) {
                    <button class="ml-1 cursor-pointer font-semibold text-primary hover:underline" (click)="openReason(m, 'edit'); $event.stopPropagation()">แก้เหตุผล</button>
                  }
                </span>
              }
            </span>
            @if (m.status !== 'use') {
              <span class="badge bg-neutral-tint text-neutral-ink">ปิดใช้งาน</span>
            }
            @if (canEdit) {
              <span class="ml-auto flex shrink-0 gap-3 text-sm font-semibold whitespace-nowrap">
                <button class="cursor-pointer text-primary hover:underline" (click)="open(m); $event.stopPropagation()">แก้ไข</button>
                <button class="cursor-pointer hover:underline" [class]="m.status === 'use' ? 'text-danger' : 'text-success'" (click)="toggleActive(m); $event.stopPropagation()">
                  {{ m.status === 'use' ? 'ปิดใช้งาน' : 'เปิดใช้งาน' }}
                </button>
              </span>
            }
          </div>
        }
      } @empty {
        <p class="py-8 text-center text-muted">{{ q ? 'ไม่พบเครื่องจักรที่ค้นหา' : 'ยังไม่มีเครื่องจักร' }}</p>
      }
    </section>

    <!-- user 2026-12-03: two columns (xl) — the tree stays on screen while the machine list scrolls; a tall
         tree scrolls inside its own box -->
    <div class="xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto xl:rounded-3xl">
      @if (active; as m) {
        <app-component-tree [machine]="m" [machines]="machines" (changed)="load()" />
      } @else {
        <section class="card p-8 text-center text-muted">เลือกเครื่องจักรเพื่อดู Component</section>
      }
    </div>
    </div>

    <app-modal [open]="showModal" [title]="form.id ? 'แก้ไขเครื่องจักร' : 'เพิ่มเครื่องจักร'" (close)="showModal = false">
      <form class="space-y-3" (ngSubmit)="save()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">รหัสเครื่อง (พิมพ์ลง QR)</span>
          <input class="field font-mono" name="code" placeholder="เช่น MC-A6" maxlength="20" [(ngModel)]="form.code" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อเครื่อง</span>
          <input class="field" name="name" placeholder="เช่น Press A6" maxlength="100" [(ngModel)]="form.name" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">รุ่น <span class="font-normal text-muted">(ไม่บังคับ)</span></span>
          <select class="field" name="modelId" [(ngModel)]="form.modelId">
            <option [ngValue]="null">— ไม่ระบุรุ่น —</option>
            @for (o of modelOpts; track o.id) {
              <option [ngValue]="o.id">{{ o.label }}</option>
            }
          </select>
          <span class="text-xs text-muted">เพิ่มรุ่นใหม่ได้ที่แท็บ "รุ่นเครื่อง"</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ไลน์</span>
          <select class="field" name="lineId" [(ngModel)]="form.lineId">
            @for (l of lines; track l.id) {
              <option [ngValue]="l.id">{{ lineText(l) }} ({{ deptText(l.department) }})</option>
            }
          </select>
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="showModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
      @if (form.id && history.length) {
        <section class="mt-5 border-t border-line pt-4" aria-label="ประวัติเปิด/ปิดใช้งาน">
          <h4 class="mb-2 text-sm font-semibold">ประวัติเปิด/ปิดใช้งาน</h4>
          <ol class="space-y-2 text-sm">
            @for (h of history; track h.id) {
              <li class="flex gap-2">
                <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" [class]="h.action === 'DEACTIVATE' ? 'bg-danger' : 'bg-success'"></span>
                <span class="min-w-0">
                  <span class="font-semibold">{{ h.action === 'DEACTIVATE' ? 'ปิดใช้งาน' : 'เปิดใช้งาน' }}</span>
                  @if (h.action === 'DEACTIVATE') {
                    — {{ reasonLine(h) }}
                  }
                  <span class="block text-xs text-muted">{{ when(h.createdAt) }}{{ h.actor ? ' · ' + h.actor.name : '' }}</span>
                </span>
              </li>
            }
          </ol>
        </section>
      }
    </app-modal>

    <!-- B32: deactivate (needs a reason) / fix the reason of an inactive machine -->
    <app-modal [open]="!!reasonFor" [title]="reasonMode === 'edit' ? 'แก้เหตุผลที่ปิดใช้งาน ' + (reasonFor?.code ?? '') : 'ปิดใช้งาน ' + (reasonFor?.code ?? '')" (close)="reasonFor = null">
      <form class="space-y-4" (ngSubmit)="saveReason()">
        @if (reasonMode === 'deactivate') {
          <p class="text-sm text-muted">เครื่องจะไม่แสดงให้เลือกตอนแจ้งซ่อม แต่ประวัติงานซ่อมยังอยู่ครบ</p>
        }
        <fieldset>
          <legend class="mb-1.5 text-sm font-semibold">เหตุผล <span class="text-danger">*</span></legend>
          <div class="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
            @for (o of reasons; track o.code) {
              <label
                class="flex cursor-pointer items-center rounded-2xl border-2 px-4 py-3 text-sm font-semibold transition"
                [class]="reasonCode === o.code ? 'border-primary bg-primary-tint' : 'border-line hover:bg-soft'"
              >
                <input type="radio" class="sr-only" name="reasonCode" [value]="o.code" [(ngModel)]="reasonCode" />
                {{ o.label }}
              </label>
            }
          </div>
        </fieldset>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">
            รายละเอียด
            @if (reasonCode === 'OTHER') {
              <span class="text-danger">*</span>
            } @else {
              <span class="font-normal text-muted">(ไม่บังคับ)</span>
            }
          </span>
          <textarea class="field min-h-[80px] py-3" name="reasonText" [maxlength]="textMax" placeholder="เช่น มอเตอร์ไหม้ ส่งซ่อมภายนอก / ย้ายไปโรงงาน 2" [(ngModel)]="reasonText"></textarea>
          <span class="text-right text-xs text-muted">{{ reasonText.length }}/{{ textMax }}</span>
        </label>
        <div class="flex justify-end gap-2 pt-1">
          <button type="button" class="btn-ghost" (click)="reasonFor = null">ยกเลิก</button>
          <button type="submit" [class]="reasonMode === 'edit' ? 'btn-primary' : 'btn-danger'">{{ reasonMode === 'edit' ? 'บันทึก' : 'ปิดใช้งาน' }}</button>
        </div>
      </form>
    </app-modal>

    <app-excel-import
      [open]="importOpen"
      title="นำเข้าเครื่องจักรจาก Excel"
      endpoint="/api/machine/import"
      fileLabel="เลือกไฟล์ Excel เครื่องจักร"
      [columns]="importColumns"
      [changesText]="importChanges"
      [note]="importNote"
      (close)="importOpen = false"
      (imported)="load()"
    >
      <p>คอลัมน์: <b>รหัสเครื่อง</b> · <b>ชื่อ</b> · <b>รหัสไลน์</b> · <b>รุ่น</b> — แถวแรกเป็นหัวตาราง, ไม่เกิน 2000 แถว · ไฟล์ Export ใช้เป็นแม่แบบได้ (ดูรหัสไลน์และรุ่นในชีตที่ 2)</p>
      <ul class="list-disc pl-5 text-muted">
        <li>เครื่องใหม่ได้โครงสร้าง Component จากแม่แบบของรุ่น เหมือนเพิ่มทีละเครื่อง</li>
        <li>รหัสที่มีอยู่แล้ว = อัปเดตชื่อ ย้ายไลน์ และเปลี่ยนป้ายรุ่นตามไฟล์ (รุ่นว่าง = ไม่ระบุ) — โครงสร้าง Component เดิมไม่เปลี่ยน</li>
        <li>ชื่อรุ่นที่ยังไม่มี ระบบจะสร้างให้ (ยังไม่มีแม่แบบ) · รหัสไลน์ต้องมีอยู่แล้ว</li>
        <li>ไม่เปลี่ยนสถานะเปิด/ปิดใช้งาน · แถวที่ผิดจะไม่ถูกนำเข้า — แก้ไฟล์แล้วนำเข้าซ้ำได้</li>
      </ul>
    </app-excel-import>
  `,
})
export class MachineListComponent implements OnInit {
  models: ModelRef[] = []; // active (B14a)
  modelOpts: { id: number; label: string }[] = [];
  machines: Machine[] = [];
  groups: { line: MasterRef & { id: number }; machines: Machine[] }[] = [];
  lines: LineOpt[] = [];
  q = '';
  includeInactive = false;
  selected = new Set<string>(); // machine codes — survives reloads/filtering
  activeId: number | null = null; // machine whose component tree is shown (B4b)
  showModal = false;
  private seq = 0;
  importOpen = false;
  // B39: the shared import dialog — columns of the preview (fields, not getters)
  readonly importColumns: ImportColumn<MachineImportRow>[] = [
    { label: 'รหัสเครื่อง', cell: (r) => r.code, cls: 'font-mono whitespace-nowrap' },
    { label: 'ชื่อ', cell: (r) => r.name },
    { label: 'ไลน์', cell: (r) => r.lineCode, cls: 'whitespace-nowrap' },
    { label: 'รุ่น', cell: (r) => (r.modelName ? [{ text: r.modelName, isNew: !!r.newModel }] : ''), empty: (r) => (r.status === 'error' ? '—' : 'ไม่ระบุ') },
  ];
  readonly importChanges = (r: MachineImportRow) => machineChangesText(r.changes);
  readonly importNote = (s: { newModels: string[] }, done: boolean) => machineImportNote(s.newModels, done);
  form: Form = this.emptyForm();
  readonly lineText = lineLabel;
  readonly deptText = departmentLabel;
  // B32 เหตุผลปิดใช้งาน
  readonly reasons = DEACTIVATE_REASONS;
  readonly textMax = REASON_TEXT_MAX;
  readonly reasonLine = inactiveReasonText;
  readonly dmy = (iso: string) => showDateTime(iso).split(' ')[0]; // Bangkok calendar day
  readonly when = showDateTime;
  reasonFor: Machine | null = null;
  reasonMode: 'deactivate' | 'edit' = 'deactivate';
  reasonCode = '';
  reasonText = '';
  history: Reason[] = []; // edit modal: this machine's deactivate/activate rows, newest first

  constructor(private http: HttpClient, private auth: AuthService, private router: Router) {}

  exportAll() {
    exportExcel(this.http, config.apiServer + '/api/machine/export', 'machines');
  }

  get canEdit() {
    return this.auth.hasPermission('master.manage');
  }

  get active(): Machine | undefined {
    return this.machines.find((m) => m.id === this.activeId);
  }

  ngOnInit() {
    this.load();
    this.http.get<{ results: ModelRef[] }>(config.apiServer + '/api/machine-model/list').subscribe({ next: (res) => (this.models = res.results) });
    this.http.get<{ results: LineOpt[] }>(config.apiServer + '/api/line/list').subscribe({
      next: (res) => (this.lines = res.results),
      error: (err) => this.error(err, 'โหลดไลน์ไม่สำเร็จ'),
    });
  }

  private emptyForm(): Form {
    return { id: 0, code: '', name: '', modelId: null, lineId: null, updatedAt: null };
  }

  load() {
    const params: Record<string, string> = {};
    if (this.q.trim()) params['q'] = this.q.trim();
    if (this.includeInactive) params['includeInactive'] = '1';
    const seq = ++this.seq; // B43: a slower older response never overwrites a newer filter's
    this.http.get<{ results: Machine[] }>(config.apiServer + '/api/machine/list', { params }).subscribe({
      next: (res) => {
        if (seq !== this.seq) return;
        this.machines = res.results;
        this.groups = groupByLine(res.results);
      },
      error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ'),
    });
  }

  toggle(code: string) {
    if (this.selected.has(code)) this.selected.delete(code);
    else this.selected.add(code);
  }

  allSelected(ms: Machine[]) {
    return ms.length > 0 && ms.every((m) => this.selected.has(m.code));
  }

  toggleAll(ms: Machine[]) {
    const select = !this.allSelected(ms);
    for (const m of ms) {
      if (select) this.selected.add(m.code);
      else this.selected.delete(m.code);
    }
  }

  printQr() {
    this.router.navigate(['/print/qr'], { queryParams: { codes: [...this.selected].join(',') } });
  }

  open(m?: Machine) {
    this.form = m
      ? { id: m.id, code: m.code, name: m.name, modelId: m.model?.id ?? null, lineId: m.lineId, updatedAt: m.updatedAt }
      : { ...this.emptyForm(), lineId: this.lines[0]?.id ?? null };
    this.modelOpts = modelOptions(this.models, m?.model ?? null);
    this.history = [];
    if (m) this.loadHistory(m.id);
    this.showModal = true;
  }

  private loadHistory(id: number) {
    this.http.get<{ results: Reason[] }>(`${config.apiServer}/api/machine/${id}/status-logs`).subscribe({
      next: (res) => {
        if (this.form.id === id) this.history = res.results;
      },
    });
  }

  save() {
    const req$ = this.form.id
      ? this.http.put(config.apiServer + '/api/machine/update', this.form)
      : this.http.post<{ result?: { componentsFromTemplate?: number } }>(config.apiServer + '/api/machine/create', this.form);
    req$.subscribe({
      next: (res: { result?: { componentsFromTemplate?: number } } | object) => {
        this.showModal = false;
        const fromTemplate = 'result' in res ? (res.result?.componentsFromTemplate ?? 0) : 0; // B14b
        AppSwal.fire({ title: 'บันทึกแล้ว', text: fromTemplate ? `ได้ Component จากแม่แบบของรุ่น ${fromTemplate} รายการ` : undefined, icon: 'success', timer: fromTemplate ? 2200 : 1200, showConfirmButton: false });
        this.load();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  // Deactivating asks for a reason (B32 modal); activating is a plain confirm.
  async toggleActive(m: Machine) {
    if (m.status === 'use') return this.openReason(m, 'deactivate');
    const r = await AppSwal.fire({ title: `เปิดใช้งาน ${m.code}?`, icon: 'question', showCancelButton: true, confirmButtonText: 'เปิดใช้งาน' });
    if (!r.isConfirmed) return;
    this.http.put(config.apiServer + '/api/machine/status', { id: m.id, active: true }).subscribe({
      next: () => this.load(),
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  openReason(m: Machine, mode: 'deactivate' | 'edit') {
    this.reasonMode = mode;
    this.reasonCode = mode === 'edit' ? (m.inactive?.reasonCode ?? '') : '';
    this.reasonText = mode === 'edit' ? (m.inactive?.reasonText ?? '') : '';
    this.reasonFor = m;
  }

  saveReason() {
    const m = this.reasonFor;
    if (!m) return;
    const missing = deactivateReasonMissing(this.reasonCode, this.reasonText);
    if (missing) {
      AppSwal.fire({ title: 'ข้อมูลไม่ครบ', text: missing, icon: 'warning' });
      return;
    }
    const body = { id: m.id, reasonCode: this.reasonCode, reasonText: this.reasonText.trim() };
    const req$ =
      this.reasonMode === 'edit'
        ? this.http.put(config.apiServer + '/api/machine/status-reason', body)
        : this.http.put(config.apiServer + '/api/machine/status', { ...body, active: false });
    req$.subscribe({
      next: () => {
        this.reasonFor = null;
        AppSwal.fire({ title: this.reasonMode === 'edit' ? 'บันทึกแล้ว' : `ปิดใช้งาน ${m.code} แล้ว`, text: deactivateReasonLabel(body.reasonCode), icon: 'success', timer: 1400, showConfirmButton: false });
        this.load();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
