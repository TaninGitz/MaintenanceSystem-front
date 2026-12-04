import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { roleLabel } from '../shared/roles';
import { IconComponent } from '../shared/icon/icon.component';
import { visibleNavLinks } from '../shared/nav-links';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { showDateTime, symptomText } from '../shared/repair';
import { HOME_TILES, MY_OPEN, homeShortcuts, listParams, listQuery } from '../shared/home';

interface Row {
  id: number;
  code: string;
  status: string;
  impact: string;
  detail?: string | null;
  priority: string;
  reportedAt: string;
  symptomOther: string | null;
  symptomCode: { name: string } | null;
  machine: { code: string; name: string };
}
interface ListResult {
  total: number;
  results: Row[];
}

// หน้าหลัก (B16, user 2026-11-30) — big "แจ้งซ่อม" button, summary tiles (counts within what the
// API lets this user see; each opens the list with the same filters), my open requests, and
// shortcuts to the day-to-day screens. Requesters / ADMIN land here after sign-in (shared/landing).
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="flex flex-col gap-5">
      <div class="animate-fade-up">
        <h2 class="page-title">สวัสดี {{ auth.currentUser?.name }}</h2>
        <p class="text-sm text-muted">{{ role }}</p>
      </div>

      @if (canReport) {
        <a
          routerLink="/app/repairs/new"
          class="card animate-fade-up flex items-center gap-4 bg-primary p-6 text-white transition hover:brightness-110 sm:p-8"
          aria-label="แจ้งซ่อม"
        >
          <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <app-icon name="wrench" class="h-7 w-7" />
          </span>
          <span class="min-w-0">
            <span class="block text-2xl font-bold">แจ้งซ่อม</span>
            <span class="block text-sm text-white/80">เลือกเครื่องแล้วกรอกอาการ · หรือสแกน QR ที่เครื่อง</span>
          </span>
        </a>
      }

      <!-- 3 across on phones too (compact), so the list below stays in view -->
      <div class="grid grid-cols-3 gap-2 sm:gap-3">
        @for (t of tiles; track t.key) {
          <a class="card animate-fade-up p-3 transition hover:ring-2 hover:ring-primary/40 sm:p-5" routerLink="/app/repairs" [queryParams]="query(t.state)">
            <span class="block text-xs leading-tight font-semibold sm:text-sm">{{ t.label }}</span>
            <span class="mt-1 block text-2xl font-bold sm:text-3xl" [class]="counts[t.key] ? t.tone : 'text-muted'">{{ counts[t.key] ?? '–' }}</span>
            <span class="hidden text-xs text-muted sm:block">{{ t.hint }}</span>
          </a>
        }
      </div>

      <section class="card animate-fade-up p-5">
        <div class="mb-2 flex items-center gap-2">
          <h3 class="text-lg font-bold">ใบของฉันที่ยังไม่ปิด</h3>
          @if (mineTotal > mine.length) {
            <a class="ml-auto text-sm font-semibold text-primary hover:underline" routerLink="/app/repairs" [queryParams]="query(myOpen)">ดูทั้งหมด ({{ mineTotal }})</a>
          }
        </div>
        @for (r of mine; track r.id) {
          <a class="flex items-center gap-3 border-t border-line py-2.5 text-sm hover:bg-soft" [routerLink]="['/app/repairs', r.id]">
            <span class="min-w-0 flex-1">
              <span class="font-mono font-semibold text-primary">{{ r.code }}</span>
              <span class="badge ml-1.5" [class]="prio(r).cls">{{ prio(r).label }}</span>
              <span class="block truncate">
                <span class="font-mono font-semibold">{{ r.machine.code }}</span> · {{ symptom(r) || r.machine.name }}
              </span>
            </span>
            <span class="flex shrink-0 flex-col items-end gap-1">
              <span class="badge whitespace-nowrap" [class]="status(r).cls">{{ status(r).label }}</span>
              <span class="text-xs text-muted">{{ when(r.reportedAt) }}</span>
            </span>
          </a>
        } @empty {
          <p class="border-t border-line py-4 text-sm text-muted">{{ loadingMine ? 'กำลังโหลด...' : 'ไม่มีใบที่ค้างอยู่ — ใบที่คุณแจ้งหรือร่วมซ่อมจะแสดงที่นี่' }}</p>
        }
      </section>

      @if (shortcuts.length) {
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          @for (l of shortcuts; track l.path) {
            <a class="card animate-fade-up flex items-center gap-3 p-4 text-sm font-semibold transition hover:ring-2 hover:ring-primary/40" [routerLink]="l.path">
              <app-icon [name]="l.icon" class="h-5 w-5 text-primary" />
              {{ l.labelTh ?? l.label }}
            </a>
          }
        </div>
      }
    </div>
  `,
})
export class HomeComponent implements OnInit {
  readonly tiles = HOME_TILES;
  readonly myOpen = MY_OPEN;
  counts: Partial<Record<string, number>> = {}; // missing key = not loaded / failed → template shows "–"
  mine: Row[] = [];
  mineTotal = 0;
  loadingMine = true;

  query = listQuery;
  status = (r: Row) => repairStatusBadge(r.status);
  symptom = symptomText;
  prio = (r: Row) => priorityBadge(r.priority, r.impact === 'LINE_STOP');
  when = showDateTime;

  constructor(
    public auth: AuthService,
    private http: HttpClient,
  ) {}

  get role(): string {
    return roleLabel(this.auth.currentUser?.roles[0]);
  }
  get canReport() {
    return this.auth.hasPermission('repair.create');
  }
  get shortcuts() {
    return homeShortcuts(visibleNavLinks(this.auth));
  }

  ngOnInit() {
    for (const t of this.tiles) {
      this.list(listParams(t.state)).subscribe({ next: (res) => (this.counts[t.key] = res.total), error: () => {} }); // tile stays "–"
    }
    this.list(listParams(this.myOpen)).subscribe({
      next: (res) => {
        this.mine = res.results.slice(0, 5);
        this.mineTotal = res.total;
        this.loadingMine = false;
      },
      error: () => (this.loadingMine = false),
    });
  }

  private list(params: Record<string, string>) {
    return this.http.get<ListResult>(config.apiServer + '/api/repair/list', { params });
  }
}
