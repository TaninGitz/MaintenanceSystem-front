import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { changedSettings, groupSettings, SettingForm, SettingGroup, SettingRow } from '../shared/settings';

interface SettingsRes {
  groups: SettingGroup[];
  results: SettingRow[];
}

// ค่าระบบ (B12d) — setting.manage (ADMIN). The API owns ranges/defaults/rules (utils/settingDefs);
// this page shows them, sends only what changed, and shows the API's message per field.
@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">ค่าระบบ</h2>
        <span class="text-sm text-muted">ค่าใหม่มีผลทันทีกับทุกใบ (รวมใบที่ค้างอยู่) · เวลาออกจากระบบมีผลตั้งแต่ login ครั้งถัดไป</span>
      </div>

      @if (!rows.length) {
        <section class="card animate-fade-up p-10 text-center text-muted">{{ loading ? 'กำลังโหลด...' : 'โหลดค่าระบบไม่สำเร็จ' }}</section>
      } @else {
        <form class="flex flex-col gap-4" (ngSubmit)="save()">
          @for (g of grouped; track g.key) {
            <section class="card animate-fade-up p-5" [attr.aria-label]="g.label">
              <h3 class="mb-3 text-lg font-bold">{{ g.label }}</h3>
              <div class="flex flex-col divide-y divide-line">
                @for (s of g.items; track s.key) {
                  <div class="grid grid-cols-[minmax(0,1fr)] items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <label [for]="'set-' + s.key" class="flex flex-col">
                      <span class="text-sm font-semibold">{{ s.label }}</span>
                      <span class="text-xs text-muted">
                        {{ s.min }}–{{ s.max }} {{ s.unit }} · ค่าเริ่มต้น {{ s.default }} {{ s.unit }}
                        @if (s.value !== s.default) {<span class="font-semibold text-hold-ink"> · ปรับจากค่าเริ่มต้น</span>}
                      </span>
                    </label>
                    <div class="flex items-center gap-2">
                      <input
                        class="field h-11 w-28 text-right font-mono"
                        type="number"
                        inputmode="numeric"
                        [id]="'set-' + s.key"
                        [name]="s.key"
                        [min]="s.min"
                        [max]="s.max"
                        step="1"
                        [class.border-danger]="!!errors[s.key]"
                        [(ngModel)]="form[s.key]"
                      />
                      <span class="w-12 text-sm text-muted">{{ s.unit }}</span>
                      <button type="button" class="btn-ghost h-9 px-2 text-xs" [disabled]="form[s.key] == s.default" [attr.aria-label]="'ใช้ค่าเริ่มต้น ' + s.label" (click)="form[s.key] = s.default">ค่าเริ่มต้น</button>
                    </div>
                    @if (errors[s.key]) {
                      <p class="text-sm text-danger sm:col-span-2" role="alert">{{ errors[s.key] }}</p>
                    }
                  </div>
                }
              </div>
            </section>
          }

          <div class="sticky bottom-0 flex animate-fade-up flex-wrap items-center justify-end gap-3 bg-page/90 py-3 backdrop-blur">
            <span class="mr-auto text-sm text-muted">{{ changedCount ? 'แก้ไข ' + changedCount + ' ค่า ยังไม่บันทึก' : 'ไม่มีการเปลี่ยนแปลง' }}</span>
            <button type="button" class="btn-ghost h-11 px-5 text-sm" [disabled]="!changedCount || busy" (click)="revert()">ยกเลิกการแก้ไข</button>
            <button type="submit" class="btn-primary h-11 px-6 text-sm" [disabled]="!changedCount || busy">{{ busy ? 'กำลังบันทึก...' : 'บันทึก' }}</button>
          </div>
        </form>
      }
    </div>
  `,
})
export class SettingsPageComponent implements OnInit {
  rows: SettingRow[] = [];
  groups: SettingGroup[] = [];
  form: SettingForm = {};
  errors: Record<string, string> = {};
  loading = false;
  busy = false;

  constructor(private http: HttpClient) {}

  get grouped() {
    return groupSettings(this.groups, this.rows);
  }
  get changedCount() {
    return Object.keys(changedSettings(this.rows, this.form)).length;
  }

  ngOnInit() {
    this.loading = true;
    this.http.get<SettingsRes>(config.apiServer + '/api/setting').subscribe({
      next: (r) => {
        this.apply(r);
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดค่าระบบไม่สำเร็จ', icon: 'error' });
      },
    });
  }

  revert() {
    this.form = Object.fromEntries(this.rows.map((r) => [r.key, r.value]));
    this.errors = {};
  }

  async save() {
    const body = changedSettings(this.rows, this.form);
    if (!Object.keys(body).length) return;
    this.busy = true;
    this.errors = {};
    try {
      this.apply(await firstValueFrom(this.http.put<SettingsRes>(config.apiServer + '/api/setting', body)));
      AppSwal.fire({ title: 'บันทึกแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
    } catch (err: any) {
      if (err.error?.errors) this.errors = err.error.errors;
      else AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'บันทึกไม่สำเร็จ', icon: 'error' });
    } finally {
      this.busy = false;
    }
  }

  private apply(r: SettingsRes) {
    this.groups = r.groups;
    this.rows = r.results;
    this.revert();
  }
}
