import { Component, EventEmitter, Input, Output } from '@angular/core';

// Prev/Next pager — server-side: the parent owns `page` and refetches on (pageChange),
// this component is just the control (it does not slice data itself).
// Usage: <app-pagination [page]="page" [totalPages]="totalPages" [total]="total" (pageChange)="onPageChange($event)" />
@Component({
  selector: 'app-pagination',
  standalone: true,
  template: `
    <div class="flex flex-col items-center justify-between gap-2 border-t border-slate-200 px-1 py-3 text-sm text-slate-600 sm:flex-row">
      <span>ทั้งหมด {{ total }} รายการ</span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          title="หน้าก่อนหน้า"
          class="rounded border border-slate-300 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
          [disabled]="page <= 1"
          (click)="pageChange.emit(page - 1)"
        >
          &larr; ก่อนหน้า
        </button>
        <span>หน้า {{ page }} / {{ totalPages || 1 }}</span>
        <button
          type="button"
          title="หน้าถัดไป"
          class="rounded border border-slate-300 px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
          [disabled]="page >= totalPages"
          (click)="pageChange.emit(page + 1)"
        >
          ถัดไป &rarr;
        </button>
      </div>
    </div>
  `,
})
export class PaginationComponent {
  @Input() page = 1;
  @Input() totalPages = 1;
  @Input() total = 0;
  @Output() pageChange = new EventEmitter<number>();
}
