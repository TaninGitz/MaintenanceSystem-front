import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { ModalComponent } from '../shared/modal/modal.component';
import { IconComponent } from '../shared/icon/icon.component';
import { UserAvatarComponent } from '../shared/user-avatar/user-avatar.component';
import { TECH_STATUSES } from '../repair/tech-status';
import { lineLabel } from '../shared/master-label';
import { machineTile, minutesLabel, showDateTime } from '../shared/repair';
import { groupByLine } from '../shared/machine';
import AppSwal from '../shared/swal-theme';
import { Box, GRID, ItemType, LABEL_MAX, ZONE_COLORS, cellsFromPx, defaultBox, moveTo, pct, resizeTo, unplacedMachines, zoneColor } from '../shared/layout';

interface LineRef {
  id: number;
  code: string;
  name: string;
}
interface Machine {
  id: number;
  code: string;
  name: string;
  line: LineRef;
  status: string; // utils/lineBoard.machineStatus
  requestId: number | null;
  since: string | null;
  onHold: boolean;
  crew?: Crew[]; // B35 — absent on an old version (preview)
}
// B35 technician on the machine's unfinished requests (API utils/layout.machineCrew)
interface Crew {
  id: number;
  name: string;
  role: 'PRIMARY' | 'HELPER';
  working: boolean;
}
interface Item extends Box {
  type: ItemType;
  machineId?: number;
  label?: string;
  color?: string;
}
interface LayoutRes {
  version: number;
  updatedAt: string | null;
  updatedBy: { name: string } | null;
  items: Item[];
  machines: Machine[];
  photoIds: number[];
}
// B34 ประวัติผัง
interface VersionRow {
  version: number;
  savedAt: string;
  savedBy: { name: string } | null;
  itemCount: number;
  restoredFrom: number | null;
}
interface Preview {
  version: number;
  savedAt: string;
  savedBy: { name: string } | null;
  restoredFrom: number | null;
  items: Item[];
  machines: Map<number, Machine>; // status = 'use' | 'inactive' (today), no repair status
}
// a pointer gesture in edit mode
interface Drag {
  mode: 'move' | 'resize' | 'new';
  index: number; // draft index (move / resize); -1 for new
  machineId?: number; // new: from the tray
  startX: number;
  startY: number;
  orig: Box;
}

const POLL_MS = 20_000; // same as the line screen
const EDIT_MIN_PX = 1024; // editing is a PC job (user 2026-12-04)
const NARROW_PX = 640; // B35: below this the boxes are too small for avatars (user: count only)
const LEGEND = ['STOPPED', 'ABNORMAL', 'MODIFY', 'WAIT_CONFIRM', 'RUNNING'];
const Z: Record<ItemType, number> = { ZONE: 0, TEXT: 1, MACHINE: 2 }; // draw order

// B34 (user 2026-12-04) ผังโรงงาน — one whole-factory layout. Everyone signed in views it (machine
// status colours as on the line screen, refreshed every 20 s, full screen for a TV); SUP/ADMIN
// (master.manage) edit it on a PC: drag machines from the tray, move / resize anything on a
// 96×54 grid, add zones and text. Grid math = shared/layout; the API validates (utils/layout).
@Component({
  selector: 'app-layout-page',
  standalone: true,
  imports: [FormsModule, RouterLink, ModalComponent, IconComponent, UserAvatarComponent],
  template: `
    <div #root class="flex flex-col gap-4" [class]="fullscreen ? 'h-full overflow-auto bg-page p-4' : ''">
      <div class="flex animate-fade-up flex-wrap items-center gap-3">
        <h2 class="page-title">ผังโรงงาน</h2>
        <div class="flex flex-wrap items-center gap-1.5" role="list" aria-label="คำอธิบายสี">
          @for (s of legend; track s) {
            <span role="listitem" class="rounded-full px-2.5 py-1 text-xs font-semibold" [class]="tile(s, false).cls">{{ tile(s, false).label }}</span>
          }
        </div>
        <span class="ml-auto flex flex-wrap gap-2">
          @if (!editing && !preview) {
            <button type="button" class="btn-ghost h-11 text-sm" (click)="toggleFullscreen()">
              <app-icon name="expand" />
              {{ fullscreen ? 'ออกจากเต็มจอ' : 'เต็มจอ' }}
            </button>
            @if (canEdit && !fullscreen) {
              <button type="button" class="btn-ghost h-11 text-sm" (click)="openHistory()">
                <app-icon name="history" />
                ประวัติผัง
              </button>
              <button type="button" class="btn-primary h-11 text-sm" (click)="startEdit()">แก้ไขผัง</button>
            }
          } @else if (editing) {
            <button type="button" class="btn-ghost h-11 text-sm" (click)="cancelEdit()">ยกเลิก</button>
            <button type="button" class="btn-primary h-11 text-sm" [disabled]="saving" (click)="save()">บันทึกผัง</button>
          }
        </span>
      </div>

      @if (preview; as pv) {
        <div class="card flex flex-wrap items-center gap-3 border-2 border-primary/40 p-3" role="status" aria-label="กำลังดูผังเวอร์ชันเก่า">
          <span class="text-sm">
            กำลังดู<span class="font-semibold">ผังเวอร์ชัน {{ pv.version }}</span>
            · {{ when(pv.savedAt) }}{{ pv.savedBy ? ' · โดย ' + pv.savedBy.name : '' }}{{ pv.restoredFrom ? ' · กู้จากเวอร์ชัน ' + pv.restoredFrom : '' }}
            <span class="block text-xs text-muted">ผังเก่าไม่แสดงสีสถานะ · เครื่องที่ปิดใช้งานแล้วจะไม่ถูกวางตอนกู้คืน</span>
          </span>
          <span class="ml-auto flex flex-wrap gap-2">
            <button type="button" class="btn-ghost h-10 text-sm" (click)="closePreview()">กลับผังปัจจุบัน</button>
            @if (pv.version !== data?.version) {
              <button type="button" class="btn-primary h-10 text-sm" [disabled]="saving" (click)="restore(pv.version)">กู้คืนเวอร์ชันนี้</button>
            }
          </span>
        </div>
      }

      @if (editing) {
        <div class="card flex flex-wrap items-center gap-2 p-3" role="toolbar" aria-label="เครื่องมือแก้ผัง">
          <button type="button" class="btn-ghost h-10 text-sm" (click)="addShape('ZONE')">+ โซน</button>
          <button type="button" class="btn-ghost h-10 text-sm" (click)="addShape('TEXT')">+ ข้อความ</button>
          @if (sel; as s) {
            <span class="mx-1 h-6 w-px bg-line"></span>
            @if (s.type !== 'MACHINE') {
              <input class="field h-10 w-56" name="label" aria-label="ข้อความ" [maxlength]="labelMax" [placeholder]="s.type === 'ZONE' ? 'ชื่อโซน (ไม่บังคับ)' : 'ข้อความ'" [(ngModel)]="s.label" />
            } @else {
              <span class="text-sm"><span class="font-mono font-semibold">{{ machine(s.machineId)?.code }}</span> · {{ machine(s.machineId)?.name }}</span>
            }
            @if (s.type === 'ZONE') {
              <span class="flex gap-1" role="radiogroup" aria-label="สีโซน">
                @for (c of zoneColors; track c.key) {
                  <button type="button" role="radio" class="h-8 w-8 cursor-pointer rounded-full border-2" [class]="c.cls" [class.ring-2]="s.color === c.key" [class.ring-ink]="s.color === c.key" [attr.aria-checked]="s.color === c.key" [attr.aria-label]="c.label" (click)="s.color = c.key"></button>
                }
              </span>
            }
            <button type="button" class="btn-danger h-10 text-sm" (click)="removeSelected()">{{ s.type === 'MACHINE' ? 'เอาออกจากผัง' : 'ลบ' }}</button>
          }
          <span class="ml-auto text-xs text-muted">ลากเพื่อย้าย · ลากมุมขวาล่างเพื่อปรับขนาด · ลูกศรขยับทีละช่อง · Delete ลบ</span>
        </div>
      }

      <div class="grid items-start gap-4" [class]="editing ? 'grid-cols-[240px_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]'">
        @if (editing) {
          <aside class="card flex max-h-[calc(100vh-14rem)] flex-col gap-2 overflow-y-auto p-3" aria-label="เครื่องที่ยังไม่ได้วาง">
            <span class="text-sm font-semibold">เครื่องที่ยังไม่ได้วาง ({{ tray.length }})</span>
            <input class="field h-10" name="trayQ" placeholder="ค้นหารหัส / ชื่อ" aria-label="ค้นหาเครื่องที่ยังไม่ได้วาง" [(ngModel)]="trayQ" />
            @for (g of trayGroups; track g.line.id) {
              <span class="mt-1 text-xs font-bold tracking-wide text-muted uppercase">{{ lineText(g.line) }}</span>
              @for (m of g.machines; track m.id) {
                <div
                  class="cursor-grab touch-none rounded-xl border border-line bg-white px-3 py-2 text-sm select-none hover:bg-soft"
                  [attr.aria-label]="'วาง ' + m.code"
                  (pointerdown)="startNew($event, m)"
                >
                  <span class="font-mono font-semibold">{{ m.code }}</span>
                  <span class="block truncate text-xs text-muted">{{ m.name }}</span>
                </div>
              }
            } @empty {
              <p class="py-4 text-center text-xs text-muted">{{ trayQ ? 'ไม่พบเครื่อง' : 'วางครบทุกเครื่องแล้ว' }}</p>
            }
          </aside>
        }

        <div class="flex flex-col gap-2">
          <div
            #canvas
            class="layout-canvas relative mx-auto w-full touch-none overflow-hidden rounded-2xl border border-line bg-white select-none"
            [class.layout-grid]="editing"
            [style.width]="canvasWidth"
            role="region"
            aria-label="ผังโรงงาน"
            (pointerdown)="editing && !drag ? (selected = -1) : null"
          >
            @for (it of shown; track $index; let i = $index) {
              @let b = pct(it);
              @if (it.type === 'MACHINE') {
                @if (machine(it.machineId); as m) {
                  <button
                    type="button"
                    class="absolute flex items-center justify-center overflow-hidden rounded-lg border border-ink/25 p-[0.4cqw] text-center leading-tight shadow-md"
                    [class]="boxCls(m)"
                    [class.outline-2]="editing && order[i] === selected"
                    [class.outline-ink]="editing && order[i] === selected"
                    [class.cursor-move]="editing"
                    [style.left]="b.left" [style.top]="b.top" [style.width]="b.width" [style.height]="b.height"
                    [style.z-index]="2"
                    [attr.aria-label]="m.code + ' ' + m.name + ' ' + (preview ? (m.status === 'inactive' ? 'ปิดใช้งานแล้ว' : '') : tile(m.status, m.onHold).label)"
                    [class.opacity-50]="preview && m.status === 'inactive'"
                    (pointerdown)="editing ? startMove($event, order[i]) : null"
                    (click)="editing || preview ? null : openMachine(m)"
                  >
                    <!-- user 2026-12-04: the machine name, no status text (the colour says it; the popup has details) -->
                    <span class="line-clamp-2 max-w-full font-semibold break-words" style="font-size: max(10px, 1cqw)">{{ m.name }}{{ preview && m.status === 'inactive' ? ' (ปิดใช้งานแล้ว)' : '' }}</span>
                    @if (editing) {
                      <span class="absolute right-0 bottom-0 h-3 w-3 cursor-se-resize rounded-tl bg-ink/60" aria-hidden="true" (pointerdown)="startResize($event, order[i])"></span>
                    }
                  </button>
                  <!-- B35 technicians: working = full colour, holding = faded (board B29) · phone = just the count
                       B36 (user 2026-12-07): hang BELOW the box (the button clips + covered the name in narrow boxes);
                       a sibling of the button, pushed back up when the box sits on the canvas's bottom edge -->
                  @if (!preview && m.crew?.length) {
                    <span
                      class="crew-strip pointer-events-none absolute flex items-center -space-x-[0.3cqw]"
                      [style.left]="b.left" [style.top]="crewTop(it)" [style.z-index]="3"
                      [attr.aria-label]="'ช่าง ' + m.crew!.length + ' คน'"
                    >
                      @if (narrow) {
                        <span class="rounded-full bg-ink/75 px-1 text-[9px] leading-tight font-bold text-white">{{ m.crew!.length }}</span>
                      } @else {
                        @for (c of m.crew!.slice(0, 3); track c.id) {
                          <app-user-avatar
                            [userId]="c.id" [name]="c.name" [hasPhoto]="hasPhoto(c.id)"
                            class="bg-primary-tint text-primary ring-2"
                            [class]="c.working ? 'ring-success-dot' : 'opacity-50 grayscale ring-white'"
                            [style.width]="avatarSize" [style.height]="avatarSize" [style.font-size]="'max(6px, 0.5cqw)'"
                          />
                        }
                        @if (m.crew!.length > 3) {
                          <span class="ml-[0.4cqw] rounded-full bg-ink/75 px-1 font-bold text-white" style="font-size: max(8px, 0.6cqw)">+{{ m.crew!.length - 3 }}</span>
                        }
                      }
                    </span>
                  }
                }
              } @else {
                <div
                  class="absolute overflow-hidden"
                  [class]="it.type === 'ZONE' ? 'rounded-xl border-2 border-dashed p-[0.4cqw] font-semibold ' + zone(it.color ?? '').cls : 'flex items-center justify-center font-bold text-ink'"
                  [class.outline-2]="editing && order[i] === selected"
                  [class.outline-ink]="editing && order[i] === selected"
                  [class.cursor-move]="editing"
                  [class.pointer-events-none]="!editing"
                  [style.left]="b.left" [style.top]="b.top" [style.width]="b.width" [style.height]="b.height"
                  [style.z-index]="it.type === 'ZONE' ? 0 : 1"
                  [style.font-size]="'max(10px, 0.95cqw)'"
                  [attr.aria-label]="(it.type === 'ZONE' ? 'โซน ' : 'ข้อความ ') + (it.label || '')"
                  (pointerdown)="editing ? startMove($event, order[i]) : null"
                >
                  {{ it.label }}
                  @if (editing) {
                    <span class="absolute right-0 bottom-0 h-3 w-3 cursor-se-resize rounded-tl bg-ink/60" aria-hidden="true" (pointerdown)="startResize($event, order[i])"></span>
                  }
                </div>
              }
            }
            @if (!editing && !preview && !shown.length && loaded) {
              <p class="absolute inset-0 flex items-center justify-center p-6 text-center text-muted">
                ยังไม่มีผัง{{ canEdit ? ' — กด "แก้ไขผัง" เพื่อเริ่มวางเครื่อง' : '' }}
              </p>
            }
          </div>
          @if (data?.updatedAt && !fullscreen && !preview) {
            <p class="text-right text-xs text-muted">แก้ผังล่าสุดโดย {{ data!.updatedBy?.name ?? '—' }}</p>
          }
        </div>
      </div>

      @if (ghost) {
        <div class="pointer-events-none fixed z-[60] rounded-lg bg-primary px-3 py-2 font-mono text-sm font-bold text-white shadow-xl" [style.left.px]="ghost.x + 8" [style.top.px]="ghost.y + 8">
          {{ ghost.code }}
        </div>
      }
    </div>

    <app-modal [open]="!!picked" [title]="picked ? picked.code : ''" (close)="picked = null">
      @if (picked; as m) {
        <div class="space-y-4">
          <div>
            <p class="font-semibold">{{ m.name }}</p>
            <p class="text-sm text-muted">{{ lineText(m.line) }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-full px-3 py-1 text-sm font-semibold" [class]="tile(m.status, m.onHold).cls">{{ tile(m.status, m.onHold).label }}</span>
            @if (m.since && (m.status === 'STOPPED' || m.status === 'ABNORMAL')) {
              <span class="text-sm text-muted">{{ m.status === 'STOPPED' ? 'หยุดมา' : 'ผิดปกติมา' }} {{ stoppedFor(m.since) }}</span>
            }
          </div>
          @if (m.crew?.length) {
            <ul class="space-y-2" aria-label="ช่างในงาน">
              @for (c of m.crew!; track c.id) {
                <li class="flex items-center gap-3">
                  <app-user-avatar [userId]="c.id" [name]="c.name" [hasPhoto]="hasPhoto(c.id)" class="h-9 w-9 bg-primary-tint text-xs text-primary" [class.opacity-50]="!c.working" />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-semibold">{{ c.name }}</span>
                    <span class="text-xs text-muted">{{ c.role === 'PRIMARY' ? 'ช่างหลัก' : 'ผู้ช่วย' }}</span>
                  </span>
                  <span class="flex items-center gap-1.5 text-xs" [title]="crewStatus(c).hint">
                    <span class="h-2.5 w-2.5 rounded-full" [class]="crewStatus(c).dot"></span>
                    {{ crewStatus(c).label }}
                  </span>
                </li>
              }
            </ul>
          }
          <div class="flex flex-wrap justify-end gap-2 pt-1">
            @if (m.requestId) {
              <a class="btn-ghost" [routerLink]="['/app/repairs', m.requestId]">ดูใบแจ้งซ่อม</a>
            }
            @if (canReport) {
              <a class="btn-primary" routerLink="/app/repairs/new" [queryParams]="{ machine: m.code }">แจ้งซ่อม</a>
            }
          </div>
        </div>
      }
    </app-modal>

    <!-- B34 ประวัติผัง (SUP/ADMIN) -->
    <app-modal [open]="historyOpen" title="ประวัติผัง" (close)="historyOpen = false">
      <ol class="space-y-1" aria-label="รายการเวอร์ชันผัง">
        @for (v of versions; track v.version) {
          <li>
            <button type="button" class="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-soft" (click)="openVersion(v.version)">
              <span class="min-w-0 flex-1">
                <span class="font-semibold">เวอร์ชัน {{ v.version }}</span>
                @if (v.version === data?.version) {
                  <span class="badge ml-1 bg-primary-tint text-primary">ผังปัจจุบัน</span>
                }
                <span class="block text-xs text-muted">
                  {{ when(v.savedAt) }}{{ v.savedBy ? ' · ' + v.savedBy.name : '' }} · {{ v.itemCount }} ชิ้น{{ v.restoredFrom ? ' · กู้จากเวอร์ชัน ' + v.restoredFrom : '' }}
                </span>
              </span>
              <span class="text-sm font-semibold text-primary">ดูผัง</span>
            </button>
          </li>
        } @empty {
          <li class="py-6 text-center text-sm text-muted">ยังไม่มีประวัติ</li>
        }
      </ol>
    </app-modal>
  `,
  styles: `
    .layout-canvas {
      aspect-ratio: 16 / 9;
      container-type: inline-size;
    }
    .layout-grid {
      background-image:
        linear-gradient(to right, var(--color-line) 1px, transparent 1px),
        linear-gradient(to bottom, var(--color-line) 1px, transparent 1px);
      background-size: calc(100% / 96) calc(100% / 54);
    }
  `,
})
export class LayoutPageComponent implements OnInit, OnDestroy {
  @ViewChild('canvas') canvasRef?: ElementRef<HTMLElement>;
  @ViewChild('root') rootRef?: ElementRef<HTMLElement>;

  readonly legend = LEGEND;
  readonly zoneColors = ZONE_COLORS;
  readonly labelMax = LABEL_MAX;
  readonly pct = pct;
  readonly zone = zoneColor;
  readonly tile = machineTile;
  readonly lineText = lineLabel;

  data: LayoutRes | null = null;
  loaded = false;
  private byId = new Map<number, Machine>();
  editing = false;
  saving = false;
  draft: Item[] = [];
  private draftVersion = 0;
  private dirty = false;
  selected = -1; // index in draft
  drag: Drag | null = null;
  ghost: { x: number; y: number; code: string } | null = null;
  trayQ = '';
  picked: Machine | null = null;
  fullscreen = false;
  historyOpen = false;
  versions: VersionRow[] = [];
  preview: Preview | null = null;
  readonly when = showDateTime;
  wide = typeof window === 'undefined' || window.innerWidth >= EDIT_MIN_PX;
  narrow = typeof window !== 'undefined' && window.innerWidth < NARROW_PX; // B35: phone → crew count only
  private photoSet = new Set<number>();
  readonly avatarSize = 'max(14px, 1.5cqw)'; // B36: smaller than B35's max(20px, 2.2cqw)

  // B36: just under the box's bottom edge (+2px gap), but never past the canvas bottom (it clips)
  crewTop(b: Box) {
    return `min(calc(${pct({ ...b, y: b.y + b.h }).top} + 2px), calc(100% - ${this.avatarSize} - 4px))`;
  }
  now = Date.now();
  private poll?: ReturnType<typeof setInterval>;

  constructor(private http: HttpClient, private auth: AuthService) {}

  get canEdit() {
    return this.auth.hasPermission('master.manage') && this.wide;
  }
  get canReport() {
    return this.auth.hasPermission('repair.create');
  }
  // canvas as wide as fits both the column and the screen height (whole factory always visible)
  get canvasWidth() {
    return this.fullscreen ? 'min(100%, calc((100vh - 6rem) * 16 / 9))' : 'min(100%, calc((100vh - 12rem) * 16 / 9))';
  }

  // items in draw order (zones, texts, machines); `order[i]` = its index in the source list
  get source(): Item[] {
    return this.editing ? this.draft : this.preview ? this.preview.items : (this.data?.items ?? []);
  }
  get order(): number[] {
    return this.source.map((_, i) => i).sort((a, b) => Z[this.source[a].type] - Z[this.source[b].type] || a - b);
  }
  get shown(): Item[] {
    return this.order.map((i) => this.source[i]);
  }
  get sel(): Item | null {
    return this.editing ? (this.draft[this.selected] ?? null) : null;
  }
  get tray(): Machine[] {
    const q = this.trayQ.trim().toLowerCase();
    return unplacedMachines(this.data?.machines ?? [], this.draft).filter((m) => !q || `${m.code} ${m.name}`.toLowerCase().includes(q));
  }
  get trayGroups() {
    return groupByLine(this.tray);
  }

  machine(id: number | undefined) {
    return id == null ? undefined : (this.preview?.machines ?? this.byId).get(id);
  }
  hasPhoto(id: number) {
    return this.photoSet.has(id);
  }
  // B35 same labels/dots as the board's technician panel (B29): working / holding
  crewStatus(c: Crew) {
    return TECH_STATUSES[c.working ? 0 : 1];
  }
  // an old version (preview) has no repair status — plain grey boxes
  boxCls(m: Machine) {
    return this.preview ? 'bg-neutral-tint text-neutral-ink' : machineTile(m.status, m.onHold).cls;
  }
  stoppedFor(since: string) {
    return minutesLabel(Math.max(0, Math.floor((this.now - Date.parse(since)) / 60000)));
  }

  ngOnInit() {
    this.load();
    this.poll = setInterval(() => this.load(), POLL_MS);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
  }

  ngOnDestroy() {
    clearInterval(this.poll);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    this.endDrag();
  }

  // While editing, a poll refreshes statuses only — never the draft or the version it was based on.
  load() {
    this.http.get<LayoutRes>(config.apiServer + '/api/layout').subscribe({
      next: (res) => {
        this.now = Date.now();
        this.data = this.editing && this.data ? { ...this.data, machines: res.machines } : res;
        this.byId = new Map(res.machines.map((m) => [m.id, m]));
        this.photoSet = new Set(res.photoIds ?? []);
        if (this.picked) this.picked = this.byId.get(this.picked.id) ?? null;
        this.loaded = true;
      },
      error: (err) => {
        if (!this.loaded) this.error(err, 'โหลดผังไม่สำเร็จ');
      },
    });
  }

  @HostListener('window:resize')
  onResize() {
    this.wide = window.innerWidth >= EDIT_MIN_PX;
    this.narrow = window.innerWidth < NARROW_PX;
  }

  // ---- view
  openMachine(m: Machine) {
    this.picked = m;
  }

  toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else this.rootRef?.nativeElement.requestFullscreen?.();
  }
  private onFullscreenChange = () => {
    this.fullscreen = !!document.fullscreenElement;
  };

  // ---- B34 ประวัติผัง
  openHistory() {
    this.http.get<{ results: VersionRow[] }>(config.apiServer + '/api/layout/versions').subscribe({
      next: (res) => {
        this.versions = res.results;
        this.historyOpen = true;
      },
      error: (err) => this.error(err, 'โหลดประวัติผังไม่สำเร็จ'),
    });
  }

  openVersion(version: number) {
    this.http.get<Omit<Preview, 'machines'> & { machines: Machine[] }>(`${config.apiServer}/api/layout/versions/${version}`).subscribe({
      next: (res) => {
        this.historyOpen = false;
        this.preview = { ...res, machines: new Map(res.machines.map((m) => [m.id, m])) };
      },
      error: (err) => this.error(err, 'โหลดผังเวอร์ชันนี้ไม่สำเร็จ'),
    });
  }

  closePreview() {
    this.preview = null;
  }

  async restore(version: number) {
    const r = await AppSwal.fire({
      title: `กู้คืนผังเวอร์ชัน ${version}?`,
      text: 'ผังปัจจุบันจะถูกแทนด้วยผังเวอร์ชันนี้ (บันทึกเป็นเวอร์ชันใหม่ ประวัติเดิมยังอยู่ครบ)',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'กู้คืน',
      cancelButtonText: 'ยกเลิก',
    });
    if (!r.isConfirmed) return;
    this.saving = true;
    this.http.post<{ version: number }>(config.apiServer + '/api/layout/restore', { version, currentVersion: this.data?.version ?? 0 }).subscribe({
      next: (res) => {
        this.saving = false;
        this.preview = null;
        AppSwal.fire({ title: `กู้คืนแล้ว (เวอร์ชัน ${res.version})`, icon: 'success', timer: 1400, showConfirmButton: false });
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.error(err, 'กู้คืนไม่สำเร็จ');
      },
    });
  }

  // ---- edit
  startEdit() {
    this.draft = (this.data?.items ?? []).map((it) => ({ ...it }));
    this.draftVersion = this.data?.version ?? 0;
    this.selected = -1;
    this.dirty = false;
    this.trayQ = '';
    this.editing = true;
  }

  async cancelEdit() {
    if (this.dirty) {
      const r = await AppSwal.fire({ title: 'ทิ้งการแก้ไขผัง?', text: 'สิ่งที่แก้ไว้ยังไม่ได้บันทึก', icon: 'warning', showCancelButton: true, confirmButtonText: 'ทิ้ง', cancelButtonText: 'แก้ต่อ' });
      if (!r.isConfirmed) return;
    }
    this.editing = false;
    this.selected = -1;
    this.load();
  }

  save() {
    this.saving = true;
    const items = this.draft.map((it) => (it.type === 'MACHINE' ? { type: it.type, machineId: it.machineId, x: it.x, y: it.y, w: it.w, h: it.h } : { ...it, label: (it.label ?? '').trim() }));
    this.http.put<{ version: number }>(config.apiServer + '/api/layout', { items, version: this.draftVersion }).subscribe({
      next: () => {
        this.saving = false;
        this.editing = false;
        this.selected = -1;
        AppSwal.fire({ title: 'บันทึกผังแล้ว', icon: 'success', timer: 1200, showConfirmButton: false });
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.error(err, 'บันทึกผังไม่สำเร็จ');
      },
    });
  }

  addShape(type: 'ZONE' | 'TEXT') {
    const b = defaultBox(type, 2, 2);
    this.draft.push(type === 'ZONE' ? { type, label: '', color: 'blue', ...b } : { type, label: 'ข้อความ', ...b });
    this.selected = this.draft.length - 1;
    this.dirty = true;
  }

  removeSelected() {
    if (this.selected < 0) return;
    this.draft.splice(this.selected, 1);
    this.selected = -1;
    this.dirty = true;
  }

  startMove(e: PointerEvent, index: number) {
    e.stopPropagation();
    e.preventDefault();
    this.selected = index;
    this.beginDrag({ mode: 'move', index, startX: e.clientX, startY: e.clientY, orig: { ...this.draft[index] } });
  }

  startResize(e: PointerEvent, index: number) {
    e.stopPropagation();
    e.preventDefault();
    this.selected = index;
    this.beginDrag({ mode: 'resize', index, startX: e.clientX, startY: e.clientY, orig: { ...this.draft[index] } });
  }

  startNew(e: PointerEvent, m: Machine) {
    e.preventDefault();
    this.ghost = { x: e.clientX, y: e.clientY, code: m.code };
    this.beginDrag({ mode: 'new', index: -1, machineId: m.id, startX: e.clientX, startY: e.clientY, orig: { x: 0, y: 0, w: 0, h: 0 } });
  }

  private beginDrag(d: Drag) {
    this.drag = d;
    document.addEventListener('pointermove', this.onPointerMove);
    document.addEventListener('pointerup', this.onPointerUp);
  }

  private endDrag() {
    this.drag = null;
    this.ghost = null;
    document.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('pointerup', this.onPointerUp);
  }

  private onPointerMove = (e: PointerEvent) => {
    const d = this.drag;
    const rect = this.canvasRef?.nativeElement.getBoundingClientRect();
    if (!d || !rect) return;
    if (d.mode === 'new') {
      this.ghost = { ...this.ghost!, x: e.clientX, y: e.clientY };
      return;
    }
    const dx = cellsFromPx(e.clientX - d.startX, rect.width, GRID.W);
    const dy = cellsFromPx(e.clientY - d.startY, rect.height, GRID.H);
    const it = this.draft[d.index];
    const b = d.mode === 'move' ? moveTo(d.orig, d.orig.x + dx, d.orig.y + dy) : resizeTo(d.orig, d.orig.w + dx, d.orig.h + dy, it.type);
    if (b.x !== it.x || b.y !== it.y || b.w !== it.w || b.h !== it.h) {
      Object.assign(it, b);
      this.dirty = true;
    }
  };

  // a tray machine dropped on the canvas → placed with its top-left at the pointer's cell
  private onPointerUp = (e: PointerEvent) => {
    const d = this.drag;
    const rect = this.canvasRef?.nativeElement.getBoundingClientRect();
    if (d?.mode === 'new' && rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
      const x = Math.floor(((e.clientX - rect.left) / rect.width) * GRID.W);
      const y = Math.floor(((e.clientY - rect.top) / rect.height) * GRID.H);
      this.draft.push({ type: 'MACHINE', machineId: d.machineId, ...defaultBox('MACHINE', x, y) });
      this.selected = this.draft.length - 1;
      this.dirty = true;
    }
    this.endDrag();
  };

  // arrow keys nudge the selected item one cell (Shift = resize), Delete removes it
  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    const it = this.sel;
    if (!it || (e.target as HTMLElement)?.tagName === 'INPUT') return;
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key === 'Delete') {
      e.preventDefault();
      this.removeSelected();
    } else if (step[e.key]) {
      e.preventDefault();
      const [dx, dy] = step[e.key];
      Object.assign(it, e.shiftKey ? resizeTo(it, it.w + dx, it.h + dy, it.type) : moveTo(it, it.x + dx, it.y + dy));
      this.dirty = true;
    }
  }

  private error(err: { error?: { message?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || fallback, icon: 'error' });
  }
}
