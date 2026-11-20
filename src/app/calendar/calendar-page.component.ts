import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { exportExcel } from '../shared/excel-io';
import { lineLabel } from '../shared/master-label';
import { THAI_MONTHS, WEEKDAYS, monthGrid, shiftMonth, weekdaysLabel } from '../shared/month-grid';
import { formatDMY, shortDayMonth } from '../shared/date-format';
import { DateInputComponent } from '../shared/date-input/date-input.component';
import { CalendarDay as Day, DayBase, ExceptionKind, dayShort, dayTitle, dayTone, exceptionOption, normalOf } from '../shared/calendar-day';

interface LineRef { id: number; code: string; name: string; status: string }
interface Weekly { id: number; year: number; lineId: number | null; weekdays: number[]; line: LineRef | null }
interface Holiday { id: number; date: string; name: string; updatedAt: string }
interface PreviewRow { row: number; date: string | null; name: string; status: 'new' | 'exists' | 'error'; message?: string }

// ปฏิทินวันทำงาน (B5, spec §5.4 / screen 12). Month view of one line (or the factory default)
// + the year's weekly-off settings and company holidays. Factory view: click a day = company
// holiday (calendar.company, ADMIN). Line view: click a day = that line's exception (B5b, OT /
// line-only off) where the API says canEdit (SUP today onward, ADMIN past too). Rules: API
// utils/workCalendar; labels/colours: shared/calendar-day.
@Component({
  selector: 'app-calendar-page',
  standalone: true,
  imports: [FormsModule, ModalComponent, DateInputComponent],
  template: `
    <div class="flex flex-col gap-4">
      <h2 class="page-title animate-fade-up">ปฏิทินวันทำงาน</h2>
      <p class="-mt-2 text-sm text-muted">ใช้หักวันที่ไลน์ไม่มีแผนทำงานออกจาก Downtime สุทธิ · ช่างยังรับงานในวันหยุดได้ตามปกติ</p>

      <!-- minmax(0,…): keeps grid items from pushing the page wider than a phone -->
      <div class="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section class="card animate-fade-up p-5">
          <div class="mb-4 flex flex-wrap items-center gap-2">
            <button class="btn-ghost h-10 w-10 p-0" aria-label="เดือนก่อน" (click)="go(-1)">‹</button>
            <h3 class="min-w-[150px] text-center text-lg font-bold">{{ monthName }} {{ year }}</h3>
            <button class="btn-ghost h-10 w-10 p-0" aria-label="เดือนถัดไป" (click)="go(1)">›</button>
            <select class="field ml-auto h-10 min-w-[180px] flex-1 sm:flex-none" aria-label="ดูปฏิทินของ" [(ngModel)]="lineId" (ngModelChange)="loadMonth()">
              <option [ngValue]="null">ทั้งโรงงาน (ค่าเริ่มต้น)</option>
              @for (l of lines; track l.id) {
                <option [ngValue]="l.id">{{ lineText(l) }}</option>
              }
            </select>
          </div>

          @if (canEditLine && !lineId) {
            <p class="mb-3 rounded-2xl bg-soft px-4 py-2 text-sm text-muted">เลือกไลน์ด้านบนเพื่อตั้งวันทำงานพิเศษ (OT) / วันหยุดเฉพาะไลน์</p>
          }
          @if (!weeklySet) {
            <p class="mb-3 rounded-2xl bg-warn-tint px-4 py-2 text-sm text-warn-ink">
              ปี {{ year }} ยังไม่ได้ตั้งวันหยุดประจำสัปดาห์ — ตอนนี้ระบบนับทุกวันเป็นวันทำงาน (ยกเว้นวันหยุดบริษัท)
            </p>
          }

          <div class="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted">
            @for (w of weekdays; track $index) {
              <div class="py-1">{{ w.short }}</div>
            }
          </div>
          @for (week of grid; track $index) {
            <div class="mt-1 grid grid-cols-7 gap-1">
              @for (d of week; track $index) {
                @if (d && dayMap[d]; as st) {
                  <!-- factory view: click (calendar.company) → company holiday · line view: click (canEdit) → line exception -->
                  <button
                    type="button"
                    class="flex min-h-[64px] w-full flex-col items-start rounded-xl p-1.5 text-left text-xs transition sm:min-h-[76px] enabled:cursor-pointer enabled:hover:ring-2 enabled:hover:ring-primary/40"
                    [class]="dayTone(st)"
                    [attr.title]="dayTitle(st)"
                    [attr.aria-label]="d + ' ' + dayTitle(st)"
                    [disabled]="!cellEditable(st)"
                    (click)="openDay(d, st)"
                  >
                    <span class="text-sm font-bold">{{ +d.slice(8) }}</span>
                    @if (dayShort(st)) {
                      <span class="mt-0.5 leading-tight" [class.line-clamp-2]="st.reason === 'holiday'" [class.font-bold]="!!st.base">{{ dayShort(st) }}</span>
                    }
                    @if (st.base) {
                      <span class="line-clamp-1 leading-tight opacity-80">{{ st.name }}</span>
                    }
                  </button>
                } @else {
                  <div></div>
                }
              }
            </div>
          }
          <div class="mt-4 flex flex-wrap gap-4 text-xs text-muted">
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-soft ring-1 ring-line"></span>วันทำงาน (24 ชม.)</span>
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-neutral-tint"></span>วันหยุดประจำสัปดาห์</span>
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-danger-tint"></span>วันหยุดบริษัท</span>
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-hold-tint"></span>ข้อยกเว้นรายไลน์ (OT / หยุดเฉพาะไลน์)</span>
          </div>
        </section>

        <div class="flex flex-col gap-5">
          <section class="card animate-fade-up p-5">
            <h3 class="mb-3 text-lg font-bold">วันหยุดประจำสัปดาห์ ปี {{ year }}</h3>
            <p class="mb-1.5 text-sm font-semibold">ทั้งโรงงาน (ค่าเริ่มต้น)</p>
            @if (canEdit) {
              <div class="flex flex-wrap gap-1.5" role="group" aria-label="วันหยุดประจำสัปดาห์ทั้งโรงงาน">
                @for (w of weekdays; track $index) {
                  <button
                    type="button"
                    class="h-9 min-w-[44px] cursor-pointer rounded-full px-2 text-sm font-semibold transition"
                    [class]="factoryDays.has($index) ? 'bg-ink text-white' : 'bg-soft text-ink hover:bg-line'"
                    [attr.aria-pressed]="factoryDays.has($index)"
                    (click)="toggleFactory($index)"
                  >
                    {{ w.short }}
                  </button>
                }
              </div>
              <div class="mt-2 flex items-center gap-2">
                <span class="text-sm text-muted">{{ factoryRow ? '' : 'ยังไม่ได้ตั้ง · ' }}หยุด: {{ label(factoryDaysList) }}</span>
                <button class="btn-primary ml-auto h-9 px-4 text-sm" [disabled]="!factoryDirty" (click)="saveFactory()">บันทึก</button>
              </div>
            } @else {
              <p class="text-sm">{{ label(factoryRow ? factoryRow.weekdays : null) }}</p>
            }

            <div class="mt-4 mb-1.5 flex items-center gap-2">
              <p class="text-sm font-semibold">ไลน์ที่ต่างจากค่าเริ่มต้น</p>
              @if (canEdit) {
                <button class="ml-auto cursor-pointer text-sm font-semibold text-primary hover:underline" (click)="openLine()">+ ตั้งรายไลน์</button>
              }
            </div>
            @for (w of lineRows; track w.id) {
              <div class="flex items-center gap-2 border-t border-line py-2 text-sm">
                <span class="min-w-0 flex-1">
                  <span class="font-semibold">{{ lineText(w.line) }}</span>
                  <span class="block text-muted">หยุด: {{ label(w.weekdays) }}</span>
                </span>
                @if (canEdit) {
                  <button class="cursor-pointer font-semibold text-primary hover:underline" (click)="openLine(w)">แก้ไข</button>
                  <button class="cursor-pointer font-semibold text-danger hover:underline" (click)="removeLine(w)">ใช้ค่าเริ่มต้น</button>
                }
              </div>
            } @empty {
              <p class="text-sm text-muted">ทุกไลน์ใช้ค่าเริ่มต้นของโรงงาน</p>
            }

            @if (canEdit && !weeklyRows.length) {
              <button class="btn-ghost mt-4 h-10 w-full text-sm" (click)="copyPrevYear()">คัดลอกจากปี {{ year - 1 }}</button>
            }
          </section>

          <section class="card animate-fade-up p-5">
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <h3 class="text-lg font-bold">วันหยุดบริษัท ปี {{ year }}</h3>
              <span class="text-sm text-muted">{{ holidays.length }} วัน</span>
            </div>
            <div class="mb-3 flex flex-wrap gap-2">
              @if (canEdit) {
                <button class="btn-primary h-9 px-4 text-sm" (click)="openHoliday()">+ เพิ่มวันหยุด</button>
                <button class="btn-ghost h-9 px-4 text-sm" (click)="fileInput.click()">นำเข้า Excel</button>
                <input #fileInput type="file" class="hidden" accept=".xlsx" (change)="pickFile($event)" />
              }
              <button class="btn-ghost h-9 px-4 text-sm" (click)="exportHolidays()">{{ holidays.length ? 'Export' : 'ดาวน์โหลดแบบฟอร์ม' }}</button>
            </div>
            @for (h of holidays; track h.id) {
              <div class="flex items-center gap-3 border-t border-line py-2 text-sm">
                <span class="w-20 shrink-0 font-mono text-muted">{{ shortDate(h.date) }}</span>
                <span class="min-w-0 flex-1">{{ h.name }}</span>
                @if (canEdit) {
                  <button class="cursor-pointer font-semibold text-primary hover:underline" (click)="openHoliday(h)">แก้ไข</button>
                  <button class="cursor-pointer font-semibold text-danger hover:underline" (click)="removeHoliday(h)">ลบ</button>
                }
              </div>
            } @empty {
              <p class="text-sm text-muted">ยังไม่มีวันหยุดบริษัทในปีนี้</p>
            }
          </section>
        </div>
      </div>
    </div>

    <app-modal [open]="lineModal" [title]="lineForm.id ? 'แก้วันหยุดรายไลน์' : 'ตั้งวันหยุดรายไลน์'" (close)="lineModal = false">
      <form class="space-y-3" (ngSubmit)="saveLine()">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ไลน์</span>
          <select class="field" name="lineId" [(ngModel)]="lineForm.lineId" [disabled]="!!lineForm.id">
            @for (l of lineOptions; track l.id) {
              <option [ngValue]="l.id">{{ lineText(l) }}</option>
            }
          </select>
        </label>
        <div>
          <p class="mb-1.5 text-sm font-semibold">วันหยุด ปี {{ year }} <span class="font-normal text-muted">(แทนค่าเริ่มต้นทั้งชุด · ไม่เลือก = ทำงานทุกวัน)</span></p>
          <div class="flex flex-wrap gap-1.5">
            @for (w of weekdays; track $index) {
              <button
                type="button"
                class="h-9 min-w-[44px] cursor-pointer rounded-full px-2 text-sm font-semibold transition"
                [class]="lineForm.days.has($index) ? 'bg-ink text-white' : 'bg-soft text-ink hover:bg-line'"
                [attr.aria-pressed]="lineForm.days.has($index)"
                (click)="toggleSet(lineForm.days, $index)"
              >
                {{ w.short }}
              </button>
            }
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="lineModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary" [disabled]="!lineForm.lineId">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <app-modal [open]="holidayModal" [title]="holidayForm.id ? 'แก้ไขวันหยุด' : 'เพิ่มวันหยุดบริษัท'" (close)="holidayModal = false">
      <form class="space-y-3" (ngSubmit)="saveHoliday()">
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">วันที่</span>
          <app-date-input [value]="holidayForm.date || null" (valueChange)="holidayForm.date = $event ?? ''" />
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">ชื่อวันหยุด</span>
          <input class="field" name="name" maxlength="100" placeholder="เช่น วันสงกรานต์" [(ngModel)]="holidayForm.name" />
        </label>
        @if (dayNote) {
          <p class="rounded-2xl bg-soft px-4 py-2 text-sm text-muted">{{ dayNote }}</p>
        }
        <div class="flex items-center justify-end gap-2 pt-2">
          @if (holidayForm.id) {
            <button type="button" class="mr-auto cursor-pointer text-sm font-semibold text-danger hover:underline" (click)="removeHolidayById(holidayForm.id)">ลบวันหยุด</button>
          }
          <button type="button" class="btn-ghost" (click)="holidayModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <app-modal [open]="exModal" [title]="exTitle" (close)="exModal = false">
      @if (exDay; as st) {
        <form class="space-y-3" (ngSubmit)="saveException()">
          <div class="rounded-2xl bg-soft px-4 py-2 text-sm">
            <p><span class="text-muted">ปกติวันนี้:</span> {{ dayTitle(exNormal!) }}</p>
            @if (st.base) {
              <p><span class="text-muted">ตอนนี้:</span> {{ dayTitle(st) }}</p>
            }
          </div>
          <p class="text-sm font-semibold">
            {{ exKind === 'WORK' ? 'ทำงานพิเศษ (OT) — ไม่หักวันนี้ออกจาก Downtime' : 'หยุดเฉพาะไลน์ — หักวันนี้ออกจาก Downtime' }}
          </p>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">เหตุผล</span>
            <input class="field" name="reason" maxlength="200" [placeholder]="exKind === 'WORK' ? 'เช่น OT เร่งงานลูกค้า' : 'เช่น ซ่อมใหญ่ / ไม่มีแผนผลิต'" [(ngModel)]="exReason" />
          </label>
          @if (st.date < today) {
            <p class="rounded-2xl bg-warn-tint px-4 py-2 text-sm text-warn-ink">วันที่ผ่านมาแล้ว — Downtime ของใบซ่อมไลน์นี้ที่คร่อมวันนี้จะถูกคำนวณใหม่</p>
          }
          <div class="flex items-center justify-end gap-2 pt-2">
            @if (st.base) {
              <button type="button" class="mr-auto cursor-pointer text-sm font-semibold text-danger hover:underline" (click)="removeException()">กลับเป็นปกติ</button>
            }
            <button type="button" class="btn-ghost" (click)="exModal = false">ยกเลิก</button>
            <button type="submit" class="btn-primary" [disabled]="!exReason.trim()">บันทึก</button>
          </div>
        </form>
      }
    </app-modal>

    <app-modal [open]="importModal" title="ตรวจสอบก่อนนำเข้า" (close)="importModal = false">
      <p class="mb-2 text-sm text-muted">
        ใหม่ {{ count('new') }} · มีอยู่แล้ว (ข้าม) {{ count('exists') }} · ผิด {{ count('error') }}
      </p>
      <div class="max-h-[50vh] overflow-y-auto">
        <table class="table-soft">
          <thead><tr><th class="py-2">แถว</th><th>วันที่</th><th>ชื่อ</th><th>สถานะ</th></tr></thead>
          <tbody>
            @for (r of preview; track r.row) {
              <tr>
                <td class="py-1.5 text-muted">{{ r.row }}</td>
                <td class="font-mono whitespace-nowrap">{{ r.date || '—' }}</td>
                <td>{{ r.name || '—' }}</td>
                <td>
                  @if (r.status === 'new') {
                    <span class="badge bg-success-tint text-success-ink">ใหม่</span>
                  } @else if (r.status === 'exists') {
                    <span class="badge bg-neutral-tint text-neutral-ink">มีแล้ว</span>
                  } @else {
                    <span class="badge bg-danger-tint text-danger">{{ r.message }}</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (count('error')) {
        <p class="mt-2 text-sm text-danger">แก้ไฟล์ให้ไม่มีแถวที่ผิดก่อน แล้วนำเข้าใหม่</p>
      }
      <div class="flex justify-end gap-2 pt-3">
        <button type="button" class="btn-ghost" (click)="importModal = false">ยกเลิก</button>
        <button type="button" class="btn-primary" [disabled]="count('error') > 0 || count('new') === 0" (click)="commitImport()">นำเข้า {{ count('new') }} วัน</button>
      </div>
    </app-modal>
  `,
})
export class CalendarPageComponent implements OnInit {
  readonly weekdays = WEEKDAYS;
  year: number;
  month: number;
  lineId: number | null = null;
  lines: LineRef[] = [];
  grid: (string | null)[][] = [];
  dayMap: Record<string, Day> = {};
  weeklySet = true;
  weeklyRows: Weekly[] = [];
  holidays: Holiday[] = [];
  factoryDays = new Set<number>();

  lineModal = false;
  lineForm = { id: 0, lineId: null as number | null, days: new Set<number>() };
  holidayModal = false;
  holidayForm = { id: 0, date: '', name: '', updatedAt: null as string | null };
  dayNote = '';
  exModal = false;
  exDay: Day | null = null;
  exNormal: DayBase | null = null;
  exKind: ExceptionKind = 'OFF';
  exReason = '';
  importModal = false;
  preview: PreviewRow[] = [];
  private importFile: File | null = null;
  private loadedYear = 0;

  label = weekdaysLabel;
  readonly today: string; // 'YYYY-MM-DD' Bangkok
  dayTone = dayTone;
  dayTitle = dayTitle;
  dayShort = dayShort;

  constructor(private http: HttpClient, private auth: AuthService) {
    // Today in Bangkok (the calendar's timezone), independent of the device setting.
    this.today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    this.year = +this.today.slice(0, 4);
    this.month = +this.today.slice(5, 7);
  }

  get canEdit() {
    return this.auth.hasPermission('calendar.company');
  }
  get canEditLine() {
    return this.auth.hasPermission('calendar.line');
  }
  // Line view: the server's per-day canEdit · factory view: company holidays (ADMIN).
  cellEditable(st: Day) {
    return this.lineId ? !!st.canEdit : this.canEdit;
  }
  get exTitle() {
    const line = this.lines.find((l) => l.id === this.lineId) ?? null;
    return `${this.lineText(line)} · ${formatDMY(this.exDay?.date)}`;
  }
  get monthName() {
    return THAI_MONTHS[this.month - 1];
  }
  get factoryRow() {
    return this.weeklyRows.find((w) => w.lineId === null) ?? null;
  }
  get lineRows() {
    return this.weeklyRows.filter((w) => w.lineId !== null);
  }
  get factoryDaysList() {
    return [...this.factoryDays];
  }
  get factoryDirty() {
    const saved = this.factoryRow?.weekdays;
    return !saved || saved.length !== this.factoryDays.size || saved.some((d) => !this.factoryDays.has(d));
  }
  get lineOptions() {
    // new override: lines without one yet · edit: the row's own line
    const taken = new Set(this.lineRows.map((w) => w.lineId));
    return this.lines.filter((l) => l.id === this.lineForm.lineId || !taken.has(l.id));
  }

  lineText(l: LineRef | null) {
    return lineLabel(l);
  }
  shortDate = shortDayMonth; // "5 Dec" (user 2026-11-20: English abbreviations)
  count(status: PreviewRow['status']) {
    return this.preview.filter((r) => r.status === status).length;
  }

  ngOnInit() {
    this.http.get<{ results: LineRef[] }>(config.apiServer + '/api/line/list').subscribe({
      next: (res) => (this.lines = res.results),
      error: (err) => this.error(err, 'โหลดไลน์ไม่สำเร็จ'),
    });
    this.loadAll();
  }

  go(delta: number) {
    ({ year: this.year, month: this.month } = shiftMonth(this.year, this.month, delta));
    this.loadAll();
  }

  // Month always; year panels only when the year changed.
  private loadAll(force = false) {
    this.loadMonth();
    if (force || this.loadedYear !== this.year) {
      this.loadedYear = this.year;
      this.loadWeekly();
      this.loadHolidays();
    }
  }

  loadMonth() {
    this.grid = monthGrid(this.year, this.month);
    const params: Record<string, string> = { year: String(this.year), month: String(this.month) };
    if (this.lineId) params['lineId'] = String(this.lineId);
    this.http.get<{ result: { weeklySet: boolean; days: Day[] } }>(config.apiServer + '/api/calendar/month', { params }).subscribe({
      next: (res) => {
        this.weeklySet = res.result.weeklySet;
        this.dayMap = Object.fromEntries(res.result.days.map((d) => [d.date, d]));
      },
      error: (err) => this.error(err, 'โหลดปฏิทินไม่สำเร็จ'),
    });
  }

  private loadWeekly() {
    this.http.get<{ results: Weekly[] }>(config.apiServer + '/api/calendar/weekly', { params: { year: String(this.year) } }).subscribe({
      next: (res) => {
        this.weeklyRows = res.results;
        this.factoryDays = new Set(this.factoryRow?.weekdays ?? []);
      },
      error: (err) => this.error(err, 'โหลดวันหยุดประจำสัปดาห์ไม่สำเร็จ'),
    });
  }

  private loadHolidays() {
    this.http.get<{ results: Holiday[] }>(config.apiServer + '/api/calendar/holiday', { params: { year: String(this.year) } }).subscribe({
      next: (res) => (this.holidays = res.results),
      error: (err) => this.error(err, 'โหลดวันหยุดบริษัทไม่สำเร็จ'),
    });
  }

  toggleSet(set: Set<number>, d: number) {
    if (set.has(d)) set.delete(d);
    else set.add(d);
  }
  toggleFactory(d: number) {
    this.toggleSet(this.factoryDays, d);
    this.factoryDays = new Set(this.factoryDays); // new ref → getters re-evaluate cleanly
  }

  saveFactory() {
    this.putWeekly(null, this.factoryDaysList, () => {});
  }

  openLine(w?: Weekly) {
    this.lineForm = w
      ? { id: w.id, lineId: w.lineId, days: new Set(w.weekdays) }
      : { id: 0, lineId: null, days: new Set(this.factoryRow?.weekdays ?? []) };
    if (!w) this.lineForm.lineId = this.lineOptions[0]?.id ?? null;
    this.lineModal = true;
  }

  saveLine() {
    if (!this.lineForm.lineId) return;
    this.putWeekly(this.lineForm.lineId, [...this.lineForm.days], () => (this.lineModal = false));
  }

  private putWeekly(lineId: number | null, weekdays: number[], done: () => void) {
    this.http.put(config.apiServer + '/api/calendar/weekly', { year: this.year, lineId, weekdays }).subscribe({
      next: () => {
        done();
        this.saved();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async removeLine(w: Weekly) {
    const r = await DangerSwal.fire({
      title: `${this.lineText(w.line)} ใช้ค่าเริ่มต้น?`,
      text: `ปี ${this.year} ไลน์นี้จะหยุดตามค่าเริ่มต้นของโรงงาน (${this.label(this.factoryRow?.weekdays ?? null)})`,
      confirmButtonText: 'ใช้ค่าเริ่มต้น',
    });
    if (!r.isConfirmed) return;
    this.http.delete(config.apiServer + '/api/calendar/weekly/' + w.id).subscribe({
      next: () => this.saved(),
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  copyPrevYear() {
    this.http.post<{ result: { copied: number } }>(config.apiServer + '/api/calendar/weekly/copy', { fromYear: this.year - 1, toYear: this.year }).subscribe({
      next: (res) => {
        AppSwal.fire({ title: `คัดลอกแล้ว ${res.result.copied} รายการ`, icon: 'success', timer: 1400, showConfirmButton: false });
        this.loadAll(true);
      },
      error: (err) => this.error(err, 'คัดลอกไม่สำเร็จ'),
    });
  }

  openHoliday(h?: Holiday, date?: string) {
    this.holidayForm = h
      ? { id: h.id, date: h.date, name: h.name, updatedAt: h.updatedAt }
      : { id: 0, date: date ?? `${this.year}-${String(this.month).padStart(2, '0')}-01`, name: '', updatedAt: null };
    this.dayNote = '';
    this.holidayModal = true;
  }

  // Click on a day cell. Line view → that line's exception. Factory view → edit its company
  // holiday, or add one on that date (weekly off is a per-weekday rule — right panel).
  openDay(date: string, st: Day) {
    if (this.lineId) {
      this.exDay = st;
      this.exNormal = normalOf(st);
      this.exKind = exceptionOption(st);
      this.exReason = st.base ? (st.name ?? '') : '';
      this.exModal = true;
      return;
    }
    const h = st.reason === 'holiday' ? this.holidays.find((x) => x.date === date) : undefined;
    this.openHoliday(h, date);
    if (st.reason === 'weekly') this.dayNote = 'วันนี้เป็นวันหยุดประจำสัปดาห์อยู่แล้ว (ตั้งที่แผง "วันหยุดประจำสัปดาห์") — เพิ่มเป็นวันหยุดบริษัทได้ถ้าต้องการให้แสดงชื่อ';
  }

  removeHolidayById(id: number) {
    const h = this.holidays.find((x) => x.id === id);
    if (h) this.removeHoliday(h);
  }

  saveHoliday() {
    if (!this.holidayForm.date) {
      AppSwal.fire({ title: 'กรุณาระบุวันที่ให้ถูกต้อง', text: 'รูปแบบ DD/MMM/YYYY เช่น 05/Dec/2026', icon: 'warning' });
      return;
    }
    const req$ = this.holidayForm.id
      ? this.http.put(config.apiServer + '/api/calendar/holiday', this.holidayForm)
      : this.http.post(config.apiServer + '/api/calendar/holiday', this.holidayForm);
    req$.subscribe({
      next: () => {
        this.holidayModal = false;
        this.saved();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async removeHoliday(h: Holiday) {
    const r = await DangerSwal.fire({ title: `ลบวันหยุด ${this.shortDate(h.date)}?`, text: `${h.name} — วันนั้นจะกลับไปเป็นวันทำงาน (หรือวันหยุดประจำสัปดาห์)` });
    if (!r.isConfirmed) return;
    this.http.delete(config.apiServer + '/api/calendar/holiday/' + h.id).subscribe({
      next: () => {
        this.holidayModal = false;
        this.saved();
      },
      error: (err) => this.error(err, 'ลบไม่สำเร็จ'),
    });
  }

  saveException() {
    if (!this.exDay || !this.lineId || !this.exReason.trim()) return;
    const body = { lineId: this.lineId, date: this.exDay.date, kind: this.exKind, reason: this.exReason };
    this.http.put(config.apiServer + '/api/calendar/line-exception', body).subscribe({
      next: () => {
        this.exModal = false;
        this.saved();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  async removeException() {
    const st = this.exDay;
    if (!st || !this.lineId) return;
    const r = await DangerSwal.fire({ title: `กลับเป็นปกติ ${this.shortDate(st.date)}?`, text: `วันนั้นจะเป็น "${dayTitle(normalOf(st))}" ตามปฏิทินปกติ`, confirmButtonText: 'กลับเป็นปกติ' });
    if (!r.isConfirmed) return;
    const params = { lineId: String(this.lineId), date: st.date };
    this.http.delete(config.apiServer + '/api/calendar/line-exception', { params }).subscribe({
      next: () => {
        this.exModal = false;
        this.saved();
      },
      error: (err) => this.error(err, 'บันทึกไม่สำเร็จ'),
    });
  }

  exportHolidays() {
    exportExcel(this.http, `${config.apiServer}/api/calendar/holiday/export?year=${this.year}`, `holidays_${this.year}`);
  }

  // Step 1: dry run → preview modal. Step 2 (commitImport): same file for real.
  pickFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // picking the same file again still fires (change)
    if (!file) return;
    this.importFile = file;
    this.http.post<{ rows: PreviewRow[] }>(config.apiServer + '/api/calendar/holiday/import?dryRun=1', this.form(file)).subscribe({
      next: (res) => {
        this.preview = res.rows;
        this.importModal = true;
      },
      error: (err) => this.error(err, 'อ่านไฟล์ไม่สำเร็จ'),
    });
  }

  commitImport() {
    if (!this.importFile) return;
    this.http.post<{ created: number; skipped: number }>(config.apiServer + '/api/calendar/holiday/import', this.form(this.importFile)).subscribe({
      next: (res) => {
        this.importModal = false;
        AppSwal.fire({ title: 'นำเข้าแล้ว', text: `เพิ่ม ${res.created} วัน · ข้าม ${res.skipped} วัน (มีอยู่แล้ว)`, icon: 'success', timer: 1800, showConfirmButton: false });
        this.loadAll(true);
      },
      error: (err) => this.error(err, 'นำเข้าไม่สำเร็จ'),
    });
  }

  private form(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return fd;
  }

  private saved() {
    AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1200, showConfirmButton: false });
    this.loadAll(true);
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
