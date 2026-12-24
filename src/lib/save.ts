// Getting a picture or a video out of the app: a download in a browser; in the app, the system share sheet (where it can be saved to the photos or files, or sent).

import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './native';

const toBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export async function saveBlob(blob: Blob, filename: string, title: string): Promise<void> {
  if (isNative()) {
    const written = await Filesystem.writeFile({ path: filename, data: await toBase64(blob), directory: Directory.Cache });
    await Share.share({ title, files: [written.uri], dialogTitle: title });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Saves an image from its address. */
export async function downloadImage(url: string, filename: string): Promise<void> {
  const blob = await (await fetch(url)).blob();
  await saveBlob(blob, filename, filename.replace(/\.[a-z0-9]+$/i, ''));
}

/** The phone's share sheet with the picture itself, where it can; otherwise it just saves the picture. */
export async function shareImage(url: string, filename: string, title: string): Promise<void> {
  try {
    const blob = await (await fetch(url)).blob();
    if (isNative()) { await saveBlob(blob, filename, title); return; }
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title, text: `${title}, as it might stand in the realm. eldermaps.com` }); return; }
  } catch { /* cancelled or not possible: fall back to saving */ }
  await downloadImage(url, filename);
}

/** The phone's share sheet (or the browser's) with a picture already in hand; saves it where sharing is not possible. */
export async function shareBlob(blob: Blob, filename: string, title: string): Promise<void> {
  try {
    if (isNative()) { await saveBlob(blob, filename, title); return; }
    const file = new File([blob], filename, { type: blob.type || 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title, text: `${title}, as it might stand in the realm. eldermaps.com` }); return; }
  } catch { /* cancelled or not possible: fall back to saving */ }
  await saveBlob(blob, filename, title);
}

/** Opens a picture in a page of its own and brings up the print dialog. False when pop-ups are blocked. */
export function printBlob(blob: Blob): boolean {
  // (inside the app there is no second window to print from: the picture goes to the phone's share sheet, which holds Print)
  if (isNative()) { void saveBlob(blob, blob.type === 'image/jpeg' ? 'eldermaps-print.jpg' : 'eldermaps-print.png', 'Print').catch(() => undefined); return true; }
  const url = URL.createObjectURL(blob);
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<html><body style="margin:0"><img src="${url}" style="width:100%" onload="setTimeout(function(){window.print()},300)"></body></html>`); w.document.close();
  return true;
}
