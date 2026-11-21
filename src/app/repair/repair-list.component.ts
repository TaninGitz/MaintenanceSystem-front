import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { listStateFromQuery, listStateToQuery } from '../shared/repair-list-query';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import AppSwal from '../shared/swal-theme';
import { lineLabel } from '../shared/master-label';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { IMPACTS, showDateTime } from '../shared/repair';
import { DateInputComponent } from '../shared/date-input/date-input.component';
import { downloadBlob, buildExportFilename } from '../shared/file-download';

interface Row {
  id: number;
  code: string;
  status: string;
  impact: string;
  priority: string;
  reportedAt: string;
  symptomOther: string | null;
  symptomCode: { name: string } | null;
  machine: { code: string; name: string };
  line: { code: string; name: string; status: string };
  reportedBy: { name: string };
  primaryTech: { name: string } | null;
}

const FILTERS = [
  { key: 'active', label: 'ยังไม่ปิด', statuses: 'OPEN,ASSIGNED,IN_PROGRESS,ON_HOLD,DONE,REWORK' },
  { key: 'open', label: 'รอรับเรื่อง', statuses: 'OPEN' },
  { key: 'working', label: 'กำลังซ่อม', statuses: 'ASSIGNED,IN_PROGRESS,ON_HOLD,REWORK' },
  { key: 'done', label: 'รอยืนยัน', statuses: 'DONE' },
  { key: 'closed', label: 'ปิด / ยกเลิก', statuses: 'CLOSED,CANCELLED' },
  { key: 'all', label: 'ทั้งหมด', statuses: '' },
];

// ใบแจ้งซ่อม — list (B6b) + B9c filters (reported date range, impact, line, department) and
// Excel export of exactly what is filtered. Visibility is the API's; this page only filters.
@Component({
  selector: 'app-repair-list',
  standalone: true,
  imports: [FormsModule, RouterLink, DateInputComponent],
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">ใบแจ้งซ่อม</h2>
        @if (canCreate) {
          <a routerLink="/app/repairs/new" class="btn-primary ml-auto h-11 px-5 text-sm">+ แจ้งซ่อม</a>
        }
      </div>

      <section class="card animate-fade-up p-5">
        <div class="mb-4 flex flex-wrap items-center gap-2">
          <div class="flex gap-1 overflow-x-auto rounded-full bg-soft p-1" role="group" aria-label="สถานะ">
            @for (f of filters; track f.key) {
              <button
                type="button"
                class="h-9 cursor-pointer rounded-full px-4 text-sm font-semibold whitespace-nowrap transition"
                [class]="f.key === filter ? 'bg-white text-ink shadow-card' : 'text-muted hover:text-ink'"
                [attr.aria-pressed]="f.key === filter"
                (click)="filter = f.key; reload()"
              >
                {{ f.label }}
              </button>
            }
          </div>
          <input class="field h-11 min-w-[180px] flex-1" name="q" placeholder="ค้นหาเลขใบ / รหัส-ชื่อเครื่อง" aria-label="ค้นหาใบแจ้งซ่อม" [(ngModel)]="q" (ngModelChange)="reload()" />
          <label class="flex h-11 cursor-pointer items-center gap-2 px-2 text-sm">
            <input type="checkbox" class="h-4 w-4 accent-primary" [(ngModel)]="mine" (ngModelChange)="reload()" />
            เฉพาะของฉัน
          </label>
        </div>
        <div class="mb-4 grid grid-cols-[minmax(0,1fr)] items-end gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]" aria-label="ตัวกรองเพิ่มเติม">
          <div><span class="mb-1 block text-xs text-muted">แจ้งตั้งแต่</span><app-date-input label="แจ้งตั้งแต่" [value]="from" (valueChange)="from = $event; reload()" /></div>
          <div><span class="mb-1 block text-xs text-muted">ถึง</span><app-date-input label="แจ้งถึง" [value]="to" (valueChange)="to = $event; reload()" /></div>
          <select class="field h-11" name="impact" aria-label="ผลกระทบ" [(ngModel)]="impact" (ngModelChange)="reload()">
            <option value="">ทุกผลกระทบ</option>
            @for (i of impacts; track i.key) {
              <option [value]="i.key">{{ i.label }}</option>
            }
          </select>
          <select class="field h-11" name="line" aria-label="ไลน์" [(ngModel)]="lineId" (ngModelChange)="reload()">
            <option value="">ทุกไลน์</option>
            @for (l of lines; track l.id) {
              <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
            }
          </select>
          <select class="field h-11" name="department" aria-label="แผนกที่แจ้ง" [(ngModel)]="departmentId" (ngModelChange)="reload()">
            <option value="">ทุกแผนกที่แจ้ง</option>
            @for (d of departments; track d.id) {
              <option [value]="d.id">{{ d.code }} · {{ d.name }}</option>
            }
          </select>
          <button type="button" class="btn-ghost h-11 px-4 text-sm whitespace-nowrap" [disabled]="exporting || !total" (click)="exportExcel()">{{ exporting ? 'กำลังสร้างไฟล์...' : 'Export Excel (' + total + ')' }}</button>
        </div>

        <div class="overflow-x-auto">
          <table class="table-soft">
            <thead>
              <tr><th class="py-2">เลขใบ</th><th>เครื่อง</th><th>อาการ</th><th>สถานะ</th><th>แจ้งเมื่อ</th><th>ช่างหลัก</th></tr>
            </thead>
            <tbody>
              @for (r of rows; track r.id) {
                <tr class="cursor-pointer hover:bg-soft" [routerLink]="['/app/repairs', r.id]">
                  <td class="py-2 whitespace-nowrap">
                    <a class="font-mono font-semibold text-primary hover:underline" [routerLink]="['/app/repairs', r.id]">{{ r.code }}</a>
                    <span class="badge ml-1.5" [class]="prio(r).cls">{{ prio(r).label }}</span>
                  </td>
                  <td>
                    <span class="font-mono font-semibold">{{ r.machine.code }}</span>
                    <span class="block text-xs text-muted">{{ lineText(r) }}</span>
                  </td>
                  <td class="max-w-[220px] truncate">{{ r.symptomCode?.name || r.symptomOther }}</td>
                  <td><span class="badge whitespace-nowrap" [class]="status(r).cls">{{ status(r).label }}</span></td>
                  <td class="whitespace-nowrap text-muted">{{ when(r.reportedAt) }}<span class="block text-xs">{{ r.reportedBy.name }}</span></td>
                  <td class="whitespace-nowrap">{{ r.primaryTech?.name || '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="py-8 text-center text-muted">{{ loading ? 'กำลังโหลด...' : 'ไม่มีใบแจ้งซ่อม' }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        @if (rows.length < total) {
          <button class="btn-ghost mt-3 h-10 w-full text-sm" (click)="more()">แสดงเพิ่ม ({{ rows.length }} / {{ total }})</button>
        }
      </section>
    </div>
  `,
})
export class RepairListComponent implements OnInit {
  readonly filters = FILTERS;
  filter = 'active';
  q = '';
  mine = false;
  from: string | null = null;
  to: string | null = null;
  impact = '';
  lineId = '';
  departmentId = '';
  readonly impacts = IMPACTS;
  lines: { id: number; code: string; name: string }[] = [];
  departments: { id: number; code: string; name: string }[] = [];
  exporting = false;
  rows: Row[] = [];
  total = 0;
  loading = false;
  private page = 0;

  constructor(private http: HttpClient, private auth: AuthService, private router: Router, private route: ActivatedRoute) {}

  get canCreate() {
    return this.auth.hasPermission('repair.create');
  }
  status = (r: Row) => repairStatusBadge(r.status);
  prio = (r: Row) => priorityBadge(r.priority, r.impact === 'LINE_STOP');
  when = showDateTime;
  lineText = (r: Row) => lineLabel(r.line);

  ngOnInit() {
    // filters live in the URL → Back from a request lands on the same tab + filters (user 2026-11-21)
    const s = listStateFromQuery(this.route.snapshot.queryParamMap, FILTERS.map((f) => f.key));
    Object.assign(this, { filter: s.filter, q: s.q, mine: s.mine, from: s.from, to: s.to, impact: s.impact, lineId: s.lineId, departmentId: s.departmentId });
    this.reload();
    const pick = (x: { id: number; code: string; name: string }) => ({ id: x.id, code: x.code, name: x.name });
    this.http.get<{ results: { id: number; code: string; name: string }[] }>(config.apiServer + '/api/line/list').subscribe({ next: (r) => (this.lines = r.results.map(pick)) });
    this.http.get<{ results: { id: number; code: string; name: string }[] }>(config.apiServer + '/api/department/list').subscribe({ next: (r) => (this.departments = r.results.map(pick)) });
  }

  // list filters as query params — the export sends the very same ones
  private filterParams(): Record<string, string> {
    const params: Record<string, string> = {};
    const statuses = FILTERS.find((f) => f.key === this.filter)!.statuses;
    if (statuses) params['status'] = statuses;
    if (this.q.trim()) params['q'] = this.q.trim();
    if (this.mine) params['mine'] = '1';
    if (this.from) params['from'] = this.from;
    if (this.to) params['to'] = this.to;
    if (this.impact) params['impact'] = this.impact;
    if (this.lineId) params['lineId'] = this.lineId;
    if (this.departmentId) params['departmentId'] = this.departmentId;
    return params;
  }

  exportExcel() {
    this.exporting = true;
    this.http.get(config.apiServer + '/api/repair/export', { params: this.filterParams(), responseType: 'blob' }).subscribe({
      next: (blob) => {
        this.exporting = false;
        downloadBlob(blob, buildExportFilename('repair_requests', [this.from, this.to], 'xlsx'));
      },
      error: async (err) => {
        this.exporting = false;
        // the error body is a Blob (responseType) — read the API's Thai message out of it
        let text = 'Export ไม่สำเร็จ';
        try {
          text = JSON.parse(await (err.error as Blob).text()).message || text;
        } catch {
          /* keep the generic text */
        }
        AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text, icon: 'error' });
      },
    });
  }

  reload() {
    this.page = 0;
    const s = { filter: this.filter, q: this.q, mine: this.mine, from: this.from, to: this.to, impact: this.impact, lineId: this.lineId, departmentId: this.departmentId };
    this.router.navigate([], { relativeTo: this.route, queryParams: listStateToQuery(s), replaceUrl: true });
    this.load(false);
  }

  more() {
    this.page++;
    this.load(true);
  }

  private load(append: boolean) {
    const params: Record<string, string> = { ...this.filterParams(), page: String(this.page) };
    this.loading = true;
    this.http.get<{ total: number; results: Row[] }>(config.apiServer + '/api/repair/list', { params }).subscribe({
      next: (res) => {
        this.total = res.total;
        this.rows = append ? [...this.rows, ...res.results] : res.results;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดข้อมูลไม่สำเร็จ', icon: 'error' });
      },
    });
  }
}
