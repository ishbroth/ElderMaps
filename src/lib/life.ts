// The rest of a Viviograph's life, beside its little folk (lib/folk.ts, which moves and draws it): horse carts, street vendors (one of the
// townsfolk pushing a handcart), children running and chasing, dogs after cats, market stalls at the real markets, and cloth banners in the wind.

import { LIFE_SHEETS } from './lifeSheets';

const BASE = `${import.meta.env.BASE_URL}life/`;

export type Beast = 'cart' | 'vendor' | 'child' | 'dog' | 'cat';
/** How tall each stands against a grown person, how fast it goes against one, and how far (in person heights) one turn of its walking strip carries it. */
export const BEASTS: Record<Beast, { tall: number; pace: number; stride: number }> = {
  cart: { tall: 1.3, pace: 1.15, stride: 1.2 },
  vendor: { tall: 1.3, pace: 0.6, stride: 0.6 },
  child: { tall: 0.7, pace: 1.7, stride: 0.7 },
  dog: { tall: 0.5, pace: 2.2, stride: 0.75 },
  cat: { tall: 0.4, pace: 2.2, stride: 0.55 },
};
/** A horse cart going up or down the screen is taller there than seen from the side: the length of it runs away from us. */
export const CART_END_TALL = 2;

const images = new Map<string, HTMLImageElement>();
/** A picture of public/life, once it has come. */
export function lifePicture(name: string): HTMLImageElement | null {
  let im = images.get(name);
  if (!im) { im = new Image(); im.src = `${BASE}${name}.webp`; images.set(name, im); }
  return im.complete && im.naturalWidth ? im : null;
}
/** The walking strip of a horse cart, dog, cat or child (made by _tools/build-life-walk.mjs). */
export function lifeStrip(name: string): { im: HTMLImageElement; n: number; w: number; h: number } | null {
  const s = LIFE_SHEETS[name], im = s && lifePicture(`${name}-walk`);
  return im ? { im, n: s.n, w: s.w, h: s.h } : null;
}
export const releaseLife = (): void => images.clear();

/** A thing that stays in its place: a stall of a market, or a banner. */
export interface Deco { lat: number; lng: number; kind: 'stall' | 'banner'; seed: number }

/** A banner on its pole, its cloth running in the wind: the painted linen of the district's people, drawn in narrow upright strips that ride the wave,
 *  lit where a fold turns to the light and shaded where it turns away. `h` is a person's height on the screen, `t` the time in seconds. */
export function banner(g: CanvasRenderingContext2D, x: number, y: number, h: number, t: number, seed: number, style: string): void {
  const top = y - h * 2.3, long = h * 1.35, deep = h * 0.66, pole = Math.max(1, h * 0.08);
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(x + h * 0.14, y, h * 0.24, h * 0.06, 0, 0, Math.PI * 2); g.fill();
  const wood = g.createLinearGradient(x - pole / 2, 0, x + pole / 2, 0); wood.addColorStop(0, '#2c1c10'); wood.addColorStop(0.45, '#7a5534'); wood.addColorStop(1, '#2c1c10');
  g.fillStyle = wood; g.fillRect(x - pole / 2, top - h * 0.1, pole, y - top + h * 0.1);
  const cloth = lifePicture(`banners/${style}`) ?? lifePicture('banners/imperial');
  if (cloth) {
    const n = Math.max(10, Math.min(48, Math.round(long / 2))), gust = 0.85 + 0.3 * Math.sin(t * 0.8 + seed * 11), step = long / n, sw = cloth.naturalWidth / n;
    const lift = (u: number): number => (Math.sin(u * 8.5 - t * 6.2 + seed * 7) * 0.13 + Math.sin(u * 17 - t * 10.1 + seed * 3) * 0.035) * h * u * gust + u * u * h * 0.16 * (1.15 - gust);
    let at = x + pole * 0.4;
    for (let i = 0; i < n; i++) {
      const u = i / n, a = lift(u), b = lift(u + 1 / n), slope = (b - a) / step, w = step / Math.sqrt(1 + slope * slope * 0.6), tall = deep * (1 - u * 0.06);
      const dy = top + (a + b) / 2 + u * deep * 0.05;
      g.drawImage(cloth, i * sw, 0, sw, cloth.naturalHeight, at, dy, w + 0.7, tall);
      if (i < n - 2) {
        const shade = Math.max(-0.42, Math.min(0.3, -slope * 0.55));
        g.fillStyle = shade < 0 ? `rgba(10,6,4,${-shade})` : `rgba(255,240,205,${shade})`; g.fillRect(at, dy + 0.4, w + 0.2, tall - 0.8);
      }
      at += w;
    }
  }
  const knob = g.createRadialGradient(x - h * 0.03, top - h * 0.17, 0, x, top - h * 0.13, h * 0.11); knob.addColorStop(0, '#fff0b0'); knob.addColorStop(1, '#8a6a22');
  g.fillStyle = knob; g.beginPath(); g.arc(x, top - h * 0.13, h * 0.1, 0, Math.PI * 2); g.fill();
}
