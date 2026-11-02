import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface SearchableOption {
  id: any;
  label: string;
  sublabel?: string;
}

// Type-to-filter single select — a plain <select> doesn't scale once a list gets long.
// Renders the dropdown inline below the input (not position:absolute float) so it never gets
// clipped by a scrolling modal body (ModalComponent uses overflow-y-auto).
// Usage: <app-searchable-select [options]="opts" [value]="form.xId" (valueChange)="form.xId = $event" />
@Component({
  selector: 'app-searchable-select',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div>
      <input
        class="w-full rounded border border-slate-300 px-3 py-2 focus:border-sky-500 focus:outline-none"
        [placeholder]="placeholder"
        [(ngModel)]="query"
        (focus)="open = true"
        (input)="open = true"
        (blur)="onBlur()"
      />
      @if (open) {
        <div class="mt-1 max-h-48 overflow-y-auto rounded border border-slate-200 bg-white shadow">
          @for (opt of filtered(); track opt.id) {
            <button type="button" class="block w-full px-3 py-2 text-left text-sm hover:bg-sky-50" (mousedown)="select(opt)">
              {{ opt.label }}
              @if (opt.sublabel) {
                <span class="text-slate-400">— {{ opt.sublabel }}</span>
              }
            </button>
          } @empty {
            <div class="px-3 py-2 text-sm text-slate-400">No matches</div>
          }
        </div>
      }
    </div>
  `,
})
export class SearchableSelectComponent implements OnChanges {
  @Input() options: SearchableOption[] = [];
  @Input() value: any = null;
  @Input() placeholder = 'Search...';
  @Output() valueChange = new EventEmitter<any>();

  query = '';
  open = false;

  ngOnChanges() {
    this.syncDisplay();
  }

  filtered(): SearchableOption[] {
    const q = this.query.trim().toLowerCase();
    const source = q
      ? this.options.filter((o) => o.label.toLowerCase().includes(q) || (o.sublabel || '').toLowerCase().includes(q))
      : this.options;
    return source.slice(0, 50);
  }

  select(opt: SearchableOption) {
    this.value = opt.id;
    this.query = this.displayText(opt);
    this.open = false;
    this.valueChange.emit(opt.id);
  }

  // Delay so a (mousedown) on an option fires before blur closes the list; then snap the
  // displayed text back to the actual selection (in case the user typed but picked nothing).
  onBlur() {
    setTimeout(() => {
      this.open = false;
      this.syncDisplay();
    }, 150);
  }

  private syncDisplay() {
    const match = this.options.find((o) => o.id === this.value);
    this.query = match ? this.displayText(match) : '';
  }

  // Once selected, showing just `label` can be ambiguous when several options share one —
  // fold the sublabel in so the picked value stays identifiable.
  private displayText(opt: SearchableOption): string {
    return opt.sublabel ? `${opt.label} — ${opt.sublabel}` : opt.label;
  }
}
