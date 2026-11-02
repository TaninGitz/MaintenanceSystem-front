import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { PaginationComponent } from '../shared/pagination/pagination.component';
import { formatAuditChanges } from './format-audit-changes';
import AppSwal from '../shared/swal-theme';

// Every entityType you log against — a fixed enum-like set, kept flat here rather than fetched.
// Add your own resource names here as you wire logAudit(...) into new controllers.
const ENTITY_TYPES = ['Example', 'Role', 'User'];

// Audit trail viewer — one global filterable, read-only page (not a per-row "history" link
// scattered across every master CRUD page, which would multiply scope). The one place to look
// up who-changed-what. Route is gated on the backend (requirePermission/requireAnyPermission).
@Component({
  selector: 'app-audit-log-list',
  standalone: true,
  imports: [FormsModule, DatePipe, PaginationComponent],
  template: `
    <div class="overflow-hidden rounded-lg bg-white shadow">
      <div class="accent-bar"></div>
      <div class="p-5">
        <h2 class="mb-4 text-xl font-bold text-slate-800">ประวัติการเปลี่ยนแปลง (Audit Log)</h2>

        <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            [(ngModel)]="entityType"
            name="entityType"
            (ngModelChange)="onFilterChange()"
          >
            <option [ngValue]="null">— ทุกประเภท —</option>
            @for (t of entityTypes; track t) {
              <option [ngValue]="t">{{ t }}</option>
            }
          </select>

          <input
            class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            type="number"
            placeholder="Entity ID"
            [(ngModel)]="entityId"
            name="entityId"
            (ngModelChange)="onFilterChange()"
          />

          <input
            class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            type="number"
            placeholder="Actor (User ID)"
            [(ngModel)]="actorId"
            name="actorId"
            (ngModelChange)="onFilterChange()"
          />

          <div class="flex gap-2">
            <input
              class="w-1/2 rounded border border-slate-300 px-2 py-2 text-sm focus:border-sky-500 focus:outline-none"
              type="date"
              [(ngModel)]="dateFrom"
              name="dateFrom"
              (ngModelChange)="onFilterChange()"
            />
            <input
              class="w-1/2 rounded border border-slate-300 px-2 py-2 text-sm focus:border-sky-500 focus:outline-none"
              type="date"
              [(ngModel)]="dateTo"
              name="dateTo"
              (ngModelChange)="onFilterChange()"
            />
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-200 text-slate-500">
              <tr><th class="py-2">เวลา</th><th>ผู้ทำรายการ</th><th>ประเภท</th><th>Entity ID</th><th>Action</th><th>การเปลี่ยนแปลง</th></tr>
            </thead>
            <tbody>
              @for (row of rows; track row.id) {
                <tr class="border-b border-slate-100 align-top">
                  <td class="py-2 whitespace-nowrap text-slate-500">{{ row.createdAt | date: 'dd/MM/yyyy HH:mm:ss' }}</td>
                  <td class="whitespace-nowrap">{{ row.actorName || 'System' }}</td>
                  <td class="text-slate-500">{{ row.entityType }}</td>
                  <td class="text-slate-500">{{ row.entityId }}</td>
                  <td class="text-slate-500">{{ row.action }}</td>
                  <td class="text-slate-600">
                    @for (line of changeLines(row); track line) {
                      <div>{{ line }}</div>
                    } @empty {
                      <span class="text-slate-400">—</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="py-6 text-center text-slate-400">ไม่มีข้อมูล</td></tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination [page]="page" [totalPages]="totalPages" [total]="total" (pageChange)="onPageChange($event)" />
      </div>
    </div>
  `,
})
export class AuditLogListComponent implements OnInit {
  entityTypes = ENTITY_TYPES;
  entityType: string | null = null;
  entityId: number | null = null;
  actorId: number | null = null;
  dateFrom: string | null = null;
  dateTo: string | null = null;

  rows: any[] = [];
  page = 1;
  totalPages = 1;
  total = 0;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.fetch();
  }

  onFilterChange() {
    this.page = 1;
    this.fetch();
  }

  onPageChange(page: number) {
    this.page = page;
    this.fetch();
  }

  fetch() {
    const params = new URLSearchParams();
    if (this.entityType) params.set('entityType', this.entityType);
    if (this.entityId) params.set('entityId', String(this.entityId));
    if (this.actorId) params.set('actorId', String(this.actorId));
    if (this.dateFrom) params.set('dateFrom', this.dateFrom);
    if (this.dateTo) params.set('dateTo', this.dateTo);
    params.set('page', String(this.page));

    this.http.get<{ results: any[]; total: number; totalPages: number }>(config.apiServer + '/api/audit-log/list?' + params.toString()).subscribe({
      next: (res) => {
        this.rows = res.results;
        this.total = res.total;
        this.totalPages = res.totalPages;
      },
      error: (err) => AppSwal.fire({ title: 'Error', text: err.error?.message || 'โหลดประวัติไม่สำเร็จ', icon: 'error' }),
    });
  }

  changeLines(row: any): string[] {
    return formatAuditChanges(row.changes);
  }
}
