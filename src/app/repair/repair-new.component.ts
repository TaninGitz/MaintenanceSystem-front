import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { SearchableSelectComponent, SearchableOption } from '../shared/searchable-select/searchable-select.component';
import { lineLabel } from '../shared/master-label';
import { repairStatusBadge } from '../shared/status-badge';
import { ComponentNode, IMPACTS, componentPaths, fromLocalInput, reportMissing, symptomText, toLocalInput } from '../shared/repair';
import { MAX_PHOTOS, photosForm } from './photo-compress';
import { parseHHmm } from '../shared/date-format';
import { DateInputComponent } from '../shared/date-input/date-input.component';

interface Machine { id: number; code: string; name: string; line: { code: string; name: string; status: string } }
interface Code { id: number; code: string; name: string }
interface OpenReq { id: number; code: string; status: string; impact: string; symptomOther: string | null; symptomCode: { name: string } | null }

const OTHER = -1; // "อื่นๆ" in the symptom select

// แจ้งซ่อม (B6b, spec §6.3) — basic form; the tablet/phone-optimised version is B8.
// ?machine=<code> preselects the machine (from the QR landing page).
@Component({
  selector: 'app-repair-new',
  standalone: true,
  imports: [FormsModule, RouterLink, SearchableSelectComponent, DateInputComponent],
  template: `
    <div class="mx-auto flex max-w-2xl flex-col gap-4">
      <div class="flex animate-fade-up items-center gap-3">
        <a [routerLink]="backLink" class="btn-ghost h-10 w-10 p-0" aria-label="กลับ">‹</a>
        <h2 class="page-title">แจ้งซ่อม</h2>
      </div>

      @if (created; as c) {
        <section class="card animate-fade-up p-8 text-center" aria-label="แจ้งซ่อมเรียบร้อย">
          <p class="text-2xl font-bold text-success-ink">แจ้งซ่อมเรียบร้อย</p>
          <p class="mt-2 font-mono text-3xl font-bold">{{ c.code }}</p>
          <p class="mt-2 text-muted">ติดตามสถานะได้ที่{{ fromLine ? 'หน้าไลน์' : 'หน้ารายละเอียดใบ' }}</p>
          @if (c.photoNote) {
            <p class="mt-3 rounded-2xl bg-warn-tint px-4 py-2 text-sm text-warn-ink">{{ c.photoNote }}</p>
          }
          <div class="mt-6 grid gap-2" [class.sm:grid-cols-2]="fromLine">
            @if (fromLine) {
              <a class="btn-primary h-12" routerLink="/app/line">กลับหน้าไลน์</a>
            }
            <a class="h-12" [class]="fromLine ? 'btn-ghost' : 'btn-primary'" [routerLink]="['/app/repairs', c.id]">ดูใบแจ้งซ่อม</a>
          </div>
        </section>
      } @else {
      <form class="card animate-fade-up space-y-5 p-5" (ngSubmit)="submit()">
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">เครื่องจักร <span class="text-danger">*</span></span>
          @if (machine) {
            <div class="flex items-center gap-3 rounded-2xl bg-soft px-4 py-3">
              <span class="min-w-0 flex-1">
                <span class="font-mono font-bold">{{ machine.code }}</span> · {{ machine.name }}
                <span class="block text-sm text-muted">{{ lineText }}</span>
              </span>
              <button type="button" class="cursor-pointer text-sm font-semibold text-primary hover:underline" (click)="clearMachine()">เปลี่ยน</button>
            </div>
          } @else {
            <app-searchable-select [options]="machineOptions" [value]="null" placeholder="พิมพ์รหัส / ชื่อเครื่อง" (valueChange)="pickMachine($event)" />
          }
        </div>

        <fieldset>
          <legend class="mb-1.5 text-sm font-semibold">ผลกระทบ <span class="text-danger">*</span></legend>
          <div class="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
            @for (i of impacts; track i.key) {
              <label
                class="flex cursor-pointer flex-col rounded-2xl border-2 px-4 py-3 transition"
                [class]="impact === i.key ? (i.key === 'LINE_STOP' ? 'border-danger bg-danger-tint' : 'border-primary bg-primary-tint') : 'border-line hover:bg-soft'"
              >
                <input type="radio" class="sr-only" name="impact" [value]="i.key" [(ngModel)]="impact" />
                <span class="font-semibold" [class.text-danger]="i.key === 'LINE_STOP'">{{ i.label }}</span>
                <span class="text-xs text-muted">{{ i.hint }}</span>
              </label>
            }
          </div>
        </fieldset>

        @if (!isModify) {
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">เวลาเครื่องหยุด / เริ่มผิดปกติ <span class="text-danger">*</span> @if (maxBackHours) {<span class="font-normal text-muted">(ย้อนได้ไม่เกิน {{ maxBackHours }} ชม.)</span>}</span>
          <!-- DD/MMM/YYYY + 24-hour HH:mm whatever the device locale (user 2026-11-20) -->
          <div class="grid grid-cols-[minmax(0,1fr)_110px] items-start gap-2">
            <app-date-input label="วันที่เครื่องหยุด" [value]="stoppedDate" (valueChange)="stoppedDate = $event" />
            <input
              class="field text-center font-mono"
              name="stoppedTime"
              inputmode="numeric"
              placeholder="HH:mm"
              maxlength="5"
              aria-label="เวลาเครื่องหยุด (24 ชม.)"
              [class.!border-danger]="stoppedTime && !timeOk"
              [(ngModel)]="stoppedTime"
            />
          </div>
        </div>
        }

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ isModify ? 'จุดที่ติดตั้ง' : 'จุดที่เสีย' }} <span class="font-normal text-muted">(ไม่บังคับ — ไม่แน่ใจก็เว้นไว้)</span></span>
          <select class="field" name="component" [(ngModel)]="componentId" (ngModelChange)="loadSymptoms()" [disabled]="!machine">
            <option [ngValue]="null">— ไม่ระบุ —</option>
            @for (c of components; track c.id) {
              <option [ngValue]="c.id">{{ c.label }}</option>
            }
          </select>
        </label>

        @if (!isModify) {
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-semibold" for="symptom">อาการ <span class="text-danger">*</span></label>
          <select id="symptom" class="field" name="symptom" [(ngModel)]="symptomId">
            <option [ngValue]="null" disabled>— เลือกอาการ —</option>
            @for (s of symptoms; track s.id) {
              <option [ngValue]="s.id">{{ s.name }}</option>
            }
            <option [ngValue]="OTHER">อื่นๆ (พิมพ์เอง)</option>
          </select>
          @if (symptomId === OTHER) {
            <input class="field" name="symptomOther" maxlength="200" placeholder="อธิบายอาการสั้นๆ" [(ngModel)]="symptomOther" />
          }
        </div>
        }

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ isModify ? 'รายละเอียดงาน' : 'รายละเอียด' }} @if (isModify) {<span class="text-danger">*</span>}</span>
          <textarea class="field min-h-[90px] py-3" name="detail" maxlength="1000" [placeholder]="isModify ? 'ต้องการติดตั้ง/ดัดแปลงอะไร ที่ตรงไหน เช่น ติดตั้งพัดลมเป่าชิ้นงานที่ทางออกแม่พิมพ์' : ''" [(ngModel)]="detail"></textarea>
        </label>

        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">รูป <span class="font-normal text-muted">(ไม่เกิน {{ maxPhotos }} รูป)</span></span>
          <div class="flex flex-wrap gap-2">
            @for (p of previews; track p; let i = $index) {
              <div class="relative h-20 w-20 overflow-hidden rounded-xl bg-soft">
                <img [src]="p" alt="" class="h-full w-full object-cover" />
                <button type="button" class="absolute top-1 right-1 h-6 w-6 cursor-pointer rounded-full bg-ink/70 text-xs text-white" [attr.aria-label]="'ลบรูป ' + (i + 1)" (click)="removePhoto(i)">✕</button>
              </div>
            }
            @if (photos.length < maxPhotos) {
              <label class="flex h-20 w-20 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-line text-2xl text-muted hover:bg-soft">
                +
                <input type="file" class="hidden" accept="image/*" multiple (change)="addPhotos($event)" />
              </label>
            }
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <a [routerLink]="backLink" class="btn-ghost">ยกเลิก</a>
          <button type="submit" class="btn-primary" [disabled]="saving">{{ saving ? 'กำลังส่ง...' : 'ส่งใบแจ้งซ่อม' }}</button>
        </div>
      </form>
      }
    </div>
  `,
})
export class RepairNewComponent implements OnInit {
  readonly impacts = IMPACTS;
  readonly OTHER = OTHER;
  readonly maxPhotos = MAX_PHOTOS;
  machines: Machine[] = [];
  machine: Machine | null = null;
  machineOptions: SearchableOption[] = [];
  components: { id: number; label: string; componentTypeId: number | null }[] = [];
  symptoms: Code[] = [];
  impact: string | null = null;
  // Bangkok "now" split into the date field (YYYY-MM-DD) and the 24-hour time field
  private readonly nowLocal = toLocalInput(new Date());
  stoppedDate: string | null = this.nowLocal.slice(0, 10);
  stoppedTime = this.nowLocal.slice(11, 16);
  componentId: number | null = null;
  symptomId: number | null = null;
  symptomOther = '';
  detail = '';
  photos: File[] = [];
  previews: string[] = [];
  saving = false;
  maxBackHours: number | null = null; // system setting STOPPED_AT_MAX_BACK_HOURS (B12d) — the API enforces it
  created: { id: number; code: string; photoNote: string } | null = null; // success screen (mockup, B8b)
  // opened from the line screen (B8b) → back / cancel / done go there
  readonly fromLine: boolean;
  readonly backLink: string;

  constructor(private http: HttpClient, private route: ActivatedRoute) {
    this.fromLine = route.snapshot.queryParamMap.get('from') === 'line';
    this.backLink = this.fromLine ? '/app/line' : '/app/repairs';
  }

  get timeOk() {
    return !!parseHHmm(this.stoppedTime);
  }
  get isModify() {
    return this.impact === 'MODIFY'; // B30 Job modify — not a Breakdown, no stop time / symptom
  }
  get lineText() {
    return lineLabel(this.machine?.line);
  }

  ngOnInit() {
    this.http.get<{ STOPPED_AT_MAX_BACK_HOURS: number }>(config.apiServer + '/api/setting/public').subscribe({ next: (r) => (this.maxBackHours = r.STOPPED_AT_MAX_BACK_HOURS) });
    this.http.get<{ results: Machine[] }>(config.apiServer + '/api/machine/list').subscribe({
      next: (res) => {
        this.machines = res.results;
        // a plain field, not a getter: a fresh array each change-detection pass would make
        // the select's ngOnChanges fire every time and wipe what the user is typing
        this.machineOptions = this.machines.map((m) => ({ id: m.id, label: `${m.code} · ${m.name}`, sublabel: lineLabel(m.line) }));
        const code = this.route.snapshot.queryParamMap.get('machine');
        const m = code ? this.machines.find((x) => x.code === code) : undefined;
        if (m) this.pickMachine(m.id);
      },
      error: (err) => this.error(err, 'โหลดรายการเครื่องไม่สำเร็จ'),
    });
    this.loadSymptoms();
  }

  pickMachine(id: number) {
    this.machine = this.machines.find((m) => m.id === id) ?? null;
    this.componentId = null;
    this.components = [];
    if (!this.machine) return;
    this.http.get<{ results: ComponentNode[] }>(config.apiServer + '/api/component/list', { params: { machineId: String(id) } }).subscribe({
      next: (res) => (this.components = componentPaths(res.results)),
      error: (err) => this.error(err, 'โหลด Component ไม่สำเร็จ'),
    });
    this.loadSymptoms();
  }

  clearMachine() {
    this.machine = null;
    this.components = [];
    this.componentId = null;
    this.loadSymptoms();
  }

  // general symptoms + those bound to the picked component's type (B4c pickOptions)
  private symptomSeq = 0;

  loadSymptoms() {
    const typeId = this.components.find((c) => c.id === this.componentId)?.componentTypeId;
    const params: Record<string, string> = { pick: '1', group: 'SYMPTOM' };
    if (typeId) params['componentTypeId'] = String(typeId);
    const seq = ++this.symptomSeq; // B43: options of a component picked before must not win
    this.http.get<{ results: Code[] }>(config.apiServer + '/api/failure-code/list', { params }).subscribe({
      next: (res) => {
        if (seq !== this.symptomSeq) return;
        this.symptoms = res.results;
        if (this.symptomId !== OTHER && !this.symptoms.some((s) => s.id === this.symptomId)) this.symptomId = null;
      },
      error: (err) => this.error(err, 'โหลดรายการอาการไม่สำเร็จ'),
    });
  }

  addPhotos(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter((f) => f.type.startsWith('image/'));
    input.value = '';
    for (const f of files.slice(0, MAX_PHOTOS - this.photos.length)) {
      this.photos.push(f);
      this.previews.push(URL.createObjectURL(f));
    }
  }

  removePhoto(i: number) {
    URL.revokeObjectURL(this.previews[i]);
    this.photos.splice(i, 1);
    this.previews.splice(i, 1);
  }

  async submit(confirmDuplicate = false) {
    const time = parseHHmm(this.stoppedTime);
    const stoppedAt = this.stoppedDate && time ? fromLocalInput(`${this.stoppedDate}T${time}`) : null;
    const hasSymptom = this.symptomId != null && (this.symptomId !== OTHER || !!this.symptomOther.trim());
    const missing = reportMissing({ hasMachine: !!this.machine, impact: this.impact, stoppedAt, hasSymptom, detail: this.detail });
    if (missing) {
      AppSwal.fire({ title: missing, icon: 'warning' });
      return;
    }
    const body = {
      machineId: this.machine!.id,
      impact: this.impact,
      stoppedAt: this.isModify ? null : stoppedAt,
      symptomCodeId: this.isModify || this.symptomId === OTHER ? null : this.symptomId,
      symptomOther: !this.isModify && this.symptomId === OTHER ? this.symptomOther : null,
      reportedComponentId: this.componentId,
      detail: this.detail,
      confirmDuplicate,
    };
    this.saving = true;
    try {
      const res = await firstValueFrom(this.http.post<{ result: { id: number; code: string } }>(config.apiServer + '/api/repair/create', body));
      let photoNote = '';
      if (this.photos.length) {
        try {
          await firstValueFrom(this.http.post(`${config.apiServer}/api/repair/${res.result.id}/attachment?stage=REPORT`, await photosForm(this.photos)));
        } catch (e: any) {
          photoNote = ` (แต่แนบรูปไม่สำเร็จ: ${e?.error?.message || e?.message || 'ลองแนบใหม่ที่หน้ารายละเอียด'})`;
        }
      }
      this.saving = false;
      this.created = { id: res.result.id, code: res.result.code, photoNote: photoNote ? 'ส่งใบแล้ว' + photoNote : '' };
    } catch (err: any) {
      this.saving = false;
      const open: OpenReq[] = err.error?.openRequests ?? [];
      if (err.status === 409 && err.error?.error === 'DUPLICATE_OPEN') {
        const r = await AppSwal.fire({
          title: 'เครื่องนี้มีใบแจ้งซ่อมค้างอยู่',
          html: this.openList(open) + '<p style="margin-top:.75rem">ถ้าเป็นอาการเดียวกัน ไม่ต้องแจ้งซ้ำ</p>',
          icon: 'warning',
          showCancelButton: true,
          confirmButtonText: 'เป็นอาการใหม่ แจ้งเพิ่ม',
          cancelButtonText: 'ไม่แจ้ง',
        });
        if (r.isConfirmed) await this.submit(true);
        return;
      }
      if (err.error?.error === 'LINE_STOP_OPEN') {
        AppSwal.fire({ title: 'แจ้ง Line stop ซ้ำไม่ได้', html: `<p>${err.error.message}</p>` + this.openList(open), icon: 'error' });
        return;
      }
      this.error(err, 'ส่งใบแจ้งซ่อมไม่สำเร็จ');
    }
  }

  // Thai text from the API is escaped before going into the popup's HTML.
  private openList(open: OpenReq[]) {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    return (
      '<ul style="text-align:left;margin-top:.5rem">' +
      open
        .map((o) => `<li><a href="app/repairs/${o.id}" target="_blank" style="font-weight:600">${esc(o.code)}</a> · ${esc(repairStatusBadge(o.status).label)} · ${esc(symptomText(o))}</li>`)
        .join('') +
      '</ul>'
    );
  }

  private error(err: { error?: { message?: string; error?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || err.error?.error || fallback, icon: 'error' });
  }
}
