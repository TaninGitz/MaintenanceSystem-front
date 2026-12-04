import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import { departmentLabel, lineLabel } from '../shared/master-label';
import { priorityBadge, repairStatusBadge } from '../shared/status-badge';
import { impactLabel, minutesLabel, photoStageLabel, showDateTime, timelineText } from '../shared/repair';
import { partLineText, partsSummary } from '../shared/repair-parts';
import { RepairDetail } from './repair-types';

// B26 (user 2026-12-03) — one repair request as an A4 document: /print/repair/:id, outside the app shell
// (like /print/qr) so only the document goes to paper. PDF = the browser's "Save as PDF" (Thai fonts come
// out right, no library). Same data + helpers as the detail page. No signature boxes (user).
@Component({
  selector: 'app-repair-print',
  standalone: true,
  template: `
    <div class="mx-auto flex max-w-[210mm] flex-col gap-4 p-4 text-[13px] print:max-w-none print:p-0">
      <div class="flex flex-wrap items-center gap-2 print:hidden">
        <button type="button" class="btn-ghost h-11 text-sm" (click)="close()">✕ ปิด</button>
        <button type="button" class="btn-primary h-11 text-sm" [disabled]="!ready" (click)="print()">พิมพ์ / บันทึกเป็น PDF</button>
        <span class="text-xs text-muted">หน้าต่างพิมพ์: เลือกเครื่องพิมพ์ "Save as PDF" / "Microsoft Print to PDF" เพื่อได้ไฟล์ PDF</span>
      </div>

      @if (r; as r) {
        <article class="doc flex flex-col gap-4 bg-white p-6 print:p-0" aria-label="ใบแจ้งซ่อม">
          <header class="flex items-start justify-between gap-4 border-b-2 border-ink pb-3">
            <div>
              <p class="text-xs text-muted">ใบแจ้งซ่อม</p>
              <h1 class="font-mono text-2xl font-bold">{{ r.code }}</h1>
              <p class="mt-1">
                <span class="badge" [class]="status.cls">{{ status.label }}</span>
                <span class="badge ml-1" [class]="prio.cls">{{ prio.label }}</span>
              </p>
            </div>
            <p class="text-right text-xs text-muted">พิมพ์เมื่อ {{ printedAt }}</p>
          </header>

          <section class="grid grid-cols-4 gap-2" aria-label="สรุปเวลา">
            <div class="box"><p class="lbl">{{ r.downtime?.countsAsDowntime ? 'Downtime สุทธิ' : 'ระยะเวลาซ่อม' }}</p><p class="val">{{ r.downtime ? minutes(r.downtime.netMin) : '—' }}</p></div>
            <div class="box"><p class="lbl">Response time</p><p class="val">{{ r.timing.responseMin == null ? '—' : minutes(r.timing.responseMin) }}</p></div>
            <div class="box"><p class="lbl">Man-hour รวม</p><p class="val">{{ minutes(r.manHourMin) }}</p></div>
            <div class="box"><p class="lbl">รอบการซ่อม</p><p class="val">{{ r.timing.rounds }} รอบ</p><p class="lbl">{{ r.reworkCount ? 'ตีกลับ ' + r.reworkCount + ' ครั้ง' : 'ไม่มีตีกลับ' }}</p></div>
          </section>

          <section>
            <h2 class="sec">ข้อมูลที่แจ้ง</h2>
            <dl class="grid grid-cols-2 gap-x-6 gap-y-1.5">
              <div><dt>เครื่องจักร</dt><dd><b class="font-mono">{{ r.machine.code }}</b> · {{ r.machine.name }}</dd></div>
              <div><dt>ไลน์ / แผนกที่แจ้ง</dt><dd>{{ lineText }} · {{ deptText }}</dd></div>
              <div><dt>ผลกระทบ</dt><dd>{{ impact(r.impact) }}</dd></div>
              @if (r.impact === 'MODIFY') {
                <div><dt>Breakdown</dt><dd>ไม่คิด (Job modify)</dd></div>
              } @else {
                <div><dt>อาการ</dt><dd>{{ r.symptomCode?.name || r.symptomOther }}</dd></div>
                <div><dt>เวลาเครื่องหยุด</dt><dd>{{ when(r.stoppedAt) }}</dd></div>
              }
              <div><dt>แจ้งเมื่อ / ผู้แจ้ง</dt><dd>{{ when(r.reportedAt) }} · {{ r.reportedBy.name }}</dd></div>
              <div><dt>{{ r.impact === 'MODIFY' ? 'จุดที่ติดตั้ง' : 'จุดที่เสียที่แจ้ง' }}</dt><dd>{{ r.reportedComponent?.name || '—' }}</dd></div>
              <div><dt>ช่างหลัก</dt><dd>{{ r.primaryTech?.name || '—' }}</dd></div>
              @if (r.detail) {
                <div class="col-span-2"><dt>{{ r.impact === 'MODIFY' ? 'รายละเอียดงาน' : 'รายละเอียด' }}</dt><dd class="whitespace-pre-line">{{ r.detail }}</dd></div>
              }
            </dl>
          </section>

          @if (r.actualComponent || r.causeCode || r.causeOther || r.actionOther) {
            <section>
              <h2 class="sec">{{ r.impact === 'MODIFY' ? 'ผลการทำงาน' : 'ผลการซ่อม' }}</h2>
              <dl class="grid grid-cols-2 gap-x-6 gap-y-1.5">
                @if (r.impact === 'MODIFY') {
                  <div><dt>จุดที่ติดตั้ง</dt><dd>{{ r.actualComponent?.name || '—' }}</dd></div>
                  <div class="col-span-2"><dt>สิ่งที่ทำ</dt><dd class="whitespace-pre-line">{{ r.actionOther || '—' }}</dd></div>
                } @else {
                  <div><dt>จุดเสียจริง</dt><dd>{{ r.actualComponent?.name || '—' }}</dd></div>
                  <div><dt>สาเหตุ</dt><dd>{{ r.causeCode?.name || r.causeOther || '—' }}</dd></div>
                  <div><dt>การแก้ไข</dt><dd>{{ r.actionCode?.name || r.actionOther || '—' }}</dd></div>
                }
                <div><dt>ซ่อมเสร็จล่าสุด</dt><dd>{{ when(r.lastDoneAt) }}</dd></div>
                @if (r.prevention) {
                  <div class="col-span-2"><dt>มาตรการป้องกัน</dt><dd class="whitespace-pre-line">{{ r.prevention }}</dd></div>
                }
                @if (r.closedAt) {
                  <div><dt>ปิดงานเมื่อ</dt><dd>{{ when(r.closedAt) }}</dd></div>
                  <div><dt>ปิดงานโดย</dt><dd>{{ r.autoClosed ? 'ระบบ (ปิดอัตโนมัติ)' : r.closedBy?.name || '—' }}</dd></div>
                }
              </dl>
            </section>
          }

          @if (r.downtime; as d) {
            <section>
              <h2 class="sec">{{ d.countsAsDowntime ? 'Downtime' : 'ระยะเวลาซ่อม' }}</h2>
              <p>ตามปฏิทิน {{ minutes(d.grossMin) }} · สุทธิ (หักวันหยุด) <b>{{ minutes(d.netMin) }}</b> · {{ d.isFinal ? 'เวลาเครื่องหยุด → ซ่อมเสร็จครั้งล่าสุด' : 'ยังไม่ซ่อมเสร็จ — นับถึงเวลาที่พิมพ์' }}</p>
            </section>
          }

          @if (r.parts.used.length || r.parts.waitingRounds.length) {
            <section>
              <h2 class="sec">อะไหล่</h2>
              @if (r.parts.used.length) {
                <p><b>ที่ใช้:</b></p>
                <ul class="list-disc pl-5">
                  @for (l of r.parts.used; track l.id) {
                    <li>{{ partText(l) }}</li>
                  }
                </ul>
              }
              @for (w of r.parts.waitingRounds; track w.statusLogId) {
                <p><b>รอ</b> {{ when(w.at) }}{{ w.note ? ' · ' + w.note : '' }}: {{ partsSummary(w.lines) }}</p>
              }
            </section>
          }

          @if (r.team.length) {
            <section>
              <h2 class="sec">ช่างในงาน</h2>
              <table class="tbl">
                <thead><tr><th>ช่าง</th><th>บทบาท</th><th>สถานะ</th><th class="num">Man-hour</th></tr></thead>
                <tbody>
                  @for (t of r.team; track t.user.id) {
                    <tr><td>{{ t.user.name }}</td><td>{{ t.role === 'PRIMARY' ? 'ช่างหลัก' : 'ผู้ช่วย' }}</td><td>{{ t.active ? 'อยู่ในงาน' : 'ออกจากงานแล้ว' }}</td><td class="num">{{ minutes(t.manMin) }}</td></tr>
                  }
                </tbody>
              </table>
            </section>
          }

          @if (r.workLogs.length) {
            <section>
              <h2 class="sec">บันทึกเวลาทำงาน</h2>
              <table class="tbl">
                <thead><tr><th>ช่าง</th><th>เริ่ม</th><th>สิ้นสุด</th><th class="num">นาที</th></tr></thead>
                <tbody>
                  @for (w of r.workLogs; track w.id) {
                    <tr>
                      <td>{{ techName(w.userId) }}</td><td>{{ when(w.startedAt) }}</td><td>{{ w.endedAt ? when(w.endedAt) : 'กำลังทำ' }}</td>
                      <td class="num">{{ w.endedAt ? workMin(w.startedAt, w.endedAt) : '' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </section>
          }

          <section class="break-inside-avoid-page">
            <h2 class="sec">ประวัติ</h2>
            <ol class="flex flex-col gap-1">
              @for (e of r.timeline; track $index) {
                <li>
                  <span class="text-muted">{{ when(e.at) }}</span> · <b>{{ text(e).title }}</b>@if (text(e).detail) { · {{ text(e).detail }}}
                  @if (e.note) { <span class="block pl-4 whitespace-pre-line">{{ e.note }}</span> }
                </li>
              }
            </ol>
          </section>

          @if (photos.length) {
            <section class="break-inside-avoid-page">
              <h2 class="sec">รูป</h2>
              <div class="grid grid-cols-3 gap-3">
                @for (p of photos; track p.id) {
                  <figure class="break-inside-avoid">
                    <img [src]="p.url" alt="" class="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                    <figcaption class="text-center text-xs text-muted">{{ stageLabel(p.stage) }}</figcaption>
                  </figure>
                }
              </div>
            </section>
          }
        </article>
      } @else if (notFound) {
        <p class="card p-6">ไม่พบใบแจ้งซ่อม หรือคุณไม่มีสิทธิ์ดู</p>
      } @else {
        <p class="text-muted">กำลังโหลด...</p>
      }
    </div>
  `,
  styles: [
    `
      @page { size: A4; margin: 12mm; }
      .doc dt { color: var(--color-muted); font-size: 11px; }
      .sec { font-size: 15px; font-weight: 700; margin-bottom: 6px; padding-bottom: 2px; border-bottom: 1px solid var(--color-line); }
      .box { border: 1px solid var(--color-line); border-radius: 10px; padding: 6px 10px; }
      .box .lbl { font-size: 11px; color: var(--color-muted); }
      .box .val { font-size: 17px; font-weight: 700; }
      .tbl { width: 100%; border-collapse: collapse; }
      .tbl th, .tbl td { border-bottom: 1px solid var(--color-line); padding: 3px 6px; text-align: left; }
      .tbl th { font-size: 11px; color: var(--color-muted); font-weight: 600; }
      .tbl .num { text-align: right; }
      /* the app's grey page background must not reach paper ("Background graphics" on keeps the badge colours) */
      @media print { .doc { box-shadow: none; } ::ng-deep html, ::ng-deep body { background: #fff !important; } }
    `,
  ],
})
export class RepairPrintComponent implements OnInit, OnDestroy {
  r: RepairDetail | null = null;
  notFound = false;
  ready = false;
  photos: { id: number; stage: string; url: string }[] = [];
  readonly printedAt = showDateTime(new Date().toISOString());

  when = showDateTime;
  minutes = minutesLabel;
  impact = impactLabel;
  text = timelineText;
  partText = partLineText;
  partsSummary = partsSummary;
  stageLabel = photoStageLabel;

  constructor(private http: HttpClient, private route: ActivatedRoute) {}

  get status() {
    return repairStatusBadge(this.r?.status);
  }
  get prio() {
    return priorityBadge(this.r?.priority, this.r?.impact === 'LINE_STOP');
  }
  get lineText() {
    return lineLabel(this.r?.line);
  }
  get deptText() {
    return departmentLabel(this.r?.department);
  }
  techName(userId: number) {
    return this.r?.team.find((t) => t.user.id === userId)?.user.name ?? '';
  }
  workMin(from: string, to: string) {
    return Math.round((Date.parse(to) - Date.parse(from)) / 60000);
  }

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    try {
      const res = await firstValueFrom(this.http.get<{ result: RepairDetail }>(`${config.apiServer}/api/repair/${id}`));
      this.r = res.result;
      // photos need the auth header → blobs; wait for all of them so the print dialog has them
      this.photos = await Promise.all(
        this.r.attachments.map(async (a) => ({
          id: a.id,
          stage: a.stage,
          url: URL.createObjectURL(await firstValueFrom(this.http.get(`${config.apiServer}/api/repair/attachment/${a.id}`, { responseType: 'blob' }))),
        })),
      );
      this.ready = true;
      setTimeout(() => this.print(), 400); // opened from the detail page to print — open the dialog once
    } catch (err: any) {
      if (err?.status === 404) this.notFound = true;
    }
  }

  ngOnDestroy() {
    this.photos.forEach((p) => URL.revokeObjectURL(p.url));
  }

  print() {
    window.print();
  }
  close() {
    window.close();
  }
}
