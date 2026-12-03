// Copy text to the clipboard (user 2026-12-03). navigator.clipboard only exists on https / localhost —
// on the LAN demo (http://<ip>) and an http deploy it is undefined, so fall back to a hidden textarea +
// execCommand('copy') (deprecated but still the only way on http). false = tell the user to copy by hand.
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* no permission — try the fallback */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(ta);
  try {
    ta.focus();
    ta.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    ta.remove();
  }
}
