// The rest of a Livograph's life, beside its little folk (lib/folk.ts, which moves and draws it): horse carts, street vendors, children with
// balloons, dogs after cats, market stalls at the real markets, and banners that ripple by the plotted places.

const BASE = `${import.meta.env.BASE_URL}life/`;

export type Beast = 'cart' | 'vendor' | 'child' | 'dog' | 'cat';
/** How tall each stands against a grown person, how fast it goes against one, and how much it bounces. */
export const BEASTS: Record<Beast, { tall: number; pace: number; hop: number; bounce: number }> = {
  cart: { tall: 1.4, pace: 1.15, hop: 0.02, bounce: 1.1 },
  vendor: { tall: 1.3, pace: 0.55, hop: 0.025, bounce: 0.9 },
  child: { tall: 1.15, pace: 1.7, hop: 0.16, bounce: 0.75 },
  dog: { tall: 0.52, pace: 2.6, hop: 0.14, bounce: 0.9 },
  cat: { tall: 0.38, pace: 2.6, hop: 0.12, bounce: 1.1 },
};

const images = new Map<string, HTMLImageElement>();
/** Carts and vendors going up or down the screen have their own pictures, seen from behind and from the front (and stand taller so: the length of them runs away from us). */
export const ENDWAYS: Partial<Record<Beast, number>> = { cart: 2, vendor: 1.7 };
export type Look = Beast | 'stall' | 'cart-toward' | 'cart-away' | 'vendor-toward' | 'vendor-away';

/** A picture of public/life, once it has come. */
export function lifePicture(name: Look): HTMLImageElement | null {
  let im = images.get(name);
  if (!im) { im = new Image(); im.src = `${BASE}${name}.webp`; images.set(name, im); }
  return im.complete && im.naturalWidth ? im : null;
}
export const releaseLife = (): void => images.clear();

/** A thing that stays in its place: a stall of a market, or a banner. */
export interface Deco { lat: number; lng: number; kind: 'stall' | 'banner'; seed: number }

const CLOTH: Record<string, [string, string]> = {
  hlaalu: ['#a9741f', '#7c5212'], redoran: ['#8a2e22', '#5e1c14'], telvanni: ['#62407a', '#432a56'], velothi: ['#8a5a2c', '#5f3b19'], imperial: ['#9b2a24', '#6c1a16'],
  nordic: ['#33567a', '#213b56'], breton: ['#356342', '#22442c'], redguard: ['#b0522a', '#7c3617'], khajiit: ['#8c3f6a', '#612a49'], argonian: ['#3b6b5c', '#274a3f'],
  bosmer: ['#5a6b2c', '#3d4a1c'], altmer: ['#b59a3c', '#846f26'], orcish: ['#5b4038', '#3b2823'], dwarven: ['#8a6d3a', '#5c4823'], oblivion: ['#7c1f1f', '#4a0f0f'],
};

/** A banner on its pole, its cloth running in the wind. `h` is a person's height on the screen, `t` the time in seconds. */
export function banner(g: CanvasRenderingContext2D, x: number, y: number, h: number, t: number, seed: number, style: string): void {
  const [light, dark] = CLOTH[style] ?? CLOTH.imperial, top = y - h * 2.3, long = h * 1.15, deep = h * 0.8, N = 7;
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(x + h * 0.1, y, h * 0.2, h * 0.06, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#3d2a1a'; g.lineWidth = Math.max(1, h * 0.09); g.beginPath(); g.moveTo(x, y); g.lineTo(x, top - h * 0.1); g.stroke();
  const wave = (u: number): number => Math.sin(u * 6.5 - t * 5.5 + seed * 7) * u * h * 0.14;
  const edge = (u: number, low: boolean): [number, number] => [x + u * long, top + wave(u) + (low ? deep * (1 - u * 0.22) : deep * u * 0.06)];
  for (let i = 0; i < N; i++) {   // (strip by strip, lighter where the fold turns to the light)
    const a = i / N, b = (i + 1) / N;
    g.fillStyle = wave(b) < wave(a) ? light : dark;
    g.beginPath(); g.moveTo(...edge(a, false)); g.lineTo(...edge(b + 0.01, false)); g.lineTo(...edge(b + 0.01, true)); g.lineTo(...edge(a, true)); g.closePath(); g.fill();
  }
  g.strokeStyle = '#e3c36b'; g.lineWidth = Math.max(0.7, h * 0.05);
  for (const low of [false, true]) { g.beginPath(); for (let i = 0; i <= N; i++) g[i ? 'lineTo' : 'moveTo'](...edge(i / N, low)); g.stroke(); }
  const [mx, my] = edge(0.42, false);
  g.fillStyle = '#f0d98c'; g.beginPath(); g.arc(mx, my + deep * 0.45, h * 0.13, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e3c36b'; g.beginPath(); g.arc(x, top - h * 0.14, h * 0.09, 0, Math.PI * 2); g.fill();
}
