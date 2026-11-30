import { Component, OnInit } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { exportExcel } from '../shared/excel-io';
import { lineLabel } from '../shared/master-label';
import { THAI_MONTHS, WEEKDAYS, monthGrid, shiftMonth, weekdaysLabel } from '../shared/month-grid';
import { formatDMY, shortDayMonth } from '../shared/date-format';
import { DateInputComponent } from '../shared/date-input/date-input.component';
import { TimeRangeComponent } from '../shared/time-range/time-range.component';
import {
  CalendarDay as Day,
  DayBase,
  ExceptionKind,
  PartialRow,
  WeeklyPartial,
  dayShort,
  dayTime,
  dayTitle,
  dayTone,
  exceptionOptions,
  normalOf,
  opToHHmm,
  opToday,
  partialBody,
  partialLabel,
  partialRows,
  partialTint,
  rangeText,
} from '../shared/calendar-day';

interface LineRef { id: number; code: string; name: string; status: string }
interface Weekly { id: number; year: number; lineId: number | null; weekdays: number[]; partial: WeeklyPartial; line: LineRef | null }
interface Holiday { id: number; date: string; name: string; startMin: number | null; endMin: number | null; updatedAt: string }
interface PreviewRow { row: number; date: string | null; name: string; startMin?: number | null; endMin?: number | null; status: 'new' | 'exists' | 'error'; message?: string }

// ปฏิทินวันทำงาน (B5, spec §5.4 / screen 12). Month view of one line (or the factory default)
// + the year's weekly-off settings and company holidays. Factory view: click a day = company
// holiday (calendar.company, ADMIN). Line view: click a day = that line's exception (B5b, OT /
// line-only off) where the API says canEdit (SUP today onward, ADMIN past too). Rules: API
// utils/workCalendar; labels/colours: shared/calendar-day.
@Component({
  selector: 'app-calendar-page',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet, ModalComponent, DateInputComponent, TimeRangeComponent],
  template: `
    <div class="flex flex-col gap-4">
      <h2 class="page-title animate-fade-up">ปฏิทินวันทำงาน</h2>
      <p class="-mt-2 text-sm text-muted">ใช้หักวันที่ไลน์ไม่มีแผนทำงานออกจาก Downtime สุทธิ · ช่างยังรับงานในวันหยุดได้ตามปกติ · 1 วัน = 07:00 ถึง 07:00 ของวันถัดไป (กะดึกนับเป็นของวันก่อน)</p>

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
                    class="relative flex min-h-[64px] w-full flex-col items-start overflow-hidden rounded-xl p-1.5 text-left text-xs transition sm:min-h-[76px] enabled:cursor-pointer enabled:hover:ring-2 enabled:hover:ring-primary/40"
                    [class]="dayTone(st)"
                    [attr.title]="dayTitle(st)"
                    [attr.aria-label]="d + ' ' + dayTitle(st)"
                    [disabled]="!cellEditable(st)"
                    (click)="openDay(d, st)"
                  >
                    <!-- B15 half day: lower half in the colour of its reason -->
                    @if (partialTint(st); as tint) {
                      <span class="absolute inset-x-0 bottom-0 h-1/2" [class]="tint" aria-hidden="true"></span>
                    }
                    <span class="relative text-sm font-bold">{{ +d.slice(8) }}</span>
                    @if (dayShort(st)) {
                      <span class="relative mt-0.5 leading-tight" [class.line-clamp-2]="st.reason === 'holiday'" [class.font-bold]="!!st.base">{{ dayShort(st) }}</span>
                    }
                    @if (st.base) {
                      <span class="relative line-clamp-1 leading-tight opacity-80">{{ st.name }}</span>
                    }
                    @if (dayTime(st); as t) {
                      <span class="relative font-mono text-[10px] leading-tight">{{ t }}</span>
                    }
                  </button>
                } @else {
                  <div></div>
                }
              }
            </div>
          }
          <div class="mt-4 flex flex-wrap gap-4 text-xs text-muted">
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-soft ring-1 ring-line"></span>วันทำงาน (07:00 → 07:00 วันถัดไป)</span>
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-neutral-tint"></span>วันหยุดประจำสัปดาห์</span>
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-danger-tint"></span>วันหยุดบริษัท</span>
            <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded bg-hold-tint"></span>ข้อยกเว้นรายไลน์ (OT / หยุดเฉพาะไลน์)</span>
            <span class="flex items-center gap-1.5">
              <span class="flex h-3 w-3 flex-col overflow-hidden rounded bg-soft ring-1 ring-line"><span class="mt-auto h-1/2 bg-neutral-tint"></span></span>หยุดบางช่วง (สีครึ่งล่างตามประเภท)
            </span>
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
              <ng-container *ngTemplateOutlet="partialEditor; context: { $implicit: factoryPartial, days: factoryDays }" />
              <div class="mt-2 flex items-center gap-2">
                <span class="text-sm text-muted">{{ factoryRow ? '' : 'ยังไม่ได้ตั้ง · ' }}หยุด: {{ label(factoryDaysList) }}</span>
                <button class="btn-primary ml-auto h-9 px-4 text-sm" [disabled]="!factoryDirty" (click)="saveFactory()">บันทึก</button>
              </div>
            } @else {
              <p class="text-sm">{{ label(factoryRow ? factoryRow.weekdays : null) }}</p>
              @if (partialLabel(factoryRow?.partial); as p) {
                <p class="text-sm text-muted">หยุดบางช่วง: {{ p }}</p>
              }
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
                  @if (partialLabel(w.partial); as p) {
                    <span class="block text-muted">หยุดบางช่วง: {{ p }}</span>
                  }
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
                <span class="min-w-0 flex-1">
                  {{ h.name }}
                  @if (h.startMin != null && h.endMin != null) {
                    <span class="font-mono text-muted">· {{ rangeText([h.startMin, h.endMin]) }}</span>
                  }
                </span>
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
                (click)="toggleWhole(lineForm.days, lineForm.partial, $index)"
              >
                {{ w.short }}
              </button>
            }
          </div>
          <ng-container *ngTemplateOutlet="partialEditor; context: { $implicit: lineForm.partial, days: lineForm.days }" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-ghost" (click)="lineModal = false">ยกเลิก</button>
          <button type="submit" class="btn-primary" [disabled]="!lineForm.lineId">บันทึก</button>
        </div>
      </form>
    </app-modal>

    <!-- B15 "ทั้งวัน / ช่วงเวลา" for a company holiday or a line exception (f = { whole, start, end }) -->
    <ng-template #wholeOrRange let-f let-label="label" let-hint="hint">
      <div class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">{{ label }}</span>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2" role="radiogroup" [attr.aria-label]="label">
          <label class="flex cursor-pointer items-center gap-1.5 text-sm">
            <input type="radio" [name]="label + '-mode'" [checked]="f.whole" (change)="f.whole = true" /> ทั้งวัน
          </label>
          <label class="flex cursor-pointer items-center gap-1.5 text-sm">
            <input type="radio" [name]="label + '-mode'" [checked]="!f.whole" (change)="f.whole = false" /> เฉพาะช่วงเวลา
          </label>
          @if (!f.whole) {
            <app-time-range [label]="label" [(start)]="f.start" [(end)]="f.end" />
          }
        </div>
        @if (!f.whole) {
          <span class="text-xs text-muted">วันทำงาน 07:00 → 07:00 วันถัดไป · เช่น หยุดตั้งแต่ 13:00 = 13:00–07:00, กะดึก = 19:00–07:00{{ hint ? ' · ' + hint : '' }}</span>
        }
      </div>
    </ng-template>

    <!-- B15 weekly half days: rows "weekday + off from–to" (a weekday off all day can't also be half) -->
    <ng-template #partialEditor let-rows let-days="days">
      <div class="mt-3">
        <p class="mb-1.5 text-sm font-semibold">หยุดบางช่วง <span class="font-normal text-muted">(เช่น เสาร์หยุดตั้งแต่ 12:00 → 12:00–07:00 = ถึงเช้าวันอาทิตย์)</span></p>
        @for (r of rows; track $index) {
          <div class="mb-1.5 flex items-center gap-2">
            <select class="field h-10 w-24 shrink-0 px-2" aria-label="วัน" [(ngModel)]="r.day" [ngModelOptions]="{ standalone: true }">
              @for (w of weekdays; track $index) {
                @if (!days.has($index) && !takenByOther(rows, r, $index)) {
                  <option [ngValue]="$index">{{ w.long }}</option>
                }
              }
            </select>
            <app-time-range [(start)]="r.start" [(end)]="r.end" />
            <button type="button" class="cursor-pointer px-2 font-semibold text-danger hover:underline" aria-label="ลบแถวหยุดบางช่วง" (click)="rows.splice($index, 1)">✕</button>
          </div>
        }
        @if (freeDays(rows, days).length) {
          <button type="button" class="cursor-pointer text-sm font-semibold text-primary hover:underline" (click)="addPartial(rows, days)">+ หยุดบางช่วง</button>
        }
      </div>
    </ng-template>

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
        <ng-container *ngTemplateOutlet="wholeOrRange; context: { $implicit: holidayForm, label: 'เวลาหยุด' }" />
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
          @if (exOptions.length > 1) {
            <!-- B15: a normally half-off day — OT in its off part, or more off in its working part -->
            <div class="flex flex-col gap-1.5" role="radiogroup" aria-label="ประเภทข้อยกเว้น">
              @for (k of exOptions; track k) {
                <label class="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input type="radio" name="exKind" [checked]="exKind === k" (change)="exKind = k" /> {{ kindText(k) }}
                </label>
              }
            </div>
          } @else {
            <p class="text-sm font-semibold">{{ kindText(exKind) }}</p>
          }
          <ng-container
            *ngTemplateOutlet="wholeOrRange; context: { $implicit: exRange, label: exKind === 'WORK' ? 'ช่วงที่ทำงาน (OT)' : 'ช่วงที่หยุด', hint: 'เวลาที่เหลือของวันเป็นไปตามปกติ' }"
          />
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
          <thead><tr><th class="py-2">แถว</th><th>วันที่</th><th>ชื่อ</th><th>เวลา</th><th>สถานะ</th></tr></thead>
          <tbody>
            @for (r of preview; track r.row) {
              <tr>
                <td class="py-1.5 text-muted">{{ r.row }}</td>
                <td class="font-mono whitespace-nowrap">{{ r.date || '—' }}</td>
                <td>{{ r.name || '—' }}</td>
                <td class="font-mono whitespace-nowrap">{{ r.status === 'error' ? '—' : r.startMin != null && r.endMin != null ? rangeText([r.startMin, r.endMin]) : 'ทั้งวัน' }}</td>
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
  factoryPartial: PartialRow[] = []; // B15

  lineModal = false;
  lineForm = { id: 0, lineId: null as number | null, days: new Set<number>(), partial: [] as PartialRow[] };
  holidayModal = false;
  holidayForm = { id: 0, date: '', name: '', updatedAt: null as string | null, whole: true, start: '', end: '' };
  dayNote = '';
  exModal = false;
  exDay: Day | null = null;
  exNormal: DayBase | null = null;
  exOptions: ExceptionKind[] = ['OFF'];
  exKind: ExceptionKind = 'OFF';
  exReason = '';
  exRange = { whole: true, start: '', end: '' }; // B15
  importModal = false;
  preview: PreviewRow[] = [];
  private importFile: File | null = null;
  private loadedYear = 0;
  // Latest request per panel: a new one cancels the old, so a slow stale response (switching line /
  // month / year quickly) can't overwrite the view just picked.
  private monthSub?: Subscription;
  private weeklySub?: Subscription;
  private holidaySub?: Subscription;

  label = weekdaysLabel;
  readonly today: string; // 'YYYY-MM-DD' Bangkok
  dayTone = dayTone;
  dayTitle = dayTitle;
  dayShort = dayShort;
  dayTime = dayTime;
  partialTint = partialTint;
  partialLabel = partialLabel;
  rangeText = rangeText;

  constructor(private http: HttpClient, private auth: AuthService) {
    // Today's calendar day in Bangkok, independent of the device setting (B17: before 07:00 = yesterday).
    this.today = opToday();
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
    const saved = this.factoryRow;
    if (!saved || saved.weekdays.length !== this.factoryDays.size || saved.weekdays.some((d) => !this.factoryDays.has(d))) return true;
    return JSON.stringify(partialBody(this.factoryPartial)) !== JSON.stringify(partialBody(partialRows(saved.partial)));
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
    this.monthSub?.unsubscribe();
    this.monthSub = this.http.get<{ result: { weeklySet: boolean; days: Day[] } }>(config.apiServer + '/api/calendar/month', { params }).subscribe({
      next: (res) => {
        this.weeklySet = res.result.weeklySet;
        this.dayMap = Object.fromEntries(res.result.days.map((d) => [d.date, d]));
      },
      error: (err) => this.error(err, 'โหลดปฏิทินไม่สำเร็จ'),
    });
  }

  private loadWeekly() {
    this.weeklySub?.unsubscribe();
    this.weeklySub = this.http.get<{ results: Weekly[] }>(config.apiServer + '/api/calendar/weekly', { params: { year: String(this.year) } }).subscribe({
      next: (res) => {
        this.weeklyRows = res.results;
        this.factoryDays = new Set(this.factoryRow?.weekdays ?? []);
        this.factoryPartial = partialRows(this.factoryRow?.partial);
      },
      error: (err) => this.error(err, 'โหลดวันหยุดประจำสัปดาห์ไม่สำเร็จ'),
    });
  }

  private loadHolidays() {
    this.holidaySub?.unsubscribe();
    this.holidaySub = this.http.get<{ results: Holiday[] }>(config.apiServer + '/api/calendar/holiday', { params: { year: String(this.year) } }).subscribe({
      next: (res) => (this.holidays = res.results),
      error: (err) => this.error(err, 'โหลดวันหยุดบริษัทไม่สำเร็จ'),
    });
  }

  toggleSet(set: Set<number>, d: number) {
    if (set.has(d)) set.delete(d);
    else set.add(d);
  }
  // Whole-day chip on → that weekday can't also be a half day (the API refuses both), so drop its row.
  toggleWhole(days: Set<number>, rows: PartialRow[], d: number) {
    this.toggleSet(days, d);
    if (days.has(d)) rows.splice(0, rows.length, ...rows.filter((r) => r.day !== d));
  }
  toggleFactory(d: number) {
    this.toggleWhole(this.factoryDays, this.factoryPartial, d);
    this.factoryDays = new Set(this.factoryDays); // new ref → getters re-evaluate cleanly
  }

  // B15 half-day rows: a weekday free = not off all day and not used by another row.
  takenByOther(rows: PartialRow[], row: PartialRow, d: number) {
    return rows.some((r) => r !== row && r.day === d);
  }
  freeDays(rows: PartialRow[], days: Set<number>) {
    return this.weekdays.map((_, i) => i).filter((i) => !days.has(i) && !rows.some((r) => r.day === i));
  }
  addPartial(rows: PartialRow[], days: Set<number>) {
    const free = this.freeDays(rows, days);
    rows.push({ day: free.includes(6) ? 6 : (free[0] ?? null), start: '12:00', end: '07:00' }); // Saturday from noon to the next day's 07:00 = the usual case
  }

  saveFactory() {
    this.putWeekly(null, this.factoryDaysList, this.factoryPartial, () => {});
  }

  openLine(w?: Weekly) {
    this.lineForm = w
      ? { id: w.id, lineId: w.lineId, days: new Set(w.weekdays), partial: partialRows(w.partial) }
      : { id: 0, lineId: null, days: new Set(this.factoryRow?.weekdays ?? []), partial: partialRows(this.factoryRow?.partial) };
    if (!w) this.lineForm.lineId = this.lineOptions[0]?.id ?? null;
    this.lineModal = true;
  }

  saveLine() {
    if (!this.lineForm.lineId) return;
    this.putWeekly(this.lineForm.lineId, [...this.lineForm.days], this.lineForm.partial, () => (this.lineModal = false));
  }

  private putWeekly(lineId: number | null, weekdays: number[], partial: PartialRow[], done: () => void) {
    this.http.put(config.apiServer + '/api/calendar/weekly', { year: this.year, lineId, weekdays, partial: partialBody(partial) }).subscribe({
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
      text: `ปี ${this.year} ไลน์นี้จะหยุดตามค่าเริ่มต้นของโรงงาน (${[this.label(this.factoryRow?.weekdays ?? null), partialLabel(this.factoryRow?.partial)].filter(Boolean).join(' · ')})`,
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
      ? { id: h.id, date: h.date, name: h.name, updatedAt: h.updatedAt, ...this.rangeForm(h.startMin, h.endMin) }
      : { id: 0, date: date ?? `${this.year}-${String(this.month).padStart(2, '0')}-01`, name: '', updatedAt: null, ...this.rangeForm(null, null) };
    this.dayNote = '';
    this.holidayModal = true;
  }

  // Click on a day cell. Line view → that line's exception. Factory view → edit its company
  // holiday, or add one on that date (weekly off is a per-weekday rule — right panel).
  openDay(date: string, st: Day) {
    if (this.lineId) {
      this.exDay = st;
      this.exNormal = normalOf(st);
      this.exOptions = exceptionOptions(st);
      this.exKind = st.exception?.kind ?? this.exOptions[0];
      this.exReason = st.base ? (st.name ?? '') : '';
      this.exRange = this.rangeForm(st.exception?.startMin ?? null, st.exception?.endMin ?? null);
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
    const { whole, start, end, ...rest } = this.holidayForm;
    const body = { ...rest, ...this.rangeBody({ whole, start, end }) };
    const req$ = this.holidayForm.id ? this.http.put(config.apiServer + '/api/calendar/holiday', body) : this.http.post(config.apiServer + '/api/calendar/holiday', body);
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
    const body = { lineId: this.lineId, date: this.exDay.date, kind: this.exKind, reason: this.exReason, ...this.rangeBody(this.exRange) };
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

  kindText(k: ExceptionKind) {
    return k === 'WORK' ? 'ทำงานพิเศษ (OT) — ไม่หักออกจาก Downtime' : 'หยุดเฉพาะไลน์ — หักออกจาก Downtime';
  }

  // B15 "ทั้งวัน / ช่วงเวลา": saved minutes ↔ form · form → API startTime/endTime (null = whole day;
  // the API checks the times and that end is after start).
  private rangeForm(startMin: number | null, endMin: number | null) {
    return startMin != null && endMin != null ? { whole: false, start: opToHHmm(startMin), end: opToHHmm(endMin, true) } : { whole: true, start: '', end: '' };
  }
  private rangeBody(f: { whole: boolean; start: string; end: string }) {
    return f.whole ? { startTime: null, endTime: null } : { startTime: f.start.trim(), endTime: f.end.trim() };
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
