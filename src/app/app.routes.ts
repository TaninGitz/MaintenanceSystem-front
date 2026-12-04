import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from './services/auth.service';
import { homeRouteFor } from './shared/landing';
import { authGuard } from './guards/auth.guard';
import { HomeRedirectComponent } from './home-redirect/home-redirect.component';
import { SignInComponent } from './sign-in/sign-in.component';
import { ChangePasswordComponent } from './change-password/change-password.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { NotFoundComponent } from './not-found/not-found.component';

export const routes: Routes = [
  { path: '', component: HomeRedirectComponent },
  { path: 'sign-in', component: SignInComponent },
  { path: 'change-password', component: ChangePasswordComponent, canActivate: [authGuard] },
  // Machine QR (B4a): the printed URL stays short and stable; the app page may move.
  { path: 'r/:code', redirectTo: 'app/m/:code' },
  // QR labels — outside the app shell so only the labels print. Lazy (qrcode lib).
  {
    // B26 — one repair request as an A4 page (print / Save as PDF), outside the app shell like print/qr
    path: 'print/repair/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./repair/repair-print.component').then((m) => m.RepairPrintComponent),
  },
  {
    path: 'print/qr',
    canActivate: [authGuard],
    loadComponent: () => import('./master/qr-print.component').then((m) => m.QrPrintComponent),
  },
  {
    // Everything under /app requires a session (authGuard). Add feature pages as children.
    path: 'app',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      // /app → the screen each role works in (shared/landing: queue / board), else home (B16)
      { path: '', pathMatch: 'full', redirectTo: () => homeRouteFor(inject(AuthService).currentUser?.roles ?? []) ?? '/app/home' },
      { path: 'home', loadComponent: () => import('./home/home.component').then((m) => m.HomeComponent) }, // B16 lazy (keeps the initial bundle)
      // Lazy: setup screens used by a few people shouldn't weigh on the line tablets' first load.
      { path: 'master', loadComponent: () => import('./master/master-page.component').then((m) => m.MasterPageComponent) },
      { path: 'm/:code', loadComponent: () => import('./master/machine-landing.component').then((m) => m.MachineLandingComponent) },
      { path: 'repairs', loadComponent: () => import('./repair/repair-list.component').then((m) => m.RepairListComponent) },
      { path: 'repairs/new', loadComponent: () => import('./repair/repair-new.component').then((m) => m.RepairNewComponent) },
      { path: 'repairs/:id', loadComponent: () => import('./repair/repair-detail.component').then((m) => m.RepairDetailComponent) },
      // Leader / supervisor board (B9a)
      { path: 'board', loadComponent: () => import('./repair/repair-board.component').then((m) => m.RepairBoardComponent) },
      // Line tablet (B8b)
      { path: 'line', loadComponent: () => import('./repair/line-board.component').then((m) => m.LineBoardComponent) },
      // B34 ผังโรงงาน — any signed-in user views; master.manage edits (API enforces)
      { path: 'layout', loadComponent: () => import('./factory-layout/layout-page.component').then((m) => m.LayoutPageComponent) },
      // Technician screens (B8a, phone-first)
      { path: 'queue', loadComponent: () => import('./repair/tech-queue.component').then((m) => m.TechQueueComponent) },
      { path: 'job/:id', loadComponent: () => import('./repair/tech-job.component').then((m) => m.TechJobComponent) },
      { path: 'report', loadComponent: () => import('./report/report-page.component').then((m) => m.ReportPageComponent) },
      { path: 'calendar', loadComponent: () => import('./calendar/calendar-page.component').then((m) => m.CalendarPageComponent) },
      { path: 'audit-log', loadComponent: () => import('./audit-log/audit-log-list.component').then((m) => m.AuditLogListComponent) },
      { path: 'users', loadComponent: () => import('./users/user-list.component').then((m) => m.UserListComponent) },
      { path: 'login-log', loadComponent: () => import('./users/login-log.component').then((m) => m.LoginLogComponent) },
      { path: 'settings', loadComponent: () => import('./settings/settings-page.component').then((m) => m.SettingsPageComponent) },
    ],
  },
  { path: '404', component: NotFoundComponent },
  { path: '**', redirectTo: '404' },
];
