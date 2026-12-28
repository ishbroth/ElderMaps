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
  "emberkin-f": {
    "n": 25,
    "w": 120,
    "h": 200,
    "cycle": 0.83
  },
  "emberkin-m": {
    "n": 33,
    "w": 106,
    "h": 200,
    "cycle": 0.64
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
  },
  "gilded-f": {
    "n": 28,
    "w": 108,
    "h": 200,
    "cycle": 0.55
  },
  "gilded-m": {
    "n": 32,
    "w": 112,
    "h": 200,
    "cycle": 0.55
  },
  "greenkin-f": {
    "n": 34,
    "w": 118,
    "h": 200,
    "cycle": 0.62
  },
  "greenkin-m": {
    "n": 27,
    "w": 110,
    "h": 200,
    "cycle": 0.65
  },
  "highmarcher-f": {
    "n": 21,
    "w": 94,
    "h": 200,
    "cycle": 0.55
  },
  "highmarcher-m": {
    "n": 21,
    "w": 98,
    "h": 200,
    "cycle": 0.56
  },
  "maned-f": {
    "n": 35,
    "w": 110,
    "h": 200,
    "cycle": 0.55
  },
  "maned-m": {
    "n": 32,
    "w": 112,
    "h": 200,
    "cycle": 0.55
  },
  "scalekin-f": {
    "n": 27,
    "w": 118,
    "h": 200,
    "cycle": 0.55
  },
  "scalekin-m": {
    "n": 31,
    "w": 116,
    "h": 200,
    "cycle": 0.55
  },
  "sunblade-f": {
    "n": 30,
    "w": 112,
    "h": 200,
    "cycle": 0.61
  },
  "sunblade-m": {
    "n": 38,
    "w": 110,
    "h": 200,
    "cycle": 0.62
  },
  "tuskborn-f": {
    "n": 34,
    "w": 110,
    "h": 200,
    "cycle": 0.6
  },
  "tuskborn-m": {
    "n": 26,
    "w": 104,
    "h": 200,
    "cycle": 0.61
  }
};

const strips = new Map<string, HTMLImageElement>();
/** The walking strip of a people (null if they have none, or until it has loaded). small: the half-size copy, for the Viviograph's streets. */
export function walkStrip(who: string, small = false): HTMLImageElement | null {
  if (!WALK_SHEETS[who]) return null;
  const file = `${small ? 'small/' : ''}${who}-walking.webp`;
  let im = strips.get(file);
  if (!im) { im = new Image(); im.src = `${import.meta.env.BASE_URL}wards/${file}`; strips.set(file, im); }
  return im.complete && im.naturalWidth ? im : null;
}
/** Lets go of the walking pictures (they are read again when next wanted). */
export const releaseStrips = (): void => { strips.clear(); };
