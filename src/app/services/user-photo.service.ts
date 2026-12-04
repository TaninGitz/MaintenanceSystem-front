import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import config from '../../config';
import { PhotoCache } from '../shared/photo-cache';

// B19 รูปพนักงาน — read: GET /api/user/:id/photo (any signed-in user; 404 = no photo → initials).
// Change: ADMIN only (user.manage). Blob URLs are cached per user id for the whole session;
// setPhoto/removePhoto invalidate so every <app-user-avatar> picks up the change on next render.
@Injectable({ providedIn: 'root' })
export class UserPhotoService {
  private cache = new PhotoCache((id) =>
    // ?size=thumb: a 192 px square cropped from the top by the API — every avatar is ≤ 80 px, and the
    // browser shrinking the 512 px photo itself looked jagged (user 2026-12-04)
    firstValueFrom(this.http.get(`${config.apiServer}/api/user/${id}/photo`, { params: { size: 'thumb' }, responseType: 'blob' })).catch((e: HttpErrorResponse) => {
      if (e.status === 404) return null; // no photo — remembered
      throw e; // anything else: retried next time
    }),
  );
  /** Bumped on every change so avatars already on screen reload (their old blob URL is revoked). */
  readonly version = signal(0);

  constructor(private http: HttpClient) {}

  url(userId: number): Promise<string | null> {
    return this.cache.get(userId);
  }

  /** `photo` = already shrunk by the caller (compressImage lives in the lazy users chunk — keep it
   *  out of here: this service is in the initial bundle via the layout's avatar).
   *  → the user's new updatedAt (keep it for the edit form's optimistic lock). */
  async setPhoto(userId: number, photo: Blob): Promise<string> {
    const fd = new FormData();
    fd.append('photo', photo, 'photo.jpg');
    const r = await firstValueFrom(this.http.put<{ result: { updatedAt: string } }>(`${config.apiServer}/api/user/${userId}/photo`, fd));
    this.changed(userId);
    return r.result.updatedAt;
  }

  async removePhoto(userId: number): Promise<string> {
    const r = await firstValueFrom(this.http.delete<{ result: { updatedAt: string } }>(`${config.apiServer}/api/user/${userId}/photo`));
    this.changed(userId);
    return r.result.updatedAt;
  }

  private changed(userId: number) {
    this.cache.invalidate(userId);
    this.version.update((v) => v + 1);
  }
}
