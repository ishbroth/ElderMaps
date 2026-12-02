// The frame a picture or a map is given when it is saved, printed or shared: the burnt, ragged edge of old parchment when the map wears its parchment look, otherwise no border at all
// (the open style of the dragon view). The map screen says which one is showing.

export type FrameStyle = 'parchment' | 'plain';
let current: FrameStyle = 'plain';
export const setFrameStyle = (s: FrameStyle) => { current = s; };
export const frameStyle = (): FrameStyle => current;

const bitmapOf = (blob: Blob): Promise<HTMLImageElement> => new Promise((res, rej) => {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); res(img); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
  img.src = url;
});

/** The picture inside the frame of the current style, with the line of who first had it pictured burnt into its corner (as it shows on the screen). */
export async function framed(blob: Blob, label?: string): Promise<Blob> {
  if (current === 'plain' && !label) return blob;
  const img = await bitmapOf(blob);
  if (label) {
    const c0 = document.createElement('canvas'); c0.width = img.naturalWidth; c0.height = img.naturalHeight;
    const g0 = c0.getContext('2d') as CanvasRenderingContext2D; g0.drawImage(img, 0, 0);
    const fs0 = Math.max(12, Math.round(c0.width * 0.019));
    g0.font = fs0 + 'px sans-serif'; g0.textBaseline = 'alphabetic'; g0.fillStyle = '#f4f4ee'; g0.shadowColor = '#000'; g0.shadowBlur = fs0 * 0.5;
    g0.fillText(label, fs0 * 0.6, c0.height - fs0 * 0.5); g0.fillText(label, fs0 * 0.6, c0.height - fs0 * 0.5);
    const b0 = await new Promise<Blob>((res) => c0.toBlob((b) => res(b ?? blob), 'image/png'));
    if (current === 'plain') return b0;
    return framed(b0);
  }
  const w0 = img.naturalWidth, h0 = img.naturalHeight, m = Math.round(Math.min(w0, h0) * 0.07);
  const W = w0 + m * 2, H = h0 + m * 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  // the page
  g.fillStyle = '#d8c7a0'; g.fillRect(0, 0, W, H);
  let s = 11;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 260; i++) { // stains and fibres
    const x = rand() * W, y = rand() * H, r = (0.02 + rand() * 0.09) * Math.min(W, H);
    const k = g.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, `rgba(110,78,36,${0.05 + rand() * 0.07})`); k.addColorStop(1, 'rgba(110,78,36,0)');
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // the burnt edge: dark at the outside, fading in
  const burn = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  burn.addColorStop(0, 'rgba(60,38,14,0)'); burn.addColorStop(1, 'rgba(60,38,14,0.55)');
  g.fillStyle = burn; g.fillRect(0, 0, W, H);
  // the ragged opening the picture shows through
  const jag = (x: number, y: number, nx: number, ny: number): [number, number] => [x + nx * rand() * m * 0.14, y + ny * rand() * m * 0.14];
  const step = Math.max(8, Math.round(m * 0.18)), pts: [number, number][] = [];
  for (let x = m; x < W - m; x += step) pts.push(jag(x, m, 0, 1));
  for (let y = m; y < H - m; y += step) pts.push(jag(W - m, y, -1, 0));
  for (let x = W - m; x > m; x -= step) pts.push(jag(x, H - m, 0, -1));
  for (let y = H - m; y > m; y -= step) pts.push(jag(m, y, 1, 0));
  const trace = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  g.save(); trace(); g.clip(); g.drawImage(img, m, m, w0, h0); g.restore();
  trace(); g.lineWidth = Math.max(3, m * 0.05); g.strokeStyle = 'rgba(47,35,22,0.85)'; g.stroke();
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? blob), 'image/png'));
}
