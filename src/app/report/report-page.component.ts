import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import AppSwal from '../shared/swal-theme';
import { IMPACTS, minutesLabel } from '../shared/repair';
import { DateInputComponent } from '../shared/date-input/date-input.component';
import { downloadBlob, buildExportFilename } from '../shared/file-download';
import { formatDMY } from '../shared/date-format';
import { ReportExtra, ReportExtraComponent } from './report-extra.component';
import { ReportPartsComponent } from './report-parts.component';
import { ReportParts } from '../shared/report-parts';
import {
  activePreset,
  barPct,
  Dim,
  DIMS,
  groupName,
  PARETO_GROUPS,
  mtbfTile,
  ParetoGroup,
  paretoLine,
  Preset,
  PRESETS,
  presetRange,
  ReportState,
  reportStateFromQuery,
  reportStateToQuery,
} from '../shared/report';

interface Group {
  id: number | null;
  code?: string | null;
  name: string | null;
  downtimeMin: number;
  count: number;
}
interface ParetoItem {
  id: number | null;
  code: string | null;
  name: string | null;
  other?: boolean;
  count: number;
  pct: number;
  cumPct: number;
}
interface Summary extends ReportExtra {
  parts: ReportParts; // B13c
  kpi: {
    total: number;
    lineStop: number;
    lineStopDone: number;
    stillStopped: number;
    downtimeMin: number;
    mttrMin: number | null;
    responded: number;
    responseAvgMin: number | null;
    responseOver: number;
    waitingOver: number;
    targetMin: number;
  };
  downtime: Record<Dim, Group[]>;
  components: Record<string, Group[]>;
  pareto: Record<ParetoGroup, { items: ParetoItem[]; total: number; unspecified: number }>;
  manHour: { user: { id: number; name: string; employeeCode: string }; minutes: number; jobs: number }[];
}
interface Ref {
  id: number;
  code: string;
  name: string;
}

const BAR_LIMIT = 10; // bars shown before "แสดงทั้งหมด"
const PARETO_BARS = 10;

// รายงาน / KPI (B11, spec §11 + mockup V2Report). Every number comes from GET /api/report/summary
// (utils/repairReport) — this page only filters, draws and exports. Filters live in the URL.
@Component({
  selector: 'app-report-page',
  standalone: true,
  imports: [FormsModule, DateInputComponent, ReportExtraComponent, ReportPartsComponent],
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">รายงาน / KPI</h2>
        <div class="flex gap-1 rounded-full bg-soft p-1" role="group" aria-label="ช่วงเวลา">
          @for (p of presets; track p.key) {
            <button
              type="button"
              class="h-9 cursor-pointer rounded-full px-4 text-sm font-semibold transition"
              [class]="p.key === preset ? 'bg-white text-ink shadow-card' : 'text-muted hover:text-ink'"
              [attr.aria-pressed]="p.key === preset"
              (click)="usePreset(p.key)"
            >
              {{ p.label }}
            </button>
          }
        </div>
        <button type="button" class="btn-ghost ml-auto h-11 px-4 text-sm whitespace-nowrap" [disabled]="exporting || !s" (click)="exportExcel()">
          {{ exporting ? 'กำลังสร้างไฟล์...' : 'Export Excel' }}
        </button>
      </div>

      <section class="card animate-fade-up p-4">
        <div class="grid grid-cols-[minmax(0,1fr)] items-end gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(6,minmax(0,1fr))]" aria-label="ตัวกรอง">
          <div><span class="mb-1 block text-xs text-muted">แจ้งตั้งแต่</span><app-date-input label="แจ้งตั้งแต่" [value]="st.from" (valueChange)="st.from = $event; reload()" /></div>
          <div><span class="mb-1 block text-xs text-muted">ถึง</span><app-date-input label="แจ้งถึง" [value]="st.to" (valueChange)="st.to = $event; reload()" /></div>
          <select class="field h-11" name="impact" aria-label="ผลกระทบ" [(ngModel)]="st.impact" (ngModelChange)="reload()">
            <option value="">ทุกผลกระทบ</option>
            @for (i of impacts; track i.key) {
              <option [value]="i.key">{{ i.label }}</option>
            }
          </select>
          <select class="field h-11" name="line" aria-label="ไลน์" [(ngModel)]="st.lineId" (ngModelChange)="st.machineId = ''; reload()">
            <option value="">ทุกไลน์</option>
            @for (l of lines; track l.id) {
              <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
            }
          </select>
          <select class="field h-11" name="machine" aria-label="เครื่อง" [(ngModel)]="st.machineId" (ngModelChange)="reload()">
            <option value="">ทุกเครื่อง</option>
            @for (m of machineOptions; track m.id) {
              <option [value]="m.id">{{ m.code }} · {{ m.name }}</option>
            }
          </select>
          @if (canAll) {
            <select class="field h-11" name="department" aria-label="แผนก" [(ngModel)]="st.departmentId" (ngModelChange)="reload()">
              <option value="">ทุกแผนก</option>
              @for (d of departments; track d.id) {
                <option [value]="d.id">{{ d.code }} · {{ d.name }}</option>
              }
            </select>
          }
        </div>
        <p class="mt-2 text-xs text-muted">
          ใบที่แจ้ง {{ rangeText }} · ไม่รวมใบที่ยกเลิก
          @if (!canAll) {
            · เฉพาะใบของแผนก{{ myDept ? ' ' + myDept : 'ตัวเอง' }} (แผนกแจ้ง หรือ เกิดบนไลน์ของแผนก)
          }
        </p>
      </section>

      @if (s; as s) {
        <div class="grid animate-fade-up grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <div class="card p-4">
            <p class="text-sm text-muted">Downtime รวม</p>
            <p class="mt-1 text-3xl font-bold text-danger">{{ hours(s.kpi.downtimeMin) }} <span class="text-base font-semibold">ชม.</span></p>
            <p class="mt-1 text-xs text-muted">Line stop ซ่อมเสร็จ {{ s.kpi.lineStopDone }} ใบ · หักวันหยุดแล้ว
              @if (s.kpi.stillStopped) {<span class="font-semibold text-danger"> · ยังหยุดอยู่ {{ s.kpi.stillStopped }} ใบ</span>}
            </p>
          </div>
          <div class="card p-4">
            <p class="text-sm text-muted">MTTR</p>
            <p class="mt-1 text-3xl font-bold">{{ s.kpi.mttrMin ?? '—' }} @if (s.kpi.mttrMin != null) {<span class="text-base font-semibold">นาที</span>}</p>
            <p class="mt-1 text-xs text-muted">Downtime สุทธิเฉลี่ยต่อครั้ง (Line stop)</p>
          </div>
          @let mt = mtbf(s);
          <div class="card p-4" aria-label="MTBF">
            <p class="text-sm text-muted">MTBF</p>
            <p class="mt-1 font-bold" [class]="mt.unit ? 'text-3xl' : 'text-2xl'">{{ mt.value }} @if (mt.unit) {<span class="text-base font-semibold">{{ mt.unit }}</span>}</p>
            <p class="mt-1 text-xs text-muted">{{ mt.note }}</p>
          </div>
          <div class="card p-4">
            <p class="text-sm text-muted">Response เกินเป้า {{ s.kpi.targetMin }} นาที</p>
            <p class="mt-1 text-3xl font-bold" [class.text-danger]="s.kpi.responseOver > 0">{{ s.kpi.responseOver }} <span class="text-base font-semibold">ใบ</span></p>
            <p class="mt-1 text-xs text-muted">เฉลี่ย {{ s.kpi.responseAvgMin ?? '—' }} นาที
              @if (s.kpi.waitingOver) {<span class="font-semibold text-danger"> · ยังไม่มีคนรับ {{ s.kpi.waitingOver }} ใบ</span>}
            </p>
          </div>
          <div class="card p-4">
            <p class="text-sm text-muted">ใบแจ้งซ่อม</p>
            <p class="mt-1 text-3xl font-bold">{{ s.kpi.total }} <span class="text-base font-semibold">ใบ</span></p>
            <p class="mt-1 text-xs text-muted">Line stop {{ s.kpi.lineStop }} ใบ · ผลกระทบอื่น {{ s.kpi.total - s.kpi.lineStop }} ใบ</p>
          </div>
        </div>

        <div class="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
          <section class="card animate-fade-up p-5">
            <div class="mb-3 flex flex-wrap items-center gap-2">
              @if (drill; as d) {
                <button type="button" class="btn-ghost h-9 px-3 text-sm" (click)="drill = null">‹ กลับ</button>
                <h3 class="text-lg font-bold">Downtime ของ {{ d.code }} <span class="text-sm font-normal text-muted">แยกตามจุดเสีย (Component)</span></h3>
              } @else {
                <h3 class="text-lg font-bold">Downtime ตาม</h3>
                <div class="flex gap-1 rounded-full bg-soft p-1" role="group" aria-label="แยกตาม">
                  @for (d of dims; track d.key) {
                    <button
                      type="button"
                      class="h-8 cursor-pointer rounded-full px-3 text-sm font-semibold transition"
                      [class]="d.key === st.dim ? 'bg-white text-ink shadow-card' : 'text-muted hover:text-ink'"
                      [attr.aria-pressed]="d.key === st.dim"
                      (click)="st.dim = d.key; showAll = false; syncUrl()"
                    >
                      {{ d.label }}
                    </button>
                  }
                </div>
              }
            </div>
            @let bars = drill ? drillBars : dimBars;
            @if (bars.length) {
              <ul class="flex flex-col gap-2.5">
                @for (g of bars; track g.id) {
                  <li>
                    <button
                      type="button"
                      class="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-1 py-0.5 text-left text-sm sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto]"
                      [class]="!drill && st.dim === 'machine' ? 'cursor-pointer hover:bg-soft' : 'cursor-default'"
                      [disabled]="!!drill || st.dim !== 'machine'"
                      [attr.aria-label]="label(g) + ' ' + minutes(g.downtimeMin)"
                      (click)="openDrill(g)"
                    >
                      <span class="col-start-1 row-start-1 truncate font-semibold" [title]="label(g)">{{ label(g) }}</span>
                      <span class="col-span-2 row-start-2 h-3 overflow-hidden rounded-full bg-soft sm:col-span-1 sm:col-start-2 sm:row-start-1"><span class="block h-full rounded-full bg-seg-report" [style.width.%]="pct(g.downtimeMin, bars[0].downtimeMin)"></span></span>
                      <span class="col-start-2 row-start-1 text-right whitespace-nowrap tabular-nums sm:col-start-3">{{ minutes(g.downtimeMin) }} <span class="text-xs text-muted">· {{ g.count }} ครั้ง</span></span>
                    </button>
                  </li>
                }
              </ul>
              @if (!drill && st.dim === 'machine') {
                <p class="mt-3 text-xs text-muted">กดแถบเพื่อดูแยกตาม Component ของเครื่องนั้น</p>
              }
              @if (!drill && s.downtime[st.dim].length > barLimit) {
                <button type="button" class="btn-ghost mt-3 h-9 w-full text-sm" (click)="showAll = !showAll">
                  {{ showAll ? 'แสดงเฉพาะ ' + barLimit + ' อันดับแรก' : 'แสดงทั้งหมด (' + s.downtime[st.dim].length + ')' }}
                </button>
              }
            } @else {
              <p class="py-8 text-center text-muted">ไม่มี Line stop ที่ซ่อมเสร็จในช่วงนี้</p>
            }
          </section>

          <section class="card animate-fade-up p-5">
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <h3 class="text-lg font-bold">Pareto</h3>
              <div class="flex gap-1 rounded-full bg-soft p-1" role="group" aria-label="Pareto ของ">
                @for (g of paretoGroups; track g.key) {
                  <button
                    type="button"
                    class="h-8 cursor-pointer rounded-full px-3 text-sm font-semibold transition"
                    [class]="g.key === st.pareto ? 'bg-white text-ink shadow-card' : 'text-muted hover:text-ink'"
                    [attr.aria-pressed]="g.key === st.pareto"
                    (click)="st.pareto = g.key; syncUrl()"
                  >
                    {{ g.label }}
                  </button>
                }
              </div>
            </div>
            @let p = s.pareto[st.pareto];
            @if (p.items.length) {
              <div class="relative h-44" aria-hidden="true">
                <div class="absolute inset-0 flex items-end gap-1.5">
                  @for (x of chartItems; track $index) {
                    <div class="flex h-full min-w-0 flex-1 flex-col justify-end" [title]="name(x) + ' ' + x.count + ' ครั้ง'">
                      <span class="block rounded-t-md" [class]="x.other ? 'bg-neutral-ink/40' : 'bg-primary'" [style.height.%]="pct(x.count, chartItems[0].count)"></span>
                    </div>
                  }
                </div>
                <svg class="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <line x1="0" x2="100" y1="20" y2="20" class="stroke-seg-wait" stroke-dasharray="2 2" stroke-width="1" vector-effect="non-scaling-stroke" />
                  <polyline [attr.points]="line" fill="none" class="stroke-danger" stroke-width="2" vector-effect="non-scaling-stroke" />
                </svg>
              </div>
              <p class="mt-1 text-xs text-muted">แท่ง = จำนวนครั้ง · เส้นแดง = % สะสม · เส้นประ = 80%</p>
              <div class="mt-3 overflow-x-auto">
                <table class="table-soft">
                  <thead>
                    <tr><th class="py-2">#</th><th>{{ paretoLabel }}</th><th class="text-right">ครั้ง</th><th class="text-right">%</th><th class="text-right">% สะสม</th></tr>
                  </thead>
                  <tbody>
                    @for (x of p.items; track $index) {
                      <tr>
                        <td class="py-1.5 text-muted">{{ $index + 1 }}</td>
                        <td class="max-w-[260px] truncate" [class.text-muted]="x.other">{{ name(x) }}</td>
                        <td class="text-right tabular-nums">{{ x.count }}</td>
                        <td class="text-right tabular-nums">{{ x.pct }}</td>
                        <td class="text-right tabular-nums" [class.font-semibold]="x.cumPct <= 80">{{ x.cumPct }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="py-8 text-center text-muted">ยังไม่มีใบที่ลง{{ paretoLabel }}ในช่วงนี้</p>
            }
            @if (p.unspecified) {
              <p class="mt-2 text-xs text-muted">ยังไม่ได้ลง{{ paretoLabel }} {{ p.unspecified }} ใบ (ไม่นับในกราฟ)</p>
            }
          </section>
        </div>

        <section class="card animate-fade-up p-5">
          <h3 class="mb-3 text-lg font-bold">Man-hour ตามช่าง <span class="text-sm font-normal text-muted">(เวลาจริง ไม่หักวันหยุด · งานที่ยังทำอยู่นับถึงตอนนี้)</span></h3>
          @if (s.manHour.length) {
            <ul class="flex flex-col gap-2.5">
              @for (m of s.manHour; track m.user.id) {
                <li class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-1 text-sm sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]">
                  <span class="col-start-1 row-start-1 truncate font-semibold" [title]="m.user.name">{{ m.user.name }} <span class="block text-xs font-normal text-muted">{{ m.user.employeeCode }}</span></span>
                  <span class="col-span-2 row-start-2 h-3 overflow-hidden rounded-full bg-soft sm:col-span-1 sm:col-start-2 sm:row-start-1"><span class="block h-full rounded-full bg-seg-repair" [style.width.%]="pct(m.minutes, s.manHour[0].minutes)"></span></span>
                  <span class="col-start-2 row-start-1 text-right whitespace-nowrap tabular-nums sm:col-start-3">{{ minutes(m.minutes) }} <span class="text-xs text-muted">· {{ m.jobs }} งาน</span></span>
                </li>
              }
            </ul>
          } @else {
            <p class="py-6 text-center text-muted">ไม่มีการบันทึกเวลาทำงานในช่วงนี้</p>
          }
        </section>

        <app-report-extra [s]="s" />
        <app-report-parts [parts]="s.parts" />
      } @else {
        <p class="py-10 text-center text-muted">{{ loading ? 'กำลังโหลด...' : 'โหลดข้อมูลไม่สำเร็จ' }}</p>
      }
    </div>
  `,
})
export class ReportPageComponent implements OnInit {
  readonly presets = PRESETS;
  readonly dims = DIMS;
  readonly paretoGroups = PARETO_GROUPS;
  readonly impacts = IMPACTS;
  readonly barLimit = BAR_LIMIT;
  st: ReportState = reportStateFromQuery({ get: () => null }, new Date());
  s: Summary | null = null;
  loading = false;
  exporting = false;
  showAll = false;
  drill: Group | null = null;
  lines: Ref[] = [];
  machines: (Ref & { lineId: number })[] = [];
  departments: Ref[] = [];
  private seq = 0;

  constructor(private http: HttpClient, private auth: AuthService, private router: Router, private route: ActivatedRoute) {}

  get canAll() {
    return this.auth.hasPermission('report.view.all');
  }
  // B25: every department the user looks after (home + extra)
  get myDept() {
    const ids = this.auth.currentUser?.departmentIds ?? [];
    return this.departments
      .filter((x) => ids.includes(x.id))
      .map((d) => `${d.code} · ${d.name}`)
      .join(', ');
  }
  get preset(): Preset | null {
    return activePreset(this.st.from, this.st.to, new Date());
  }
  get rangeText() {
    const { from, to } = this.st;
    if (!from && !to) return 'ทั้งหมด';
    return `${from ? formatDMY(from) : '…'} – ${to ? formatDMY(to) : '…'}`;
  }
  get machineOptions() {
    return this.st.lineId ? this.machines.filter((m) => String(m.lineId) === this.st.lineId) : this.machines;
  }
  get dimBars(): Group[] {
    const all = this.s?.downtime[this.st.dim] ?? [];
    return this.showAll ? all : all.slice(0, BAR_LIMIT);
  }
  get drillBars(): Group[] {
    return (this.drill?.id != null && this.s?.components[this.drill.id]) || [];
  }
  get chartItems(): ParetoItem[] {
    return this.s?.pareto[this.st.pareto].items.slice(0, PARETO_BARS) ?? [];
  }
  get line() {
    return paretoLine(this.chartItems);
  }
  get paretoLabel() {
    return PARETO_GROUPS.find((g) => g.key === this.st.pareto)!.label;
  }

  hours = (min: number) => (Math.round((min / 60) * 10) / 10).toLocaleString('en-US');
  minutes = minutesLabel;
  pct = barPct;
  name = (x: ParetoItem) => groupName(x, 'pareto');
  label = (g: Group) => groupName(g, this.drill ? 'component' : this.st.dim);
  mtbf = (s: Summary) => mtbfTile(s.mtbf);

  ngOnInit() {
    this.st = reportStateFromQuery(this.route.snapshot.queryParamMap, new Date());
    this.reload();
    const pick = (x: Ref) => ({ id: x.id, code: x.code, name: x.name });
    this.http.get<{ results: Ref[] }>(config.apiServer + '/api/line/list').subscribe({ next: (r) => (this.lines = r.results.map(pick)) });
    this.http
      .get<{ results: (Ref & { lineId: number })[] }>(config.apiServer + '/api/machine/list')
      .subscribe({ next: (r) => (this.machines = r.results.map((m) => ({ ...pick(m), lineId: m.lineId }))) });
    this.http.get<{ results: Ref[] }>(config.apiServer + '/api/department/list').subscribe({ next: (r) => (this.departments = r.results.map(pick)) });
  }

  usePreset(kind: Preset) {
    Object.assign(this.st, presetRange(kind, new Date()));
    this.reload();
  }

  openDrill(g: Group) {
    if (this.st.dim === 'machine' && !this.drill) this.drill = g;
  }

  syncUrl() {
    this.router.navigate([], { relativeTo: this.route, queryParams: reportStateToQuery(this.st, new Date()), replaceUrl: true });
  }

  private params(): Record<string, string> {
    const p: Record<string, string> = {};
    if (this.st.from) p['from'] = this.st.from;
    if (this.st.to) p['to'] = this.st.to;
    if (this.st.impact) p['impact'] = this.st.impact;
    if (this.st.lineId) p['lineId'] = this.st.lineId;
    if (this.st.machineId) p['machineId'] = this.st.machineId;
    if (this.st.departmentId) p['departmentId'] = this.st.departmentId;
    return p;
  }

  reload() {
    this.syncUrl();
    this.drill = null;
    this.showAll = false;
    this.loading = true;
    const seq = ++this.seq; // a slower older response never overwrites a newer filter's
    this.http.get<{ result: Summary }>(config.apiServer + '/api/report/summary', { params: this.params() }).subscribe({
      next: (r) => {
        if (seq !== this.seq) return;
        this.s = r.result;
        this.loading = false;
      },
      error: (err) => {
        if (seq !== this.seq) return;
        this.loading = false;
        this.s = null;
        AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดรายงานไม่สำเร็จ', icon: 'error' });
      },
    });
  }

  exportExcel() {
    this.exporting = true;
    this.http.get(config.apiServer + '/api/report/export', { params: this.params(), responseType: 'blob' }).subscribe({
      next: (blob) => {
        this.exporting = false;
        downloadBlob(blob, buildExportFilename('repair_report', [this.st.from, this.st.to], 'xlsx'));
      },
      error: async (err) => {
        this.exporting = false;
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
}
