// Pure helpers for triggering a browser download and naming export files.

export function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
}

function timestampForFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[\\/:*?"<>|]/g, '-').trim();
}

/** base + (selected scope/filter parts) + timestamp + ext. Mirrors the backend helper. */
export function buildExportFilename(base: string, filterParts: (string | null | undefined)[], ext: string): string {
  const cleanParts = filterParts.filter((p): p is string => !!p && p.trim() !== '').map(sanitizeFilenamePart);
  const middle = cleanParts.length ? '_' + cleanParts.join('-') : '';
  return `${base}${middle}_${timestampForFilename()}.${ext}`;
}
