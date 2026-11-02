import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100">
      <p class="text-5xl font-bold text-slate-800">404</p>
      <p class="text-slate-500">Page not found</p>
      <a routerLink="/" class="text-sky-700 hover:underline">Go home</a>
    </div>
  `,
})
export class NotFoundComponent {}
