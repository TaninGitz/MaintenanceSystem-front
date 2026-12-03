import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import { departmentLabel, lineLabel, MasterRef } from '../shared/master-label';
import { ModelRef, groupByLine, modelOptions } from '../shared/machine';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { ComponentTreeComponent } from './component-tree.component';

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
  imports: [FormsModule, ModalComponent, ComponentTreeComponent],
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
    </app-modal>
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
  form: Form = this.emptyForm();
  readonly lineText = lineLabel;
  readonly deptText = departmentLabel;

  constructor(private http: HttpClient, private auth: AuthService, private router: Router) {}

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
    this.http.get<{ results: Machine[] }>(config.apiServer + '/api/machine/list', { params }).subscribe({
      next: (res) => {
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
    this.showModal = true;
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

  async toggleActive(m: Machine) {
    const deactivate = m.status === 'use';
    const r = deactivate
      ? await DangerSwal.fire({
          title: `ปิดใช้งาน ${m.code}?`,
          text: 'เครื่องจะไม่แสดงให้เลือกตอนแจ้งซ่อม แต่ประวัติงานซ่อมยังอยู่ครบ',
          confirmButtonText: 'ปิดใช้งาน',
        })
      : await AppSwal.fire({ title: `เปิดใช้งาน ${m.code}?`, icon: 'question', showCancelButton: true, confirmButtonText: 'เปิดใช้งาน' });
    if (!r.isConfirmed) return;
    this.http.put(config.apiServer + '/api/machine/status', { id: m.id, active: !deactivate }).subscribe({
      next: () => this.load(),
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
