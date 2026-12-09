import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { ComponentNode, componentPaths, doneFieldsOf } from '../shared/repair';
import { MAX_PHOTOS } from './photo-compress';
import { Code, DoneFields, RepairDetail } from './repair-types';
import { PartLinesComponent } from './part-lines.component';
import { PartRow, rowsFromPrefill, rowsToBody } from '../shared/repair-parts';

const OTHER = -1;
type Prefill = Pick<RepairDetail, 'impact' | 'machineId' | 'actualComponentId' | 'causeCodeId' | 'causeOther' | 'actionCodeId' | 'actionOther' | 'prevention' | 'parts'>;

// บันทึกการซ่อม (spec §6.4) — used in the detail page's modal (done / editDone) and inline on
// the technician job page (B8a). Loads the machine's components and the cause / action codes
// that fit the actual component's type (B4c pickOptions); emits the action body fields.
@Component({
  selector: 'app-repair-done-form',
  standalone: true,
  imports: [FormsModule, PartLinesComponent],
  template: `
    <form class="space-y-3" (ngSubmit)="submit()">
      <label class="flex flex-col gap-1.5">
        @if (isModify) {
          <span class="text-sm font-semibold">จุดที่ติดตั้ง <span class="font-normal text-muted">(ไม่บังคับ)</span></span>
        } @else {
          <span class="text-sm font-semibold">จุดเสียจริง <span class="text-danger">*</span></span>
        }
        <select class="field" name="actual" [(ngModel)]="v.actualComponentId" (ngModelChange)="loadCodes()">
          <option [ngValue]="null" [disabled]="!isModify">{{ isModify ? '— ไม่ระบุ —' : '— เลือก Component —' }}</option>
          @for (c of components; track c.id) {
            <option [ngValue]="c.id">{{ c.label }}</option>
          }
        </select>
        @if (loaded && !components.length && !isModify) {
          <span class="text-xs text-danger">เครื่องนี้ยังไม่มี Component — ให้ Supervisor เพิ่มที่ Master data ก่อน</span>
        }
      </label>
      @if (isModify) {
        <!-- B30 Job modify: no cause / action codes — just what was done (API: actionOther) -->
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">สิ่งที่ทำ <span class="text-danger">*</span></span>
          <textarea class="field min-h-[70px] py-3" name="modifyDone" maxlength="200" placeholder="เช่น ติดตั้งพัดลมเป่าชิ้นงาน 2 ตัว เดินสายไฟใหม่" [(ngModel)]="v.actionOther"></textarea>
        </label>
      }
      @for (g of isModify ? [] : groups; track g.key) {
        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-semibold" [attr.for]="idPrefix + g.key">{{ g.label }} <span class="text-danger">*</span></label>
          <select class="field" [id]="idPrefix + g.key" [name]="g.key" [(ngModel)]="v[g.codeKey]">
            <option [ngValue]="null" disabled>— เลือก{{ g.label }} —</option>
            @for (c of codes[g.key]; track c.id) {
              <option [ngValue]="c.id">{{ c.name }}</option>
            }
            <option [ngValue]="OTHER">อื่นๆ (พิมพ์เอง)</option>
          </select>
          @if (v[g.codeKey] === OTHER) {
            <input class="field" [name]="g.key + 'Other'" maxlength="200" [(ngModel)]="v[g.otherKey]" [placeholder]="'ระบุ' + g.label" />
          }
        </div>
      }
      <app-part-lines [rows]="partRows" [componentTypeId]="actualTypeId" [known]="knownParts" label="อะไหล่ที่ใช้" />
      @if (!isModify) {
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-semibold">มาตรการป้องกันการเกิดซ้ำ</span>
        <textarea class="field min-h-[70px] py-3" name="prevention" maxlength="1000" [(ngModel)]="v.prevention"></textarea>
      </label>
      }
      @if (withPhotos) {
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">{{ isModify ? 'รูปหลังทำ' : 'รูปหลังซ่อม' }} <span class="font-normal text-muted">(ไม่เกิน {{ maxPhotos }} รูป)</span></span>
          <input type="file" class="text-sm" accept="image/*" multiple (change)="pickPhotos($event)" />
        </label>
      }
      <div class="flex flex-wrap justify-end gap-2 pt-2">
        <!-- the job page puts "รออะไหล่" here -->
        <ng-content></ng-content>
        @if (showCancel) {
          <button type="button" class="btn-ghost" (click)="cancelled.emit()">ยกเลิก</button>
        }
        <button type="submit" class="btn-primary" [class]="wide ? 'h-12 flex-1' : ''" [disabled]="busy">{{ submitLabel }}</button>
      </div>
    </form>
  `,
})
export class RepairDoneFormComponent implements OnInit {
  @Input({ required: true }) prefill!: Prefill;
  @Input() withPhotos = true;
  @Input() busy = false;
  @Input() submitLabel = 'ซ่อมเสร็จ';
  @Input() showCancel = true; // the job page has no cancel — the form is the page
  @Input() wide = false; // big full-width submit on the phone job page
  @Input() idPrefix = 'code-';
  @Output() submitted = new EventEmitter<{ fields: DoneFields; photos: File[] }>();
  @Output() cancelled = new EventEmitter<void>();

  readonly OTHER = OTHER;
  readonly maxPhotos = MAX_PHOTOS;
  readonly groups = [
    { key: 'CAUSE', label: 'สาเหตุ', codeKey: 'causeCodeId', otherKey: 'causeOther' },
    { key: 'ACTION', label: 'การแก้ไข', codeKey: 'actionCodeId', otherKey: 'actionOther' },
  ] as const;
  v = { actualComponentId: null as number | null, causeCodeId: null as number | null, causeOther: '', actionCodeId: null as number | null, actionOther: '', prevention: '' };
  components: { id: number; label: string; componentTypeId: number | null }[] = [];
  codes: Record<string, Code[]> = { CAUSE: [], ACTION: [] };
  photos: File[] = [];
  loaded = false;
  partRows: PartRow[] = []; // B13b: used list, else every hold round merged (API parts.prefill)
  knownParts: { id: number; code: string; name: string; unit: string }[] = [];

  constructor(private http: HttpClient) {}

  ngOnInit() {
    const p = this.prefill;
    this.v = {
      actualComponentId: p.actualComponentId,
      causeCodeId: p.causeCodeId ?? (p.causeOther ? OTHER : null),
      causeOther: p.causeOther ?? '',
      actionCodeId: p.actionCodeId ?? (p.actionOther ? OTHER : null),
      actionOther: p.actionOther ?? '',
      prevention: p.prevention ?? '',
    };
    this.partRows = rowsFromPrefill(p.parts?.prefill);
    this.knownParts = (p.parts?.used ?? []).filter((u) => u.sparePart && u.sparePartId).map((u) => ({ id: u.sparePartId!, code: u.sparePart!.code, name: u.sparePart!.name, unit: u.sparePart!.unit }));
    this.http.get<{ results: ComponentNode[] }>(`${config.apiServer}/api/component/list`, { params: { machineId: String(p.machineId) } }).subscribe({
      next: (res) => {
        this.components = componentPaths(res.results);
        this.loaded = true;
        this.loadCodes();
      },
      error: (err) => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลด Component ไม่สำเร็จ', icon: 'error' }),
    });
  }

  get isModify() {
    return this.prefill.impact === 'MODIFY'; // B30 Job modify
  }

  get actualTypeId() {
    return this.components.find((c) => c.id === this.v.actualComponentId)?.componentTypeId ?? null;
  }

  // cause / action dropdowns follow the actual component's type (B4c pickOptions)
  private codeSeq: Record<string, number> = {};

  loadCodes() {
    if (this.isModify) return; // B30 — no cause / action codes
    const typeId = this.components.find((c) => c.id === this.v.actualComponentId)?.componentTypeId;
    for (const g of this.groups) {
      const params: Record<string, string> = { pick: '1', group: g.key };
      if (typeId) params['componentTypeId'] = String(typeId);
      const seq = (this.codeSeq[g.key] = (this.codeSeq[g.key] ?? 0) + 1); // B43: per group — a component picked before must not win
      this.http.get<{ results: Code[] }>(`${config.apiServer}/api/failure-code/list`, { params }).subscribe({
        next: (res) => {
          if (seq !== this.codeSeq[g.key]) return;
          this.codes = { ...this.codes, [g.key]: res.results };
          const cur = this.v[g.codeKey];
          if (cur != null && cur !== OTHER && !res.results.some((c) => c.id === cur)) this.v[g.codeKey] = null;
        },
      });
    }
  }

  pickPhotos(ev: Event) {
    this.photos = Array.from((ev.target as HTMLInputElement).files ?? []).filter((f) => f.type.startsWith('image/')).slice(0, MAX_PHOTOS);
  }

  submit() {
    const fields: DoneFields = { ...doneFieldsOf(this.v, this.prefill.impact), parts: rowsToBody(this.partRows) };
    this.submitted.emit({ fields, photos: this.withPhotos ? this.photos : [] });
  }
}
