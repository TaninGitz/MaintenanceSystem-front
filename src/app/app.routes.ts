import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { HomeRedirectComponent } from './home-redirect/home-redirect.component';
import { SignInComponent } from './sign-in/sign-in.component';
import { ChangePasswordComponent } from './change-password/change-password.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { ExampleListComponent } from './example/example-list.component';
import { AuditLogListComponent } from './audit-log/audit-log-list.component';
import { NotFoundComponent } from './not-found/not-found.component';

export const routes: Routes = [
  { path: '', component: HomeRedirectComponent },
  { path: 'sign-in', component: SignInComponent },
  { path: 'change-password', component: ChangePasswordComponent, canActivate: [authGuard] },
  {
    // Everything under /app requires a session (authGuard). Add feature pages as children.
    path: 'app',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'example', pathMatch: 'full' },
      { path: 'example', component: ExampleListComponent },
      { path: 'audit-log', component: AuditLogListComponent },
    ],
  },
  { path: '404', component: NotFoundComponent },
  { path: '**', redirectTo: '404' },
];
