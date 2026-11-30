// A page for making the store banners (development only: node _tools/store-art.mjs): the New York render with the dragon from the game breathing fire on it from far off, drawn at any size.
import { useEffect, useRef } from 'react';
import { loadCombatAssets } from '../lib/combat/art';
import { drawDragon, drawJet, farMouth } from '../lib/combat/dragonDraw';
import type { Enemy, Game } from '../lib/combat/engine';

export default function BannerArt() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void (async () => {
      const q = new URLSearchParams(window.location.search);
      const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
      const bg = new Image(); bg.src = q.get('img') ?? '/_nyc.png'; await bg.decode();
      const art = await loadCombatAssets(['dragon', 'dragonb', 'dragonc', 'dragong'], []);
      const scale = num('scale', 2), W = Math.round(bg.naturalWidth * scale), H = Math.round(bg.naturalHeight * scale);
      const c = ref.current as HTMLCanvasElement; c.width = W; c.height = H;
      const ctx = c.getContext('2d') as CanvasRenderingContext2D;
      ctx.drawImage(bg, 0, 0, W, H);
      const e = { noShadow: true, noJet: true, id: 1, u: num('u', 0.62), v: num('v', 0.3), p: 0.3, lift: 0, hurt: 0, state: 'walking', sky: { mode: 'circle', t: 3, next: 99, baseV: 0.3, hit: 0, attacking: false, bite: 0, ph: num('ph', 0.9), far: { kind: q.get('kind') === 'ice' ? 'ice' : 'fire', t: 1.3 }, atk: null } } as unknown as Enemy;
      const g = { heightOf: () => num('h', 0.2), breath: null } as unknown as Game;
      drawDragon(ctx, e, g, art, W, H, num('time', 1.2));
      // the fire: from its mouth down onto the towers, a thin tongue (it is far off)
      const m = farMouth(e, g, art, W, H);
      if (m) drawJet(ctx, m.x, m.y, num('tu', 0.5) * W, num('tv', 0.55) * H, q.get('kind') === 'ice' ? 'ice' : 'fire', num('time', 1.2), 1, Math.max(8, H * num('jw', 0.009)));
      (window as unknown as { __bannerDone?: boolean }).__bannerDone = true;
    })();
  }, []);
  return <canvas id="banner-canvas" ref={ref} style={{ position: 'fixed', left: 0, top: 0, zIndex: 500, maxWidth: '100vw' }} />;
}
