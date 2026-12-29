// How the dragon flies, like a hunting bird: a few hard strokes that drive him up and on, then a long glide, banked and sinking a little; to attack he beats up high, folds and stoops, and flings his wings open
// and his talons forward to stop. The fight (engine.ts) runs this clock, so where he is and what his wings do are always in step; the model (dragon3d.ts) only shows it.
export interface Air {
  /** The beat, in the game's flap numbers: about -0.2 wings high, -0.72 gliding, -1.9 the bottom of a stroke. */ flap: number;
  /** 0 to 1: wings half closed (a stoop). */ fold: number;
  /** 0 to 1: feet swung forward to strike. */ talons: number;
  /** Added to the body's tip: above 0 nose down. */ dip: number;
  /** How far above (below 0) or under his path he is carried, as a share of the picture's height. */ rise: number;
  /** How fast he goes along his path, against his usual pace. */ speed: number;
  /** How much he leans into the turn, against his usual lean. */ bank: number;
}
const TOP = -0.15, BOTTOM = -1.95;
const ease = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
/** One stroke, p from 0 to 1: down fast and hard, up more slowly. */
const stroke = (p: number): number => (p < 0.4 ? TOP + (BOTTOM - TOP) * ease(p / 0.4) : BOTTOM + (TOP - BOTTOM) * ease((p - 0.4) / 0.6));
const frac = (x: number): number => x - Math.floor(x);

/** Round the ring: three strokes, then a glide. `clock` is in seconds. */
export function cruise(clock: number): Air {
  const c = clock % 5.4;
  if (c < 2.1) { const p = frac((c * 3) / 2.1); return { flap: stroke(p), fold: 0, talons: 0, dip: -0.14, rise: -0.05 * ease(c / 1.6) - (p < 0.5 ? 0.008 * Math.sin(Math.PI * p * 2) : 0), speed: 1.4, bank: 0.6 }; }
  const g = (c - 2.1) / 3.3;
  return { flap: -0.7 + 0.05 * Math.sin(clock * 6.5), fold: 0, talons: 0, dip: 0.07 * Math.sin(Math.PI * g), rise: -0.05 * (1 - ease(g * 1.15)), speed: 0.82, bank: 1.35 };
}
/** Climbing away from an attack: stroke after stroke. */
export function climb(clock: number): Air { return { flap: stroke(frac(clock * 1.25)), fold: 0, talons: 0, dip: -0.16, rise: 0, speed: 1, bank: 1 }; }
/** The attack run, k from 0 (leaving the ring) to 1 (on you): up, over, fold, fall, and open out. */
export function stoop(k: number, clock: number): Air {
  if (k < 0.3) return { flap: stroke(frac(clock * 1.9)), fold: 0, talons: 0, dip: -0.3, rise: -0.11 * ease(k / 0.3), speed: 0.55, bank: 1 };
  if (k < 0.72) { const f = (k - 0.3) / 0.42; return { flap: -0.3 - 0.95 * ease(f * 3), fold: ease(f * 3), talons: 0, dip: 0.55 * ease(f * 2.5), rise: -0.11 + 0.14 * f * f, speed: 1.7, bank: 1.2 }; }
  const f = (k - 0.72) / 0.28;
  return { flap: f < 0.4 ? -1.25 + 1.15 * ease(f / 0.4) : -0.1 + (BOTTOM + 0.1) * ease((f - 0.4) / 0.6), fold: 1 - ease(f * 3), talons: ease(f * 2), dip: 0.55 - 1.0 * ease(f * 2), rise: 0.03 * (1 - ease(f)), speed: 0.9, bank: 0.3 };
}
