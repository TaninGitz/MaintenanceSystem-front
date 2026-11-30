import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import { MAX_DEPTH, TreeRow, parentOptions, treeRows } from '../shared/component-tree';
import AppSwal, { DangerSwal } from '../shared/swal-theme';

interface TypeRef {
  id: number;
  name: string;
  status: string;
}
interface Comp {
  id: number;
  machineId: number;
  parentId: number | null;
  name: string;
  componentTypeId: number | null;
  componentType: TypeRef | null;
  status: string;
  updatedAt: string;
}
export interface MachineRef {
  id: number;
  code: string;
  name: string;
  componentCount: number;
  // B14b: the machine's model and how many active template nodes it has ("ใช้แม่แบบของรุ่น")
  model?: { id: number; name: string; _count?: { templates: number } } | null;
}
interface Form {
  id: number; // 0 = create
  name: string;
  componentTypeId: number | null;
  parentId: number | null;
  updatedAt: string | null;
}

// Component tree of one machine (B4b, mockup V2Master middle panel) — or, with mode="template", of
// one machine model's template (B14b; `machine` then carries the model: id, code = model name).
// ≤ 3 levels; deactivate cascades to children (API). An empty tree can be seeded: a machine from
// another machine or from its model's template; a template from a machine.
// Emits (changed) so the parent list can refresh its counts.
@Component({
  selector: 'app-component-tree',
  standalone: true,
  imports: [FormsModule, ModalComponent],
  template: `
    <section class="card animate-fade-up p-5">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <span class="flex flex-col">
          <span class="font-mono text-lg font-bold">{{ machine.code }}</span>
          <span class="text-sm text-muted">{{ machine.name }} · Component {{ activeCount }} รายการ</span>
        </span>
        <span class="ml-auto flex flex-wrap gap-2">
          @if (canEdit && !nodes.length && templateNodes) {
            <button class="btn-ghost h-10 text-sm" (click)="useTemplate()">ใช้แม่แบบของรุ่น {{ machine.model!.name }}</button>
          }
          @if (canEdit && !nodes.length && copySources.length) {
            <button class="btn-ghost h-10 text-sm" (click)="openCopy()">{{ mode === 'template' ? 'สร้างจากเครื่อง' : 'คัดลอกจากเครื่องอื่น' }}</button>
          }
          @if (canEdit) {
            <button class="btn-primary h-10 px-4 text-sm" (click)="open(null)">+ เพิ่ม Component</button>
          }
        </span>
      </div>
      <label class="mb-2 flex w-fit cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" class="h-4 w-4 accent-primary" [(ngModel)]="showInactive" (ngModelChange)="refreshRows()" />
        แสดงที่ปิดใช้งาน
      </label>

      <div class="flex flex-col">
        @for (r of rows; track r.node.id) {
          <!-- flex-wrap: on a phone the action buttons drop to a 2nd line instead of eating the name -->
          <div
            class="flex min-h-[48px] flex-wrap items-center gap-x-2 gap-y-1 rounded-xl py-1 pr-2 hover:bg-soft"
            [style.padding-left.px]="(r.depth - 1) * 24 + 4"
            [class.opacity-60]="r.node.status !== 'use'"
          >
            @if (r.childCount) {
              <button
                class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-white"
                [attr.aria-label]="(collapsed.has(r.node.id) ? 'ขยาย ' : 'ย่อ ') + r.node.name"
                [attr.aria-expanded]="!collapsed.has(r.node.id)"
                (click)="toggle(r.node.id)"
              >
                {{ collapsed.has(r.node.id) ? '▸' : '▾' }}
              </button>
            } @else {
              <span class="w-8 shrink-0"></span>
            }
            <span class="max-w-full min-w-[9rem] truncate sm:min-w-0" [class.font-semibold]="r.depth === 1" [title]="r.node.name">{{ r.node.name }}</span>
            @if (r.node.componentType) {
              <span class="badge h-6 shrink-0 bg-neutral-tint px-2 text-xs text-neutral-ink">
                {{ r.node.componentType.name }}{{ r.node.componentType.status !== 'use' ? ' (ลบแล้ว)' : '' }}
              </span>
            }
            @if (collapsed.has(r.node.id)) {
              <span class="shrink-0 text-xs text-muted">{{ r.childCount }} รายการ</span>
            }
            @if (r.node.status !== 'use') {
              <span class="badge h-6 shrink-0 bg-neutral-tint px-2 text-xs text-neutral-ink">ปิดใช้งาน</span>
            }
            @if (canEdit) {
              <span class="ml-auto flex shrink-0 gap-3 text-sm font-semibold whitespace-nowrap">
                @if (r.node.status === 'use' && r.depth < maxDepth) {
                  <button class="cursor-pointer text-primary hover:underline" [attr.aria-label]="'เพิ่มใต้ ' + r.node.name" (click)="open(null, r.node.id)">+ ย่อย</button>
                }
                <button class="cursor-pointer text-primary hover:underline" (click)="open(r.node)">แก้ไข</button>
                <button class="cursor-pointer hover:underline" [class]="r.node.status === 'use' ? 'text-danger' : 'text-success'" (click)="toggleActive(r)">
                  {{ r.node.status === 'use' ? 'ปิดใช้งาน' : 'เปิดใช้งาน' }}
                </button>
              </span>
            }
          </div>
        } @empty {
          <p class="py-8 text-center text-muted">{{ mode === 'template' ? 'รุ่นนี้ยังไม่มีแม่แบบ — เพิ่มเอง หรือสร้างจากเครื่องที่มี Component แล้ว' : 'เครื่องนี้ยังไม่มี Component' }}</p>
        }
      </div>
    </section>

    <app-modal [open]="showModal" [title]="form.id ? 'แก้ไข Component' : 'เพิ่ม Component'" (close)="showModal = false">
      <form class="space-y-3" (ngSubmit)="save()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อ <span class="font-normal text-muted">(ใช้คำที่ช่างเรียกจริง)</span></span>
          <input class="field" name="name" maxlength="100" placeholder="เช่น กระบอกสูบหลัก" [(ngModel)]="form.name" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ประเภท</span>
          <select class="field" name="componentTypeId" [(ngModel)]="form.componentTypeId">
            <option [ngValue]="null">— ไม่ระบุ (หัวข้อกลุ่ม) —</option>
            @for (t of typeOptions; track t.id) {
              <option [ngValue]="t.id">{{ t.name }}{{ t.status !== 'use' ? ' (ลบแล้ว)' : '' }}</option>
            }
          </select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">อยู่ภายใต้</span>
          <select class="field" name="parentId" [(ngModel)]="form.parentId">
            <option [ngValue]="null">— ระดับบนสุด —</option>
            @for (o of parents; track o.node.id) {
              <option [ngValue]="o.node.id">{{ indent(o.depth) }}{{ o.node.name }}</option>
            }
          </select>
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="showModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <app-modal [open]="showCopy" [title]="mode === 'template' ? 'สร้างแม่แบบจากเครื่อง' : 'คัดลอก Component จากเครื่องอื่น'" (close)="showCopy = false">
      <form class="space-y-3" (ngSubmit)="copy()">
        <p class="text-sm text-muted">
          @if (mode === 'template') {
            คัดลอกเฉพาะ Component ที่ใช้งานอยู่ของเครื่องต้นทาง มาเป็นแม่แบบของรุ่น {{ machine.code }} — เครื่องใหม่ของรุ่นนี้จะได้ tree นี้ (เครื่องเดิมไม่เปลี่ยน)
          } @else {
            คัดลอกเฉพาะ Component ที่ใช้งานอยู่ของเครื่องต้นทาง มาใส่ {{ machine.code }} แล้วแก้เฉพาะเครื่องนี้ได้ภายหลัง
          }
        </p>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">เครื่องต้นทาง</span>
          <select class="field" name="from" [(ngModel)]="copyFrom">
            @for (m of copySources; track m.id) {
              <option [ngValue]="m.id">{{ m.code }} · {{ m.name }} ({{ m.componentCount }} รายการ)</option>
            }
          </select>
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="showCopy = false">ยกเลิก</button>
          <button type="submit" class="btn-primary" [disabled]="!copyFrom">คัดลอก</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class ComponentTreeComponent implements OnChanges {
  @Input({ required: true }) machine!: MachineRef;
  @Input() machines: MachineRef[] = [];
  @Input() mode: 'machine' | 'template' = 'machine'; // B14b
  @Output() changed = new EventEmitter<void>();

  private get api() {
    return config.apiServer + (this.mode === 'template' ? '/api/model-template' : '/api/component');
  }
  private get ownerKey() {
    return this.mode === 'template' ? 'modelId' : 'machineId';
  }
  // machine mode: active nodes in the machine's model template (0 = no button)
  get templateNodes() {
    return this.mode === 'machine' ? (this.machine.model?._count?.templates ?? 0) : 0;
  }

  nodes: Comp[] = [];
  rows: TreeRow<Comp>[] = [];
  parents: TreeRow<Comp>[] = [];
  types: TypeRef[] = [];
  typeOptions: TypeRef[] = [];
  collapsed = new Set<number>();
  showInactive = false;
  showModal = false;
  showCopy = false;
  copyFrom: number | null = null;
  form: Form = { id: 0, name: '', componentTypeId: null, parentId: null, updatedAt: null };
  readonly maxDepth = MAX_DEPTH;

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canEdit() {
    return this.auth.hasPermission('master.manage');
  }
  get activeCount() {
    return this.nodes.filter((n) => n.status === 'use').length;
  }
  get copySources() {
    return this.machines.filter((m) => (this.mode === 'template' || m.id !== this.machine.id) && m.componentCount > 0);
  }

  ngOnChanges(changes: SimpleChanges) {
    // The parent re-fetches machines after every edit (new objects, same id) — only a
    // different machine resets the tree; component counts alone need no reload.
    const m = changes['machine'];
    if (!m || m.previousValue?.id === m.currentValue?.id) return;
    this.collapsed.clear();
    this.load();
    if (!this.types.length) this.loadTypes();
  }

  private loadTypes() {
    this.http.get<{ results: TypeRef[] }>(config.apiServer + '/api/component-type/list').subscribe({
      next: (res) => (this.types = res.results),
      error: (err) => this.error(err, 'โหลดประเภทไม่สำเร็จ'),
    });
  }

  private load() {
    this.http.get<{ results: Comp[] }>(this.api + '/list', { params: { [this.ownerKey]: this.machine.id } }).subscribe({
      next: (res) => {
        this.nodes = res.results;
        this.refreshRows();
      },
      error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ'),
    });
  }

  refreshRows() {
    this.rows = treeRows(this.nodes, { collapsed: this.collapsed, showInactive: this.showInactive });
  }

  toggle(id: number) {
    if (this.collapsed.has(id)) this.collapsed.delete(id);
    else this.collapsed.add(id);
    this.refreshRows();
  }

  indent(depth: number) {
    return '    '.repeat(depth - 1);
  }

  open(node: Comp | null, parentId: number | null = null) {
    this.form = node
      ? { id: node.id, name: node.name, componentTypeId: node.componentTypeId, parentId: node.parentId, updatedAt: node.updatedAt }
      : { id: 0, name: '', componentTypeId: null, parentId, updatedAt: null };
    this.parents = parentOptions(this.nodes, node?.id ?? null);
    // Keep a type the component already has even if it was deleted since.
    const current = node?.componentType;
    this.typeOptions = current && !this.types.some((t) => t.id === current.id) ? [...this.types, current] : this.types;
    this.showModal = true;
  }

  save() {
    const body = { ...this.form, [this.ownerKey]: this.machine.id };
    const req$ = this.form.id ? this.http.put(this.api + '/update', body) : this.http.post(this.api + '/create', body);
    req$.subscribe({
      next: () => {
        this.showModal = false;
        this.done();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async toggleActive(r: TreeRow<Comp>) {
    const off = r.node.status === 'use';
    if (off) {
      const under = this.nodes.filter((n) => n.status === 'use' && this.isUnder(n, r.node.id)).length;
      const ok = await DangerSwal.fire({
        title: `ปิดใช้งาน ${r.node.name}?`,
        html: (under ? `Component ย่อยอีก <b>${under} รายการ</b> จะถูกปิดใช้งานด้วย<br>` : '') + 'ประวัติงานซ่อมที่อ้างถึงยังอยู่ครบ',
        confirmButtonText: 'ปิดใช้งาน',
      });
      if (!ok.isConfirmed) return;
    }
    this.http.put(this.api + '/status', { id: r.node.id, active: !off }).subscribe({
      next: () => this.done(),
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  private isUnder(n: Comp, ancestorId: number): boolean {
    for (let p = this.nodes.find((x) => x.id === n.parentId); p; p = this.nodes.find((x) => x.id === p!.parentId)) {
      if (p.id === ancestorId) return true;
    }
    return false;
  }

  openCopy() {
    this.copyFrom = this.copySources[0]?.id ?? null;
    this.showCopy = true;
  }

  copy() {
    const req$ =
      this.mode === 'template'
        ? this.http.post<{ result: { copied: number } }>(this.api + '/from-machine', { modelId: this.machine.id, machineId: this.copyFrom })
        : this.http.post<{ result: { copied: number } }>(config.apiServer + '/api/component/copy', { fromMachineId: this.copyFrom, toMachineId: this.machine.id });
    req$.subscribe({
      next: (res) => this.copied(res.result.copied),
      error: (err) => this.error(err, 'คัดลอกไม่สำเร็จ'),
    });
  }

  // B14b: seed this (empty) machine from its model's template
  async useTemplate() {
    const ok = await AppSwal.fire({ title: `ใช้แม่แบบของรุ่น ${this.machine.model!.name}?`, text: `คัดลอก ${this.templateNodes} รายการมาใส่ ${this.machine.code} แล้วแก้เฉพาะเครื่องนี้ได้ภายหลัง`, icon: 'question', showCancelButton: true, confirmButtonText: 'ใช้แม่แบบ', cancelButtonText: 'ยกเลิก' });
    if (!ok.isConfirmed) return;
    this.http.post<{ result: { copied: number } }>(config.apiServer + '/api/component/copy', { fromModelId: this.machine.model!.id, toMachineId: this.machine.id }).subscribe({
      next: (res) => this.copied(res.result.copied),
      error: (err) => this.error(err, 'คัดลอกไม่สำเร็จ'),
    });
  }

  private copied(n: number) {
    this.showCopy = false;
    AppSwal.fire({ title: `คัดลอกแล้ว ${n} รายการ`, icon: 'success', timer: 1400, showConfirmButton: false });
    this.load();
    this.changed.emit();
  }

  private done() {
    this.load();
    this.changed.emit();
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
