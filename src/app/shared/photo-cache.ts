// B19 — one blob URL per user id for avatars (an <img src> can't send the auth header, so photos
// are fetched as blobs). Framework-free so it's unit-tested directly: shared/photo-cache.spec.ts.
// - concurrent / later get(id) share one load
// - "no photo" (loader → null) is remembered; a failed load is not (next get retries)
// - invalidate(id) revokes the URL; a load still in flight at that moment is discarded on arrival
type Entry = { promise: Promise<string | null>; url: string | null };

export class PhotoCache {
  private entries = new Map<number, Entry>();

  constructor(
    private load: (id: number) => Promise<Blob | null>,
    private toUrl: (b: Blob) => string = (b) => URL.createObjectURL(b),
    private revoke: (url: string) => void = (u) => URL.revokeObjectURL(u),
  ) {}

  get(id: number): Promise<string | null> {
    const hit = this.entries.get(id);
    if (hit) return hit.promise;
    const entry: Entry = { promise: Promise.resolve(null), url: null };
    const current = () => this.entries.get(id) === entry;
    entry.promise = this.load(id).then(
      (blob) => {
        if (!current()) return null; // invalidated while loading
        entry.url = blob ? this.toUrl(blob) : null;
        return entry.url;
      },
      () => {
        if (current()) this.entries.delete(id);
        return null;
      },
    );
    this.entries.set(id, entry);
    return entry.promise;
  }

  invalidate(id: number) {
    const e = this.entries.get(id);
    if (!e) return;
    this.entries.delete(id);
    if (e.url) this.revoke(e.url);
  }
}
