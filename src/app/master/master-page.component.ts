import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DepartmentLineComponent } from './department-line.component';
import { MachineListComponent } from './machine-list.component';
import { ComponentTypeListComponent } from './component-type-list.component';
import { FailureCodeListComponent } from './failure-code-list.component';
import { SparePartListComponent } from './spare-part-list.component';
import { MachineModelListComponent } from './machine-model-list.component';

type Tab = 'machines' | 'models' | 'component-types' | 'failure-codes' | 'spare-parts' | 'dept-line';
const TABS: { key: Tab; label: string }[] = [
  { key: 'machines', label: 'เครื่องจักร & Component' },
  { key: 'models', label: 'รุ่นเครื่อง' },
  { key: 'component-types', label: 'ประเภท Component' },
  { key: 'failure-codes', label: 'Failure code' },
  { key: 'spare-parts', label: 'อะไหล่' },
  { key: 'dept-line', label: 'ไลน์ / แผนก' },
];

// Master data shell (mockup V2Master): page title + tab bar. The tab lives in ?tab= so
// "back" from the QR print page returns to the same tab.
@Component({
  selector: 'app-master-page',
  standalone: true,
  imports: [DepartmentLineComponent, MachineListComponent, ComponentTypeListComponent, FailureCodeListComponent, SparePartListComponent, MachineModelListComponent],
  template: `
    <div class="flex flex-col gap-4">
      <h2 class="page-title animate-fade-up">Master data</h2>
      <nav class="flex animate-fade-up gap-1 overflow-x-auto rounded-full bg-white p-1.5 shadow-card sm:self-start" aria-label="หมวด Master data">
        @for (t of tabs; track t.key) {
          <button
            type="button"
            class="flex h-10 cursor-pointer items-center rounded-full px-5 text-sm font-semibold whitespace-nowrap transition"
            [class]="t.key === tab ? 'bg-ink text-white' : 'text-ink hover:bg-soft'"
            [attr.aria-current]="t.key === tab ? 'page' : null"
            (click)="select(t.key)"
          >
            {{ t.label }}
          </button>
        }
      </nav>
      @switch (tab) {
        @case ('machines') {
          <app-machine-list />
        }
        @case ('models') {
          <app-machine-model-list />
        }
        @case ('component-types') {
          <app-component-type-list />
        }
        @case ('failure-codes') {
          <app-failure-code-list />
        }
        @case ('spare-parts') {
          <app-spare-part-list />
        }
        @case ('dept-line') {
          <app-department-line />
        }
      }
    </div>
  `,
})
export class MasterPageComponent {
  readonly tabs = TABS;
  tab: Tab;

  constructor(private route: ActivatedRoute, private router: Router) {
    const q = this.route.snapshot.queryParamMap.get('tab');
    this.tab = TABS.some((t) => t.key === q) ? (q as Tab) : 'machines';
  }

  select(tab: Tab) {
    this.tab = tab;
    this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }
}
