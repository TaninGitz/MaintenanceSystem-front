import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import { SearchableOption, SearchableSelectComponent } from '../shared/searchable-select/searchable-select.component';
import { PartRow, blankRow } from '../shared/repair-parts';

const OTHER = -1;
interface PickPart {
  id: number;
  code: string;
  name: string;
  unit: string;
  match: 'type' | 'general' | 'other';
}

// Part rows (B13b) — shared by the "รออะไหล่" modal and the done form. Edits `rows` in place (the
// parent sends rowsToBody(rows)). The dropdown is every active part, those bound to the component's
// type first (API pickPartOptions); "อื่นๆ" = type name + unit.
@Component({
  selector: 'app-part-lines',
  standalone: true,
  imports: [FormsModule, SearchableSelectComponent],
  template: `
    <fieldset class="flex flex-col gap-2">
      <legend class="mb-1 text-sm font-semibold">{{ label }} <span class="font-normal text-muted">(ไม่บังคับ)</span></legend>
      @for (r of rows; track $index; let i = $index) {
        <div class="flex flex-col gap-2 rounded-2xl bg-soft p-3" [attr.aria-label]="'อะไหล่รายการที่ ' + (i + 1)">
          <app-searchable-select [options]="options" [value]="r.other ? OTHER : r.sparePartId" placeholder="พิมพ์รหัส / ชื่ออะไหล่" (valueChange)="pick(r, $event)" />
          @if (r.other) {
            <div class="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
              <input class="field h-11" [name]="'partOther' + i" maxlength="100" placeholder="ชื่ออะไหล่" aria-label="ชื่ออะไหล่ (อื่นๆ)" [(ngModel)]="r.partOther" />
              <input class="field h-11" [name]="'unitOther' + i" maxlength="20" placeholder="หน่วย" aria-label="หน่วย (อื่นๆ)" [(ngModel)]="r.unitOther" />
            </div>
          }
          <div class="flex items-center gap-2">
            <input class="field h-11 w-28 text-right font-mono" [name]="'qty' + i" inputmode="decimal" placeholder="จำนวน" aria-label="จำนวน" [(ngModel)]="r.qty" />
            <span class="text-sm text-muted">{{ unitOf(r) }}</span>
            <button type="button" class="ml-auto cursor-pointer text-sm font-semibold text-danger hover:underline" [attr.aria-label]="'ลบอะไหล่รายการที่ ' + (i + 1)" (click)="rows.splice(i, 1)">ลบ</button>
          </div>
        </div>
      }
      <button type="button" class="btn-ghost h-10 w-fit px-4 text-sm" (click)="rows.push(blank())">+ เพิ่มอะไหล่</button>
    </fieldset>
  `,
})
export class PartLinesComponent implements OnChanges {
  @Input({ required: true }) rows!: PartRow[];
  @Input() componentTypeId: number | null = null;
  @Input() label = 'อะไหล่';
  // parts already on the request — kept selectable even if deactivated since (the API allows them)
  @Input() known: { id: number; code: string; name: string; unit: string }[] = [];

  readonly OTHER = OTHER;
  options: SearchableOption[] = [];
  private parts: PickPart[] = [];
  blank = blankRow;

  constructor(private http: HttpClient) {}

  ngOnChanges(ch: SimpleChanges) {
    if (ch['componentTypeId'] || !this.options.length) this.load();
  }

  private load() {
    const params: Record<string, string> = { pick: '1' };
    if (this.componentTypeId) params['componentTypeId'] = String(this.componentTypeId);
    this.http.get<{ results: PickPart[] }>(config.apiServer + '/api/spare-part/list', { params }).subscribe({
      next: (res) => {
        const missing = this.known.filter((k) => !res.results.some((p) => p.id === k.id)).map((k) => ({ ...k, match: 'other' as const, inactive: true }));
        this.parts = [...res.results, ...missing];
        this.options = [
          ...missing.map((p) => ({ id: p.id, label: `${p.code} ${p.name}`, sublabel: p.unit + ' · ปิดใช้งานแล้ว (มีในใบนี้)' })),
          ...res.results.map((p) => ({ id: p.id, label: `${p.code} ${p.name}`, sublabel: p.unit + (p.match === 'type' ? ' · ตรงกับประเภท Component' : '') })),
          { id: OTHER, label: 'อื่นๆ (พิมพ์เอง)', sublabel: 'ไม่มีในรายการ' },
        ];
      },
    });
  }

  pick(r: PartRow, id: number | null) {
    r.other = id === OTHER;
    r.sparePartId = id === OTHER ? null : id;
  }

  unitOf(r: PartRow) {
    if (r.other) return '';
    return this.parts.find((p) => p.id === r.sparePartId)?.unit ?? '';
  }
}
