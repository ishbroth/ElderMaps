// What a ward or a street-walker is doing where they have stopped: easing down to sit or lie and up again, or lifting the hands, working, and lowering them.
// The motion is in strips made from video (_tools/build-action-sheets.mjs; lib/actSheets). What is held in the hands is drawn here, by code.
// Used by the house (Wards.tsx) and the Viviograph's streets (lib/folk.ts).

import { ACT_SHEETS, type Act, type ActName } from './actSheets';

const BASE = import.meta.env.BASE_URL;
export type Deed = 'sit' | 'lie' | 'work';
/** How long it takes to get into each, in seconds (getting out takes the same: the strip is run backwards). */
export const IN: Record<Deed, number> = { sit: 1.6, lie: 3, work: 0.9 };
const BUSY_FPS = 8;

/** A whole number of turns of the working loop (so the hands come down from where they went up). */
export const holdFor = (who: string, deed: Deed, seconds: number): number => {
  if (deed !== 'work') return seconds;
  const loop = (ACT_SHEETS[who]?.busy?.n ?? 40) / BUSY_FPS;
  return Math.max(1, Math.round(seconds / loop)) * loop;
};
export const lasts = (deed: Deed, hold: number): number => hold + 2 * IN[deed];

const images = new Map<string, HTMLImageElement>();
/** A picture, once it has come (asking for it starts it coming). */
export function picture(url: string): HTMLImageElement | null {
  let im = images.get(url);
  if (!im) { im = new Image(); im.src = url; images.set(url, im); }
  return im.complete && im.naturalWidth ? im : null;
}
export const actUrl = (who: string, act: ActName, small = false): string => `${BASE}wards/${small ? 'small/' : ''}${who}-act-${act}.webp`;

export interface Shot { url: string; img: HTMLImageElement; act: Act; frame: number; /** 0 standing .. 1 wholly in it */ p: number; /** where the hands are while working, in strip pixels from the frame's corner */ hand: [number, number] | null }

/** The picture to show `t` seconds after stopping to do something for `hold` seconds; null when there is no strip for it, or it has not come yet (show a still then). */
export function shot(who: string, deed: Deed, t: number, hold: number, small = false): Shot | null {
  const sheets = ACT_SHEETS[who]; if (!sheets) return null;
  const inT = IN[deed], p = Math.max(0, Math.min(1, Math.min(t / inT, (lasts(deed, hold) - t) / inT)));
  const working = deed === 'work' && t >= inT && t < inT + hold;
  const name: ActName = deed === 'sit' ? 'sit' : deed === 'lie' ? 'lie' : working ? 'busy' : 'raise';
  const act = sheets[name]; if (!act) return null;
  const frame = working ? Math.floor((t - inT) * BUSY_FPS) % act.n : Math.round(p * (act.n - 1));
  const url = actUrl(who, name, small), img = picture(url);
  if (working) { picture(actUrl(who, 'raise', small)); }
  if (!img) return null;
  return { url, img, act, frame, p, hand: working && act.hands ? [act.hands[frame * 2], act.hands[frame * 2 + 1]] : null };
}

/** Starts a ward's strips coming (all of them, or those named), so that the first time they sit down it does not jump. */
export function preloadActs(who: string, names = Object.keys(ACT_SHEETS[who] ?? {}) as ActName[], small = false): void { for (const name of names) if (ACT_SHEETS[who]?.[name]) picture(actUrl(who, name, small)); }

// ---- what is held ----
export type Prop = 'plate' | 'cloth' | 'spoon' | 'brush' | 'hammer' | 'book' | 'goods' | 'bucket' | 'balloon' | 'can';
interface Held { w: number; h: number; x: number; y: number; art: string }
/** Each thing: its size in the strips' pixels (a person is 200 tall), the point of it that goes in the hand, and its drawing. */
const HELD: Record<Prop, Held> = {
  plate: { w: 34, h: 30, x: 15, y: 18, art: '<ellipse cx="17" cy="19" rx="14" ry="8" fill="#b9b2a2" stroke="#6f685a" stroke-width="1.5"/><ellipse cx="17" cy="18" rx="9" ry="4.5" fill="#d8d2c2"/><g fill="#fff" opacity=".8"><circle cx="7" cy="13" r="3"/><circle cx="12" cy="8" r="2"/><circle cx="27" cy="11" r="2.5"/><circle cx="24" cy="5" r="1.5"/></g>' },
  cloth: { w: 30, h: 46, x: 14, y: 5, art: '<path d="M2 4 Q14 0 27 5 L26 36 Q22 44 19 38 Q14 46 10 40 Q5 44 4 34 Z" fill="#c9bda0" stroke="#7d7258" stroke-width="1.2"/><path d="M9 6 Q11 22 9 36 M19 6 Q17 24 20 34" stroke="#8f8467" stroke-width="1.6" fill="none"/>' },
  spoon: { w: 16, h: 36, x: 8, y: 10, art: '<path d="M8 2 L9 26" stroke="#7a5532" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="9" cy="29" rx="4.5" ry="6" fill="#8a633c" stroke="#55391f"/>' },
  brush: { w: 14, h: 34, x: 4, y: 24, art: '<path d="M3 31 L10 9" stroke="#8a633c" stroke-width="2.6" stroke-linecap="round"/><path d="M9 11 Q14 8 12 2 Q8 4 8 9 Z" fill="#3f6f9a"/>' },
  hammer: { w: 26, h: 32, x: 9, y: 22, art: '<path d="M8 29 L15 10" stroke="#7a5532" stroke-width="3.6" stroke-linecap="round"/><path d="M8 6 L22 12 L19 18 L6 12 Z" fill="#6b6e72" stroke="#3b3d40"/>' },
  book: { w: 34, h: 24, x: 13, y: 16, art: '<path d="M2 6 Q10 2 17 8 Q24 2 32 6 L32 19 Q24 16 17 21 Q10 16 2 19 Z" fill="#e4d9bd" stroke="#6a3f2a" stroke-width="2"/><path d="M17 8 L17 21 M6 9 L13 11 M6 13 L13 15 M21 11 L28 9 M21 15 L28 13" stroke="#8b7a5c" stroke-width=".8"/>' },
  goods: { w: 32, h: 24, x: 12, y: 15, art: '<ellipse cx="13" cy="15" rx="11" ry="6.5" fill="#b9813f" stroke="#70481c"/><path d="M8 11 L11 16 M14 10 L17 16" stroke="#e0b878" stroke-width="1.6"/><circle cx="25" cy="14" r="6" fill="#9c3a2c" stroke="#5e1d14"/><path d="M25 8 Q27 4 30 5" stroke="#4d6b2a" stroke-width="1.6" fill="none"/>' },
  bucket: { w: 26, h: 34, x: 13, y: 3, art: '<path d="M5 14 Q13 -6 21 14" stroke="#4a4a4a" stroke-width="1.8" fill="none"/><path d="M3 13 L23 13 L20 31 L6 31 Z" fill="#8a6338" stroke="#4e341a"/><path d="M4 18 L22 18 M5 27 L21 27" stroke="#55585c" stroke-width="2"/><ellipse cx="13" cy="13" rx="10" ry="3" fill="#6d93a8"/>' },
  balloon: { w: 44, h: 104, x: 20, y: 101, art: '<path d="M20 101 Q28 80 21 62 Q17 52 22 42" stroke="#e8e2d0" stroke-width="1.1" fill="none"/><ellipse cx="22" cy="23" rx="16" ry="19" fill="#b23b32"/><path d="M19 42 L25 42 L22 38 Z" fill="#8a2a23"/><ellipse cx="16" cy="15" rx="4.5" ry="7" fill="#fff" opacity=".35"/>' },
  can: { w: 36, h: 26, x: 12, y: 7, art: '<path d="M8 9 L24 9 L23 23 L9 23 Z" fill="#6f7d74" stroke="#3b453f"/><path d="M23 13 L33 6" stroke="#6f7d74" stroke-width="3"/><path d="M10 9 Q14 1 21 9" stroke="#3b453f" stroke-width="2" fill="none"/>' },
};
const art = new Map<Prop, string>();
export function propUrl(p: Prop): string {
  let u = art.get(p);
  if (!u) { const h = HELD[p]; u = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${h.w * 4}" height="${h.h * 4}" viewBox="0 0 ${h.w} ${h.h}">${h.art}</svg>`)}`; art.set(p, u); }
  return u;
}
/** Where to draw a held thing, in strip pixels from the frame's corner. */
export function held(p: Prop, hand: [number, number]): { x: number; y: number; w: number; h: number } {
  const h = HELD[p];
  return { x: hand[0] - h.x, y: hand[1] - h.y, w: h.w, h: h.h };
}
/** Lets go of the pictures read so far (they are read again when next wanted). */
export const releasePictures = (): void => { images.clear(); };
