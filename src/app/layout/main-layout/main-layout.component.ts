import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { NavLink, visibleNavLinks } from '../../shared/nav-links';

// App shell: top bar + nav + <router-outlet> for feature pages. The nav is driven by
// shared/nav-links.ts (NAV_GROUPS) — declare a feature there once and it appears here
// automatically, permission-gated. Add pages as children in app.routes.ts.
@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <div class="min-h-screen bg-slate-100">
      <header class="flex items-center justify-between bg-sky-800 px-6 py-3 text-white">
        <span class="text-lg font-semibold">App</span>
        <nav class="flex items-center gap-4 text-sm">
          @for (link of links; track link.path) {
            <a
              [routerLink]="link.path"
              routerLinkActive="font-semibold underline"
              class="flex items-center gap-1.5 hover:underline"
            >
              <app-icon [name]="link.icon" class="h-4 w-4" />
              {{ link.labelTh || link.label }}
            </a>
          }
          <span class="text-sky-200">{{ auth.currentUser?.name }}</span>
          <button class="rounded bg-sky-900 px-3 py-1 hover:bg-sky-950" (click)="logout()">Logout</button>
        </nav>
      </header>
      <main class="mx-auto max-w-5xl p-6">
        <router-outlet></router-outlet>
      </main>
    </div>
  `,
})
export class MainLayoutComponent {
  links: NavLink[];

  constructor(public auth: AuthService, private router: Router) {
    this.links = visibleNavLinks(this.auth);
  }

  logout() {
    this.auth.logout().subscribe(() => this.router.navigate(['/sign-in']));
  }
}
