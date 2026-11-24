import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { ModalComponent } from '../shared/modal/modal.component';
import { PaginationComponent } from '../shared/pagination/pagination.component';
import { DateInputComponent } from '../shared/date-input/date-input.component';
import { showDateTime } from '../shared/repair';
import { FAIL_REASON_LABELS, failReasonLabel, methodLabel, shortAgent } from '../shared/login-log';

interface Row {
  id: number;
  createdAt: string;
  method: string;
  identifier: string;
  success: boolean;
  failReason: string | null;
  ip: string | null;
  userAgent: string | null;
  userId: number | null;
  user: { id: number; employeeCode: string; name: string } | null;
  cardHolderNow?: { employeeCode: string; name: string } | null;
}
interface Pick {
  id: number;
  employeeCode: string;
  name: string;
  activeCards: number;
}

// ประวัติ login (B12b, spec §4.2) — every password / card attempt. An unknown card's row offers
// "ลงทะเบียนบัตรนี้": pick the employee, bind through the same API as the users page.
@Component({
  selector: 'app-login-log',
  standalone: true,
  imports: [FormsModule, ModalComponent, PaginationComponent, DateInputComponent],
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">ประวัติ login</h2>
        <span class="text-sm text-muted">{{ total }} ครั้ง</span>
        @if (userId) {
          <button type="button" class="btn-ghost ml-auto h-9 px-3 text-sm" (click)="userId = ''; reload()">เฉพาะผู้ใช้ #{{ userId }} ×</button>
        }
      </div>

      <section class="card animate-fade-up p-4">
        <div class="grid grid-cols-[minmax(0,1fr)] items-end gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(6,minmax(0,1fr))]" aria-label="ตัวกรอง">
          <div><span class="mb-1 block text-xs text-muted">ตั้งแต่</span><app-date-input label="ตั้งแต่" [value]="from" (valueChange)="from = $event; reload()" /></div>
          <div><span class="mb-1 block text-xs text-muted">ถึง</span><app-date-input label="ถึง" [value]="to" (valueChange)="to = $event; reload()" /></div>
          <select class="field h-11" name="method" aria-label="วิธี" [(ngModel)]="method" (ngModelChange)="reload()">
            <option value="">ทุกวิธี</option>
            <option value="password">รหัสผ่าน</option>
            <option value="card">บัตร</option>
          </select>
          <select class="field h-11" name="success" aria-label="ผล" [(ngModel)]="success" (ngModelChange)="reload()">
            <option value="">สำเร็จ + ไม่สำเร็จ</option>
            <option value="1">สำเร็จ</option>
            <option value="0">ไม่สำเร็จ</option>
          </select>
          <select class="field h-11" name="failReason" aria-label="เหตุผล" [(ngModel)]="failReason" (ngModelChange)="reload()">
            <option value="">ทุกเหตุผล</option>
            @for (r of reasons; track r.key) {
              <option [value]="r.key">{{ r.label }}</option>
            }
          </select>
          <input class="field h-11" name="q" placeholder="เลขบัตร / รหัส / ชื่อ" aria-label="ค้นหา" [(ngModel)]="q" (ngModelChange)="reloadSoon()" />
        </div>
      </section>

      <section class="card animate-fade-up overflow-x-auto p-0">
        <table class="table-soft">
          <thead>
            <tr><th class="py-3 pl-5">เวลา</th><th>วิธี</th><th>ที่พิมพ์ / แตะ</th><th>ผู้ใช้</th><th>ผล</th><th class="pr-5">เครื่อง</th></tr>
          </thead>
          <tbody>
            @for (r of rows; track r.id) {
              <tr>
                <td class="py-2 pl-5 font-mono text-xs whitespace-nowrap">{{ dt(r.createdAt) }}</td>
                <td class="whitespace-nowrap">{{ methodText(r.method) }}</td>
                <td class="font-mono whitespace-nowrap">{{ r.identifier || '—' }}</td>
                <td class="whitespace-nowrap">@if (r.user) {<span class="font-mono">{{ r.user.employeeCode }}</span> <span class="text-xs text-muted">{{ r.user.name }}</span>} @else {—}</td>
                <td class="whitespace-nowrap">
                  @if (r.success) {
                    <span class="badge bg-success-tint text-success-ink">สำเร็จ</span>
                  } @else {
                    <span class="badge bg-danger-tint text-danger">{{ reason(r.failReason) }}</span>
                    @if (r.failReason === 'UNKNOWN_CARD') {
                      @if (r.cardHolderNow) {
                        <span class="ml-1 text-xs text-muted">ผูกแล้ว: {{ r.cardHolderNow.employeeCode }} · {{ r.cardHolderNow.name }}</span>
                      } @else if (validCard(r.identifier)) {
                        <button type="button" class="btn-ghost ml-1 h-8 px-3 text-xs" [attr.aria-label]="'ลงทะเบียนบัตร ' + r.identifier" (click)="openRegister(r.identifier)">ลงทะเบียนบัตรนี้</button>
                      }
                    }
                  }
                </td>
                <td class="pr-5 text-xs whitespace-nowrap text-muted" [title]="r.userAgent ?? ''">{{ agent(r.userAgent) }} · {{ r.ip ?? '—' }}</td>
              </tr>
            }
            @if (!rows.length) {
              <tr><td colspan="6" class="py-10 text-center text-muted">{{ loading ? 'กำลังโหลด...' : 'ไม่พบรายการ' }}</td></tr>
            }
          </tbody>
        </table>
      </section>
      @if (totalPages > 1) {
        <app-pagination [page]="page" [totalPages]="totalPages" [total]="total" (pageChange)="page = $event; load()" />
      }
    </div>

    <app-modal [open]="!!registering" [title]="'ลงทะเบียนบัตร ' + (registering ?? '')" (close)="registering = null">
      @if (registering) {
        <div class="flex flex-col gap-3">
          <input class="field" name="pickQ" placeholder="ค้นหารหัสพนักงาน / ชื่อ" aria-label="ค้นหาผู้ใช้" [(ngModel)]="pickQ" (ngModelChange)="searchSoon()" />
          <ul class="flex max-h-64 flex-col overflow-y-auto">
            @for (u of picks; track u.id) {
              <li>
                <button type="button" class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-soft" [class.bg-primary-tint]="picked?.id === u.id" (click)="picked = u">
                  <span class="font-mono font-semibold">{{ u.employeeCode }}</span> {{ u.name }}
                  <span class="ml-auto text-xs text-muted">บัตร {{ u.activeCards }} ใบ</span>
                </button>
              </li>
            }
            @if (!picks.length) {
              <li class="py-4 text-center text-sm text-muted">{{ pickQ.trim() ? 'ไม่พบผู้ใช้ที่ใช้งานอยู่' : 'พิมพ์เพื่อค้นหา' }}</li>
            }
          </ul>
          @if (picked?.activeCards) {
            <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="revokeOthers" [(ngModel)]="revokeOthers" /> ยกเลิกบัตรเดิมของ {{ picked?.employeeCode }} ({{ picked?.activeCards }} ใบ)</label>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="btn-ghost" (click)="registering = null">ยกเลิก</button>
            <button type="button" class="btn-primary" [disabled]="!picked || busy" (click)="register()">ผูกบัตรให้ {{ picked?.employeeCode ?? '…' }}</button>
          </div>
        </div>
      }
    </app-modal>
  `,
})
export class LoginLogComponent implements OnInit {
  readonly reasons = Object.entries(FAIL_REASON_LABELS).map(([key, label]) => ({ key, label }));
  rows: Row[] = [];
  total = 0;
  page = 1;
  pageSize = 50;
  loading = false;
  from: string | null = null;
  to: string | null = null;
  method = '';
  success = '';
  failReason = '';
  q = '';
  userId = '';
  registering: string | null = null;
  pickQ = '';
  picks: Pick[] = [];
  picked: Pick | null = null;
  revokeOthers = true;
  busy = false;
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pickTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private http: HttpClient, private route: ActivatedRoute) {}

  dt = (iso: string) => showDateTime(iso);
  methodText = methodLabel;
  reason = failReasonLabel;
  agent = shortAgent;
  validCard = (s: string) => /^[0-9]{10}$/.test(s);
  get totalPages() {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  ngOnInit() {
    this.userId = this.route.snapshot.queryParamMap.get('userId') ?? '';
    this.reload();
  }

  reloadSoon() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.reload(), 300);
  }
  reload() {
    this.page = 1;
    this.load();
  }

  load() {
    const p: Record<string, string> = { page: String(this.page - 1) };
    if (this.from) p['from'] = this.from;
    if (this.to) p['to'] = this.to;
    if (this.method) p['method'] = this.method;
    if (this.success) p['success'] = this.success;
    if (this.failReason) p['failReason'] = this.failReason;
    if (this.q.trim()) p['q'] = this.q.trim();
    if (this.userId) p['userId'] = this.userId;
    this.loading = true;
    const seq = ++this.seq;
    this.http.get<{ total: number; pageSize: number; results: Row[] }>(config.apiServer + '/api/login-log', { params: p }).subscribe({
      next: (r) => {
        if (seq !== this.seq) return;
        this.rows = r.results;
        this.total = r.total;
        this.pageSize = r.pageSize;
        this.loading = false;
      },
      error: (err) => {
        if (seq !== this.seq) return;
        this.loading = false;
        AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดไม่สำเร็จ', icon: 'error' });
      },
    });
  }

  openRegister(cardNo: string) {
    this.registering = cardNo;
    this.pickQ = '';
    this.picks = [];
    this.picked = null;
    this.revokeOthers = true;
  }

  searchSoon() {
    if (this.pickTimer) clearTimeout(this.pickTimer);
    this.pickTimer = setTimeout(() => {
      const q = this.pickQ.trim();
      if (!q) {
        this.picks = [];
        return;
      }
      this.http.get<{ results: Pick[] }>(config.apiServer + '/api/user/list', { params: { q, status: 'use' } }).subscribe({ next: (r) => (this.picks = r.results.slice(0, 20)) });
    }, 300);
  }

  async register() {
    if (!this.picked || !this.registering) return;
    this.busy = true;
    try {
      await firstValueFrom(this.http.post(`${config.apiServer}/api/user/${this.picked.id}/cards`, { cardNo: this.registering, revokeOthers: this.picked.activeCards > 0 && this.revokeOthers }));
      this.registering = null;
      AppSwal.fire({ title: 'ผูกบัตรแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
      this.load();
    } catch (err: any) {
      AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'ผูกบัตรไม่สำเร็จ', icon: 'error' });
    } finally {
      this.busy = false;
    }
  }
}
