import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ACTION_LABELS, TEAM_ACTIONS, TeamMember, memberRole, minutesLabel } from '../shared/repair';
import { RepairDetail } from './repair-types';
import { UserAvatarComponent } from '../shared/user-avatar/user-avatar.component';

const TEAM = new Set<string>(TEAM_ACTIONS);

// "ช่างในงาน" (B7) — role, working now, man-hour per person + total, team buttons. Emits the
// action; the parent runs it through app-repair-actions. Shared by detail + job page (B8a).
@Component({
  selector: 'app-repair-team-card',
  standalone: true,
  imports: [RouterLink, UserAvatarComponent],
  template: `
    <section class="card animate-fade-up p-5" aria-label="ช่างในงาน">
      <div class="mb-3 flex items-baseline justify-between gap-2">
        <h3 class="text-lg font-bold">ช่างในงาน</h3>
        <span class="text-sm text-muted">Man-hour รวม <span class="font-bold text-ink">{{ minutes(r.manHourMin) }}</span></span>
      </div>
      @for (m of r.team; track m.user.id) {
        <div class="flex items-center gap-2 border-t border-line py-2 text-sm" [class.opacity-60]="!m.active">
          <app-user-avatar [userId]="m.user.id" [name]="m.user.name" [hasPhoto]="hasPhoto(m.user.id)" class="h-8 w-8 text-[11px]" [class]="m.working ? 'bg-success-tint text-success-ink ring-2 ring-success-dot' : 'bg-primary-tint text-primary'" />
          <span class="min-w-0 flex-1 truncate">{{ m.user.name }}@if (m.working) {<span class="text-success-ink"> · กำลังทำ</span>}</span>
          <span class="badge" [class]="role(m).cls">{{ role(m).label }}</span>
          <span class="w-20 text-right text-muted">{{ minutes(m.manMin) }}</span>
          @if (can('removeHelper') && m.active && m.role === 'HELPER') {
            <button type="button" class="btn-ghost h-8 w-8 p-0 text-danger" [attr.aria-label]="'เอา ' + m.user.name + ' ออก'" (click)="remove.emit(m)">×</button>
          }
        </div>
      }
      @if (!r.team.length) {
        <p class="text-sm text-muted">ยังไม่มีช่างในงาน</p>
      }
      @if (actions.length) {
        <div class="mt-3 flex flex-wrap gap-2">
          @for (a of actions; track a) {
            <button type="button" class="h-10 px-4 text-sm" [class]="a === 'startWork' ? 'btn-primary' : a === 'leave' ? 'btn-ghost text-danger' : 'btn-ghost'" (click)="act.emit(a)">{{ label(a) }}</button>
          }
        </div>
      }
      @if (r.myActiveWork && r.myActiveWork.requestId !== r.id) {
        <p class="mt-3 rounded-2xl bg-hold-tint px-3 py-2 text-xs text-hold-ink">
          ตอนนี้คุณกำลังทำ <a class="font-semibold underline" [routerLink]="[linkBase, r.myActiveWork.requestId]">{{ r.myActiveWork.code }}</a>
        </p>
      }
    </section>
  `,
})
export class RepairTeamCardComponent {
  @Input({ required: true }) r!: RepairDetail;
  hasPhoto = (id: number) => !!this.r.photoIds?.includes(id);
  @Input() linkBase = '/app/repairs'; // where "ตอนนี้คุณกำลังทำ …" links to
  @Input() hide: string[] = []; // team actions the page shows elsewhere (job page: start/stop)
  @Output() act = new EventEmitter<string>();
  @Output() remove = new EventEmitter<TeamMember>();

  role = memberRole;
  minutes = minutesLabel;
  label = (a: string) => ACTION_LABELS[a] ?? a;
  can = (a: string) => this.r.allowedActions.includes(a);

  // removeHelper is the per-row × button, not a card button
  get actions() {
    return this.r.allowedActions.filter((a) => TEAM.has(a) && a !== 'removeHelper' && !this.hide.includes(a));
  }
}
