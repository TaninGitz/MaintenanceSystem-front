import { copyText } from './copy-text';

// user 2026-12-03: the "คัดลอก" button did nothing on the LAN demo — navigator.clipboard only exists on
// https / localhost. copyText falls back to a hidden textarea + execCommand('copy'), which works on http.
describe('copyText', () => {
  const realClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const setClipboard = (value: unknown) => Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
  let exec: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    exec = vi.fn(() => true);
    (document as unknown as { execCommand: unknown }).execCommand = exec;
  });
  afterEach(() => {
    if (realClipboard) Object.defineProperty(navigator, 'clipboard', realClipboard);
    else delete (navigator as unknown as { clipboard?: unknown }).clipboard;
  });

  it('uses the clipboard API when there is one', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard({ writeText });
    expect(await copyText('abc-1234')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('abc-1234');
    expect(exec).not.toHaveBeenCalled();
  });

  it('no clipboard API (http on the LAN) → textarea + execCommand, and the textarea is removed', async () => {
    setClipboard(undefined);
    let copiedValue = '';
    exec.mockImplementation(() => {
      copiedValue = (document.activeElement as HTMLTextAreaElement).value;
      return true;
    });
    expect(await copyText('abc-1234')).toBe(true);
    expect(exec).toHaveBeenCalledWith('copy');
    expect(copiedValue).toBe('abc-1234');
    expect(document.querySelectorAll('textarea').length).toBe(0);
  });

  it('clipboard API refuses (no permission) → falls back too', async () => {
    setClipboard({ writeText: () => Promise.reject(new Error('NotAllowedError')) });
    expect(await copyText('x')).toBe(true);
    expect(exec).toHaveBeenCalledWith('copy');
  });

  it('nothing works → false (the caller tells the user to write it down)', async () => {
    setClipboard(undefined);
    exec.mockImplementation(() => false);
    expect(await copyText('x')).toBe(false);
    exec.mockImplementation(() => {
      throw new Error('no');
    });
    expect(await copyText('x')).toBe(false);
    expect(document.querySelectorAll('textarea').length).toBe(0);
  });
});
