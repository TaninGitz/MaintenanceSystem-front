import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { PaginationComponent } from '../shared/pagination/pagination.component';
import { formatAuditChanges } from './format-audit-changes';
import AppSwal from '../shared/swal-theme';
import { DateInputComponent } from '../shared/date-input/date-input.component';

// Every entityType you log against — a fixed enum-like set, kept flat here rather than fetched.
// Add your own resource names here as you wire logAudit(...) into new controllers.
const ENTITY_TYPES = ['CompanyHoliday', 'Component', 'ComponentType', 'Department', 'EmployeeCard', 'FailureCode', 'Line', 'LineCalendarException', 'Machine', 'RepairRequest', 'Role', 'SystemSetting', 'User', 'WeeklyOffDay', 'WorkLog'];

// Audit trail viewer — one global filterable, read-only page (not a per-row "history" link
// scattered across every master CRUD page, which would multiply scope). The one place to look
// up who-changed-what. Route is gated on the backend (requirePermission/requireAnyPermission).
@Component({
  selector: 'app-audit-log-list',
  standalone: true,
  imports: [FormsModule, DatePipe, PaginationComponent, DateInputComponent],
  template: `
    <div class="card animate-fade-up">
      <div class="p-5">
        <h2 class="mb-4 page-title text-2xl">ประวัติการเปลี่ยนแปลง (Audit Log)</h2>

        <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            class="field text-sm"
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
            class="field text-sm"
            type="number"
            placeholder="รหัสรายการ (ID)"
            [(ngModel)]="entityId"
            name="entityId"
            (ngModelChange)="onFilterChange()"
          />

          <input
            class="field text-sm"
            type="number"
            placeholder="ผู้ทำรายการ (User ID)"
            [(ngModel)]="actorId"
            name="actorId"
            (ngModelChange)="onFilterChange()"
          />

          <!-- DD/MMM/YYYY whatever the device locale (user 2026-11-20); 2 columns wide to fit both -->
          <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:col-span-2">
            <app-date-input label="ตั้งแต่วันที่" [value]="dateFrom" (valueChange)="dateFrom = $event; onFilterChange()" />
            <app-date-input label="ถึงวันที่" [value]="dateTo" (valueChange)="dateTo = $event; onFilterChange()" />
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="table-soft">
            <thead>
              <tr><th class="py-2">เวลา</th><th>ผู้ทำรายการ</th><th>ประเภท</th><th>รหัสรายการ</th><th>การกระทำ</th><th>การเปลี่ยนแปลง</th></tr>
            </thead>
            <tbody>
              @for (row of rows; track row.id) {
                <tr class="align-top">
                  <td class="py-2 whitespace-nowrap text-muted">{{ row.createdAt | date: 'dd/MMM/yyyy HH:mm:ss' : '+0700' }}</td>
                  <td class="whitespace-nowrap">{{ row.actorName || 'System' }}</td>
                  <td class="text-muted">{{ row.entityType }}</td>
                  <td class="text-muted">{{ row.entityId }}</td>
                  <td class="text-muted">{{ row.action }}</td>
                  <td class="text-ink">
                    @for (line of changeLines(row); track line) {
                      <div>{{ line }}</div>
                    } @empty {
                      <span class="text-muted">—</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="py-6 text-center text-muted">ไม่มีข้อมูล</td></tr>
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
      error: (err) => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดประวัติไม่สำเร็จ', icon: 'error' }),
    });
  }

  changeLines(row: any): string[] {
    return formatAuditChanges(row.changes);
  }
}
