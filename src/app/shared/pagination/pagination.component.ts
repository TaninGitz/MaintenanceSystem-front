import { Component, EventEmitter, Input, Output } from '@angular/core';

// Prev/Next pager — server-side: the parent owns `page` and refetches on (pageChange),
// this component is just the control (it does not slice data itself).
// Usage: <app-pagination [page]="page" [totalPages]="totalPages" [total]="total" (pageChange)="onPageChange($event)" />
@Component({
  selector: 'app-pagination',
  standalone: true,
  template: `
    <div class="flex flex-col items-center justify-between gap-2 border-t border-line px-1 pt-4 text-sm text-muted sm:flex-row">
      <span>ทั้งหมด {{ total }} รายการ</span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          title="หน้าก่อนหน้า"
          class="h-10 cursor-pointer rounded-full bg-soft px-4 font-semibold text-ink hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          [disabled]="page <= 1"
          (click)="pageChange.emit(page - 1)"
        >
          &larr; ก่อนหน้า
        </button>
        <span>หน้า {{ page }} / {{ totalPages || 1 }}</span>
        <button
          type="button"
          title="หน้าถัดไป"
          class="h-10 cursor-pointer rounded-full bg-soft px-4 font-semibold text-ink hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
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
