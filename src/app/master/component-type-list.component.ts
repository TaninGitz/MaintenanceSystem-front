import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal, { DangerSwal } from '../shared/swal-theme';

interface CType {
  id: number;
  name: string;
  updatedAt: string;
  componentCount: number;
}

// Master data › ประเภท Component (B4b) — Valve, Motor, Cylinder ... Failure codes attach to
// these in B4c. Soft delete; components keep a deleted type (shown "(ลบแล้ว)").
@Component({
  selector: 'app-component-type-list',
  standalone: true,
  imports: [FormsModule, ModalComponent],
  template: `
    <section class="card animate-fade-up max-w-2xl p-5">
      <div class="mb-3 flex items-center gap-2">
        <h3 class="text-lg font-bold">ประเภท Component</h3>
        <span class="text-sm text-muted">{{ types.length }} ประเภท</span>
        @if (canEdit) {
          <button class="btn-primary ml-auto h-10 px-4 text-sm" (click)="open()">+ เพิ่มประเภท</button>
        }
      </div>
      <table class="table-soft">
        <thead>
          <tr><th class="py-2">ชื่อ</th><th>ใช้อยู่</th><th class="w-28"></th></tr>
        </thead>
        <tbody>
          @for (t of types; track t.id) {
            <tr>
              <td class="py-2 font-semibold">{{ t.name }}</td>
              <td class="text-muted">{{ t.componentCount }} Component</td>
              <td class="text-right whitespace-nowrap">
                @if (canEdit) {
                  <button class="mr-3 cursor-pointer font-semibold text-primary hover:underline" (click)="open(t)">แก้ไข</button>
                  <button class="cursor-pointer font-semibold text-danger hover:underline" (click)="remove(t)">ลบ</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="3" class="py-6 text-center text-muted">ยังไม่มีประเภท</td></tr>
          }
        </tbody>
      </table>
    </section>

    <app-modal [open]="showModal" [title]="form.id ? 'แก้ไขประเภท' : 'เพิ่มประเภท'" (close)="showModal = false">
      <form class="space-y-3" (ngSubmit)="save()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อประเภท</span>
          <input class="field" name="name" maxlength="50" placeholder="เช่น Valve, Motor, Cylinder" [(ngModel)]="form.name" />
        </label>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="showModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class ComponentTypeListComponent implements OnInit {
  types: CType[] = [];
  showModal = false;
  form = { id: 0, name: '', updatedAt: null as string | null };

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canEdit() {
    return this.auth.hasPermission('master.manage');
  }

  ngOnInit() {
    this.load();
  }

  private load() {
    this.http.get<{ results: CType[] }>(config.apiServer + '/api/component-type/list').subscribe({
      next: (res) => (this.types = res.results),
      error: (err) => this.error(err, 'โหลดข้อมูลไม่สำเร็จ'),
    });
  }

  open(t?: CType) {
    this.form = t ? { id: t.id, name: t.name, updatedAt: t.updatedAt } : { id: 0, name: '', updatedAt: null };
    this.showModal = true;
  }

  save() {
    const req$ = this.form.id
      ? this.http.put(config.apiServer + '/api/component-type/update', this.form)
      : this.http.post(config.apiServer + '/api/component-type/create', this.form);
    req$.subscribe({
      next: () => {
        this.showModal = false;
        this.load();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async remove(t: CType) {
    const r = await DangerSwal.fire({
      title: `ลบประเภท ${t.name}?`,
      text: t.componentCount ? `มี ${t.componentCount} Component ใช้ประเภทนี้อยู่ — ยังแสดงประเภทเดิมพร้อม "(ลบแล้ว)"` : undefined,
    });
    if (!r.isConfirmed) return;
    this.http.delete(config.apiServer + '/api/component-type/remove/' + t.id).subscribe({
      next: () => this.load(),
      error: (err) => this.error(err, 'ลบไม่สำเร็จ'),
    });
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
