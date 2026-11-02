import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal from '../shared/swal-theme';

// Reference master-data page. Copy this whole component for each resource: rename,
// point at your API path, adjust the form fields + table columns. Conventions:
//   - call HttpClient directly (no per-resource service layer)
//   - one modal reused for create + edit (id === 0 means create)
//   - all alerts via AppSwal; gate mutation buttons with auth.hasPermission(...)
//   - send updatedAt back on update so the server can reject a stale (lost) update
@Component({
  selector: 'app-example-list',
  standalone: true,
  imports: [FormsModule, ModalComponent],
  template: `
    <div class="card animate-fade-up">
      <div class="p-5">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="page-title text-2xl">ตัวอย่าง (Example)</h2>
        @if (auth.hasPermission('example.manage')) {
          <button class="btn-primary" (click)="openCreate()">
            + เพิ่มรายการ
          </button>
        }
      </div>

      <table class="table-soft">
        <thead>
          <tr><th class="py-2">รหัส</th><th>ชื่อ</th><th class="w-24"></th></tr>
        </thead>
        <tbody>
          @for (item of items; track item.id) {
            <tr>
              <td class="py-2 font-mono">{{ item.code }}</td>
              <td>{{ item.name }}</td>
              <td class="text-right whitespace-nowrap">
                @if (auth.hasPermission('example.manage')) {
                  <button class="mr-2 cursor-pointer font-semibold text-primary hover:underline" (click)="openEdit(item)">แก้ไข</button>
                  <button class="cursor-pointer font-semibold text-danger hover:underline" (click)="remove(item)">ลบ</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="3" class="py-6 text-center text-muted">ไม่มีข้อมูล</td></tr>
          }
        </tbody>
      </table>
      </div>
    </div>

    <app-modal [open]="showModal" [title]="id ? 'แก้ไขรายการ' : 'เพิ่มรายการ'" (close)="showModal = false">
      <div class="space-y-3">
        <input class="field" placeholder="รหัส" name="code" [(ngModel)]="form.code" />
        <input class="field" placeholder="ชื่อ" name="name" [(ngModel)]="form.name" />
        <div class="flex justify-end gap-2 pt-2">
          <button class="btn-ghost" (click)="showModal = false">ยกเลิก</button>
          <button class="btn-primary" (click)="save()">บันทึก</button>
        </div>
      </div>
    </app-modal>
  `,
})
export class ExampleListComponent implements OnInit {
  items: any[] = [];
  showModal = false;
  id = 0;
  form: any = { code: '', name: '', updatedAt: null };

  constructor(private http: HttpClient, public auth: AuthService) {}

  ngOnInit() {
    this.fetch();
  }

  fetch() {
    this.http.get<{ results: any[] }>(config.apiServer + '/api/example/list').subscribe({
      next: (res) => (this.items = res.results),
      error: (err) => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดข้อมูลไม่สำเร็จ', icon: 'error' }),
    });
  }

  openCreate() {
    this.id = 0;
    this.form = { code: '', name: '', updatedAt: null };
    this.showModal = true;
  }

  openEdit(item: any) {
    this.id = item.id;
    this.form = { code: item.code, name: item.name, updatedAt: item.updatedAt };
    this.showModal = true;
  }

  save() {
    const req$ = this.id
      ? this.http.put(config.apiServer + '/api/example/update', { id: this.id, ...this.form })
      : this.http.post(config.apiServer + '/api/example/create', this.form);

    req$.subscribe({
      next: (res: any) => {
        if (res.message === 'success') {
          this.showModal = false;
          AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1200, showConfirmButton: false }).then(() => this.fetch());
        }
      },
      error: (err) => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'บันทึกไม่สำเร็จ', icon: 'error' }),
    });
  }

  async remove(item: any) {
    const r = await AppSwal.fire({
      title: 'ต้องการลบรายการนี้?', icon: 'question', showCancelButton: true, confirmButtonText: 'ลบ',
    });
    if (!r.isConfirmed) return;
    this.http.delete(config.apiServer + '/api/example/remove/' + item.id).subscribe({
      next: () => this.fetch(),
      error: (err) => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'ลบไม่สำเร็จ', icon: 'error' }),
    });
  }
}
