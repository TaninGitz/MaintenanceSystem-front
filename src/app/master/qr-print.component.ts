import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import QRCode from 'qrcode';
import config from '../../config';
import { lineLabel, MasterRef } from '../shared/master-label';
import { machineQrUrl } from '../shared/machine';

interface Machine {
  code: string;
  name: string;
  status: string;
  line: MasterRef;
}
interface Label {
  code: string;
  name: string;
  line: string;
  url: string;
  svg: SafeHtml;
}

// QR labels for machines (B4a). /print/qr?codes=A,B — outside the app shell so only the
// labels go to paper. Each QR is a URL (<app>/r/<code>) a phone camera opens directly.
// Lazy route: the qrcode library only loads here.
@Component({
  selector: 'app-qr-print',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="mx-auto flex max-w-[210mm] flex-col gap-4 p-4 print:p-0">
      <div class="flex flex-wrap items-center gap-2 print:hidden">
        <a routerLink="/app/master" class="btn-ghost h-11 text-sm">← กลับ</a>
        <span class="text-muted">{{ labels.length }} ป้าย · QR ลิงก์ไปที่ {{ origin }}/r/…</span>
        <button class="btn-primary ml-auto h-11 text-sm" [disabled]="!labels.length" (click)="print()">พิมพ์</button>
      </div>
      @if (missing.length) {
        <p class="rounded-2xl bg-warn-tint p-3 text-sm text-warn-ink print:hidden">ไม่พบรหัส: {{ missing.join(', ') }}</p>
      }
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3 print:gap-[4mm]">
        @for (l of labels; track l.code) {
          <div class="flex break-inside-avoid flex-col items-center rounded-2xl border border-line bg-white p-3 text-center print:rounded-none print:border-ink">
            <div class="w-full max-w-[44mm]" [innerHTML]="l.svg"></div>
            <span class="mt-1 font-mono text-lg font-bold">{{ l.code }}</span>
            <span class="text-xs">{{ l.name }}</span>
            <span class="text-xs text-muted">{{ l.line }}</span>
            <span class="mt-1 text-[10px] text-muted">สแกนเพื่อแจ้งซ่อม</span>
          </div>
        }
      </div>
    </div>
  `,
})
export class QrPrintComponent implements OnInit {
  labels: Label[] = [];
  missing: string[] = [];
  // Where the app is served when printing (incl. base href) — the QR must point back here.
  readonly origin = document.baseURI.replace(/\/+$/, '');

  constructor(private http: HttpClient, private route: ActivatedRoute, private sanitizer: DomSanitizer) {}

  ngOnInit() {
    const codes = (this.route.snapshot.queryParamMap.get('codes') ?? '').split(',').map((c) => c.trim()).filter(Boolean);
    this.http
      .get<{ results: Machine[] }>(config.apiServer + '/api/machine/list', { params: { includeInactive: '1' } })
      .subscribe(async (res) => {
        const byCode = new Map(res.results.map((m) => [m.code.toUpperCase(), m]));
        this.missing = codes.filter((c) => !byCode.has(c.toUpperCase()));
        const found = codes.map((c) => byCode.get(c.toUpperCase())).filter((m): m is Machine => !!m);
        this.labels = await Promise.all(found.map((m) => this.toLabel(m)));
      });
  }

  private async toLabel(m: Machine): Promise<Label> {
    const url = machineQrUrl(this.origin, m.code);
    // SVG prints sharp at any size; margin 1 module (the label border gives the quiet zone).
    const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 1 });
    // Generated locally by the qrcode library from our own URL — safe to trust as HTML.
    return { code: m.code, name: m.name, line: lineLabel(m.line), url, svg: this.sanitizer.bypassSecurityTrustHtml(svg) };
  }

  print() {
    window.print();
  }
}
