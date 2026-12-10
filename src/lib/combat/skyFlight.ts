// The dragon circling a city. It flies a ring seen from a little above, so its heading turns steadily round, and it is drawn from FOUR gliding pictures: across (facing left, or the same turned about to face right),
// toward you, and away. The body is never swapped for another picture to make it flap: the wings are a rig (see dragonRig.ts), each wing cut into thin strips that bend at the shoulder, elbow, wrist and fingers
// one after another, so a beat runs out along the wing like a real wing's, while the dragon itself glides on.
// Turning from one of the four pictures to the next is one short, soft blend, made only once the heading has clearly passed the half way mark (never back and forth).
// When it stops to breathe on the city it holds its wings raised, slows almost to a stop on its path, and breathes a stream of fire or frost forward and down from its mouth, side-on to you, and goes on.

import type { CombatAssets } from './art';
import type { Enemy, Game } from './engine';
import { drawJet, glideState } from './dragonDraw';
import { drawRig, RIG } from './dragonRig';

const ease = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const seg = (t: number, a: number, b: number): number => ease((t - a) / (b - a));

/** The eight headings, by the angle they go at on the screen (degrees; 0 right, 90 toward you, 180 left, -90 away): the four straight ones and the four three-quarter ones between them (front-left and back-left are painted, the right ones are those turned about). */
type Code = 'L' | 'T' | 'R' | 'A' | 'FL' | 'FR' | 'BL' | 'BR';
const CENTRE: Record<Code, number> = { L: 180, FL: 135, T: 90, FR: 45, R: 0, BR: -45, A: -90, BL: -135 };
const CODES = Object.keys(CENTRE) as Code[];
const WIDE: Record<Code, number> = { L: 0.98, R: 0.98, T: 0.84, A: 0.88, FL: 0.9, FR: 0.9, BL: 0.9, BR: 0.9 };
/** Which picture, and which rig, each heading uses (R is L turned about). */
const RIGOF: Record<Code, 'L' | 'T' | 'A' | 'Q'> = { L: 'L', R: 'L', T: 'T', A: 'A', FL: 'Q', FR: 'Q', BL: 'Q', BR: 'Q' };   // (Q: a three-quarter picture, shown as it is)

interface Flight { code: Code; from: Code | null; q: number; last: number; rot?: number }
const flights = new WeakMap<object, Flight>();
const angDist = (a: number, b: number): number => { let d = Math.abs(a - b) % 360; if (d > 180) d = 360 - d; return d; };

/** Where the mouth is in the side picture (as a share of its width and height, the dragon facing left). */
const MOUTH = { x: 0.04, y: 0.465 };

/** Where the wings join the body in the side-on picture (as pixels of the 760 by 577 picture): the near wing's shoulder and the far wing's. */
const SHOULDER_NEAR: [number, number] = [335, 390], SHOULDER_FAR: [number, number] = [240, 360];
const RINGS = 20;
/** One wing as rings round its shoulder, each turned a little later and a little further than the one inside it, so the wing bends as it beats (the tip trailing the arm). Origin at the bottom middle of the picture. */
function drawWingRing(ctx: CanvasRenderingContext2D, wing: HTMLImageElement, root: [number, number], reach: number, angle: (u: number) => number, sign: 1 | -1) {
  const w = wing.naturalWidth, h = wing.naturalHeight, ox = -w / 2, oy = -h;
  for (let i = 0; i < RINGS; i++) {
    const u0 = i / RINGS, u1 = (i + 1) / RINGS, um = (u0 + u1) / 2;
    ctx.save();
    ctx.beginPath();
    const rx = ox + root[0], ry = oy + root[1];
    ctx.arc(rx, ry, reach * u1 + 2, 0, Math.PI * 2);
    if (i > 0) ctx.arc(rx, ry, Math.max(0, reach * u0 - 2), 0, Math.PI * 2);
    ctx.clip('evenodd');
    ctx.translate(rx, ry); ctx.rotate(sign * angle(um)); ctx.translate(-rx, -ry);
    ctx.drawImage(wing, ox, oy, w, h);
    ctx.restore();
  }
}
/** The side-on dragon with its wings beating: a slow strong downstroke and a softer recovery, the tips lagging, the body rising a little on the downstroke; held spread and still (with a faint sway) when it glides, lifted high when it breathes. */
function drawSideWings(ctx: CanvasRenderingContext2D, rig: HTMLImageElement[], t: number, beating: number, breath: number) {
  const [body, near, far] = rig;
  const w = body.naturalWidth, h = body.naturalHeight;
  const ph = t * 4.6;
  const stroke = (p: number): number => Math.sin(p) + 0.22 * Math.sin(2 * p + 0.7);
  const amp = 46 * beating * (1 - breath * 0.9), mid = 30 - 22 * breath + 6 * (1 - beating);
  const lift = -Math.sin(ph) * 0.012 * h * beating;
  const ang = (lag: number, k: number) => (u: number) => ((mid + amp * stroke(ph - lag * u) * 0.8) * (0.3 + 0.7 * u) * k * Math.PI) / 180;
  ctx.save(); ctx.translate(0, lift);
  drawWingRing(ctx, far, SHOULDER_FAR, 430, ang(1.1, 0.9), -1);
  ctx.drawImage(body, -w / 2, -h, w, h);
  drawWingRing(ctx, near, SHOULDER_NEAR, 520, ang(1.0, 1), 1);
  ctx.restore();
}

export function drawSkyFlight(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, art: CombatAssets, W: number, H: number, time: number): boolean {
  const s = e.sky, old = art.enemies.dragon?.frames, qraw = art.enemies.dragonq?.frames, uraw = art.enemies.dragonu?.frames, vraw = art.enemies.dragonv?.frames, body0 = art.enemies.dragonb?.frames;
  if (!s || !old || !body0 || body0.length < 1 || !qraw || qraw.length < 12 || !uraw || uraw.length < 12 || s.ph === undefined) return false;
  const mode = s.mode;
  if (mode !== 'circle' && mode !== 'retreat') return false;
  const tqSet = (front: boolean): HTMLImageElement[] => (vraw && vraw.length >= 6 ? vraw.slice(front ? 0 : 3, front ? 3 : 6) : [uraw[front ? 1 : 9], uraw[front ? 1 : 9], uraw[front ? 1 : 9]]);
  const side = [qraw[8], qraw[11], qraw[10]];            // (wings raised, level, swept down: each shows both wings the same way, so there is no wing up while another hangs)
  const pic: Record<'L' | 'T' | 'A', HTMLImageElement> = { L: side[1], T: uraw[4], A: uraw[7] };
  const t = time + e.id * 1.37;
  const hgt = g.heightOf(e) * H;
  const k = (hgt / old[0].naturalHeight) * 1.1;
  const gw = body0[0].naturalWidth * k;   // (the size the dragon has always had on the screen)
  const x = e.u * W, base = (e.v - e.lift) * H;

  // ---- which way it is going: round the ring one way or the other
  const sgn = (s.vel ?? 0.4) >= 0 ? 1 : -1;
  const c = Math.cos(s.ph) * sgn;      // going right (+) or left (-) across the screen
  const z = -Math.sin(s.ph) * sgn;     // toward you (+) or away (-)
  const retreating = mode === 'retreat';
  const joined = retreating ? seg(1 - (e.p - 0.12) / 0.74, 0.55, 1) : 1;
  const alpha = (Math.atan2(z, c) * 180) / Math.PI;
  let want: Code = CODES.reduce((best, cd) => (angDist(alpha, CENTRE[cd]) < angDist(alpha, CENTRE[best]) ? cd : best), 'L' as Code);
  if (retreating && joined < 0.5) want = 'A';   // (leaving an attack it is seen from behind, climbing away from you into the sky, and turns to the ring's way as it joins it)
  const fl = flights.get(e) ?? { code: want, from: null, q: 1, last: time };
  const lastAt = fl.last;
  fl.last = time;
  // the picture changes only once the heading is clearly nearer the next (well past the half way mark), and the change is one soft blend
  if (want !== fl.code && fl.q >= 1 && (retreating || angDist(alpha, CENTRE[fl.code]) > 38)) { fl.from = fl.code; fl.code = want; fl.q = 0; }
  fl.q = 1; fl.from = null;   // (no blend: a blend of two different painted poses shows as a doubled dragon; the change of picture is instant and the turning itself is done by pivoting, below)

  // ---- the wings: a few beats, then a glide with a faint sway
  const cycle = 5.2, ph = t % cycle;
  const beating = retreating ? 1 : seg(ph, 0, 0.5) * (1 - seg(ph, 2.7, 3.2));
  const breath = s.far ? seg(s.far.t, 0, 0.5) * (1 - seg(s.far.t, 2.3, 2.8)) : 0;
  const phase = t * (retreating ? 7.2 : 6.0);
  const power = Math.max(0.1, beating) * (1 - breath);
  const lift = 0.5 * breath + 0.06;
  // the side flip-book: up, level, down, level (a glide, or while it breathes, holds level)
  const bt = (t * (retreating ? 1.15 : 0.95)) % 1;
  const sideStep = breath > 0.05 || beating < 0.5 ? 1 : bt < 0.45 ? 0 : 1;
  const tqStep = breath > 0.05 || beating < 0.5 ? 1 : bt < 0.25 ? 0 : bt < 0.5 ? 1 : bt < 0.75 ? 2 : 1;   // (up, level, down, level: both wings alike in every picture of the set)   // (raised, level: the two poses whose body is the same, so the beat does not jerk)              // (rearing back to breathe, the wings are held up)

  // ---- the place and size of it
  const tilt = (fl.code === 'L' || fl.code === 'R') ? -Math.sin(s.ph) * sgn * 0.06 : 0;
  /** Round a corner the picture is turned on a pivot, like a compass needle, toward where it is going (nose down as it comes round toward you, up as it goes away), until it is nearer the next picture. */
  const pivot = (code: Code): number => { const d = ((alpha - CENTRE[code]) % 360 + 540) % 360 - 180; return (Math.max(-50, Math.min(50, d)) * Math.PI) / 180 * (code === 'L' || code === 'R' ? 0.14 : RIGOF[code] === 'Q' ? 0.16 : 0.3); };
  // the lean it has now is eased toward the lean the heading asks for (so a change of picture never jumps in angle), and is turned about the middle of the body so the head leads into the curve
  const wantRot = (fl.code === 'T' && !retreating) ? Math.max(-0.7, Math.min(0.7, c * 0.75)) : tilt + (retreating && joined < 0.5 ? 0 : pivot(fl.code));
  const dtR = Math.min(0.1, Math.max(0.001, time - lastAt));
  fl.rot = (fl.rot ?? wantRot) + (wantRot - (fl.rot ?? wantRot)) * Math.min(1, dtR * 9);
  const draw = (code: Code, a: number) => {
    if (a <= 0.01) return;
    const key = RIGOF[code];
    const isSide = key === 'L', tq = key === 'Q';
    // coming round toward you it is the swooping dive pose (the wings swept back, the head down toward you), banked into the turn; going away it is seen from behind
    const straight = !!vraw && vraw.length >= 12 && (key === 'T' || key === 'A');   // (the painted even sets for coming straight at you, and going straight away)
    const dive = key === 'T' && !retreating && !straight;
    // the side view: a painted wingbeat of eleven pictures of the one dragon (kept in the same place), played round while it flaps and held at a high glide when it does not
    const fraw = art.enemies.dragonf?.frames, wrig = art.enemies.dragonrig?.frames;
    const sideRig = isSide && wrig && wrig.length >= 3 ? wrig : null;   // (the side-on dragon cut into body, near wing and far wing: the wings turn on their shoulders)
    const flap = sideRig ? sideRig[0] : isSide && fraw && fraw.length >= 8 ? fraw[beating < 0.5 ? 3 : Math.floor(((t * 7.5) % fraw.length + fraw.length) % fraw.length)] : null;
    const img = flap ?? (straight ? (key === 'T' ? vraw[6 + (tqStep === 2 ? 2 : 0)] : vraw[9 + tqStep]) : isSide ? side[sideStep] : tq ? tqSet(code === 'FL' || code === 'FR')[tqStep] : dive ? qraw[5] : pic[key as 'L' | 'T' | 'A']);
    const sc = (gw * WIDE[code]) / img.naturalWidth, h2 = img.naturalHeight * sc;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(x, base + h2 * 0.04);
    ctx.translate(0, -h2 * 0.5); ctx.rotate(fl.rot ?? 0); ctx.translate(0, h2 * 0.5);
    ctx.scale(code === 'R' || code === 'FR' || code === 'BR' ? -sc : sc, sc);
    if (dive || tq || straight) ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight, img.naturalWidth, img.naturalHeight); else if (sideRig) drawSideWings(ctx, sideRig, t, retreating ? 1 : Math.max(0.15, beating), breath); else if (isSide) ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight, img.naturalWidth, img.naturalHeight); else drawRig(ctx, img, RIG[key as 'L' | 'T' | 'A'], phase, power, lift);
    ctx.restore();
  };
  ctx.save();
  if (e.hurt > 0 && Math.floor(e.hurt * 40) % 2 === 0) ctx.globalAlpha = 0.65;
  if (!(e as { noShadow?: boolean }).noShadow) { ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(x, e.v * H, gw * 0.4, hgt * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  const mixC = fl.q >= 1 || !fl.from ? 1 : ease(fl.q);
  if (mixC < 1 && fl.from) { draw(fl.from, 1 - mixC); draw(fl.code, mixC); } else draw(fl.code, 1);
  ctx.restore();

  // the facing is told to the swoop and the other poses, so they carry on the same way
  const face = c > 0.02 ? -1 : c < -0.02 ? 1 : (glideState.get(e)?.face ?? 1);
  const gs = glideState.get(e) ?? { k: 0, dir: face, last: time, face };
  gs.face = face; gs.dir = face; gs.last = time;
  glideState.set(e, gs);

  // ---- breathing fire or frost down onto the city, from the mouth of the rearing dragon (side-on to you)
  const sideOn = fl.code === 'L' || fl.code === 'R';
  if (s.far && !sideOn && s.far.t > 0.15) { s.far = null; s.nextFar = s.t + 1.2; }   // (never rearing back with no flame)
  if (s.far && breath > 0.02 && sideOn && !(e as { noJet?: boolean }).noJet) {
    const rigPic = art.enemies.dragonrig?.frames, img = rigPic && rigPic.length >= 3 ? rigPic[0] : side[1], sc = (gw * WIDE[fl.code]) / img.naturalWidth, w2 = img.naturalWidth * sc, h2 = img.naturalHeight * sc;
    const MOUTH_NOW = rigPic && rigPic.length >= 3 ? { x: 0.012, y: 0.672 } : MOUTH;   // (the tip of the jaw in the picture being drawn)
    const dir = fl.code === 'R' ? -1 : 1;
    const lx = (MOUTH_NOW.x - 0.5) * w2 * dir, ly = (MOUTH_NOW.y - 0.5) * h2, th = fl.rot ?? 0;   // (the picture is turned about its middle by the lean it has now, so the mouth is turned with it)
    const mx = x + lx * Math.cos(th) - ly * Math.sin(th), my = base + h2 * 0.04 - h2 * 0.5 + lx * Math.sin(th) + ly * Math.cos(th);
    drawJet(ctx, mx, my, mx - gw * 0.7 * dir, Math.min(H * 0.97, my + gw * 1.05), s.far.kind, time, breath, Math.max(4, Math.min(H * 0.03, gw * 0.05)));   // (a far dragon breathes a small jet, a near one a big one)
  }
  flights.set(e, fl);
  return true;
}
