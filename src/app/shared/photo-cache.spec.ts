import { PhotoCache } from './photo-cache';

// A controllable loader: each call returns a promise the test resolves/rejects by hand.
function harness() {
  const calls: { id: number; resolve: (b: Blob | null) => void; reject: (e: unknown) => void }[] = [];
  const revoked: string[] = [];
  let n = 0;
  const cache = new PhotoCache(
    (id) => new Promise((resolve, reject) => calls.push({ id, resolve, reject })),
    () => `blob:${++n}`,
    (u) => revoked.push(u),
  );
  return { cache, calls, revoked };
}
const blob = () => new Blob(['x'], { type: 'image/jpeg' });
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('PhotoCache (B19 — avatar blob URLs per user id)', () => {
  it('loads once and returns the same URL to every caller (in-flight + later)', async () => {
    const { cache, calls } = harness();
    const a = cache.get(7);
    const b = cache.get(7);
    expect(calls.length).toBe(1);
    calls[0].resolve(blob());
    expect(await a).toBe('blob:1');
    expect(await b).toBe('blob:1');
    expect(await cache.get(7)).toBe('blob:1');
    expect(calls.length).toBe(1);
  });

  it('remembers "no photo" (null) without asking again', async () => {
    const { cache, calls } = harness();
    const a = cache.get(3);
    calls[0].resolve(null);
    expect(await a).toBeNull();
    expect(await cache.get(3)).toBeNull();
    expect(calls.length).toBe(1);
  });

  it('a failed load resolves null but is NOT cached (next get retries)', async () => {
    const { cache, calls } = harness();
    const a = cache.get(5);
    calls[0].reject(new Error('network'));
    expect(await a).toBeNull();
    const b = cache.get(5);
    expect(calls.length).toBe(2);
    calls[1].resolve(blob());
    expect(await b).toBe('blob:1');
  });

  it('invalidate revokes the old URL and the next get reloads', async () => {
    const { cache, calls, revoked } = harness();
    const a = cache.get(9);
    calls[0].resolve(blob());
    await a;
    cache.invalidate(9);
    expect(revoked).toEqual(['blob:1']);
    const b = cache.get(9);
    expect(calls.length).toBe(2);
    calls[1].resolve(blob());
    expect(await b).toBe('blob:2');
  });

  it('a load that finishes after invalidate is discarded (no URL made, not cached)', async () => {
    const { cache, calls, revoked } = harness();
    const stale = cache.get(4);
    cache.invalidate(4); // e.g. admin uploaded a new photo while the old one was loading
    const fresh = cache.get(4);
    calls[1].resolve(blob()); // new photo arrives first
    expect(await fresh).toBe('blob:1');
    calls[0].resolve(blob()); // old one arrives late
    await flush();
    expect(await stale).toBeNull();
    expect(revoked).toEqual([]); // nothing leaked: the late blob never became a URL
    expect(await cache.get(4)).toBe('blob:1');
    expect(calls.length).toBe(2);
  });

  it('invalidate on an unknown id is a no-op', () => {
    const { cache, revoked } = harness();
    cache.invalidate(42);
    expect(revoked).toEqual([]);
  });

  it('users are independent', async () => {
    const { cache, calls } = harness();
    const a = cache.get(1);
    const b = cache.get(2);
    expect(calls.map((c) => c.id)).toEqual([1, 2]);
    calls[1].resolve(blob());
    calls[0].resolve(null);
    expect(await a).toBeNull();
    expect(await b).toBe('blob:1');
  });
});
