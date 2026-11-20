import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';
import { formatDMY, parseDMY } from '../date-format';

// Date field shown/typed as DD/MMM/YYYY (05/Dec/2026) whatever the device locale, with a
// button that opens the browser's own calendar picker. Value = 'YYYY-MM-DD' or null when
// the typed text isn't a real date (the parent decides what to say).
// Usage: <app-date-input [value]="form.date" (valueChange)="form.date = $event" />
@Component({
  selector: 'app-date-input',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="relative flex gap-2">
      <input
        class="field min-w-0 flex-1 font-mono"
        placeholder="DD/MMM/YYYY"
        [attr.aria-label]="label"
        [attr.aria-invalid]="invalid || null"
        [class.!border-danger]="invalid"
        [ngModel]="text"
        (ngModelChange)="typed($event)"
        [ngModelOptions]="{ standalone: true }"
        (blur)="tidy()"
      />
      <button type="button" class="btn-ghost h-11 w-11 shrink-0 p-0" aria-label="เลือกจากปฏิทิน" (click)="openPicker()">
        <app-icon name="calendar" class="h-5 w-5" />
      </button>
      <!-- the native picker only; kept rendered (not display:none) so showPicker() works -->
      <input #picker type="date" class="pointer-events-none absolute right-0 bottom-0 h-px w-px opacity-0" tabindex="-1" aria-hidden="true" [value]="value ?? ''" (change)="picked(picker.value)" />
    </div>
    @if (invalid) {
      <span class="mt-1 block text-xs text-danger">รูปแบบ DD/MMM/YYYY เช่น 05/Dec/2026</span>
    }
  `,
})
export class DateInputComponent implements OnChanges {
  @Input() value: string | null = null;
  @Input() label = 'วันที่';
  @Output() valueChange = new EventEmitter<string | null>();
  @ViewChild('picker') picker!: ElementRef<HTMLInputElement>;
  text = '';
  invalid = false;

  ngOnChanges() {
    // parent set a new value (open modal / picker) → show it; keep the user's half-typed text otherwise
    if (this.value !== parseDMY(this.text)) {
      this.text = formatDMY(this.value);
      this.invalid = false;
    }
  }

  typed(t: string) {
    this.text = t;
    const iso = parseDMY(t);
    this.invalid = !!t.trim() && !iso;
    this.value = iso;
    this.valueChange.emit(iso);
  }

  tidy() {
    if (this.value) this.text = formatDMY(this.value); // "5/dec/2026" → "05/Dec/2026"
  }

  picked(iso: string) {
    if (!iso) return;
    this.value = iso;
    this.text = formatDMY(iso);
    this.invalid = false;
    this.valueChange.emit(iso);
  }

  openPicker() {
    const el = this.picker.nativeElement;
    try {
      el.showPicker();
    } catch {
      el.focus(); // older browsers: at least focus the native field
    }
  }
}
