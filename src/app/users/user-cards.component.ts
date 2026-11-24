import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import AppSwal, { DangerSwal } from '../shared/swal-theme';
import { showDateTime } from '../shared/repair';

interface Card {
  id: number;
  cardNo: string;
  status: string;
  issuedAt: string;
  revokedAt: string | null;
}

// บัตรของผู้ใช้หนึ่งคน (B12b) — list (active first), bind, revoke. The USB reader types the 10
// digits + Enter into the focused field, so tapping a card = typing it. Rules are the API's
// (utils/cardAdmin): 10 digits, one active holder per number, active users only.
@Component({
  selector: 'app-user-cards',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="flex flex-col gap-4">
      <form class="flex flex-col gap-2" (ngSubmit)="bind()">
        <label class="text-sm font-semibold" for="cardNo">เพิ่มบัตร <span class="font-normal text-muted">(แตะบัตรที่เครื่องอ่าน หรือพิมพ์เลข 10 หลัก)</span></label>
        <div class="flex gap-2">
          <input #cardInput id="cardNo" class="field min-w-0 flex-1 font-mono" name="cardNo" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="0123456789" [(ngModel)]="cardNo" />
          <button type="submit" class="btn-primary h-11 shrink-0 px-5" [disabled]="busy || !cardNo.trim()">ผูกบัตร</button>
        </div>
        @if (activeCount) {
          <label class="flex items-center gap-2 text-sm">
            <input type="checkbox" name="revokeOthers" [(ngModel)]="revokeOthers" />
            ยกเลิกบัตรเดิมที่ใช้งานอยู่ {{ activeCount }} ใบ (บัตรหาย / เปลี่ยนบัตร)
          </label>
        }
      </form>

      @if (cards.length) {
        <ul class="flex flex-col">
          @for (c of cards; track c.id) {
            <li class="flex items-center gap-3 border-t border-line py-2 text-sm" [class.opacity-60]="c.status !== 'active'">
              <span class="font-mono font-semibold">{{ c.cardNo }}</span>
              <span class="badge" [class]="c.status === 'active' ? 'bg-success-tint text-success-ink' : 'bg-neutral-tint text-neutral-ink'">{{ c.status === 'active' ? 'ใช้งาน' : 'ยกเลิกแล้ว' }}</span>
              <span class="min-w-0 flex-1 truncate text-xs text-muted">ผูก {{ dt(c.issuedAt) }}@if (c.revokedAt) { · ยกเลิก {{ dt(c.revokedAt) }}}</span>
              @if (c.status === 'active') {
                <button type="button" class="btn-ghost h-8 shrink-0 px-3 text-xs text-danger" [attr.aria-label]="'ยกเลิกบัตร ' + c.cardNo" (click)="revoke(c)">ยกเลิก</button>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="py-4 text-center text-sm text-muted">{{ loading ? 'กำลังโหลด...' : 'ยังไม่มีบัตร' }}</p>
      }

      <a class="text-sm text-primary underline" [routerLink]="['/app/login-log']" [queryParams]="{ userId: user.id }">ดูประวัติ login ของ {{ user.employeeCode }}</a>
    </div>
  `,
})
export class UserCardsComponent implements OnChanges {
  @Input({ required: true }) user!: { id: number; employeeCode: string; name: string };
  @Output() changed = new EventEmitter<void>();
  @ViewChild('cardInput') cardInput?: ElementRef<HTMLInputElement>;

  cards: Card[] = [];
  cardNo = '';
  revokeOthers = true;
  loading = false;
  busy = false;

  constructor(private http: HttpClient) {}

  dt = (iso: string) => showDateTime(iso);
  get activeCount() {
    return this.cards.filter((c) => c.status === 'active').length;
  }

  ngOnChanges() {
    this.cardNo = '';
    this.load();
  }

  load() {
    this.loading = true;
    this.http.get<{ results: Card[] }>(`${config.apiServer}/api/user/${this.user.id}/cards`).subscribe({
      next: (r) => {
        this.cards = r.results;
        this.revokeOthers = true;
        this.loading = false;
        setTimeout(() => this.cardInput?.nativeElement.focus());
      },
      error: (err) => {
        this.loading = false;
        this.error(err, 'โหลดบัตรไม่สำเร็จ');
      },
    });
  }

  async bind() {
    const cardNo = this.cardNo.trim();
    if (!cardNo) return;
    this.busy = true;
    try {
      await firstValueFrom(this.http.post(`${config.apiServer}/api/user/${this.user.id}/cards`, { cardNo, revokeOthers: this.activeCount > 0 && this.revokeOthers }));
      this.cardNo = '';
      AppSwal.fire({ title: 'ผูกบัตรแล้ว', icon: 'success', timer: 1100, showConfirmButton: false });
      this.changed.emit();
      this.load();
    } catch (err: any) {
      this.error(err, 'ผูกบัตรไม่สำเร็จ');
    } finally {
      this.busy = false;
    }
  }

  async revoke(c: Card) {
    const ok = await DangerSwal.fire({ title: 'ยกเลิกบัตร', text: `บัตร ${c.cardNo} ของ ${this.user.employeeCode} จะใช้ login ไม่ได้อีก`, showCancelButton: true, confirmButtonText: 'ยกเลิกบัตร', cancelButtonText: 'ไม่ยกเลิก' });
    if (!ok.isConfirmed) return;
    try {
      await firstValueFrom(this.http.put(`${config.apiServer}/api/card/${c.id}/revoke`, {}));
      this.changed.emit();
      this.load();
    } catch (err: any) {
      this.error(err, 'ยกเลิกบัตรไม่สำเร็จ');
      this.load();
    }
  }

  private error(err: { error?: { message?: string } }, fallback: string) {
    AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || fallback, icon: 'error' });
  }
}
