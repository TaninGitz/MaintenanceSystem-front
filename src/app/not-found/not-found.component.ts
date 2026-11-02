import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="flex min-h-screen flex-col items-center justify-center gap-3 p-4">
      <p class="text-6xl font-bold">404</p>
      <p class="text-muted">ไม่พบหน้าที่ต้องการ</p>
      <a routerLink="/" class="btn-primary mt-2">กลับหน้าแรก</a>
    </div>
  `,
})
export class NotFoundComponent {}
