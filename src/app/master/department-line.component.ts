import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import { IconComponent } from '../shared/icon/icon.component';
import { lineLabel } from '../shared/master-label';
import AppSwal, { DangerSwal } from '../shared/swal-theme';

interface Department {
  id: number;
  code: string;
  name: string;
  updatedAt: string;
  lineCount: number;
  userCount: number;
}
interface Line {
  id: number;
  code: string;
  name: string;
  departmentId: number;
  updatedAt: string;
}
interface Form {
  id: number; // 0 = create
  code: string;
  name: string;
  departmentId: number | null; // lines only
  updatedAt: string | null;
}

// Master data › ไลน์ / แผนก (B3). Departments on the left, the selected department's lines
// on the right. แผนก writes need user.manage (ADMIN), ไลน์ writes master.manage (SUP+ADMIN);
// either permission opens the page, buttons are gated per side. One modal per kind,
// reused for create + edit; updatedAt goes back for the optimistic lock.
@Component({
  selector: 'app-department-line',
  standalone: true,
  imports: [FormsModule, ModalComponent, IconComponent],
  template: `
    <div class="grid gap-5 lg:grid-cols-[minmax(300px,380px)_1fr]">
      <section class="card animate-fade-up p-5">
        <div class="mb-3 flex items-center gap-2">
          <h3 class="text-lg font-bold">แผนก</h3>
          <span class="text-sm text-muted">{{ departments.length }} แผนก</span>
          @if (canEditDept) {
            <button class="btn-primary ml-auto h-10 px-4 text-sm" (click)="openDept()">+ เพิ่มแผนก</button>
          }
        </div>
        <div class="flex flex-col gap-1.5">
          @for (d of departments; track d.id) {
            <div
              class="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 transition"
              [class]="d.id === selectedId ? 'bg-primary-tint' : 'hover:bg-soft'"
              (click)="select(d)"
            >
              <span class="flex min-w-0 flex-col">
                <span class="truncate font-semibold" [class.text-primary]="d.id === selectedId">{{ d.name }}</span>
                <span class="text-xs text-muted">{{ d.code }} · ไลน์ {{ d.lineCount }} · ผู้ใช้ {{ d.userCount }}</span>
              </span>
              @if (canEditDept) {
                <span class="ml-auto flex shrink-0 gap-1">
                  <button class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-white hover:text-primary" title="แก้ไข" aria-label="แก้ไขแผนก" (click)="openDept(d); $event.stopPropagation()">
                    <app-icon name="edit" class="h-4 w-4" />
                  </button>
                  <button class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-white hover:text-danger" title="ลบ" aria-label="ลบแผนก" (click)="removeDept(d); $event.stopPropagation()">
                    <app-icon name="trash" class="h-4 w-4" />
                  </button>
                </span>
              }
            </div>
          } @empty {
            <p class="py-6 text-center text-muted">ยังไม่มีแผนก</p>
          }
        </div>
      </section>

      <section class="card animate-fade-up p-5 [animation-delay:.05s]">
        <div class="mb-3 flex items-center gap-2">
          <h3 class="text-lg font-bold">ไลน์ {{ selected ? '· ' + selected.name : '' }}</h3>
          @if (canEditLine && selected) {
            <button class="btn-primary ml-auto h-10 px-4 text-sm" (click)="openLine()">+ เพิ่มไลน์</button>
          }
        </div>
        @if (!selected) {
          <p class="py-6 text-center text-muted">เลือกแผนกทางซ้าย</p>
        } @else {
          <table class="table-soft">
            <thead>
              <tr><th class="py-2">รหัส</th><th>ชื่อ</th><th>แสดงเป็น</th><th class="w-24"></th></tr>
            </thead>
            <tbody>
              @for (l of lines; track l.id) {
                <tr>
                  <td class="py-2 font-mono font-semibold">{{ l.code }}</td>
                  <td>{{ l.name }}</td>
                  <td class="text-muted">{{ label(l) }}</td>
                  <td class="text-right whitespace-nowrap">
                    @if (canEditLine) {
                      <button class="mr-3 cursor-pointer font-semibold text-primary hover:underline" (click)="openLine(l)">แก้ไข</button>
                      <button class="cursor-pointer font-semibold text-danger hover:underline" (click)="removeLine(l)">ลบ</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="py-6 text-center text-muted">แผนกนี้ยังไม่มีไลน์</td></tr>
              }
            </tbody>
          </table>
        }
      </section>
    </div>

    <app-modal [open]="deptModal" [title]="form.id ? 'แก้ไขแผนก' : 'เพิ่มแผนก'" (close)="deptModal = false">
      <form class="space-y-3" (ngSubmit)="saveDept()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">รหัสแผนก</span>
          <input class="field" name="code" placeholder="เช่น PROD1" maxlength="20" [(ngModel)]="form.code" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อแผนก</span>
          <input class="field" name="name" placeholder="เช่น ฝ่ายผลิต 1" maxlength="100" [(ngModel)]="form.name" />
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="deptModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <app-modal [open]="lineModal" [title]="form.id ? 'แก้ไขไลน์' : 'เพิ่มไลน์'" (close)="lineModal = false">
      <form class="space-y-3" (ngSubmit)="saveLine()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">รหัสไลน์</span>
          <input class="field" name="code" placeholder="เช่น A1" maxlength="20" [(ngModel)]="form.code" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อไลน์</span>
          <input class="field" name="name" placeholder="เช่น Press" maxlength="100" [(ngModel)]="form.name" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">แผนก</span>
          <select class="field" name="departmentId" [(ngModel)]="form.departmentId">
            @for (d of departments; track d.id) {
              <option [ngValue]="d.id">{{ d.name }} ({{ d.code }})</option>
            }
          </select>
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="lineModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class DepartmentLineComponent implements OnInit {
  departments: Department[] = [];
  lines: Line[] = [];
  selectedId: number | null = null;
  deptModal = false;
  lineModal = false;
  form: Form = this.emptyForm();
  readonly label = lineLabel;

  constructor(private http: HttpClient, public auth: AuthService) {}

  get canEditDept() {
    return this.auth.hasPermission('user.manage');
  }
  get canEditLine() {
    return this.auth.hasPermission('master.manage');
  }
  get selected(): Department | undefined {
    return this.departments.find((d) => d.id === this.selectedId);
  }

  ngOnInit() {
    this.loadDepartments();
  }

  private emptyForm(): Form {
    return { id: 0, code: '', name: '', departmentId: null, updatedAt: null };
  }

  private loadDepartments() {
    this.http.get<{ results: Department[] }>(config.apiServer + '/api/department/list').subscribe({
      next: (res) => {
        this.departments = res.results;
        // Keep the selection if it still exists, else pick the first department.
        if (!this.selected) this.selectedId = this.departments[0]?.id ?? null;
        this.loadLines();
      },
      error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ'),
    });
  }

  private loadLines() {
    if (!this.selectedId) {
      this.lines = [];
      return;
    }
    this.http
      .get<{ results: Line[] }>(config.apiServer + '/api/line/list', { params: { departmentId: this.selectedId } })
      .subscribe({ next: (res) => (this.lines = res.results), error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ') });
  }

  select(d: Department) {
    this.selectedId = d.id;
    this.loadLines();
  }

  openDept(d?: Department) {
    this.form = d ? { id: d.id, code: d.code, name: d.name, departmentId: null, updatedAt: d.updatedAt } : this.emptyForm();
    this.deptModal = true;
  }

  openLine(l?: Line) {
    this.form = l
      ? { id: l.id, code: l.code, name: l.name, departmentId: l.departmentId, updatedAt: l.updatedAt }
      : { ...this.emptyForm(), departmentId: this.selectedId };
    this.lineModal = true;
  }

  saveDept() {
    const body = { id: this.form.id, code: this.form.code, name: this.form.name, updatedAt: this.form.updatedAt };
    const req$ = this.form.id
      ? this.http.put(config.apiServer + '/api/department/update', body)
      : this.http.post(config.apiServer + '/api/department/create', body);
    req$.subscribe({
      next: () => {
        this.deptModal = false;
        this.saved();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  saveLine() {
    const req$ = this.form.id
      ? this.http.put(config.apiServer + '/api/line/update', this.form)
      : this.http.post(config.apiServer + '/api/line/create', this.form);
    req$.subscribe({
      next: () => {
        this.lineModal = false;
        // A moved line should be found where it went.
        if (this.form.departmentId) this.selectedId = this.form.departmentId;
        this.saved();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async removeDept(d: Department) {
    const r = await DangerSwal.fire({
      title: `ลบแผนก ${d.name}?`,
      html:
        d.lineCount || d.userCount
          ? `แผนกนี้มี <b>ไลน์ ${d.lineCount}</b> และ <b>ผู้ใช้ ${d.userCount} คน</b><br>ไลน์ในแผนกจะถูกลบไปด้วย ส่วนผู้ใช้ยังอยู่ แต่จะแสดงแผนกเป็น "(ลบแล้ว)" จนกว่าจะย้ายแผนก`
          : undefined,
    });
    if (!r.isConfirmed) return;
    this.http.delete(config.apiServer + '/api/department/remove/' + d.id).subscribe({
      next: () => {
        if (this.selectedId === d.id) this.selectedId = null;
        this.loadDepartments();
      },
      error: (err) => this.error(err, 'ลบไม่สำเร็จ'),
    });
  }

  async removeLine(l: Line) {
    const r = await DangerSwal.fire({ title: `ลบ ${lineLabel(l)}?` });
    if (!r.isConfirmed) return;
    this.http.delete(config.apiServer + '/api/line/remove/' + l.id).subscribe({
      next: () => this.loadDepartments(), // refresh counts too
      error: (err) => this.error(err, 'ลบไม่สำเร็จ'),
    });
  }

  private saved() {
    AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1200, showConfirmButton: false });
    this.loadDepartments();
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
