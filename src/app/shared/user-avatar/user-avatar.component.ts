import { Component, effect, inject, input, signal } from '@angular/core';
import { UserPhotoService } from '../../services/user-photo.service';
import { initials } from '../initials';

// B19 — round avatar: the user's photo, or initials when there is none / it fails to load.
// Size + initials colours come from the host's class, e.g.
//   <app-user-avatar [userId]="u.id" [name]="u.name" [hasPhoto]="u.hasPhoto" class="h-9 w-9 bg-primary-tint text-xs text-primary" />
@Component({
  selector: 'app-user-avatar',
  standalone: true,
  host: {
    class: 'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold select-none',
    '[attr.title]': 'name() || null',
  },
  template: `
    @if (url(); as src) {
      <img [src]="src" alt="" class="h-full w-full object-cover" (error)="url.set(null)" />
    } @else {
      <span aria-hidden="true">{{ ini(name()) }}</span>
    }
  `,
})
export class UserAvatarComponent {
  readonly userId = input.required<number>();
  readonly name = input<string | null | undefined>('');
  readonly hasPhoto = input(false);
  readonly url = signal<string | null>(null);
  readonly ini = initials;
  private photos = inject(UserPhotoService);
  private seq = 0;

  constructor() {
    effect(() => {
      const id = this.userId();
      const has = this.hasPhoto();
      this.photos.version(); // re-run after any upload/remove (old blob URLs are revoked)
      const seq = ++this.seq;
      if (!has) {
        this.url.set(null);
        return;
      }
      this.photos.url(id).then((u) => seq === this.seq && this.url.set(u));
    });
  }
}
