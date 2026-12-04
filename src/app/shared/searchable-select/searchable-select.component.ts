import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition, Overlay } from '@angular/cdk/overlay';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';
import { filterOptions, moveActive } from './searchable-filter';

export interface SearchableOption {
  id: any;
  label: string;
  sublabel?: string;
}

let nextId = 0;

// Type-to-filter single select (combobox) — a plain <select> doesn't scale once a list gets long.
// The list floats in a CDK overlay attached to <body>: it doesn't push the form below it down,
// and it can't get clipped by a scrolling modal body (ModalComponent uses overflow-y-auto).
// Keyboard: ↑/↓ highlight, Enter picks (without submitting the surrounding form), Esc closes.
// Usage: <app-searchable-select [options]="opts" [value]="form.xId" (valueChange)="form.xId = $event" />
@Component({
  selector: 'app-searchable-select',
  standalone: true,
  imports: [FormsModule, CdkConnectedOverlay, CdkOverlayOrigin, IconComponent],
  template: `
    <div class="relative" cdkOverlayOrigin #origin="cdkOverlayOrigin">
      <app-icon name="search" class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
      <input
        class="field"
        style="padding-left: 2.75rem; padding-right: 2.5rem"
        role="combobox"
        autocomplete="off"
        aria-autocomplete="list"
        [attr.aria-expanded]="open"
        [attr.aria-controls]="listId"
        [attr.aria-activedescendant]="active >= 0 ? listId + '-' + active : null"
        [placeholder]="placeholder"
        [ngModel]="query"
        (ngModelChange)="onQuery($event, origin)"
        (focus)="openList(origin)"
        (click)="openList(origin)"
        (keydown)="onKey($event, origin)"
        (blur)="onBlur()"
      />
      <app-icon
        name="chevron"
        class="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted transition"
        [class.rotate-180]="open"
      />
    </div>
    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="open"
      [cdkConnectedOverlayWidth]="width"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayScrollStrategy]="scrollStrategy"
      (detach)="open = false"
    >
      <div
        [id]="listId"
        role="listbox"
        (mousedown)="$event.preventDefault()"
        class="max-h-64 w-full overflow-y-auto rounded-2xl border border-line bg-white py-1 shadow-card"
      >
        @for (opt of results; track opt.id; let i = $index) {
          <button
            type="button"
            role="option"
            tabindex="-1"
            [id]="listId + '-' + i"
            [attr.aria-selected]="opt.id === value"
            class="block w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-primary-tint"
            [class.bg-primary-tint]="i === active"
            [class.font-semibold]="opt.id === value"
            (mousedown)="$event.preventDefault(); select(opt)"
            (mouseenter)="active = i"
          >
            {{ opt.label }}
            @if (opt.sublabel) {
              <span class="text-muted">— {{ opt.sublabel }}</span>
            }
          </button>
        } @empty {
          <div class="px-3 py-2 text-sm text-muted">ไม่พบรายการ</div>
        }
      </div>
    </ng-template>
  `,
})
export class SearchableSelectComponent implements OnChanges {
  @Input() options: SearchableOption[] = [];
  @Input() value: any = null;
  @Input() placeholder = 'ค้นหา...';
  @Output() valueChange = new EventEmitter<any>();

  readonly listId = `ss-list-${nextId++}`;
  readonly scrollStrategy = inject(Overlay).scrollStrategies.reposition();
  // Below the input; flip above when there's no room (e.g. near the bottom on a phone).
  readonly positions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  ];

  query = '';
  open = false;
  width = 0;
  active = -1;
  results: SearchableOption[] = [];
  // Typing replaces the shown selection text; until then, an open list shows everything.
  private typed = false;

  // Don't clobber what the user is typing when only `options` changes while the list is open
  // (e.g. a parent passing a getter that builds a fresh array each change-detection pass).
  ngOnChanges(ch: SimpleChanges) {
    if (ch['value'] || !this.open) this.syncDisplay();
    this.refresh();
  }

  openList(origin: CdkOverlayOrigin) {
    if (this.open) return;
    this.width = origin.elementRef.nativeElement.getBoundingClientRect().width;
    this.typed = false;
    this.refresh();
    this.active = this.results.findIndex((o) => o.id === this.value);
    this.open = true;
  }

  onQuery(q: string, origin: CdkOverlayOrigin) {
    this.query = q;
    this.openList(origin);
    this.typed = true;
    this.refresh();
    this.active = this.results.length ? 0 : -1;
  }

  onKey(e: KeyboardEvent, origin: CdkOverlayOrigin) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.open) return this.openList(origin);
      this.active = moveActive(this.active, e.key === 'ArrowDown' ? 1 : -1, this.results.length);
      this.scrollActiveIntoView();
    } else if (e.key === 'Enter' && this.open) {
      e.preventDefault(); // don't submit the surrounding form
      const opt = this.results[this.active];
      if (opt) this.select(opt);
    } else if (e.key === 'Escape' && this.open) {
      e.preventDefault();
      this.close();
    }
  }

  select(opt: SearchableOption) {
    this.value = opt.id;
    this.query = this.displayText(opt);
    this.open = false;
    this.valueChange.emit(opt.id);
  }

  // Delay so a click on an option (or the list's scrollbar) settles before closing; then snap
  // the displayed text back to the actual selection (in case the user typed but picked nothing).
  onBlur() {
    setTimeout(() => this.close(), 150);
  }

  private close() {
    this.open = false;
    this.syncDisplay();
  }

  private refresh() {
    this.results = filterOptions(this.options, this.typed ? this.query : '');
  }

  private scrollActiveIntoView() {
    document.getElementById(`${this.listId}-${this.active}`)?.scrollIntoView({ block: 'nearest' });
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
