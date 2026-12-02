// Brings the rooms of one style to the same floor and wall colour, so rooms set side by side blend (the painted designs are left as they are).
//   node _tools/retint-house.mjs <style> <outDir>   (reads public/house/<style>/*.webp, writes the retinted copies into outDir; with --write the files in public/house/<style> are replaced)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp'); sharp.cache(false);
const ROOT = path.resolve(import.meta.dirname, '..');
const [style, out] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const WRITE = process.argv.includes('--write');
const DIR = path.join(ROOT, 'public', 'house', style);
const ROOMS = ['living', 'dining', 'kitchen', 'bedroom', 'bathroom', 'laundry', 'entertainment', 'game', 'workshop', 'garden', 'study', 'entry', 'hallway'];
const W = 1024, H = 820, KEEP = 154;
const polys = {
  floor: [[112, 560], [512, 360], [912, 560], [512, 760]],
  left: [[112, 560], [512, 360], [512, 360 - KEEP], [112, 560 - KEEP]],
  right: [[512, 360], [912, 560], [912, 560 - KEEP], [512, 360 - KEEP]],
};
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
// which region each pixel belongs to (0 none, 1 floor, 2 left wall, 3 right wall)
const region = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) region[y * W + x] = inside(polys.floor, x, y) ? 1 : inside(polys.left, x, y) ? 2 : inside(polys.right, x, y) ? 3 : 0;
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const gam = (v) => { v = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(v * 255))); };
const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
const fi = (t) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
const toLab = (r, g, b) => { const R = lin(r), G = lin(g), B = lin(b); const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883; const fx = f(X), fy = f(Y), fz = f(Z); return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]; };
const fromLab = (L, a, b) => { const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200; const X = fi(fx) * 0.95047, Y = fi(fy), Z = fi(fz) * 1.08883; return [gam(3.2406 * X - 1.5372 * Y - 0.4986 * Z), gam(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), gam(0.0557 * X - 0.204 * Y + 1.057 * Z)]; };

const load = {};
for (const r of ROOMS) { const file = path.join(DIR, `${r}.webp`); if (fs.existsSync(file)) load[r] = (await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })); }
// the stats of every region of every room
const stat = (img, reg) => { const d = img.data; let n = 0, sL = 0, sa = 0, sb = 0, sLL = 0; for (let i = 0; i < W * H; i++) { if (region[i] !== reg || d[i * 4 + 3] < 200) continue; const [L, a, b] = toLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); n++; sL += L; sa += a; sb += b; sLL += L * L; } const mL = sL / n; return { n, L: mL, a: sa / n, b: sb / n, sd: Math.sqrt(Math.max(1, sLL / n - mL * mL)) }; };
const stats = {}; for (const [r, img] of Object.entries(load)) stats[r] = [null, stat(img, 1), stat(img, 2), stat(img, 3)];
const fromFloor = Object.keys(stats).filter((r) => r !== 'garden' && r !== 'hallway');
const statRooms = Object.keys(stats).filter((r) => r !== 'hallway');
// the standard of the style: the median of the rooms (so one odd room does not drag it)
const med = (arr) => { const s = [...arr].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const target = [null, 1, 2, 3].map((reg) => (reg ? { L: med((reg === 1 ? fromFloor : statRooms).map((r) => stats[r][reg].L)), a: med((reg === 1 ? fromFloor : statRooms).map((r) => stats[r][reg].a)), b: med((reg === 1 ? fromFloor : statRooms).map((r) => stats[r][reg].b)), sd: med((reg === 1 ? fromFloor : statRooms).map((r) => stats[r][reg].sd)) } : null));
fs.mkdirSync(out ?? '.', { recursive: true });
for (const [r, img] of Object.entries(load)) {
  if (process.env.ONLY && process.env.ONLY !== r) continue;
  const d = Buffer.from(img.data);
  for (let i = 0; i < W * H; i++) {
    const reg = region[i]; if (!reg || d[i * 4 + 3] === 0 || (reg === 1 && r === 'garden')) continue;
    const s = stats[r][reg], t = target[reg];
    const k = Math.max(0.8, Math.min(1.25, t.sd / s.sd)); const kk = 1 + (k - 1) * 0.6;
    const [L, a, b] = toLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const [R, G, B] = fromLab(Math.max(0, Math.min(100, (L - s.L) * kk + t.L)), a - s.a + t.a, b - s.b + t.b);
    d[i * 4] = R; d[i * 4 + 1] = G; d[i * 4 + 2] = B;
  }
  const buf = await sharp(d, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 90 }).toBuffer();
  fs.writeFileSync(path.join(out ?? '.', `${r}.webp`), buf);
  if (WRITE) { for (let t = 0; t < 6; t++) { try { fs.writeFileSync(path.join(DIR, `${r}.webp`), buf); break; } catch (e) { if (t === 5) throw e; await new Promise((ok) => setTimeout(ok, 400)); } } }
}
console.log(style, 'targets', JSON.stringify(target.slice(1).map((t) => ({ L: Math.round(t.L), a: Math.round(t.a), b: Math.round(t.b) }))));
