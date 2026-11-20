import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import AppSwal from '../shared/swal-theme';
import { lineLabel } from '../shared/master-label';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { showDateTime } from '../shared/repair';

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

// ใบแจ้งซ่อม — list (B6b, basic). The full board / queue screens come in B8–B9.
// Visibility is the API's (department scope); this page only filters.
@Component({
  selector: 'app-repair-list',
  standalone: true,
  imports: [FormsModule, RouterLink],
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
  rows: Row[] = [];
  total = 0;
  loading = false;
  private page = 0;

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canCreate() {
    return this.auth.hasPermission('repair.create');
  }
  status = (r: Row) => repairStatusBadge(r.status);
  prio = (r: Row) => priorityBadge(r.priority, r.impact === 'LINE_STOP');
  when = showDateTime;
  lineText = (r: Row) => lineLabel(r.line);

  ngOnInit() {
    this.reload();
  }

  reload() {
    this.page = 0;
    this.load(false);
  }

  more() {
    this.page++;
    this.load(true);
  }

  private load(append: boolean) {
    const params: Record<string, string> = { page: String(this.page) };
    const statuses = FILTERS.find((f) => f.key === this.filter)!.statuses;
    if (statuses) params['status'] = statuses;
    if (this.q.trim()) params['q'] = this.q.trim();
    if (this.mine) params['mine'] = '1';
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
