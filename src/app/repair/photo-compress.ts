import { fitWithin } from '../shared/repair';

// Shrink a phone photo before upload (spec §13: compress on the client). The API re-encodes
// with sharp anyway; this just keeps uploads small on the factory Wi-Fi.
export const MAX_PHOTOS = 5;
const MAX_SIDE = 1600;

export async function compressImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`อ่านรูป ${file.name} ไม่ได้`));
      el.src = url;
    });
    const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, MAX_SIDE);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('บีบอัดรูปไม่สำเร็จ'))), 'image/jpeg', 0.8));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function photosForm(files: File[]): Promise<FormData> {
  const fd = new FormData();
  for (const [i, f] of files.entries()) fd.append('photos', await compressImage(f), `photo-${i + 1}.jpg`);
  return fd;
}
