// Turns the wards' video clips (_tools/gen-actions.mjs) into the strips the game plays:
//   walk  → _data/walker/walk-loops/<who>/NN.png, one full stride (then: node _tools/build-walk-sheets.mjs)
//   sit, lie, raise, busy → public/wards/<who>-act-<act>.webp and src/lib/actSheets.ts
// node _tools/build-action-sheets.mjs [race-sex ...]      (no names: every ward that has clips)
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
sharp.cache(false);

const CLIPS = '_data/walker/clips/', TMP = '_data/walker/raw/', LOOPS = '_data/walker/walk-loops/', OUT = 'public/wards/', META = 'src/lib/actSheets.ts';
const S = 720, FEET = { x: 360, y: 660 };    // where gen-actions stood every still on the green screen
const K = 200 / 600;                         // strips are kept at a standing height of 200
const FRAMES = { sit: 18, lie: 24, raise: 12, busy: 40 };

/** One video frame with the green screen taken off, only the figure left. */
async function key(file) {
  const { data } = await sharp(file).resize(S, S).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], m = g - Math.max(r, b);
    let a = m > 50 ? 0 : m > 14 ? Math.round(255 * (50 - m) / 36) : 255;
    if (a && (i / 4 / S | 0) > S * 0.78 && b > g + 25 && r > g + 15) a = 0;   // (the pinkish smears the video leaves by the feet)
    if (m > 0) data[i + 1] = Math.max(r, b);
    data[i + 3] = a;
  }
  const seen = new Uint8Array(S * S); let best = [];   // (only the figure itself: the largest joined patch)
  for (let p = 0; p < S * S; p++) {
    if (seen[p] || data[p * 4 + 3] < 60) continue;
    const st = [p], got = []; seen[p] = 1;
    while (st.length) { const q = st.pop(); got.push(q); for (const n of [q - 1, q + 1, q - S, q + S]) if (n >= 0 && n < S * S && !seen[n] && data[n * 4 + 3] >= 60) { seen[n] = 1; st.push(n); } }
    if (got.length > best.length) best = got;
  }
  const keep = new Uint8Array(S * S); for (const q of best) for (const n of [q, q - 1, q + 1, q - S, q + S]) keep[n] = 1;
  for (let p = 0; p < S * S; p++) if (!keep[p]) data[p * 4 + 3] = 0;
  return data;
}
async function framesOf(file) {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
  if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, TMP + '%03d.png'], { stdio: 'inherit' }).status) throw new Error('ffmpeg ' + file);
  const out = []; for (const f of fs.readdirSync(TMP).sort()) out.push(await key(TMP + f));
  return out;
}
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 16) s += Math.abs(a[i + 3] - b[i + 3]) + (a[i + 3] && b[i + 3] ? Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) : 0); return s / (a.length / 16); };
function box(frames) {
  let l = S, t = S, r = 0, b = 0;
  for (const f of frames) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (f[(y * S + x) * 4 + 3] > 40) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  return { left: l, top: t, width: r - l + 1, height: b - t + 1 };
}
const png = (f) => sharp(f, { raw: { width: S, height: S, channels: 4 } });

async function walk(who, frames) {
  let best = { d: 1e9 };
  for (let P = Number(process.env.MINP || 22); P <= 44; P++) for (let s = 12; s + P + 1 < frames.length; s++) { const d = diff(frames[s], frames[s + P]) + diff(frames[s + 1], frames[s + P + 1]); if (d < best.d) best = { d, s, P }; }
  const cyc = frames.slice(best.s, best.s + best.P);
  let t = S, b = 0, sx = 0, n = 0; for (const f of cyc) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (f[(y * S + x) * 4 + 3] > 140) { t = Math.min(t, y); b = Math.max(b, y); sx += x; n++; }
  const out = LOOPS + who; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const cx = Math.round(sx / n), sc = 400 / (b - t);
  for (let k = 0; k < cyc.length; k++) await png(cyc[k]).extract({ left: Math.max(0, cx - 180), top: t, width: 360, height: b - t + 1 }).resize(Math.round(360 * sc), Math.round((b - t + 1) * sc)).png().toFile(out + '/' + String(k).padStart(2, '0') + '.png');
  console.log(who, 'walk: stride of', best.P, 'frames, seam', best.d.toFixed(1));
}

async function act(who, name, frames) {
  let pick = frames;
  if (name !== 'busy') {   // (the still start and the still end are cut away)
    const first = frames[0], last = frames[frames.length - 1], span = diff(first, last) || 1;
    let a = 0, z = frames.length - 1;
    while (a < z && diff(frames[a + 1], first) < span * 0.06) a++;
    while (z > a && diff(frames[z - 1], last) < span * 0.06) z--;
    pick = frames.slice(a, z + 1);
  } else pick = frames.slice(0, -1);
  const n = Math.min(FRAMES[name], pick.length);
  const use = Array.from({ length: n }, (_, i) => pick[Math.round((i * (pick.length - 1)) / Math.max(1, n - 1))]);
  const bx = box(use), w = Math.round(bx.width * K), h = Math.round(bx.height * K);
  const cells = [];
  for (let i = 0; i < n; i++) cells.push({ input: await png(use[i]).extract(bx).resize(w, h).png().toBuffer(), left: i * w, top: 0 });
  await sharp({ create: { width: w * n, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(cells).webp({ quality: 84, alphaQuality: 90 }).toFile(`${OUT}${who}-act-${name}.webp`);
  const end = box([use[n - 1]]);
  // (the working strip also carries where the hands are in each frame, so that what is held can be drawn in them: the foremost point of the figure at the height of the waist)
  const hands = name !== 'busy' ? undefined : use.flatMap((f) => {
    let right = 0; const top = FEET.y - 600, y0 = Math.round(top + 600 * 0.3), y1 = Math.round(top + 600 * 0.54);
    for (let y = y0; y <= y1; y++) for (let x = S - 1; x > right; x--) if (f[(y * S + x) * 4 + 3] > 140) { right = x; break; }
    let sum = 0, c = 0; for (let y = y0; y <= y1; y++) for (let x = right - 14; x <= right; x++) if (f[(y * S + x) * 4 + 3] > 140) { sum += y; c++; }
    return [Math.round((right - 8 - bx.left) * K), Math.round((sum / (c || 1) - bx.top) * K)];
  });
  // (ax, ay: where the feet stood, within a frame; mx, my: the middle of the figure in the last frame, for lying on a bed)
  return { n, w, h, hands, ax: Math.round((FEET.x - bx.left) * K), ay: Math.round((FEET.y - bx.top) * K), mx: Math.round((end.left + end.width / 2 - bx.left) * K), my: Math.round((end.top + end.height / 2 - bx.top) * K) };
}

let meta = {};
if (fs.existsSync(META)) { const m = fs.readFileSync(META, 'utf8').match(/= (\{.*\});/s); if (m) meta = JSON.parse(m[1]); }
const have = new Set(fs.readdirSync(CLIPS).filter((f) => f.endsWith('.mp4')).map((f) => f.replace(/-(walk|sit|lie|raise|busy)\.mp4$/, '')));
const names = process.argv.length > 2 ? process.argv.slice(2) : [...have].sort();
for (const who of names) {
  for (const name of ['walk', 'sit', 'lie', 'raise', 'busy']) {
    const file = `${CLIPS}${who}-${name}.mp4`;
    if (!fs.existsSync(file)) { console.log(who, name, 'no clip'); continue; }
    if (name === 'walk') { if (!fs.existsSync(LOOPS + who)) await walk(who, await framesOf(file)); continue; }
    (meta[who] ??= {})[name] = await act(who, name, await framesOf(file));
  }
  fs.writeFileSync(META, `// Written by _tools/build-action-sheets.mjs: the strips of each ward sitting down, lying down, lifting the hands to work, and working.\n// n frames of w×h, standing height 200; (ax, ay) is where the feet were, (mx, my) the middle of the figure in the last frame.\nexport interface Act { n: number; w: number; h: number; ax: number; ay: number; mx: number; my: number; hands?: number[] }\nexport type ActName = 'sit' | 'lie' | 'raise' | 'busy';\nexport const ACT_SHEETS: Record<string, Partial<Record<ActName, Act>>> = ${JSON.stringify(meta)};\n`);
  console.log(who, 'done');
}
fs.rmSync(TMP, { recursive: true, force: true });
