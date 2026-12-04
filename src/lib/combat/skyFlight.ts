// The dragon circling a city, drawn simply: a flight like a great bird's, from painted pictures.
//
// It flies a ring seen from a little above, so its heading turns steadily round: across (the side picture), toward you and across (three-quarter front), straight toward you, toward you and across the other
// way, across the other way, away and across, straight away, away and across the first way. Each of the eight headings is a picture with three wing positions (up, level, down); the ones that face right are the ones
// that face left turned about. The picture changes when the heading passes the half way mark between two (a quick change, once), never in mid-flight, and the wings beat as a flip-book of single pictures,
// up, level, down, level, a few beats and then a glide (two wing positions are never laid over each other for more than a blink).
// When it stops to breathe on the city it rears back (the side picture with the wings raised and the head up), slows almost to a stop on its path, breathes a stream of fire or frost forward and down, and goes on.

import type { CombatAssets } from './art';
import type { Enemy, Game } from './engine';
import { drawJet, evenOut, glideState } from './dragonDraw';

const ease = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const seg = (t: number, a: number, b: number): number => ease((t - a) / (b - a));

/** The eight headings, by the angle they go at on the screen (degrees; 0 right, 90 toward you, 180 left, -90 away): which picture set, and whether it is turned about. */
type Code = 'L' | 'LT' | 'T' | 'RT' | 'R' | 'RA' | 'A' | 'LA';
const CENTRE: Record<Code, number> = { L: 180, LT: 135, T: 90, RT: 45, R: 0, RA: -45, A: -90, LA: -135 };
const CODES = Object.keys(CENTRE) as Code[];
const MIRROR: Record<Code, boolean> = { L: false, LT: false, T: false, RT: true, R: true, RA: true, A: false, LA: false };
/** The set of the three wing positions: the side picture facing left is -1; the rest are the new ones (a block of three each, in the order LT, T, A, LA). */
const BLOCK: Record<Code, number> = { L: -1, LT: 0, T: 1, RT: 0, R: -1, RA: 3, A: 2, LA: 3 };
const WIDE: Record<Code, number> = { L: 0.98, R: 0.98, LT: 0.95, RT: 0.95, T: 0.9, A: 0.88, LA: 0.95, RA: 0.95 };

interface Flight { code: Code; from: Code | null; q: number; last: number; frame: number; fromFrame: number; ft: number }
const flights = new WeakMap<object, Flight>();
const angDist = (a: number, b: number): number => { let d = Math.abs(a - b) % 360; if (d > 180) d = 360 - d; return d; };

/** Where the mouth is in the picture with the wings raised (as a share of its width and height, the dragon facing left). */
const MOUTH_UP = { x: 0.04, y: 0.48 };

export function drawSkyFlight(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, art: CombatAssets, W: number, H: number, time: number): boolean {
  const s = e.sky, old = art.enemies.dragon?.frames, qraw = art.enemies.dragonq?.frames, uraw = art.enemies.dragonu?.frames, body0 = art.enemies.dragonb?.frames;
  if (!s || !old || !body0 || body0.length < 1 || !qraw || qraw.length < 5 || !uraw || uraw.length < 12 || s.ph === undefined) return false;
  const mode = s.mode;
  if (mode !== 'circle' && mode !== 'retreat') return false;
  const [qf, uf] = evenOut([qraw.slice(0, 5), uraw.slice(0, 12)]);
  const t = time + e.id * 1.37;
  const hgt = g.heightOf(e) * H;
  const k = (hgt / old[0].naturalHeight) * 1.1;
  const gw = body0[0].naturalWidth * k, gh = body0[0].naturalHeight * k;   // (the size the dragon has always had on the screen)
  const x = e.u * W, base = (e.v - e.lift) * H;

  // ---- which way it is going: round the ring one way or the other
  const sgn = (s.vel ?? 0.4) >= 0 ? 1 : -1;
  const c = Math.cos(s.ph) * sgn;      // going right (+) or left (-) across the screen
  const z = -Math.sin(s.ph) * sgn;     // toward you (+) or away (-)
  const retreating = mode === 'retreat';
  const joined = retreating ? seg(1 - (e.p - 0.12) / 0.74, 0.55, 1) : 1;
  const alpha = (Math.atan2(z, c) * 180) / Math.PI;
  let want: Code = CODES.reduce((best, cd) => (angDist(alpha, CENTRE[cd]) < angDist(alpha, CENTRE[best]) ? cd : best), 'L' as Code);
  if (retreating && joined < 0.5) want = 'T';   // (leaving an attack it climbs away facing you, and turns to the ring's way as it joins it)
  const dt = Math.min(0.1, Math.max(0, time - (flights.get(e)?.last ?? time)));
  const fl = flights.get(e) ?? { code: want, from: null, q: 1, last: time, frame: 1, fromFrame: 1, ft: 1 };
  fl.last = time;
  // the picture changes only once the heading is clearly nearer the next (a little past the half way mark), and the change is a quick blend
  if (want !== fl.code && fl.q >= 1 && (retreating || angDist(alpha, CENTRE[fl.code]) > 29)) { fl.from = fl.code; fl.code = want; fl.q = 0; }
  if (fl.q < 1) fl.q = Math.min(1, fl.q + dt / 0.16);

  // ---- the wings: a few beats and then a glide, as a flip-book of single pictures
  const cycle = 5.2, ph = t % cycle;
  const beating = retreating ? 1 : seg(ph, 0, 0.5) * (1 - seg(ph, 2.7, 3.2));
  const rate = retreating ? 1.15 : 0.95;
  const bt = (t * rate) % 1;
  const step = bt < 0.25 ? 0 : bt < 0.5 ? 1 : bt < 0.75 ? 2 : 1;   // up, level, down, level
  const breath = s.far ? seg(s.far.t, 0, 0.5) * (1 - seg(s.far.t, 2.3, 2.8)) : 0;
  const picOf = (code: Code, wing: number): HTMLImageElement => {
    const b = BLOCK[code];
    if (b < 0) return wing === 0 ? qf[3] : wing === 2 ? qf[4] : qf[0];   // the side picture: wings up, down, level
    return uf[b * 3 + wing];
  };
  const flapStep = beating > 0.5 ? step : 1;
  const frame = breath > 0.05 ? 0 : flapStep;   // rearing back to breathe: the wings raised
  if (frame !== fl.frame && fl.ft >= 1) { fl.fromFrame = fl.frame; fl.frame = frame; fl.ft = 0; }
  if (fl.ft < 1) fl.ft = Math.min(1, fl.ft + dt / 0.07);

  // ---- the place and size of it
  const bob = (beating > 0.5 ? (step === 0 ? 0.03 : step === 2 ? -0.025 : 0) : 0.012 * Math.sin(t * 0.9)) * gh - breath * gh * 0.05;
  const tilt = (fl.code === 'L' || fl.code === 'R') ? -Math.sin(s.ph) * sgn * 0.08 : 0;
  const draw = (img: HTMLImageElement, code: Code, a: number) => {
    if (a <= 0.01) return;
    const sc = (gw * WIDE[code]) / img.naturalWidth, w2 = img.naturalWidth * sc, h2 = img.naturalHeight * sc;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(x, base + bob + h2 * 0.04);
    ctx.rotate(tilt);
    ctx.scale(MIRROR[code] ? -1 : 1, 1);
    ctx.drawImage(img, -w2 / 2, -h2, w2, h2);
    ctx.restore();
  };
  ctx.save();
  if (e.hurt > 0 && Math.floor(e.hurt * 40) % 2 === 0) ctx.globalAlpha = 0.65;
  if (!(e as { noShadow?: boolean }).noShadow) { ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(x, e.v * H, gw * 0.4, hgt * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  const mixC = fl.q >= 1 || !fl.from ? 1 : ease(fl.q);
  const cur = picOf(fl.code, fl.frame), prev = picOf(fl.code, fl.fromFrame);
  const mixW = fl.ft >= 1 ? 1 : ease(fl.ft);
  if (mixC < 1 && fl.from) {
    draw(picOf(fl.from, fl.frame), fl.from, 1 - mixC);
    draw(cur, fl.code, mixC);
  } else if (mixW < 1 && prev !== cur) {
    draw(prev, fl.code, 1 - mixW);
    draw(cur, fl.code, mixW);
  } else draw(cur, fl.code, 1);
  ctx.restore();

  // the facing is told to the swoop and the other poses, so they carry on the same way
  const face = c > 0.02 ? -1 : c < -0.02 ? 1 : (glideState.get(e)?.face ?? 1);
  const gs = glideState.get(e) ?? { k: 0, dir: face, last: time, face };
  gs.face = face; gs.dir = face; gs.last = time;
  glideState.set(e, gs);

  // ---- breathing fire or frost down onto the city, from the mouth of the rearing dragon
  const sideOn = fl.code === 'L' || fl.code === 'R';
  if (s.far && breath > 0.02 && sideOn && !(e as { noJet?: boolean }).noJet) {
    const img = qf[3], sc = (gw * WIDE[fl.code]) / img.naturalWidth, w2 = img.naturalWidth * sc, h2 = img.naturalHeight * sc;
    const dir = MIRROR[fl.code] ? -1 : 1;
    const mx = x + (MOUTH_UP.x - 0.5) * w2 * dir, my = base + bob + h2 * 0.04 - h2 + MOUTH_UP.y * h2;
    drawJet(ctx, mx, my, mx - W * 0.12 * dir, Math.min(H * 0.97, base + H * 0.3), s.far.kind, time, breath, Math.max(18, H * 0.03));
  }
  flights.set(e, fl);
  return true;
}
