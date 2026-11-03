import { Component } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { roleLabel } from '../shared/roles';

// Landing page inside the app (replaces the template's Example list, B3). Placeholder until
// the real per-role homes land: line screen / tech queue (B8), board (B9).
@Component({
  selector: 'app-home',
  standalone: true,
  template: `
    <div class="card animate-fade-up p-8">
      <h2 class="page-title">สวัสดี {{ auth.currentUser?.name }}</h2>
      <p class="mt-1 text-muted">{{ role }}</p>
      <p class="mt-6 text-muted">หน้าหลักสำหรับแจ้งซ่อมและติดตามงานกำลังพัฒนา</p>
    </div>
  `,
})
export class HomeComponent {
  constructor(public auth: AuthService) {}

  get role(): string {
    return roleLabel(this.auth.currentUser?.roles[0]);
  }
}
