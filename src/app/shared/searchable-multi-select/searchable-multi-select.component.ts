import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SearchableOption } from '../searchable-select/searchable-select.component';

// Multi-select sibling of SearchableSelectComponent — same type-to-filter, dropdown-inline-
// below-input approach (never position:absolute, so it can't get clipped by a scrolling modal
// body), but picks accumulate as removable chips instead of replacing a single value. Use
// wherever a modal would otherwise be "scroll a giant checkbox list" (e.g. group members).
// Usage: <app-searchable-multi-select [options]="opts" [value]="ids" (valueChange)="ids = $event" />
@Component({
  selector: 'app-searchable-multi-select',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div>
      @if (selectedOptions().length > 0) {
        <div class="mb-2 flex flex-wrap gap-1.5">
          @for (opt of selectedOptions(); track opt.id) {
            <span class="inline-flex items-center gap-1 rounded-full bg-primary-tint px-2.5 py-1 text-xs font-semibold text-primary">
              {{ opt.label }}
              <button type="button" title="เอาออก" class="text-primary/60 hover:text-primary" (click)="remove(opt.id)">&times;</button>
            </span>
          }
        </div>
      }
      <input
        class="field"
        [placeholder]="placeholder"
        [(ngModel)]="query"
        (focus)="open = true"
        (input)="open = true"
        (blur)="onBlur()"
      />
      @if (open) {
        <div class="mt-1 max-h-48 overflow-y-auto rounded-2xl border border-line bg-white py-1 shadow-card">
          @for (opt of filtered(); track opt.id) {
            <button type="button" class="block w-full px-3 py-2 text-left text-sm hover:bg-primary-tint" (mousedown)="select(opt)">
              {{ opt.label }}
              @if (opt.sublabel) {
                <span class="text-muted">— {{ opt.sublabel }}</span>
              }
            </button>
          } @empty {
            <div class="px-3 py-2 text-sm text-muted">ไม่พบรายการ</div>
          }
        </div>
      }
    </div>
  `,
})
export class SearchableMultiSelectComponent {
  @Input() options: SearchableOption[] = [];
  @Input() value: any[] = [];
  @Input() placeholder = 'พิมพ์เพื่อค้นหา...';
  @Output() valueChange = new EventEmitter<any[]>();

  query = '';
  open = false;

  selectedOptions(): SearchableOption[] {
    const picked = new Set(this.value);
    return this.options.filter((o) => picked.has(o.id));
  }

  // Already-picked options drop out of the suggestion list — no point offering to add them twice.
  filtered(): SearchableOption[] {
    const picked = new Set(this.value);
    const remaining = this.options.filter((o) => !picked.has(o.id));
    const q = this.query.trim().toLowerCase();
    const matched = q
      ? remaining.filter((o) => o.label.toLowerCase().includes(q) || (o.sublabel || '').toLowerCase().includes(q))
      : remaining;
    return matched.slice(0, 50);
  }

  select(opt: SearchableOption) {
    this.value = [...this.value, opt.id];
    this.query = '';
    this.valueChange.emit(this.value);
  }

  remove(id: any) {
    this.value = this.value.filter((v) => v !== id);
    this.valueChange.emit(this.value);
  }

  // Delay so a (mousedown) on a suggestion fires before blur closes the dropdown.
  onBlur() {
    setTimeout(() => (this.open = false), 150);
  }
}
