import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import config from '../../config';
import { AuthService } from '../services/auth.service';
import { departmentLabel, lineLabel, MasterRef } from '../shared/master-label';

interface Machine {
  code: string;
  name: string;
  model: { name: string } | null; // B14a
  status: string;
  line: MasterRef & { department: MasterRef };
}

// Where a scanned machine QR lands (/r/<code> → /app/m/<code>, B4a). Shows the machine and
// opens the repair form with it preselected (B6b; the phone-optimised form is B8).
@Component({
  selector: 'app-machine-landing',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="card mx-auto max-w-lg animate-fade-up p-6">
      @if (machine) {
        <span class="text-sm text-muted">เครื่องจักร</span>
        <h2 class="page-title font-mono">{{ machine.code }}</h2>
        <p class="mt-1 text-lg">{{ machine.name }}{{ machine.model ? ' · ' + machine.model.name : '' }}</p>
        <p class="text-muted">{{ line }} · {{ dept }}</p>
        @if (machine.status !== 'use') {
          <p class="mt-4 rounded-2xl bg-warn-tint p-3 font-semibold text-warn-ink">เครื่องนี้ถูกปิดใช้งานแล้ว แจ้งซ่อมไม่ได้</p>
        } @else if (canReport) {
          <a class="btn-primary mt-6 h-14 w-full text-lg" [routerLink]="['/app/repairs/new']" [queryParams]="{ machine: machine.code }">แจ้งซ่อมเครื่องนี้</a>
        } @else {
          <p class="mt-6 rounded-2xl bg-soft p-3 text-muted">บัญชีนี้ไม่มีสิทธิ์แจ้งซ่อม</p>
        }
      } @else if (error) {
        <h2 class="page-title">ไม่พบเครื่องจักร</h2>
        <p class="mt-2 text-muted">{{ error }}</p>
      } @else {
        <p class="text-muted">กำลังโหลด...</p>
      }
    </div>
  `,
})
export class MachineLandingComponent implements OnInit {
  machine: Machine | null = null;
  error = '';

  constructor(private http: HttpClient, private route: ActivatedRoute, private auth: AuthService) {}

  get canReport() {
    return this.auth.hasPermission('repair.create');
  }

  get line() {
    return lineLabel(this.machine?.line);
  }
  get dept() {
    return departmentLabel(this.machine?.line.department);
  }

  ngOnInit() {
    const code = this.route.snapshot.paramMap.get('code') ?? '';
    this.http.get<{ result: Machine }>(config.apiServer + '/api/machine/by-code/' + encodeURIComponent(code)).subscribe({
      next: (res) => (this.machine = res.result),
      error: (err) => (this.error = err.error?.message || `รหัส ${code}`),
    });
  }
}
