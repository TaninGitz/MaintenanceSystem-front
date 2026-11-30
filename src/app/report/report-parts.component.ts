import { Component, Input } from '@angular/core';
import { longDuration } from '../shared/report';
import { ReportParts, ReportPartUsed, partTitle, qtyLabel, splitParts } from '../shared/report-parts';

// รายงานอะไหล่ (B13c): parts used (ranked by number of requests — units differ, so totals can't be
// compared), drill-down by machine, "อื่นๆ" listed apart so a Supervisor sees what to add to the
// master; parts that made machines wait (rounds + total wait). Display only — /api/report/summary.
@Component({
  selector: 'app-report-parts',
  standalone: true,
  template: `
    <div class="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
      <section class="card animate-fade-up p-5" aria-label="อะไหล่ที่ใช้">
        <h3 class="mb-3 text-lg font-bold">อะไหล่ที่ใช้ <span class="text-sm font-normal text-muted">เรียงตามจำนวนใบ · กดแถวเพื่อดูรายเครื่อง</span></h3>
        @if (used.master.length) {
          <ul class="flex flex-col divide-y divide-line">
            @for (p of used.master; track p.code) {
              <li>
                <button type="button" class="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2 text-left text-sm hover:bg-soft" [attr.aria-expanded]="open === p.code" (click)="open = open === p.code ? null : p.code">
                  <span class="min-w-0"><span class="font-mono font-semibold">{{ p.code }}</span> {{ p.name }}</span>
                  <span class="text-right whitespace-nowrap tabular-nums"><b>{{ p.requests }}</b> ใบ · {{ qty(p.qty, p.unit) }} · {{ p.machines }} เครื่อง</span>
                </button>
                @if (open === p.code) {
                  <ul class="mb-2 ml-4 flex flex-col gap-1 rounded-xl bg-soft px-3 py-2 text-sm" [attr.aria-label]="'รายเครื่อง ' + p.code">
                    @for (m of p.byMachine; track m.machine.id) {
                      <li class="flex justify-between gap-3"><span><span class="font-mono">{{ m.machine.code }}</span><span class="ml-1.5 text-xs text-muted">{{ m.machine.name }}</span></span><span class="tabular-nums whitespace-nowrap">{{ qty(m.qty, p.unit) }} · {{ m.requests }} ใบ</span></li>
                    }
                  </ul>
                }
              </li>
            }
          </ul>
        } @else {
          <p class="py-6 text-center text-muted">ไม่มีการบันทึกอะไหล่ที่ใช้ในช่วงนี้</p>
        }
        @if (used.other.length) {
          <div class="mt-4 rounded-2xl bg-hold-tint p-3">
            <p class="mb-1 text-sm font-semibold text-hold-ink">อะไหล่นอกรายการ (อื่นๆ) — พิจารณาเพิ่มเข้า Master</p>
            <ul class="flex flex-col gap-1 text-sm">
              @for (p of used.other; track p.name + p.unit) {
                <li class="flex justify-between gap-3"><span>{{ p.name }}</span><span class="tabular-nums whitespace-nowrap">{{ p.requests }} ใบ · {{ qty(p.qty, p.unit) }}</span></li>
              }
            </ul>
          </div>
        }
      </section>

      <section class="card animate-fade-up p-5" aria-label="อะไหล่ที่ทำให้ต้องรอ">
        <h3 class="mb-3 text-lg font-bold">อะไหล่ที่ทำให้ต้องรอ <span class="text-sm font-normal text-muted">ครั้งที่รอ · เวลารอรวม (เวลาจริง)</span></h3>
        @if (parts.waiting.length) {
          <div class="overflow-x-auto">
            <table class="table-soft">
              <thead><tr><th class="py-2">อะไหล่</th><th class="text-right">ครั้ง</th><th class="text-right">รอรวม</th><th class="text-right">เครื่อง</th></tr></thead>
              <tbody>
                @for (p of parts.waiting; track p.code ?? p.name + p.unit) {
                  <tr>
                    <td class="py-1.5">{{ title(p) }}</td>
                    <td class="text-right tabular-nums">{{ p.rounds }}</td>
                    <td class="text-right whitespace-nowrap tabular-nums">{{ duration(p.waitMin) }}</td>
                    <td class="text-right tabular-nums">{{ p.machines }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="mt-2 text-xs text-muted">รอบที่รอหลายชิ้นพร้อมกัน นับเวลาเต็มให้ทุกชิ้น — อะไหล่ที่รอบ่อย/นานควรมีสต็อก</p>
        } @else {
          <p class="py-6 text-center text-muted">ไม่มีการรออะไหล่ในช่วงนี้</p>
        }
      </section>
    </div>
  `,
})
export class ReportPartsComponent {
  @Input({ required: true }) parts!: ReportParts;
  open: string | null = null;

  get used(): { master: ReportPartUsed[]; other: ReportPartUsed[] } {
    return splitParts(this.parts.used);
  }
  title = partTitle;
  qty = qtyLabel;
  duration = longDuration;
}
