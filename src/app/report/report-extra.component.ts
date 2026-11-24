import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { repairStatusBadge } from '../shared/status-badge';
import { minutesLabel } from '../shared/repair';
import { Accuracy, accuracyParts, longDuration, monthLabel, mtbfTile } from '../shared/report';

interface Ref {
  id: number | null;
  code: string | null;
  name: string | null;
}
interface MtbfMachine {
  id: number;
  code: string;
  name: string;
  line: { code: string } | null;
  failures: number;
  plannedMin: number;
  downtimeMin: number;
  mtbfMin: number | null;
}
export interface ReportExtra {
  mtbf: { available: true; mtbfMin: number | null; failures: number; machines: number; byMachine: MtbfMachine[] } | { available: false; reason: string };
  repeat: { minCount: number; groups: { month: string; machine: Ref; component: { id: number; path: string }; count: number; codes: string[] }[] };
  backlog: {
    total: number;
    byStatus: { status: string; count: number; avgMin: number; maxMin: number }[];
    oldest: { id: number; code: string; status: string; impact: string; machine: Ref; line: Ref; ageMin: number; inStatusMin: number }[];
  };
  accuracy: Accuracy & { topMismatches: { machine: Ref; reported: { path: string }; actual: { path: string }; count: number }[] };
}

// รายงานเพิ่ม (B11-later, spec §11): MTBF per machine, repeated failures, backlog right now,
// reported vs actual component. Display only — every number comes from /api/report/summary.
@Component({
  selector: 'app-report-extra',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
      <section class="card animate-fade-up p-5" aria-label="MTBF ตามเครื่อง">
        <h3 class="mb-3 text-lg font-bold">MTBF ตามเครื่อง <span class="text-sm font-normal text-muted">(เวลาทำงานตามปฏิทิน − Downtime) ÷ ครั้งที่เสีย</span></h3>
        @if (s.mtbf.available) {
          @if (failed.length) {
            <div class="overflow-x-auto">
              <table class="table-soft">
                <thead>
                  <tr><th class="py-2">เครื่อง</th><th>ไลน์</th><th class="text-right">เสีย</th><th class="text-right">ทำงานตามแผน</th><th class="text-right">Downtime</th><th class="text-right">MTBF</th></tr>
                </thead>
                <tbody>
                  @for (m of failed; track m.id) {
                    <tr>
                      <td class="py-1.5"><span class="font-mono font-semibold whitespace-nowrap">{{ m.code }}</span> <span class="text-xs text-muted">{{ m.name }}</span></td>
                      <td>{{ m.line?.code ?? '—' }}</td>
                      <td class="text-right tabular-nums">{{ m.failures }}</td>
                      <td class="text-right whitespace-nowrap tabular-nums">{{ hours(m.plannedMin) }} ชม.</td>
                      <td class="text-right whitespace-nowrap tabular-nums">{{ minutes(m.downtimeMin) }}</td>
                      <td class="text-right font-semibold whitespace-nowrap tabular-nums">{{ hours(m.mtbfMin ?? 0) }} ชม.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="py-6 text-center text-muted">ไม่มีเครื่องที่เสีย (Line stop) ในช่วงนี้</p>
          }
          @if (healthy) {
            <p class="mt-2 text-xs text-muted">เครื่องที่ไม่เสียเลยในช่วงนี้ {{ healthy }} เครื่อง (นับเวลาทำงานใน MTBF รวมด้วย)</p>
          }
        } @else {
          <p class="py-6 text-center text-muted">{{ reason }}</p>
        }
      </section>

      <section class="card animate-fade-up p-5" aria-label="งานค้าง">
        <h3 class="mb-3 text-lg font-bold">งานค้าง <span class="text-sm font-normal text-muted">ณ ตอนนี้ · ไม่ขึ้นกับช่วงวันที่ · {{ s.backlog.total }} ใบ</span></h3>
        @if (s.backlog.total) {
          <div class="mb-3 flex flex-wrap gap-2">
            @for (b of s.backlog.byStatus; track b.status) {
              <div class="rounded-2xl bg-soft px-3 py-2 text-sm">
                <span class="badge" [class]="badge(b.status).cls">{{ badge(b.status).label }}</span>
                <span class="ml-1 font-bold tabular-nums">{{ b.count }}</span>
                <span class="block text-xs text-muted">อยู่สถานะนี้ เฉลี่ย {{ dur(b.avgMin) }} · นานสุด {{ dur(b.maxMin) }}</span>
              </div>
            }
          </div>
          <div class="overflow-x-auto">
            <table class="table-soft">
              <thead>
                <tr><th class="py-2 whitespace-nowrap">ค้างนานสุด</th><th>เครื่อง</th><th>สถานะ</th><th class="text-right whitespace-nowrap">ค้างมา</th></tr>
              </thead>
              <tbody>
                @for (o of s.backlog.oldest; track o.id) {
                  <tr>
                    <td class="py-1.5 whitespace-nowrap"><a class="font-mono font-semibold text-primary underline" [routerLink]="['/app/repairs', o.id]">{{ o.code }}</a></td>
                    <td class="font-mono whitespace-nowrap">{{ o.machine.code }}</td>
                    <td class="whitespace-nowrap"><span class="badge" [class]="badge(o.status).cls">{{ badge(o.status).label }}</span> <span class="ml-1 text-xs text-muted">{{ dur(o.inStatusMin) }}</span></td>
                    <td class="text-right whitespace-nowrap tabular-nums">{{ dur(o.ageMin) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="py-6 text-center text-muted">ไม่มีงานค้าง</p>
        }
      </section>

      <section class="card animate-fade-up p-5" aria-label="จุดที่เสียซ้ำ">
        <h3 class="mb-3 text-lg font-bold">จุดที่เสียซ้ำ <span class="text-sm font-normal text-muted">เครื่อง › Component ตั้งแต่ {{ s.repeat.minCount }} ครั้งต่อเดือน · ทุกผลกระทบ</span></h3>
        @if (s.repeat.groups.length) {
          <ul class="flex flex-col">
            @for (g of s.repeat.groups; track g.month + g.machine.id + '-' + g.component.id) {
              <li class="flex items-start gap-3 border-t border-line py-2 text-sm first:border-t-0">
                <span class="w-16 shrink-0 text-xs text-muted">{{ month(g.month) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="font-mono font-semibold">{{ g.machine.code }}</span> › {{ g.component.path }}
                  <span class="block truncate font-mono text-xs text-muted" [title]="g.codes.join(', ')">{{ g.codes.join(', ') }}</span>
                </span>
                <span class="badge shrink-0 bg-danger-tint text-danger">{{ g.count }} ครั้ง</span>
              </li>
            }
          </ul>
        } @else {
          <p class="py-6 text-center text-muted">ไม่มีจุดที่เสียซ้ำถึง {{ s.repeat.minCount }} ครั้งในเดือนเดียว</p>
        }
        <p class="mt-2 text-xs text-muted">ใช้จุดเสียจริง ถ้ายังซ่อมไม่เสร็จใช้จุดที่แจ้ง · ใบที่ไม่ระบุ Component ไม่นับ</p>
      </section>

      <section class="card animate-fade-up p-5" aria-label="จุดที่แจ้งเทียบจุดเสียจริง">
        <h3 class="mb-3 text-lg font-bold">จุดที่แจ้ง เทียบ จุดเสียจริง <span class="text-sm font-normal text-muted">ใบที่ซ่อมเสร็จ {{ s.accuracy.total }} ใบ</span></h3>
        @if (parts.length) {
          <div class="flex h-4 overflow-hidden rounded-full bg-soft" aria-hidden="true">
            @for (p of parts; track p.key) {
              <span class="block h-full" [class]="p.cls" [style.width.%]="p.pct"></span>
            }
          </div>
          <ul class="mt-3 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
            @for (p of parts; track p.key) {
              <li class="flex items-center gap-2"><span class="h-2.5 w-2.5 shrink-0 rounded-full" [class]="p.cls"></span>{{ p.label }} <span class="ml-auto tabular-nums">{{ p.count }} · {{ p.pct }}%</span></li>
            }
          </ul>
          @if (s.accuracy.topMismatches.length) {
            <div class="mt-4 overflow-x-auto">
              <table class="table-soft">
                <thead>
                  <tr><th class="py-2">เครื่อง</th><th>แจ้งว่า</th><th>เสียจริง</th><th class="text-right">ครั้ง</th></tr>
                </thead>
                <tbody>
                  @for (x of s.accuracy.topMismatches; track $index) {
                    <tr>
                      <td class="py-1.5 font-mono whitespace-nowrap">{{ x.machine.code }}</td>
                      <td>{{ x.reported.path }}</td>
                      <td>{{ x.actual.path }}</td>
                      <td class="text-right tabular-nums">{{ x.count }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        } @else {
          <p class="py-6 text-center text-muted">ยังไม่มีใบที่ลงจุดเสียจริงในช่วงนี้</p>
        }
      </section>
    </div>
  `,
})
export class ReportExtraComponent {
  @Input({ required: true }) s!: ReportExtra;

  minutes = minutesLabel;
  dur = longDuration;
  month = monthLabel;
  badge = repairStatusBadge;
  hours = (min: number) => (Math.round((min / 60) * 10) / 10).toLocaleString('en-US');

  get failed() {
    return this.s.mtbf.available ? this.s.mtbf.byMachine.filter((m) => m.failures > 0) : [];
  }
  get healthy() {
    return this.s.mtbf.available ? this.s.mtbf.byMachine.length - this.failed.length : 0;
  }
  get reason() {
    return mtbfTile(this.s.mtbf).note;
  }
  get parts() {
    return accuracyParts(this.s.accuracy);
  }
}
