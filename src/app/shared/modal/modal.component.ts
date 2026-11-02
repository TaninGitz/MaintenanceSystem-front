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
 */
@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [A11yModule],
  template: `
    @if (open) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        (click)="close.emit()"
      >
        <div
          class="w-full max-w-lg rounded-lg bg-white shadow-xl"
          cdkTrapFocus
          cdkTrapFocusAutoCapture
          (click)="$event.stopPropagation()"
          (keydown.escape)="close.emit()"
        >
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h3 class="text-lg font-semibold text-slate-800">{{ title }}</h3>
            <button
              type="button"
              class="text-slate-400 hover:text-slate-600"
              aria-label="Close"
              (click)="close.emit()"
            >
              &times;
            </button>
          </div>
          <div class="px-5 py-4">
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
  @Output() close = new EventEmitter<void>();
}
