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
    <div class="overflow-hidden rounded-lg bg-white shadow">
      <div class="accent-bar"></div>
      <div class="p-5">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="text-xl font-bold text-slate-800">Examples</h2>
        @if (auth.hasPermission('example.manage')) {
          <button class="btn-primary" (click)="openCreate()">
            + New
          </button>
        }
      </div>

      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 text-slate-500">
          <tr><th class="py-2">Code</th><th>Name</th><th class="w-24"></th></tr>
        </thead>
        <tbody>
          @for (item of items; track item.id) {
            <tr class="border-b border-slate-100">
              <td class="py-2 font-mono">{{ item.code }}</td>
              <td>{{ item.name }}</td>
              <td class="text-right">
                @if (auth.hasPermission('example.manage')) {
                  <button class="mr-2 text-sky-700 hover:underline" (click)="openEdit(item)">Edit</button>
                  <button class="text-rose-600 hover:underline" (click)="remove(item)">Delete</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="3" class="py-6 text-center text-slate-400">No data</td></tr>
          }
        </tbody>
      </table>
      </div>
    </div>

    <app-modal [open]="showModal" [title]="id ? 'Edit example' : 'New example'" (close)="showModal = false">
      <div class="space-y-3">
        <input class="field" placeholder="Code" name="code" [(ngModel)]="form.code" />
        <input class="field" placeholder="Name" name="name" [(ngModel)]="form.name" />
        <div class="flex justify-end gap-2 pt-2">
          <button class="btn-ghost" (click)="showModal = false">Cancel</button>
          <button class="btn-primary" (click)="save()">Save</button>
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
      error: (err) => AppSwal.fire({ title: 'Error', text: err.error?.message || 'Load failed', icon: 'error' }),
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
          AppSwal.fire({ title: 'Saved', icon: 'success', timer: 1200, showConfirmButton: false }).then(() => this.fetch());
        }
      },
      error: (err) => AppSwal.fire({ title: 'Error', text: err.error?.message || 'Save failed', icon: 'error' }),
    });
  }

  async remove(item: any) {
    const r = await AppSwal.fire({
      title: 'Delete this item?', icon: 'question', showCancelButton: true, confirmButtonText: 'Delete',
    });
    if (!r.isConfirmed) return;
    this.http.delete(config.apiServer + '/api/example/remove/' + item.id).subscribe({
      next: () => this.fetch(),
      error: (err) => AppSwal.fire({ title: 'Error', text: err.error?.message || 'Delete failed', icon: 'error' }),
    });
  }
}
