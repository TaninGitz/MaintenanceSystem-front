import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

// Landing route ('') — tries a silent refresh, then sends the user into the app or to
// sign-in. Keeps the "/" URL from showing a flash of the wrong screen on reload.
@Component({
  selector: 'app-home-redirect',
  standalone: true,
  template: `<div class="flex min-h-screen items-center justify-center text-slate-400">Loading...</div>`,
})
export class HomeRedirectComponent implements OnInit {
  constructor(private auth: AuthService, private router: Router) {}

  ngOnInit() {
    this.auth.refresh().subscribe((ok) => {
      this.router.navigate([ok ? '/app' : '/sign-in']);
    });
  }
}
