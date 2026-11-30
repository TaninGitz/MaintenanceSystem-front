import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal, { DangerSwal } from '../shared/swal-theme';

interface MachineModel {
  id: number;
  name: string;
  status: string; // use | inactive
  updatedAt: string;
  machineCount: number;
}

// Master data › รุ่นเครื่อง (B14a, spec §5.1). Name only for now (component template per model:
// B14b). No delete — deactivate; machines keep their model, it just can't be picked for new ones.
@Component({
  selector: 'app-machine-model-list',
  standalone: true,
  imports: [FormsModule, ModalComponent],
  template: `
    <section class="card animate-fade-up p-5">
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <label class="flex h-11 cursor-pointer items-center gap-2 px-2 text-sm">
          <input type="checkbox" class="h-4 w-4 accent-primary" [(ngModel)]="includeInactive" (ngModelChange)="load()" />
          แสดงที่ปิดใช้งาน
        </label>
        @if (canEdit) {
          <button type="button" class="btn-primary ml-auto h-11 text-sm" (click)="open()">+ เพิ่มรุ่น</button>
        }
      </div>
      <div class="overflow-x-auto">
        <table class="table-soft">
          <thead><tr><th class="py-2">รุ่น</th><th class="text-right">เครื่อง</th><th class="w-40"></th></tr></thead>
          <tbody>
            @for (m of models; track m.id) {
              <tr [class.opacity-60]="m.status !== 'use'">
                <td class="py-2 font-semibold">
                  {{ m.name }}
                  @if (m.status !== 'use') {
                    <span class="badge ml-1 bg-neutral-tint font-normal text-neutral-ink">ปิดใช้งาน</span>
                  }
                </td>
                <td class="text-right tabular-nums">{{ m.machineCount }}</td>
                <td class="text-right whitespace-nowrap">
                  @if (canEdit) {
                    <button class="mr-3 cursor-pointer font-semibold text-primary hover:underline" [attr.aria-label]="'แก้ไข ' + m.name" (click)="open(m)">แก้ไข</button>
                    <button class="cursor-pointer font-semibold hover:underline" [class]="m.status === 'use' ? 'text-danger' : 'text-success'" [attr.aria-label]="(m.status === 'use' ? 'ปิดใช้งาน ' : 'เปิดใช้งาน ') + m.name" (click)="toggleActive(m)">
                      {{ m.status === 'use' ? 'ปิดใช้งาน' : 'เปิดใช้งาน' }}
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="3" class="py-6 text-center text-muted">ยังไม่มีรุ่นเครื่อง</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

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
  `,
})
export class MachineModelListComponent implements OnInit {
  includeInactive = false;
  models: MachineModel[] = [];
  showModal = false;
  form = { id: 0, name: '', updatedAt: null as string | null };

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canEdit() {
    return this.auth.hasPermission('master.manage');
  }

  ngOnInit() {
    this.load();
  }

  load() {
    const params: Record<string, string> = this.includeInactive ? { includeInactive: '1' } : {};
    this.http.get<{ results: MachineModel[] }>(config.apiServer + '/api/machine-model/list', { params }).subscribe({
      next: (res) => (this.models = res.results),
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
