import { Component, ElementRef, EventEmitter, OnInit, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { ModalComponent } from '../shared/modal/modal.component';
import { Guide, GuideStep } from './guide.types';
import { GUIDES } from './guide-data';
import { guideForUrl, visibleGuides } from './guide-select';

type Auth = { hasPermission(code: string): boolean };

// B20 "วิธีใช้งาน" — real screenshots with numbered boxes (web-guide-feature-howto.md §4 ขั้น D).
// Lazy: created by guide-open.ts and mounted on <body> (a transformed parent would trap `fixed`).
// No overflow-hidden on the image box — the number badges poke out past the box corner.
@Component({
  selector: 'app-guide-viewer',
  standalone: true,
  imports: [ModalComponent, FormsModule, NgTemplateOutlet],
  template: `
    <app-modal [open]="true" title="วิธีใช้งาน" [wide]="true" (close)="closed.emit()">
      @if (!guides.length) {
        <p class="py-8 text-center text-muted">ยังไม่มีไกด์สำหรับหน้านี้</p>
      } @else {
        <div class="flex flex-col gap-4">
          <label class="flex flex-col gap-1 text-sm font-semibold">
            หัวข้อ
            <select class="field" [ngModel]="guide.id" (ngModelChange)="pick($event)" aria-label="เลือกหัวข้อ">
              @for (g of guides; track g.id) {
                <option [value]="g.id">{{ g.title }}</option>
              }
            </select>
          </label>
          <ng-container *ngTemplateOutlet="stepNav" />
          @if (guide.note) {
            <p class="rounded-[14px] bg-warn-tint px-3 py-2 text-sm text-warn-ink">{{ guide.note }}</p>
          }

          <div class="grid gap-5" [class]="step.tall ? 'md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]'">
            <div class="flex justify-center pt-3 pl-3">
              <button
                #frame
                type="button"
                class="relative block w-full cursor-zoom-in"
                [class.max-w-[340px]]="step.tall"
                [attr.aria-label]="'ขยายภาพ: ' + step.alt"
                (click)="openZoom()"
              >
                <img [src]="step.image" [alt]="step.alt" class="block w-full rounded-[14px] border border-line" />
                <ng-container *ngTemplateOutlet="marks" />
              </button>
            </div>

            <!-- sticky beside a tall shot (md+) so the numbers stay readable while it scrolls -->
            <ol class="flex flex-col gap-2.5 md:sticky md:top-0 md:self-start">
              @for (p of step.points; track $index) {
                <li class="flex gap-2.5">
                  <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">{{ $index + 1 }}</span>
                  <span class="min-w-0 pt-0.5 text-[15px]">{{ p }}</span>
                </li>
              }
            </ol>
          </div>

          <!-- again under the image: a tall phone shot pushes the top one off screen -->
          <ng-container *ngTemplateOutlet="stepNav" />
        </div>
      }
    </app-modal>

    @if (zoom) {
      <div
        class="fixed inset-0 z-[60] overflow-auto bg-ink/80 p-8 outline-none"
        role="dialog"
        aria-label="ภาพขยาย"
        tabindex="-1"
        #lightbox
        (click)="unzoom()"
        (keydown.escape)="$event.stopPropagation(); unzoom()"
      >
        <div class="relative mx-auto w-max">
          <img [src]="step.image" [alt]="step.alt" class="block max-w-none rounded-[14px]" [style.width.px]="naturalWidth" />
          <ng-container *ngTemplateOutlet="marks" />
        </div>
      </div>
    }

    <ng-template #stepNav>
      @if (guide.steps.length > 1) {
        <div class="flex items-center justify-between gap-3">
          <button type="button" class="btn-ghost h-11" [disabled]="index === 0" aria-label="ขั้นก่อนหน้า" (click)="go(-1)">‹ ก่อนหน้า</button>
          <span class="text-sm text-muted tabular-nums">ขั้น {{ index + 1 }} / {{ guide.steps.length }}</span>
          <button type="button" class="btn-ghost h-11" [disabled]="index === guide.steps.length - 1" aria-label="ขั้นถัดไป" (click)="go(1)">ถัดไป ›</button>
        </div>
      }
    </ng-template>

    <ng-template #marks>
      @for (b of step.boxes; track b.n) {
        <span
          class="pointer-events-none absolute rounded-lg border-[3px] border-primary"
          [style.left.%]="b.x"
          [style.top.%]="b.y"
          [style.width.%]="b.w"
          [style.height.%]="b.h"
        >
          <span class="absolute -top-3 -left-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-white shadow">{{ b.n }}</span>
        </span>
      }
    </ng-template>
  `,
})
export class GuideViewerComponent implements OnInit {
  @Output() closed = new EventEmitter<void>();
  @ViewChild('frame') frame?: ElementRef<HTMLButtonElement>;
  @ViewChild('lightbox') lightbox?: ElementRef<HTMLDivElement>;

  /** Set by guide-open.ts before first render. null = signed out. */
  auth: Auth | null = null;
  url = '';

  guides: Guide[] = [];
  guide!: Guide;
  index = 0;
  zoom = false;

  ngOnInit() {
    this.guides = visibleGuides(GUIDES, this.auth);
    const id = guideForUrl(this.guides, this.url);
    this.guide = this.guides.find((g) => g.id === id) ?? this.guides[0];
  }

  get step(): GuideStep {
    return this.guide.steps[this.index];
  }

  // Lightbox shows the capture at its CSS size (images are 2x → half the pixel width = sharp).
  get naturalWidth(): number | null {
    const img = this.frame?.nativeElement.querySelector('img');
    return img?.naturalWidth ? img.naturalWidth / 2 : null;
  }

  pick(id: string) {
    this.guide = this.guides.find((g) => g.id === id) ?? this.guide;
    this.index = 0;
    this.toTop();
  }

  go(delta: number) {
    this.index = Math.min(Math.max(this.index + delta, 0), this.guide.steps.length - 1);
    this.toTop();
  }

  // New step/topic starts at the top of the modal's scroll area, not where the last one was left.
  private toTop() {
    this.frame?.nativeElement.closest('.overflow-y-auto')?.scrollTo({ top: 0 });
  }

  openZoom() {
    this.zoom = true;
    setTimeout(() => this.lightbox?.nativeElement.focus()); // so Esc closes the lightbox first
  }

  // Give focus back to the image so Esc still reaches the modal (§8).
  unzoom() {
    this.zoom = false;
    setTimeout(() => this.frame?.nativeElement.focus());
  }
}
