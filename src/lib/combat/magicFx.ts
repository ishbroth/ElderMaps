// The magic of the fighting game, drawn live: the living ball held in the palm (a crackling flame, a spinning whirl of frost, a sparking ball of lightning, a swirl of drained life) that grows
// and glows as the spell is charged, and the spell once it is loosed (a fireball with a tail of flame, an ice shard in its own cold mist, a forked bolt, a beam). All of it is plain canvas drawing
// with additive light and a clock, so nothing is stored between frames.

type School = 'fire' | 'frost' | 'shock' | 'drain';
const TAU = Math.PI * 2;
const rnd = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, inner: string, mid: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner); g.addColorStop(0.45, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/** The ball held in the palm. `charge` is 0 to 1 (how far the spell has been drawn up); `grow` is 0 to 1 (it has just been loosed and is coming back). */
export function drawOrb(ctx: CanvasRenderingContext2D, school: School, x: number, y: number, base: number, charge: number, grow: number, t: number): void {
  const r = base * (0.62 + 0.9 * charge) * grow;
  if (r < 1) return;
  const power = 0.75 + 0.6 * charge;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (school === 'fire') {
    glow(ctx, x, y, r * 2.4, `rgba(255,170,60,${0.28 * power})`, `rgba(255,90,20,${0.14 * power})`);
    // the tongues of flame: each is born at the ball, rises, thins and cools from white to yellow to red
    for (let j = 0; j < 46; j++) {
      const life = ((t * (1.3 + charge) + j / 46 + rnd(j) * 0.3) % 1);
      const a = rnd(j + 7) * TAU, d = r * 0.55 * rnd(j + 3) * (1 - life * 0.5);
      const px = x + Math.cos(a) * d + Math.sin(t * 6 + j) * r * 0.12 * life, py = y + Math.sin(a) * d * 0.5 - life * r * (1.2 + 0.7 * rnd(j + 11));
      const s = r * (0.5 - 0.38 * life) * (0.7 + 0.6 * rnd(j + 5));
      const col = life < 0.3 ? `rgba(255,250,200,${0.8 * (1 - life)})` : life < 0.65 ? `rgba(255,170,50,${0.7 * (1 - life)})` : `rgba(230,60,10,${0.55 * (1 - life)})`;
      glow(ctx, px, py, s, col, col.replace(/[\d.]+\)$/, '0.2)'));
    }
    glow(ctx, x, y, r * 0.8, `rgba(255,255,230,${0.95 * power})`, 'rgba(255,170,60,0.55)');
  } else if (school === 'frost') {
    glow(ctx, x, y, r * 2.1, `rgba(150,215,255,${0.3 * power})`, `rgba(80,160,255,${0.12 * power})`);
    // a whirlwind: shards and flakes in spinning rings
    for (let j = 0; j < 34; j++) {
      const ring = j % 3, a = t * (2.6 + ring * 0.9) * (ring === 1 ? -1 : 1) + j * 0.7, rr = r * (0.55 + ring * 0.42) * (0.9 + 0.15 * Math.sin(t * 3 + j));
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.45 - Math.sin(a * 0.5) * r * 0.1;
      ctx.save(); ctx.translate(px, py); ctx.rotate(a + j);
      const s = r * (0.16 + 0.1 * rnd(j));
      ctx.fillStyle = `rgba(${200 + 40 * rnd(j)},${235},255,${0.75})`;
      ctx.beginPath(); ctx.moveTo(s * 1.6, 0); ctx.lineTo(0, -s * 0.45); ctx.lineTo(-s * 0.8, 0); ctx.lineTo(0, s * 0.45); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    glow(ctx, x, y, r * 0.75, `rgba(235,250,255,${0.9 * power})`, 'rgba(120,190,255,0.5)');
  } else if (school === 'shock') {
    glow(ctx, x, y, r * 2.2, `rgba(150,190,255,${0.3 * power})`, `rgba(90,120,255,${0.12 * power})`);
    glow(ctx, x, y, r * 0.7, `rgba(255,255,255,${0.95 * power})`, 'rgba(150,200,255,0.6)');
    // arcs that jump about the ball, new ones many times a second
    const step = Math.floor(t * 16);
    for (let j = 0; j < 7; j++) {
      const a0 = rnd(step * 13 + j) * TAU, len = r * (1.1 + 0.9 * rnd(step * 7 + j));
      ctx.strokeStyle = `rgba(210,235,255,${0.55 + 0.4 * rnd(step + j)})`; ctx.lineWidth = 1.2 + charge * 1.6; ctx.shadowColor = '#9fd0ff'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a0) * r * 0.4, y + Math.sin(a0) * r * 0.4);
      for (let i = 1; i <= 6; i++) { const f = i / 6; ctx.lineTo(x + Math.cos(a0) * (r * 0.4 + len * f) + (rnd(step * 31 + j * 9 + i) - 0.5) * r * 0.5, y + Math.sin(a0) * (r * 0.4 + len * f) + (rnd(step * 17 + j * 5 + i) - 0.5) * r * 0.5); }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else {
    glow(ctx, x, y, r * 2.2, `rgba(200,50,120,${0.28 * power})`, `rgba(110,40,190,${0.14 * power})`);
    // a vortex: streams of red and violet drawn in toward the middle
    for (let j = 0; j < 40; j++) {
      const life = ((t * 0.9 + j / 40) % 1), a = t * 3 + j * 0.55 + life * 4, rr = r * (1.5 - 1.25 * life);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.55;
      const col = j % 2 ? `rgba(230,60,120,${0.8 * (1 - life * 0.6)})` : `rgba(150,80,230,${0.8 * (1 - life * 0.6)})`;
      glow(ctx, px, py, r * (0.28 - 0.14 * life), col, col.replace(/[\d.]+\)$/, '0.15)'));
    }
    glow(ctx, x, y, r * 0.65, `rgba(255,200,230,${0.85 * power})`, 'rgba(210,60,130,0.5)');
  }
  ctx.restore();
}

/** A fireball in flight: a roaring ball with a long tail of flames and embers behind it. (x, y) is where it is, (bx, by) the way it came from, k how far along it is. */
export function drawFireball(ctx: CanvasRenderingContext2D, x: number, y: number, bx: number, by: number, size: number, t: number): void {
  const r = 20 + 22 * size;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const dx = bx - x, dy = by - y, len = Math.hypot(dx, dy) || 1;
  const tail = Math.min(len, r * 6);
  for (let i = 0; i < 30; i++) {
    const f = i / 30, px = x + (dx / len) * tail * f + (rnd(i + Math.floor(t * 20)) - 0.5) * r * 0.6 * f, py = y + (dy / len) * tail * f + (rnd(i * 3 + Math.floor(t * 20)) - 0.5) * r * 0.6 * f;
    const s = r * (0.85 - 0.7 * f), a = 0.8 * (1 - f);
    glow(ctx, px, py, s, f < 0.3 ? `rgba(255,230,150,${a})` : f < 0.65 ? `rgba(255,140,40,${a})` : `rgba(200,40,10,${a * 0.8})`, `rgba(120,20,0,${a * 0.15})`);
  }
  drawOrb(ctx, 'fire', x, y, r * 0.95, 0.9, 1, t);
  for (let i = 0; i < 8; i++) { const a = rnd(i + Math.floor(t * 12)) * TAU, d = r * (1.2 + rnd(i * 5 + Math.floor(t * 12)) * 1.6); glow(ctx, x + Math.cos(a) * d + (bx - x) * 0.15, y + Math.sin(a) * d, 3 + 3 * rnd(i), 'rgba(255,200,90,0.9)', 'rgba(255,120,20,0)'); }
  ctx.restore();
}

/** An ice shard flying: a long faceted crystal with a trail of frost and a cold mist. */
export function drawIceShard(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, size: number, t: number): void {
  const L = 46 + 30 * size, W = 11 + 7 * size;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) { const f = i / 18; glow(ctx, -L * 0.4 - f * L * 1.6, (rnd(i + Math.floor(t * 18)) - 0.5) * W * 1.4 * f, W * (0.9 - 0.6 * f), `rgba(190,230,255,${0.45 * (1 - f)})`, 'rgba(120,180,255,0.05)'); }
  glow(ctx, 0, 0, L * 0.9, 'rgba(160,220,255,0.3)', 'rgba(80,150,255,0.08)');
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createLinearGradient(-L * 0.5, 0, L * 0.6, 0); g.addColorStop(0, 'rgba(120,190,255,0.85)'); g.addColorStop(0.6, 'rgba(225,245,255,0.98)'); g.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = g; ctx.shadowColor = '#8fd0ff'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.moveTo(L * 0.6, 0); ctx.lineTo(L * 0.1, -W); ctx.lineTo(-L * 0.5, -W * 0.5); ctx.lineTo(-L * 0.55, 0); ctx.lineTo(-L * 0.5, W * 0.5); ctx.lineTo(L * 0.1, W); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(L * 0.6, 0); ctx.lineTo(-L * 0.5, 0); ctx.moveTo(L * 0.1, -W); ctx.lineTo(-L * 0.2, 0); ctx.lineTo(L * 0.1, W); ctx.stroke();
  ctx.restore();
}

/** A bolt of lightning from (x0, y0) to (x1, y1): a bright forked jagged line that is drawn anew every few hundredths of a second. */
export function drawLightning(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, fade: number, size: number, t: number): void {
  const step = Math.floor(t * 22);
  const bolt = (ax: number, ay: number, bx: number, by: number, seed: number, w: number, depth: number): void => {
    const n = 11, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const pts: [number, number][] = [[ax, ay]];
    for (let i = 1; i < n; i++) { const f = i / n, off = (rnd(step * 19 + seed * 7 + i) - 0.5) * len * 0.16 * (1 - Math.abs(f - 0.5) * 0.6); pts.push([ax + dx * f + nx * off, ay + dy * f + ny * off]); }
    pts.push([bx, by]);
    for (const [lw, col, blur] of [[w * 4.2, `rgba(110,150,255,${0.35 * fade})`, 22], [w * 2, `rgba(190,220,255,${0.8 * fade})`, 12], [w * 0.8, `rgba(255,255,255,${fade})`, 4]] as [number, string, number][]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.shadowColor = '#8fb8ff'; ctx.shadowBlur = blur;
      ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    }
    if (depth < 2) for (let k = 0; k < 3; k++) { const at = pts[2 + Math.floor(rnd(step + seed * 3 + k) * (n - 4))]; const a = Math.atan2(dy, dx) + (rnd(step * 5 + seed + k) - 0.5) * 1.8, l = len * (0.18 + 0.2 * rnd(seed + k)); bolt(at[0], at[1], at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l, seed * 3 + k + 1, w * 0.55, depth + 1); }
  };
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  bolt(x0, y0, x1, y1, 1, 2.2 + 1.6 * size, 0);
  glow(ctx, x1, y1, 30 + 30 * size, `rgba(220,235,255,${0.8 * fade})`, 'rgba(100,140,255,0.1)');
  ctx.restore();
}

/** The drain: a beam of drawn-out life from the hand to the foe, a wavering rope of red and violet with specks streaming along it. */
export function drawDrainBeam(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, t: number): void {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const n = 22, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const at = (f: number, wob: number): [number, number] => [x0 + dx * f + nx * Math.sin(t * 9 + f * 14) * wob * Math.sin(f * Math.PI), y0 + dy * f + ny * Math.sin(t * 9 + f * 14) * wob * Math.sin(f * Math.PI)];
  for (const [lw, col, wob] of [[16, 'rgba(120,30,170,0.28)', 18], [8, 'rgba(230,60,120,0.55)', 12], [3, 'rgba(255,215,235,0.95)', 7]] as [number, string, number][]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.shadowColor = '#ff3b8a'; ctx.shadowBlur = 14;
    ctx.beginPath(); for (let i = 0; i <= n; i++) { const [px, py] = at(i / n, wob); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // the life itself, flowing back along the beam to the hand
  for (let j = 0; j < 16; j++) { const f = 1 - ((t * 0.9 + j / 16) % 1), [px, py] = at(f, 10); glow(ctx, px, py, 7 + 4 * rnd(j), 'rgba(255,170,200,0.9)', 'rgba(200,40,100,0)'); }
  glow(ctx, x1, y1, 38, 'rgba(255,200,225,0.55)', 'rgba(190,40,120,0.12)');
  ctx.restore();
}
