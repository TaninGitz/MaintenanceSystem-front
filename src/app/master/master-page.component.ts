import { Component } from '@angular/core';
import { DepartmentLineComponent } from './department-line.component';

// Master data shell (mockup V2Master): page title + tab bar. Only "ไลน์ / แผนก" exists
// yet (B3); เครื่องจักร & Component / Failure code / อะไหล่ tabs arrive with B4+.
@Component({
  selector: 'app-master-page',
  standalone: true,
  imports: [DepartmentLineComponent],
  template: `
    <div class="flex flex-col gap-4">
      <h2 class="page-title animate-fade-up">Master data</h2>
      <nav class="flex animate-fade-up gap-1 overflow-x-auto rounded-full bg-white p-1.5 shadow-card sm:self-start" aria-label="หมวด Master data">
        <span class="flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold whitespace-nowrap text-white" aria-current="page">
          ไลน์ / แผนก
        </span>
      </nav>
      <app-department-line />
    </div>
  `,
})
export class MasterPageComponent {}
