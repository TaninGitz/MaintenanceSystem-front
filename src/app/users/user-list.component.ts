import { copyText } from '../shared/copy-text';
import { exportExcel } from '../shared/excel-io';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { ModalComponent } from '../shared/modal/modal.component';
import { AuthService } from '../services/auth.service';
import { ROLE_LABELS } from '../shared/roles';
import { ROLE_ORDER, rolesText, toggleRole, userStatusBadge } from '../shared/users';
import { UserCardsComponent } from './user-cards.component';
import { UserImportComponent } from './user-import.component';
import { UserAvatarComponent } from '../shared/user-avatar/user-avatar.component';
import { UserPhotoService } from '../services/user-photo.service';
import { compressImage } from '../repair/photo-compress';

interface Dept {
  id: number;
  code: string;
  name: string;
  status?: string;
}
interface UserRow {
  id: number;
  employeeCode: string;
  name: string;
  departmentId: number | null;
  department: Dept | null;
  extraDepartments: Dept[]; // B25 — looked after besides the home one
  status: string;
  roles: string[];
  hasPassword: boolean;
  mustChangePassword: boolean;
  activeCards: number;
  hasPhoto: boolean;
  updatedAt: string;
}
interface Form {
  id: number | null;
  employeeCode: string;
  name: string;
  departmentId: string;
  extraDepartmentIds: number[];
  roles: string[];
  hasPhoto: boolean;
  updatedAt: string | null;
}

// ผู้ใช้ (B12a, spec §4.3) — user.manage (ADMIN). The API decides every rule; this page collects
// input, shows the API's message, and shows a temporary password exactly once (create / reset).
@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [FormsModule, ModalComponent, UserCardsComponent, UserImportComponent, UserAvatarComponent],
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">ผู้ใช้</h2>
        <span class="text-sm text-muted">{{ total }} คน</span>
        <!-- template for HR to fill in, then นำเข้า Excel (fill sheet + department / role reference sheets) -->
        <button type="button" class="btn-ghost ml-auto h-11 px-5 text-sm" (click)="downloadTemplate()">Export แม่แบบ Excel</button>
        <button type="button" class="btn-ghost h-11 px-5 text-sm" (click)="importOpen = true">นำเข้า Excel</button>
        <button type="button" class="btn-primary h-11 px-5 text-sm" (click)="openCreate()">+ เพิ่มผู้ใช้</button>
      </div>

      <section class="card animate-fade-up p-4">
        <div class="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]" aria-label="ตัวกรอง">
          <input class="field h-11" name="q" placeholder="ค้นหารหัสพนักงาน / ชื่อ" aria-label="ค้นหา" [(ngModel)]="q" (ngModelChange)="reloadSoon()" />
          <select class="field h-11" name="status" aria-label="สถานะ" [(ngModel)]="status" (ngModelChange)="reload()">
            <option value="use">ใช้งาน</option>
            <option value="inactive">ปิดใช้งาน</option>
            <option value="">ทุกสถานะ</option>
          </select>
          <select class="field h-11" name="dept" aria-label="แผนก" [(ngModel)]="deptFilter" (ngModelChange)="reload()">
            <option value="">ทุกแผนก</option>
            @for (d of departments; track d.id) {
              <option [value]="d.id">{{ d.code }} · {{ d.name }}</option>
            }
          </select>
          <select class="field h-11" name="role" aria-label="Role" [(ngModel)]="roleFilter" (ngModelChange)="reload()">
            <option value="">ทุก Role</option>
            @for (r of roles; track r) {
              <option [value]="r">{{ roleLabel(r) }}</option>
            }
          </select>
        </div>
      </section>

      <section class="card animate-fade-up overflow-x-auto p-0">
        <table class="table-soft">
          <thead>
            <tr><th class="py-3 pl-5">รหัสพนักงาน</th><th>ชื่อ</th><th>แผนก</th><th>Role</th><th>สถานะ</th><th class="pr-5 text-right"></th></tr>
          </thead>
          <tbody>
            @for (u of rows; track u.id) {
              <tr [class.opacity-60]="u.status !== 'use'">
                <td class="py-2 pl-5 font-mono font-semibold whitespace-nowrap">{{ u.employeeCode }}</td>
                <td>
                  <div class="flex items-center gap-2.5">
                    <app-user-avatar [userId]="u.id" [name]="u.name" [hasPhoto]="u.hasPhoto" class="h-9 w-9 bg-primary-tint text-xs text-primary" />
                    <span class="min-w-0">
                      {{ u.name }}
                      @if (u.mustChangePassword) {<span class="block text-xs text-hold-ink">ยังไม่เปลี่ยนรหัสชั่วคราว</span>}
                    </span>
                  </div>
                </td>
                <td class="whitespace-nowrap" [title]="deptTitle(u)">
                  {{ u.department ? u.department.code + (u.department.status === 'use' ? '' : ' (ลบแล้ว)') : '—' }}
                  @if (u.extraDepartments.length) {<span class="badge ml-1 bg-primary-tint text-xs text-primary">+{{ u.extraDepartments.length }}</span>}
                </td>
                <td class="max-w-[260px]">{{ rolesText(u.roles) }}</td>
                <td><span class="badge" [class]="badge(u.status).cls">{{ badge(u.status).label }}</span></td>
                <td class="pr-5 text-right whitespace-nowrap">
                  <button type="button" class="btn-ghost h-9 px-3 text-sm" [attr.aria-label]="'แก้ไข ' + u.employeeCode" (click)="openEdit(u)">แก้ไข</button>
                  <button type="button" class="btn-ghost h-9 px-3 text-sm" [attr.aria-label]="'บัตร ' + u.employeeCode" (click)="cardsOf = u">บัตร ({{ u.activeCards }})</button>
                  @if (u.status === 'use') {
                    <button type="button" class="btn-ghost h-9 px-3 text-sm" [attr.aria-label]="'reset รหัสผ่าน ' + u.employeeCode" (click)="reset(u)">Reset รหัส</button>
                    @if (u.id !== myId) {
                      <button type="button" class="btn-ghost h-9 px-3 text-sm text-danger" [attr.aria-label]="'ปิดใช้งาน ' + u.employeeCode" (click)="setStatus(u, 'inactive')">ปิดใช้งาน</button>
                    }
                  } @else {
                    <button type="button" class="btn-ghost h-9 px-3 text-sm" [attr.aria-label]="'เปิดใช้งาน ' + u.employeeCode" (click)="setStatus(u, 'use')">เปิดใช้งาน</button>
                  }
                </td>
              </tr>
            }
            @if (!rows.length) {
              <tr><td colspan="6" class="py-10 text-center text-muted">{{ loading ? 'กำลังโหลด...' : 'ไม่พบผู้ใช้' }}</td></tr>
            }
          </tbody>
        </table>
        @if (total > rows.length) {
          <p class="px-5 py-3 text-xs text-muted">แสดง {{ rows.length }} จาก {{ total }} คน — ค้นหาให้แคบลง</p>
        }
      </section>
    </div>

    <app-user-import [open]="importOpen" (close)="importOpen = false" (imported)="reload()" />

    <app-modal [open]="!!form" [title]="form?.id ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้'" (close)="form = null">
      @if (form; as f) {
        <form class="flex flex-col gap-4" (ngSubmit)="save(f)">
          @if (f.id; as id) {
            <div class="flex items-center gap-4">
              <app-user-avatar [userId]="id" [name]="f.name" [hasPhoto]="f.hasPhoto" class="h-20 w-20 bg-primary-tint text-xl text-primary" />
              <div class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">รูปพนักงาน</span>
                <div class="flex flex-wrap gap-2">
                  <label class="btn-ghost h-9 cursor-pointer px-3 text-sm" [class.pointer-events-none]="photoBusy" [class.opacity-60]="photoBusy">
                    {{ photoBusy ? 'กำลังบันทึก...' : f.hasPhoto ? 'เปลี่ยนรูป' : 'อัปโหลดรูป' }}
                    <input type="file" accept="image/*" class="sr-only" aria-label="เลือกรูปพนักงาน" [disabled]="photoBusy" (change)="pickPhoto(f, $event)" />
                  </label>
                  @if (f.hasPhoto) {
                    <button type="button" class="btn-ghost h-9 px-3 text-sm text-danger" [disabled]="photoBusy" (click)="removePhoto(f)">ลบรูป</button>
                  }
                </div>
                <span class="text-xs text-muted">รูปมีผลทันที ไม่ต้องกดบันทึก</span>
              </div>
            </div>
          }
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">รหัสพนักงาน <span class="text-danger">*</span> @if (f.id) {<span class="font-normal text-muted">(แก้ไม่ได้ — ใช้ login)</span>}</span>
            <input class="field font-mono" name="employeeCode" maxlength="30" [disabled]="!!f.id" [(ngModel)]="f.employeeCode" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">ชื่อ <span class="text-danger">*</span></span>
            <input class="field" name="name" maxlength="100" [(ngModel)]="f.name" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">แผนก <span class="font-normal text-muted">(บังคับ ยกเว้น Admin อย่างเดียว)</span></span>
            <select class="field" name="departmentId" [(ngModel)]="f.departmentId">
              <option value="">— ไม่สังกัดแผนก —</option>
              @for (d of departments; track d.id) {
                <option [value]="d.id">{{ d.code }} · {{ d.name }}</option>
              }
            </select>
          </label>
          <!-- B25: departments looked after besides the home one (a line lead over several departments) -->
          <fieldset class="flex flex-col gap-1.5">
            <legend class="mb-1.5 text-sm font-semibold">แผนกที่ดูแลเพิ่ม <span class="font-normal text-muted">(ไม่บังคับ — เห็นใบ หน้าไลน์ รายงาน และยืนยันรับเครื่องแทนแผนกนั้นได้ตามสิทธิ์)</span></legend>
            <div class="grid grid-cols-[minmax(0,1fr)] gap-1 sm:grid-cols-2">
              @for (d of departments; track d.id) {
                @if (String(d.id) !== f.departmentId) {
                  <label class="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-soft">
                    <input type="checkbox" [name]="'dept-' + d.id" [checked]="f.extraDepartmentIds.includes(d.id)" (change)="f.extraDepartmentIds = toggleId(f.extraDepartmentIds, d.id)" />
                    {{ d.code }} · {{ d.name }}
                  </label>
                }
              }
            </div>
          </fieldset>
          <fieldset class="flex flex-col gap-1.5">
            <legend class="mb-1.5 text-sm font-semibold">Role <span class="text-danger">*</span></legend>
            <div class="grid grid-cols-[minmax(0,1fr)] gap-1 sm:grid-cols-2">
              @for (r of roles; track r) {
                <label class="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-soft">
                  <input type="checkbox" [name]="'role-' + r" [checked]="f.roles.includes(r)" (change)="f.roles = toggle(f.roles, r)" />
                  {{ roleLabel(r) }} <span class="text-xs text-muted">{{ r }}</span>
                </label>
              }
            </div>
          </fieldset>
          @if (f.id && f.id === myId) {
            <p class="rounded-2xl bg-hold-tint px-3 py-2 text-xs text-hold-ink">นี่คือบัญชีของคุณ — ถอด Admin ของตัวเองไม่ได้</p>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="btn-ghost" (click)="form = null">ยกเลิก</button>
            <button type="submit" class="btn-primary" [disabled]="busy">บันทึก</button>
          </div>
        </form>
      }
    </app-modal>

    <app-modal [open]="!!cardsOf" [title]="cardsOf ? 'บัตร · ' + cardsOf.employeeCode + ' ' + cardsOf.name : ''" (close)="cardsOf = null">
      @if (cardsOf; as c) {
        <app-user-cards [user]="c" (changed)="reload()" />
      }
    </app-modal>

    <app-modal [open]="!!temp" title="รหัสผ่านชั่วคราว" (close)="temp = null">
      @if (temp; as t) {
        <div class="flex flex-col gap-4">
          <p class="text-sm">ให้ <span class="font-semibold">{{ t.who }}</span> ใช้รหัสนี้ login ครั้งแรก แล้วระบบจะบังคับให้ตั้งรหัสใหม่</p>
          <div class="flex items-center gap-2 rounded-2xl bg-soft px-4 py-3">
            <span class="flex-1 font-mono text-2xl font-bold tracking-widest" aria-label="รหัสผ่านชั่วคราว">{{ t.password }}</span>
            <button type="button" class="btn-ghost h-10 px-4 text-sm" (click)="copy(t.password)">{{ copied ? 'คัดลอกแล้ว' : 'คัดลอก' }}</button>
          </div>
          <p class="rounded-2xl bg-danger-tint px-3 py-2 text-xs text-danger">ระบบจะไม่แสดงรหัสนี้อีก — ถ้าปิดหน้าต่างไปแล้วต้อง Reset ใหม่</p>
          <div class="flex justify-end"><button type="button" class="btn-primary" (click)="temp = null">จดแล้ว ปิด</button></div>
        </div>
      }
    </app-modal>
  `,
})
export class UserListComponent implements OnInit {
  readonly roles = ROLE_ORDER;
  rows: UserRow[] = [];
  total = 0;
  departments: Dept[] = [];
  q = '';
  status = 'use';
  deptFilter = '';
  roleFilter = '';
  loading = false;
  busy = false;
  form: Form | null = null;
  temp: { who: string; password: string } | null = null;
  cardsOf: UserRow | null = null;
  importOpen = false;

  downloadTemplate() {
    exportExcel(this.http, config.apiServer + '/api/user/import/template', 'user_import_template');
  }
  photoBusy = false;
  copied = false;
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private http: HttpClient, private auth: AuthService, private photos: UserPhotoService) {}

  get myId() {
    return this.auth.currentUser?.id ?? null;
  }
  rolesText = rolesText;
  roleLabel = (r: string) => ROLE_LABELS[r] ?? r;
  toggle = toggleRole;
  readonly String = String;
  toggleId = (ids: number[], id: number) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  deptTitle = (u: UserRow) => (u.extraDepartments.length ? 'ดูแลเพิ่ม: ' + u.extraDepartments.map((d) => `${d.code} · ${d.name}`).join(', ') : '');
  badge = userStatusBadge;

  ngOnInit() {
    this.reload();
    this.http.get<{ results: Dept[] }>(config.apiServer + '/api/department/list').subscribe({ next: (r) => (this.departments = r.results) });
  }

  reloadSoon() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.reload(), 300);
  }

  reload() {
    const params: Record<string, string> = {};
    if (this.q.trim()) params['q'] = this.q.trim();
    if (this.status) params['status'] = this.status;
    if (this.deptFilter) params['departmentId'] = this.deptFilter;
    if (this.roleFilter) params['role'] = this.roleFilter;
    this.loading = true;
    const seq = ++this.seq;
    this.http.get<{ total: number; results: UserRow[] }>(config.apiServer + '/api/user/list', { params }).subscribe({
      next: (r) => {
        if (seq !== this.seq) return;
        this.rows = r.results;
        this.total = r.total;
        this.loading = false;
      },
      error: (err) => {
        if (seq !== this.seq) return;
        this.loading = false;
        this.error(err, 'โหลดรายชื่อไม่สำเร็จ');
      },
    });
  }

  openCreate() {
    this.form = { id: null, employeeCode: '', name: '', departmentId: '', extraDepartmentIds: [], roles: [], hasPhoto: false, updatedAt: null }; // photo: after the user exists
  }
  openEdit(u: UserRow) {
    this.form = { id: u.id, employeeCode: u.employeeCode, name: u.name, departmentId: u.departmentId ? String(u.departmentId) : '', extraDepartmentIds: u.extraDepartments.map((d) => d.id), roles: [...u.roles], hasPhoto: u.hasPhoto, updatedAt: u.updatedAt };
  }

  async save(f: Form) {
    this.busy = true;
    // the home department is never also an extra one (the API drops it too)
    const extraDepartmentIds = f.extraDepartmentIds.filter((id) => String(id) !== f.departmentId);
    const body = { name: f.name, departmentId: f.departmentId || null, extraDepartmentIds, roles: f.roles };
    try {
      if (f.id) {
        await firstValueFrom(this.http.put(config.apiServer + '/api/user/update', { ...body, id: f.id, updatedAt: f.updatedAt }));
        this.form = null;
        AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
      } else {
        const r = await firstValueFrom(this.http.post<{ result: { tempPassword: string } }>(config.apiServer + '/api/user/create', { ...body, employeeCode: f.employeeCode }));
        this.form = null;
        this.showTemp(`${f.employeeCode} · ${f.name}`, r.result.tempPassword);
      }
      this.reload();
    } catch (err: any) {
      this.error(err, 'บันทึกไม่สำเร็จ');
      if (err.status === 409) this.reload();
    } finally {
      this.busy = false;
    }
  }

  async reset(u: UserRow) {
    const ok = await AppSwal.fire({ title: 'Reset รหัสผ่าน', text: `${u.employeeCode} · ${u.name} จะถูกออกจากระบบทุกเครื่อง และต้องใช้รหัสชั่วคราวที่ได้ใหม่`, icon: 'warning', showCancelButton: true, confirmButtonText: 'Reset', cancelButtonText: 'ยกเลิก' });
    if (!ok.isConfirmed) return;
    try {
      const r = await firstValueFrom(this.http.post<{ result: { tempPassword: string } }>(`${config.apiServer}/api/user/${u.id}/reset-password`, {}));
      this.showTemp(`${u.employeeCode} · ${u.name}`, r.result.tempPassword);
      this.reload();
    } catch (err: any) {
      this.error(err, 'Reset ไม่สำเร็จ');
    }
  }

  async setStatus(u: UserRow, status: 'use' | 'inactive') {
    if (status === 'inactive') {
      const ok = await DangerSwal.fire({ title: 'ปิดใช้งานผู้ใช้', text: `${u.employeeCode} · ${u.name} จะ login ไม่ได้ (ทั้งรหัสผ่านและบัตร) และถูกออกจากระบบ — ประวัติยังอยู่ครบ`, showCancelButton: true, confirmButtonText: 'ปิดใช้งาน', cancelButtonText: 'ยกเลิก' });
      if (!ok.isConfirmed) return;
    }
    try {
      await firstValueFrom(this.http.put(config.apiServer + '/api/user/status', { id: u.id, status }));
      AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
      this.reload();
    } catch (err: any) {
      this.error(err, 'บันทึกไม่สำเร็จ');
    }
  }

  // ---- รูปพนักงาน (B19) — saved at once; the new updatedAt keeps the open form's lock token valid
  async pickPhoto(f: Form, ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // picking the same file again still fires (change)
    if (file && f.id) await this.photoChange(f, true, async () => this.photos.setPhoto(f.id!, await compressImage(file)));
  }

  async removePhoto(f: Form) {
    if (!f.id) return;
    const ok = await DangerSwal.fire({ title: 'ลบรูปพนักงาน', text: `${f.employeeCode} · ${f.name} จะแสดงเป็นอักษรย่อแทน`, showCancelButton: true, confirmButtonText: 'ลบรูป', cancelButtonText: 'ยกเลิก' });
    if (ok.isConfirmed) await this.photoChange(f, false, () => this.photos.removePhoto(f.id!));
  }

  private async photoChange(f: Form, hasPhoto: boolean, run: () => Promise<string>) {
    this.photoBusy = true;
    try {
      f.updatedAt = await run();
      f.hasPhoto = hasPhoto;
      if (f.id === this.myId) this.auth.setHasPhoto(hasPhoto);
      this.reload();
    } catch (err: any) {
      // compressImage throws a plain Error with a Thai message; HTTP errors carry the API's
      this.error(err, err?.status === undefined && err?.message ? err.message : 'บันทึกรูปไม่สำเร็จ');
    } finally {
      this.photoBusy = false;
    }
  }

  private showTemp(who: string, password: string) {
    this.copied = false;
    this.temp = { who, password };
  }

  // shared/copy-text: clipboard API, else the http fallback (LAN demo / http deploy had no clipboard API)
  async copy(text: string) {
    this.copied = await copyText(text);
    if (!this.copied) AppSwal.fire({ title: 'คัดลอกไม่ได้', text: 'เบราว์เซอร์นี้ไม่อนุญาตให้คัดลอก — กรุณาจดรหัสบนหน้าจอ', icon: 'warning' });
  }

  private error(err: { error?: { message?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || fallback, icon: 'error' });
  }
}
