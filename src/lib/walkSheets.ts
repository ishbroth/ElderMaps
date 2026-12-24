// Made by _tools/build-walk-sheets.mjs: do not edit.
// The wards with a real walking animation: a strip of n frames (each w x h, facing right) that is one whole stride; cycle = the ground it covers, in body heights.
export const WALK_SHEETS: Record<string, { n: number; w: number; h: number; cycle: number }> = {
  "aurelian-f": {
    "n": 34,
    "w": 114,
    "h": 200,
    "cycle": 0.63
  },
  "aurelian-m": {
    "n": 26,
    "w": 114,
    "h": 200,
    "cycle": 0.68
  },
  "frostkin-f": {
    "n": 26,
    "w": 124,
    "h": 200,
    "cycle": 0.69
  },
  "frostkin-m": {
    "n": 34,
    "w": 108,
    "h": 200,
    "cycle": 0.64
  }
};

const strips = new Map<string, HTMLImageElement>();
/** The walking strip of a people (null if they have none, or until it has loaded). */
export function walkStrip(who: string): HTMLImageElement | null {
  if (!WALK_SHEETS[who]) return null;
  let im = strips.get(who);
  if (!im) { im = new Image(); im.src = `${import.meta.env.BASE_URL}wards/${who}-walking.webp`; strips.set(who, im); }
  return im.complete && im.naturalWidth ? im : null;
}
