import { safeReturnUrl, urlPath } from './return-url';

describe('safeReturnUrl (after login, go back to the QR page that sent you — never off-site)', () => {
  it('keeps in-app paths, incl. query', () => {
    expect(safeReturnUrl('/r/M-PRESS-03')).toBe('/r/M-PRESS-03');
    expect(safeReturnUrl('/app/master?tab=machines')).toBe('/app/master?tab=machines');
  });

  it('falls back to /app for anything else', () => {
    expect(safeReturnUrl(null)).toBe('/app');
    expect(safeReturnUrl(undefined)).toBe('/app');
    expect(safeReturnUrl('')).toBe('/app');
    expect(safeReturnUrl('app/home')).toBe('/app'); // not absolute
  });

  it('blocks open redirects', () => {
    expect(safeReturnUrl('https://evil.example')).toBe('/app');
    expect(safeReturnUrl('//evil.example/x')).toBe('/app');
    expect(safeReturnUrl('/\\evil.example')).toBe('/app');
    expect(safeReturnUrl('javascript:alert(1)')).toBe('/app');
  });

  it('never returns to the sign-in page itself (loop)', () => {
    expect(safeReturnUrl('/sign-in')).toBe('/app');
    expect(safeReturnUrl('/sign-in?returnUrl=%2Fx')).toBe('/app');
  });
});

describe('B28 — QR → sign-in → forced password change → back to the machine', () => {
  it('never returns to the change-password page itself (loop)', () => {
    expect(safeReturnUrl('/change-password')).toBe('/app');
    expect(safeReturnUrl('/change-password?returnUrl=%2Fapp%2Fm%2FMC-A3')).toBe('/app');
    expect(safeReturnUrl('/change-password/')).toBe('/app');
  });

  it('still keeps a machine page', () => {
    expect(safeReturnUrl('/app/m/MC-A3')).toBe('/app/m/MC-A3');
  });
});

describe('urlPath (router url without query / hash — guard compares paths)', () => {
  it('drops query and hash', () => {
    expect(urlPath('/change-password?returnUrl=%2Fapp%2Fm%2FMC-A3')).toBe('/change-password');
    expect(urlPath('/change-password#x')).toBe('/change-password');
    expect(urlPath('/change-password')).toBe('/change-password');
    expect(urlPath('/app/m/MC-A3')).toBe('/app/m/MC-A3');
  });
});
