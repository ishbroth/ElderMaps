// The dragon's wings as a rig: one painted gliding picture of the dragon (the body is never moved), and each wing cut into thin strips along its length that bend one after another like the joints of a real wing
// (the shoulder, the elbow, the wrist and the fingers), each joint a little behind the one before it, so the beat runs out along the wing like a wave. No picture is ever swapped for another to make the wing move.

type Pt = [number, number];
export interface Wing {
  /** Where the wing joins the body (shoulder), in picture pixels, and the tip it points to. */
  s: Pt; tip: Pt;
  /** How far either side of its length the wing's picture reaches. */
  half: number;
  /** The part of the picture that belongs to this wing (a polygon, picture pixels): the rest is the body. */
  region: Pt[];
  /** How much the beat is felt in this wing (a wing seen nearly end-on moves less). */
  amp?: number;
}
export interface RigPicture { wings: Wing[] }

const smooth = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const RAD = Math.PI / 180;
/** The joints along a wing (as shares of its length), how far each bends at most (degrees), and how far each lags the one before. */
const JOINTS = [{ at: 0.0, deg: 9, lag: 0 }, { at: 0.26, deg: 15, lag: 0.55 }, { at: 0.52, deg: 21, lag: 1.1 }, { at: 0.78, deg: 15, lag: 1.65 }];

/** The bend (radians, + is clockwise on the screen) a wing has reached at a share `u` of its length, `phase` through the beat; `lift` holds all the wing up (+) or down (-). */
function bend(u: number, phase: number, power: number, lift: number): number {
  let a = 0;
  for (const j of JOINTS) a += j.deg * smooth((u - j.at) / 0.2 + (j.at === 0 ? 1 : 0)) * (power * Math.sin(phase - j.lag) + lift);
  return a * RAD;
}

/**
 * Draws the rigged dragon with its bottom middle at (0,0) on a canvas already placed and scaled (one picture pixel is one unit), wings beating at `phase` (radians) with `power` from 0 (a glide, a faint sway) to 1.
 */
export function drawRig(ctx: CanvasRenderingContext2D, img: HTMLImageElement, rig: RigPicture, phase: number, power: number, lift: number): void {
  const W = img.naturalWidth, H = img.naturalHeight;
  ctx.save();
  ctx.translate(-W / 2, -H);
  // the wings first, each strip by strip
  for (const wing of rig.wings) {
    const dx = wing.tip[0] - wing.s[0], dy = wing.tip[1] - wing.s[1], L = Math.hypot(dx, dy), fd = Math.atan2(dy, dx);
    const sign = dx >= 0 ? -1 : 1;                       // (raising the tip turns a wing that points right anticlockwise, and one that points left clockwise)
    const amp = wing.amp ?? 1;
    const NS = 44, u0 = -0.12 * L, du = (L * 1.04 - u0) / NS;
    const cos = Math.cos(fd), sin = Math.sin(fd);
    // the strip's rectangle in picture pixels
    const corner = (u: number, v: number): Pt => [wing.s[0] + cos * u - sin * v, wing.s[1] + sin * u + cos * v];
    let pu = u0, pv = 0;                                  // the strip's pivot, in the wing's own (bent) frame
    for (let i = 0; i < NS; i++) {
      const ua = u0 + i * du, mid = (ua + du / 2) / L;
      const a = mid <= 0 ? 0 : sign * amp * bend(mid, phase, power, lift);
      ctx.save();
      ctx.translate(wing.s[0], wing.s[1]);
      ctx.rotate(fd);
      ctx.translate(pu, pv);
      ctx.rotate(a);
      ctx.translate(-ua, 0);
      ctx.rotate(-fd);
      ctx.translate(-wing.s[0], -wing.s[1]);
      const an = (mid + du / L) <= 0 ? 0 : sign * amp * bend(mid + du / L, phase, power, lift);
      const ov = 1.5 + Math.abs(an - a) * wing.half;   // (strips turning at different rates open a wedge between them far from the bone: each reaches over its neighbour by as much)
      const c = [corner(ua - 1, -wing.half), corner(ua + du + ov, -wing.half), corner(ua + du + ov, wing.half), corner(ua - 1, wing.half)];
      ctx.beginPath(); ctx.moveTo(c[0][0], c[0][1]); for (let k = 1; k < 4; k++) ctx.lineTo(c[k][0], c[k][1]); ctx.closePath(); ctx.clip();
      ctx.beginPath(); ctx.moveTo(wing.region[0][0], wing.region[0][1]); for (let k = 1; k < wing.region.length; k++) ctx.lineTo(wing.region[k][0], wing.region[k][1]); ctx.closePath(); ctx.clip();
      // (only the part of the picture this strip covers is drawn)
      const bx = Math.max(0, Math.floor(Math.min(c[0][0], c[1][0], c[2][0], c[3][0]))), by = Math.max(0, Math.floor(Math.min(c[0][1], c[1][1], c[2][1], c[3][1])));
      const bx2 = Math.min(W, Math.ceil(Math.max(c[0][0], c[1][0], c[2][0], c[3][0]))), by2 = Math.min(H, Math.ceil(Math.max(c[0][1], c[1][1], c[2][1], c[3][1])));
      if (bx2 > bx && by2 > by) ctx.drawImage(img, bx, by, bx2 - bx, by2 - by, bx, by, bx2 - bx, by2 - by);
      ctx.restore();
      // the next pivot: along the bent frame
      pu += Math.cos(a) * du; pv += Math.sin(a) * du;
    }
  }
  // then the body, still, over the roots of the wings: everything that is not a wing
  ctx.save();
  ctx.beginPath();
  ctx.rect(-W, -H, W * 3, H * 3);
  for (const wing of rig.wings) { ctx.moveTo(wing.region[0][0], wing.region[0][1]); for (let k = 1; k < wing.region.length; k++) ctx.lineTo(wing.region[k][0], wing.region[k][1]); ctx.closePath(); }
  ctx.clip('evenodd');
  ctx.drawImage(img, 0, 0);
  ctx.restore();
  ctx.restore();
}

/** The wings of each gliding picture: toward you (dragonu-4), away (dragonu-7), and side-on, facing left (dragonq-1: the near wing hangs, the far wing rises). Measured on the pictures (see _tools/rig-test.html). */
export const RIG: Record<'T' | 'A' | 'L', RigPicture> = {
  T: { wings: [
    { s: [338, 292], tip: [20, 55], half: 330, region: [[0, 0], [338, 0], [338, 372], [0, 372]] },
    { s: [452, 292], tip: [745, 12], half: 330, region: [[452, 0], [760, 0], [760, 372], [452, 372]] },
  ] },
  A: { wings: [
    { s: [326, 218], tip: [25, 20], half: 330, region: [[0, 0], [326, 0], [326, 470], [0, 470]] },
    { s: [472, 218], tip: [735, 20], half: 330, region: [[472, 0], [760, 0], [760, 470], [472, 470]] },
  ] },
  L: { wings: [
    { s: [335, 235], tip: [640, 90], half: 330, amp: 0.8, region: [[290, 0], [760, 0], [760, 385], [600, 345], [440, 305], [350, 245], [300, 170]] },
    { s: [285, 400], tip: [430, 640], half: 330, amp: 0.8, region: [[190, 395], [300, 385], [425, 440], [480, 560], [610, 612], [570, 731], [300, 731], [200, 530]] },
  ] },
};
