import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import config from '../../config';
import AppSwal from '../shared/swal-theme';
import { AuthService } from '../services/auth.service';
import { repairStatusBadge } from '../shared/status-badge';
import { formatDuration } from '../shared/format-duration';
import { ACTION_LABELS, impactLabel, isOnJob, minutesLabel, showDateTime } from '../shared/repair';
import { partsSummary } from '../shared/repair-parts';
import { RepairDetail } from './repair-types';
import { RepairActionsComponent } from './repair-actions.component';
import { RepairTeamCardComponent } from './repair-team-card.component';
import { RepairDoneFormComponent } from './repair-done-form.component';

// Buttons in the timer card, in this order when allowed (the API decides which).
const TIMER_ACTIONS = ['claim', 'start', 'resume', 'startWork', 'stopWork'];

// หน้ากำลังซ่อม (B8a, spec §10 #5) — phone-first: my timer, the request, the team, the repair
// record inline + รออะไหล่ / ซ่อมเสร็จ. Same rules and actions as the detail page
// (app-repair-actions); only the layout differs.
@Component({
  selector: 'app-tech-job',
  standalone: true,
  imports: [RouterLink, RepairActionsComponent, RepairTeamCardComponent, RepairDoneFormComponent],
  template: `
    @if (r; as r) {
      <div class="mx-auto flex max-w-2xl flex-col gap-4">
        <div class="flex animate-fade-up items-center gap-3">
          <a routerLink="/app/queue" [queryParams]="{ tab: 'mine' }" class="btn-ghost h-10 w-10 p-0" aria-label="กลับไปคิวงาน">‹</a>
          <h2 class="font-mono text-xl font-bold whitespace-nowrap sm:text-2xl">{{ r.code }}</h2>
          <span class="badge whitespace-nowrap" [class]="status.cls">{{ status.label }}</span>
          <a class="ml-auto text-sm whitespace-nowrap text-primary" [routerLink]="['/app/repairs', r.id]">รายละเอียด</a>
        </div>

        @if (finished) {
          <section class="card animate-fade-up p-6 text-center" aria-label="ซ่อมเสร็จ">
            <p class="text-2xl font-bold text-success-ink">บันทึกซ่อมเสร็จแล้ว</p>
            <p class="mt-1 text-muted">เวลาทำงานของคุณ {{ minutes(myMin) }} · ส่งให้หัวหน้าไลน์ยืนยันรับเครื่องแล้ว</p>
            <a class="btn-primary mt-4 h-12 w-full" routerLink="/app/queue">กลับไปคิวงาน</a>
          </section>
        } @else {
          <section class="animate-fade-up rounded-[26px] bg-ink p-5 text-white" aria-label="ตัวจับเวลา">
            @if (working) {
              <p class="text-sm text-white/70">กำลังทำ · เวลารอบนี้</p>
              <p class="font-mono text-5xl font-bold tabular-nums">{{ timer }}</p>
            } @else {
              <p class="text-sm text-white/70">{{ onJob ? 'ไม่ได้จับเวลา' : 'คุณไม่ได้อยู่ในงานนี้' }}</p>
              <p class="font-mono text-3xl font-bold">{{ minutes(myMin) }}</p>
            }
            <p class="mt-1 text-xs text-white/60">เวลาของคุณในงานนี้รวม {{ minutes(myMin) }} · ทำได้ทีละงาน — เริ่มงานอื่น = หยุดนับงานนี้</p>
            @if (timerActions.length) {
              <div class="mt-4 flex flex-wrap gap-2">
                @for (a of timerActions; track a) {
                  <button type="button" class="h-12 flex-1 px-5 text-base" [class]="a === 'stopWork' ? 'btn-ghost bg-white/10 text-white' : 'btn-primary'" (click)="acts.run(a)">{{ label(a) }}</button>
                }
              </div>
            }
          </section>

          <section class="card animate-fade-up p-4" [class]="r.impact === 'LINE_STOP' ? 'border-2 border-danger' : ''">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono text-lg font-bold">{{ r.machine.code }}</span>
              <span class="text-sm text-muted">{{ r.machine.name }} · {{ r.line.code }} {{ r.line.name }}</span>
              @if (r.impact === 'LINE_STOP') {
                <span class="badge ml-auto bg-danger text-white">เครื่องหยุด</span>
              } @else {
                <span class="ml-auto text-sm text-muted">{{ impact(r.impact) }}</span>
              }
            </div>
            @if (r.impact === 'MODIFY') {
              <p class="mt-2 text-sm whitespace-pre-line">งานที่ขอ: {{ r.detail }}</p>
            } @else {
              <p class="mt-2 text-sm">แจ้ง: {{ r.symptomCode?.name || r.symptomOther }}@if (r.detail) { · {{ r.detail }}}</p>
            }
            <p class="text-xs text-muted">{{ when(r.reportedAt) }} โดย {{ r.reportedBy.name }}@if (r.reportedComponent) { · จุดที่แจ้ง {{ r.reportedComponent.name }}}</p>
            @if (r.status === 'ON_HOLD' && r.holdReason) {
              <p class="mt-2 rounded-xl bg-hold-tint px-3 py-1.5 text-sm text-hold-ink">กำลังรอ: {{ r.holdReason }}@if (r.waitingParts.length) {<span class="block">อะไหล่: {{ parts(r.waitingParts) }}</span>}</p>
            }
          </section>

          <app-repair-team-card [r]="r" linkBase="/app/job" [hide]="['startWork', 'stopWork']" (act)="acts.run($event)" (remove)="acts.removeHelper($event)" />

          @if (r.allowedActions.includes('done')) {
            <section class="card animate-fade-up p-5" aria-label="บันทึกการซ่อม">
              <h3 class="mb-3 text-lg font-bold">{{ r.impact === 'MODIFY' ? 'บันทึกงาน' : 'บันทึกการซ่อม' }}</h3>
              <app-repair-done-form [prefill]="r" [showCancel]="false" [wide]="true" [busy]="acts.busy" idPrefix="job-code-" [submitLabel]="r.impact === 'MODIFY' ? 'ทำเสร็จ' : 'ซ่อมเสร็จ'" (submitted)="acts.submitDone('done', $event)">
                @if (r.allowedActions.includes('hold')) {
                  <button type="button" class="btn-ghost h-12 flex-1" (click)="acts.run('hold')">รออะไหล่</button>
                }
              </app-repair-done-form>
            </section>
          } @else if (onJob && r.status === 'IN_PROGRESS') {
            <p class="text-center text-sm text-muted">ช่างหลัก ({{ r.primaryTech?.name }}) เป็นผู้บันทึกซ่อมเสร็จ / รออะไหล่</p>
          }
        }
      </div>

      <app-repair-actions #acts [r]="r" (changed)="changed($event)" />
    } @else if (notFound) {
      <div class="card mx-auto max-w-lg p-6">
        <h2 class="page-title">ไม่พบใบแจ้งซ่อม</h2>
        <a routerLink="/app/queue" class="btn-ghost mt-4">กลับไปคิวงาน</a>
      </div>
    } @else {
      <p class="text-muted">กำลังโหลด...</p>
    }
  `,
})
export class TechJobComponent implements OnInit, OnDestroy {
  parts = partsSummary;
  r: RepairDetail | null = null;
  notFound = false;
  finished = false;
  now = Date.now();
  private id = 0;
  private tick?: ReturnType<typeof setInterval>;

  constructor(private http: HttpClient, private route: ActivatedRoute, private auth: AuthService) {}

  get status() {
    return repairStatusBadge(this.r?.status);
  }
  get me() {
    return this.r?.team.find((m) => m.user.id === this.auth.currentUser?.id);
  }
  get onJob() {
    return !!this.r && isOnJob(this.r.status, this.r.allowedActions);
  }
  get working() {
    return this.r?.myActiveWork?.requestId === this.r?.id;
  }
  // man-hour from the API covers closed logs + the running one up to the load; add the time since
  get myMin() {
    const base = this.me?.manMin ?? 0;
    return this.working ? base + Math.max(0, Math.floor((this.now - this.loadedAt) / 60000)) : base;
  }
  get timer() {
    return formatDuration(this.now - Date.parse(this.r!.myActiveWork!.startedAt));
  }
  get timerActions() {
    return TIMER_ACTIONS.filter((a) => this.r?.allowedActions.includes(a));
  }
  label = (a: string) => ACTION_LABELS[a] ?? a;
  impact = impactLabel;
  when = showDateTime;
  minutes = minutesLabel;
  private loadedAt = Date.now();

  ngOnInit() {
    this.route.paramMap.subscribe((p) => {
      this.id = Number(p.get('id'));
      this.finished = false;
      this.load();
    });
    this.tick = setInterval(() => (this.now = Date.now()), 1000);
  }

  ngOnDestroy() {
    clearInterval(this.tick);
  }

  changed(action: string) {
    if (action === 'done') this.finished = true;
    this.load();
  }

  load() {
    this.http.get<{ result: RepairDetail }>(`${config.apiServer}/api/repair/${this.id}`).subscribe({
      next: (res) => {
        this.r = res.result;
        this.loadedAt = this.now = Date.now();
      },
      error: (err) => {
        if (err.status === 404) this.notFound = true;
        else AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'โหลดข้อมูลไม่สำเร็จ', icon: 'error' });
      },
    });
  }
}
