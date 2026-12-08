import { Component, EventEmitter, Input, Output } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';

/**
 * Reusable modal — CDK for behavior (focus trap + auto-focus for accessibility),
 * Tailwind for looks. No @angular/material. Usage:
 *
 *   <app-modal [open]="showModal" title="Edit" (close)="showModal = false">
 *     ...form fields...
 *   </app-modal>
 *
 * Escape and backdrop click both emit (close). cdkTrapFocus keeps Tab within the panel.
 *
 * Backdrop close needs BOTH mousedown and click on the backdrop itself: drag-selecting text
 * in an input and releasing outside the panel fires `click` on the common ancestor (the
 * backdrop), which used to close the modal mid-edit. Panel stopPropagation can't catch that.
 *
 * The mousedown handler must be a method that returns nothing: Angular calls preventDefault()
 * when a template listener's expression is `false`, and an inline assignment evaluates to the
 * assigned value — that cancelled every mousedown in the panel, so inputs wouldn't take focus.
 */
@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [A11yModule],
  template: `
    @if (open) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
        (mousedown)="onBackdropDown($event)"
        (click)="onBackdropClick($event)"
      >
        <div
          class="flex max-h-full w-full animate-fade-up flex-col rounded-[26px] bg-white shadow-xl"
          [class]="wide ? 'max-w-5xl' : 'max-w-lg'"
          cdkTrapFocus
          cdkTrapFocusAutoCapture
          (click)="$event.stopPropagation()"
          (keydown.escape)="close.emit()"
        >
          <div class="flex items-center justify-between px-6 pt-5 pb-2">
            <h3 class="text-xl font-bold">{{ title }}</h3>
            <button
              type="button"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-muted hover:bg-soft hover:text-ink"
              aria-label="ปิด"
              (click)="close.emit()"
            >
              &times;
            </button>
          </div>
          <!-- tall content (done form + parts, B13b) scrolls inside; the header stays -->
          <div class="min-h-0 overflow-y-auto px-6 pt-2 pb-6">
            <ng-content></ng-content>
          </div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  @Input() open = false;
  @Input() title = '';
  @Input() wide = false; // tables (e.g. import preview) — max-w-5xl instead of max-w-lg
  @Output() close = new EventEmitter<void>();

  pressedOnBackdrop = false;

  onBackdropDown(e: MouseEvent): void {
    this.pressedOnBackdrop = e.target === e.currentTarget;
  }

  onBackdropClick(e: MouseEvent): void {
    const onBackdrop = e.target === e.currentTarget;
    if (onBackdrop && this.pressedOnBackdrop) this.close.emit();
    this.pressedOnBackdrop = false;
  }
}
