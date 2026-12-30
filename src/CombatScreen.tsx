import { buzz } from './lib/haptics';
import RiftBar from './RiftBar';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { analyzeSpawns } from './lib/combat/analyze';
import { loadCombatAssets, type CombatAssets, type Anim } from './lib/combat/art';
import { CLASS_NAME, ENEMIES, BOSSES, ITEM_CLASSES, isSpell, weaponAt, weaponName, type Arsenal, type Enchant, type ItemCls, type RaidPlan } from './lib/combat/data';
import { drawSkyDragon as drawDragon, preloadDragon3d, skyDragonReady } from './lib/combat/dragon3d';
import { ShoutIcon } from './Shop';
import ItemIcon from './ItemIcon';
import { SpellIcon } from './Shop';
import { sfx, sfxOn, setSfxOn } from './lib/combat/sfx';
import { drawDrainBeam, drawFireball, drawIceShard, drawLightning, drawOrb } from './lib/combat/magicFx';
import { optionsFor, pickPair, saveHands, startHands, type HandItem } from './lib/hands';
import { DEFAULT_SPAWNS, Game, type Effect, type Enemy, type Spawns } from './lib/combat/engine';

export interface CombatResult { won: boolean; kills: Record<string, number>; killed: number; escaped: number; potionsUsed: number; shoutsUsed: number }

interface Props {
  title: string;
  /** The spoils held back for a place not yet visited in person (empty when there are none to wait for). */
  held?: string;
  /** The picture the fight is played over (the place's glimpse). */
  imageUrl: string;
  plan: RaidPlan;
  spawns: Spawns;
  /** The spots and the size of a person tagged on this picture when it was made: they replace what the fight would work out by looking at the pixels. */
  tags?: { horizon: number; points: { u: number; v: number }[]; edges: { u: number; v: number }[]; high: { u: number; v: number }[]; person: { v: number; h: number } } | null;
  arsenal: Arsenal;
  /** The enchantment chosen for each Enchanted weapon. */
  enchants?: Partial<Record<ItemCls, Enchant | null>>;
  /** The spell in the left hand (chosen in the inventory), if any is known. */
  spell?: ItemCls | null;
  /** The Ebony Pair is made: with ebony one-handed weapon equipped, both hands may hold it. */
  pair?: boolean;
  /** Both hands bought: two weapons or spells at once. */
  dual?: boolean;
  level: number;
  /** This place is the traveller's own home city (its dragon is gentle). */
  homeCity?: boolean;
  potions: number;
  shouts: number;
  onDone: (r: CombatResult) => void;
  onExit: () => void;
}

/** The night sky behind the weapon wheel: scattered stars of every size, a few clusters, trails of stars and a faint dust of galaxies, drawn once. */
const STAR_SKY = (() => {
  let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const tint = () => (rnd() < 0.16 ? '#bcd4ff' : rnd() < 0.16 ? '#ffe2bd' : '#ffffff');
  const parts: string[] = [];
  for (let i = 0; i < 260; i++) { const r = rnd() < 0.08 ? 1.5 : rnd() < 0.4 ? 0.9 : 0.55; parts.push(`<circle cx="${(rnd() * 400).toFixed(1)}" cy="${(rnd() * 800).toFixed(1)}" r="${r}" fill="${tint()}" opacity="${(0.4 + rnd() * 0.6).toFixed(2)}"/>`); }
  // clusters: dense knots of small stars round a middle
  for (let k = 0; k < 6; k++) { const cx = 30 + rnd() * 340, cy = 30 + rnd() * 560, sp = 14 + rnd() * 20; for (let i = 0; i < 34; i++) parts.push(`<circle cx="${(cx + gauss() * sp).toFixed(1)}" cy="${(cy + gauss() * sp * 0.8).toFixed(1)}" r="${(0.35 + rnd() * 0.7).toFixed(2)}" fill="${tint()}" opacity="${(0.35 + rnd() * 0.65).toFixed(2)}"/>`); }
  // trails: curved streaks of stars, bright at the head and fading behind
  const defs = ['<defs><filter id="b"><feGaussianBlur stdDeviation="14"/></filter><filter id="t"><feGaussianBlur stdDeviation="1.1"/></filter>'];
  for (let k = 0; k < 5; k++) {
    const x0 = rnd() * 400, y0 = 40 + rnd() * 520, ang = rnd() * Math.PI, len = 90 + rnd() * 120, x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len, mx = (x0 + x1) / 2 + gauss() * 30, my = (y0 + y1) / 2 + gauss() * 30;
    defs.push(`<linearGradient id="g${k}" gradientUnits="userSpaceOnUse" x1="${x0.toFixed(0)}" y1="${y0.toFixed(0)}" x2="${x1.toFixed(0)}" y2="${y1.toFixed(0)}"><stop offset="0" stop-color="#cfe0ff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.9"/></linearGradient>`);
    parts.push(`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="url(#g${k})" stroke-width="1.4" fill="none" stroke-linecap="round" filter="url(#t)"/>`);
    for (let i = 0; i < 14; i++) { const q = rnd(); const px = (1 - q) * (1 - q) * x0 + 2 * q * (1 - q) * mx + q * q * x1, py = (1 - q) * (1 - q) * y0 + 2 * q * (1 - q) * my + q * q * y1; parts.push(`<circle cx="${(px + gauss() * 3).toFixed(1)}" cy="${(py + gauss() * 3).toFixed(1)}" r="${(0.4 + q * 0.8).toFixed(2)}" fill="#fff" opacity="${(0.3 + q * 0.7).toFixed(2)}"/>`); }
  }
  defs.push('</defs>');
  // the dust of far galaxies: soft coloured clouds
  const dust = [['#7a3cd6', 40, 90, 150, 70, 0.34], ['#2a7fe0', 360, 200, 140, 80, 0.3], ['#d84a8a', 330, 540, 150, 90, 0.26], ['#2fb59a', 50, 470, 130, 80, 0.24], ['#5a3cc0', 210, 330, 110, 50, 0.14]] as const;
  const cloud = dust.map(([c, x, y, rx, ry, o]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}" filter="url(#b)"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">${defs.join('')}${cloud}${parts.join('')}</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
})();

const SPELL_COLOR: Record<string, string> = { shock: '#bfe6ff', frost: '#9fd8ff', fire: '#ff9a3c', drain: '#c0386e' };

/** The fight: the place's picture, the enemies walking out of its ground, and the traveller's hands. Hold to charge, let go to strike. */
export default function CombatScreen({ enchants, held = '', title, imageUrl, plan, spawns, tags, arsenal, pair = false, dual = false, level, homeCity = false, potions, shouts, onDone, onExit }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const assets = useRef<CombatAssets>({ enemies: {}, weapons: {} });
  const bg = useRef<HTMLImageElement | null>(null);
  const [phase, setPhase] = useState<'loading' | 'fighting' | 'error'>('loading');
  const [wheel, setWheel] = useState(false);
  /** The "flee, are you sure?" question is up (the fight is held still). */
  const [fleeAsk, setFleeAsk] = useState(false);
  const [, tick] = useState(0);
  const [hands, setHands] = useState<ItemCls[]>(['onehand']);
  const [ratio, setRatio] = useState(16 / 9);
  /** Where the sky of the picture ends (or its horizon), as a share of its height: the wheel's night sky fades into that much of the picture at its foot. */
  const horizonV = useRef(0.4);
  /** The health bar as it is seen: a potion mends the real health at once but the bar takes a couple of seconds to fill, and every blow taken is taken off the bar as it lands. */
  const shownHp = useRef(-1);
  const lastHp = useRef(-1);
  const hpBar = useRef<HTMLElement | null>(null);
  // the size of the whole fighting area (the screen below the phone's status bar): the canvas takes its shape
  const [size, setSize] = useState({ w: Math.max(1, window.innerWidth), h: Math.max(1, window.innerHeight) });
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); if (r.width > 10 && r.height > 10) setSize({ w: r.width, h: r.height }); });
    ro.observe(el); return () => ro.disconnect();
  }, [phase]);
  const doneSent = useRef(false);
  const zoomAt = useRef({ u: 0.5, v: 0.6 });

  // load the picture and the art, look at the picture for where the enemies come from, and start
  useEffect(() => {
    let off = false;
    void (async () => {
      const img = new Image(); img.crossOrigin = 'anonymous';
      const loaded = await new Promise<boolean>((res) => { img.onload = () => res(true); img.onerror = () => res(false); img.src = imageUrl; });
      if (off) return;
      if (!loaded) { setPhase('error'); return; }
      bg.current = img; setRatio(img.naturalWidth / img.naturalHeight);
      const ids = [...new Set([...plan.enemies, ...(plan.boss ? [plan.boss] : []), 'dragon', 'dragonb', 'dragonc', 'dragong', 'dragont', 'dragonq', 'dragonu', 'dragonf', 'dragonrig', ...(plan.boss === 'giantchief' ? ['giant'] : [])].map((id) => (id === 'giantchief' ? 'giant' : id)))];
      assets.current = await loadCombatAssets(ids, ITEM_CLASSES.map((c) => weaponAt(c, (arsenal[c] || 1) as 1 | 2 | 3 | 4).art));
      if (off) return;
      const seen = analyzeSpawns(img, { ...spawns, ...DEFAULT_SPAWNS, ...spawns });
      // the tags made with the picture say where the ground and the doorways are and how big a person looks; the pixels still say where the sky is (for a dragon)
      const looked = tags && tags.points.length >= 4 ? { ...(seen ?? { ...DEFAULT_SPAWNS, ...spawns, high: [], edges: [] }), horizon: tags.horizon, points: tags.points, edges: tags.edges, high: tags.high, person: tags.person } : seen;
      // a big city is a dragon at once, in the sky: also over a view from the air that shows little or no sky (it then flies over the picture itself)
      const skyPlan = !!plan.dragonSky;
      const usedPlan: RaidPlan = skyPlan ? { worth: plan.worth, enemies: [], boss: 'dragon', waves: [], total: 1, dragonSky: true } : plan;
      if (usedPlan.boss === 'dragon') preloadDragon3d();
      horizonV.current = looked?.sky?.v ?? looked?.horizon ?? 0.4;
      const g = new Game({ plan: usedPlan, dragonSky: skyPlan ? { v: looked?.sky && looked.sky.fraction >= 0.12 ? looked.sky.v : 0.6 } : undefined, spawns: looked ?? { ...DEFAULT_SPAWNS, ...spawns }, arsenal, enchants, hands: ['onehand'], level, homeDragon: homeCity, potions, shouts, ratio: (e: Enemy) => { const f = assets.current.enemies[e.type.id]?.frames[0]; return f ? f.naturalWidth / f.naturalHeight : 0.45; } });
      g.onBuzz = (kind) => buzz(kind); // (the sounds come by name, from onSfx, so a blow sounds like what struck)
      g.onSfx = (name) => sfx(name as Parameters<typeof sfx>[0]);
      { const d = startHands(arsenal, dual, pair); g.arm({ left: d.left, right: d.right }); }
      game.current = g; if (import.meta.env.DEV) (window as unknown as { __game?: Game }).__game = g; setHands(g.slots.map((s) => s.weapon.cls));
      setPhase('fighting');
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl]);

  // the view is locked for the fight: the page behind cannot be scrolled by a wheel, a drag or a key, so the picture never slides off the screen
  useEffect(() => {
    if (phase !== 'fighting') return;
    const html = document.documentElement, body = document.body, was = [html.style.overflow, body.style.overflow];
    html.style.overflow = 'hidden'; body.style.overflow = 'hidden'; window.scrollTo(0, 0);
    const hold = (e: Event): void => { e.preventDefault(); };
    const keep = (): void => { if (window.scrollX || window.scrollY) window.scrollTo(0, 0); };
    window.addEventListener('wheel', hold, { passive: false }); window.addEventListener('scroll', keep);
    return () => { html.style.overflow = was[0]; body.style.overflow = was[1]; window.removeEventListener('wheel', hold); window.removeEventListener('scroll', keep); };
  }, [phase]);

  // the loop
  useEffect(() => {
    if (phase !== 'fighting') return;
    let raf = 0; let last = performance.now(); let frame = 0; const since = last;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = game.current; const c = canvas.current; const img = bg.current;
      if (g && c && img) try {
        const vw = viewFor(img.naturalWidth / img.naturalHeight, c.width, c.height);
        { const bottomShown = Math.min(1, (c.height - vw.y0) / vw.ph), reserve = Math.min(0.22 * c.height, 190 * (c.height / (c.clientHeight || c.height)));   // (the lowest part of the screen is the weapon button and the joystick: no foe stands there)
          g.view = { u0: Math.max(0, -vw.x0 / vw.pw), u1: Math.min(1, (c.width - vw.x0) / vw.pw), v0: Math.max(0, -vw.y0 / vw.ph), v1: Math.min(1, bottomShown), safeV: Math.min(bottomShown - 0.04, (c.height - reserve - vw.y0) / vw.ph) }; }
        { const L = aimLimits.current, m = 0.03, v1 = Math.min(1, (c.height - vw.y0) / vw.ph);
          L.u0 = Math.min(0.5, g.view.u0 + m); L.u1 = Math.max(0.5, g.view.u1 - m); L.v0 = Math.min(0.5, g.view.v0 + m + 0.02); L.v1 = Math.max(0.5, v1 - m);
          const a = padAim.current, u = Math.max(L.u0, Math.min(L.u1, a.u)), v = Math.max(L.v0, Math.min(L.v1, a.v));
          if (u !== a.u || v !== a.v) { a.u = u; a.v = v; zoomAt.current = { u, v }; g.setAim(u, v); g.move(u, v); } }
        g.skyHidden = !skyDragonReady() && now - since < 30_000;   // (half a minute at the most: then he comes as he is)
        g.update(dt);
        if (shownHp.current < 0) { shownHp.current = g.health; lastHp.current = g.health; }
        { const d = g.health - lastHp.current; lastHp.current = g.health; if (d < 0) shownHp.current = Math.max(0, shownHp.current + d); shownHp.current = Math.min(g.health, shownHp.current + g.maxHealth * 0.5 * dt); }
        if (hpBar.current) hpBar.current.style.width = `${Math.max(0, (shownHp.current / g.maxHealth) * 100)}%`;
        draw(c, img, g, assets.current, zoomAt.current);
        if (++frame % 4 === 0) tick((n) => n + 1);
        if (g.outcome !== 'fighting' && !doneSent.current) { doneSent.current = true; onDone({ won: g.outcome === 'won', kills: { ...g.killedBy }, killed: g.killed, escaped: g.escaped, potionsUsed: potions - g.potions, shoutsUsed: shouts - g.shouts }); }
      } catch (err) { console.error('fight frame', err); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);


  // The thumb pad at the right: a swipe on it moves the blue aiming target (as a track pad: the target moves by the swipe), a tap attacks and a hold charges until it is let go. One pad works every hand:
  // with two hands up one tap strikes with both ("pow, POW", right then left).
  const padAim = useRef({ u: 0.5, v: 0.6 });
  /** The part of the picture that is on the screen now (the aim never leaves it, in either way up of a phone). */
  const aimLimits = useRef({ u0: 0.02, u1: 0.98, v0: 0.05, v1: 0.97 });
  const deskPad = (): boolean => typeof window !== 'undefined' && window.matchMedia('(pointer: fine) and (min-width: 700px)').matches;
  const padFinger = useRef<{ id: number; x: number; y: number } | null>(null);
  const padDown = (e: React.PointerEvent) => {
    if (wheel || padFinger.current) return;
    try { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); } catch { /* a pointer that cannot be captured */ }
    padFinger.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    const a = padAim.current; zoomAt.current = { u: a.u, v: a.v }; game.current?.press(a.u, a.v);
  };
  const padMove = (e: React.PointerEvent) => {
    const f = padFinger.current; if (!f || f.id !== e.pointerId) return;
    const r = canvas.current?.getBoundingClientRect(); if (!r) return;
    const a = padAim.current, L = aimLimits.current;
    // a phone: the swipe is a share of the screen as before; a computer: a share of the PAD's own size, so a sweep across the pad (which the cursor cannot leave) sweeps the target across the picture
    const pr = (e.currentTarget as Element).getBoundingClientRect(), desk = deskPad();
    const du = desk ? ((e.clientX - f.x) / pr.width) * 0.5 : ((e.clientX - f.x) / r.width) * 1.7, dv = desk ? ((e.clientY - f.y) / pr.height) * 0.5 : ((e.clientY - f.y) / r.height) * 1.7;
    a.u = Math.max(L.u0, Math.min(L.u1, a.u + du)); a.v = Math.max(L.v0, Math.min(L.v1, a.v + dv));
    f.x = e.clientX; f.y = e.clientY;
    zoomAt.current = { u: a.u, v: a.v };
    const gg = game.current; if (gg) { gg.setAim(a.u, a.v); gg.move(a.u, a.v); }
  };
  const padUp = (e: React.PointerEvent) => { const f = padFinger.current; if (!f || f.id !== e.pointerId) return; padFinger.current = null; game.current?.release(); };
  const g = game.current;
  // The weapon wheel: the two-handed weapon above, the bow below, and a place at each side for a hand. Tapping a side opens a menu of what that hand may hold (the one-handed weapon you have equipped in the forge,
  // and each school of magic at its latest level), which grows out from the wheel. Without Dual Agony one hand comes up. With it both do: once the first is chosen the other side opens at once, offering only what
  // is really available for it (see lib/hands.ts).
  const [side, setSide] = useState<'left' | 'right' | null>(null);
  const [pend, setPend] = useState<{ left: HandItem | null; right: HandItem | null }>({ left: null, right: null });
  const [from, setFrom] = useState(0);
  useEffect(() => {
    let autoPaused = false;
    const onVis = () => {
      const gg = game.current; if (!gg) return;
      if (document.visibilityState === 'hidden') { if (!gg.paused) { gg.paused = true; autoPaused = true; } }
      else if (autoPaused) { autoPaused = false; gg.paused = false; }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const askFlee = () => { if (g) g.paused = true; setFleeAsk(true); };
  const stay = () => { setFleeAsk(false); if (g) g.paused = false; };
  /** Fleeing ends the run as a loss, and whatever was drunk or shouted in it is spent. */
  const flee = () => {
    const gg = game.current;
    if (gg && !doneSent.current) { doneSent.current = true; onDone({ won: false, kills: { ...gg.killedBy }, killed: gg.killed, escaped: gg.escaped, potionsUsed: potions - gg.potions, shoutsUsed: shouts - gg.shouts }); }
    onExit();
  };
  const closeWheel = () => { setWheel(false); setSide(null); if (g) g.paused = false; };
  // the two hands on the wheel show what is held now (and what was chosen last time, if a two-handed weapon or the bow is in both)
  const heldNow = (): { left: HandItem | null; right: HandItem | null } => {
    const rest = startHands(arsenal, dual, pair);
    if (!g) return rest;
    const of = (s: (typeof g.slots)[number]): HandItem => ({ cls: s.weapon.cls, tier: s.weapon.tier });
    const l = g.slots.find((s) => s.hand === 'left'), r = g.slots.find((s) => s.hand === 'right');
    return { left: l ? of(l) : g.slots.some((s) => s.hand === 'both') ? rest.left : null, right: r ? of(r) : g.slots.some((s) => s.hand === 'both') ? rest.right : null };
  };
  const [sound, setSound] = useState(sfxOn());
  const openWheel = () => { if (wheel) { closeWheel(); return; } if (g) g.paused = true; setPend(heldNow()); setSide(null); setFrom(0); setWheel(true); };
  const armBoth = (cls: ItemCls) => { if (!g) return; g.arm({ both: { cls, tier: arsenal[cls] as number } }); setHands(g.slots.map((x) => x.weapon.cls)); closeWheel(); };
  const itemOf = (it: HandItem | null) => (it ? weaponAt(it.cls, Math.max(1, it.tier) as 1 | 2 | 3 | 4) : null);
  const thumbOf = (it: HandItem): string | null => { const w = itemOf(it); return w ? `${import.meta.env.BASE_URL}combat/weapons/${w.art}-solo.webp` : null; };
  const labelOf = (it: HandItem): string => (isSpell(it.cls) ? CLASS_NAME[it.cls].replace('LIFE ', '').replace('FIRE', 'FLAME') : (itemOf(it) ? weaponName(itemOf(it)!, enchants?.[it.cls]) : 'WEAPON').toUpperCase());
  const openSide = (sd: 'left' | 'right') => { setSide(sd); setFrom(0); };
  const pickHand = (sd: 'left' | 'right', it: HandItem) => {
    if (!g) return;
    const other = sd === 'left' ? 'right' : 'left';
    // with both hands up, choosing one side starts the other afresh (it is offered only what is left for it); the side not yet chosen shows what it held
    if (!dual) { setPend({ ...pend, [sd]: it }); g.arm({ [sd]: it }); saveHands(sd === 'left' ? { left: it, right: null } : { left: null, right: it }); setHands(g.slots.map((x) => x.weapon.cls)); closeWheel(); return; }
    void other;
    const next = pickPair(arsenal, pair, pend, sd, it);                      // (the other hand follows: weapon and magic, or with Balanced Force whatever it holds)
    setPend(next);
    g.arm({ left: next.left, right: next.right }); saveHands({ left: next.left, right: next.right }); setHands(g.slots.map((x) => x.weapon.cls)); closeWheel();
  };
  const handSlot = (sd: 'left' | 'right') => {
    const it = pend[sd];
    const src = it ? thumbOf(it) : null;
    return (
      <button key={sd} type="button" className={`em-wheel-slot em-wheel-${sd}${side === sd ? ' on' : ''}`} onClick={() => openSide(sd)} title={sd === 'left' ? 'The left hand' : 'The right hand'}>
        {it ? (isSpell(it.cls) ? <SpellIcon school={it.cls} size={46} /> : (src ? <i style={{ backgroundImage: `url(${src})` }} aria-hidden="true" /> : null)) : <span aria-hidden="true">{sd === 'left' ? '◀' : '▶'}</span>}
        <small>{it ? labelOf(it) : sd === 'left' ? 'LEFT HAND' : 'RIGHT HAND'}</small>
      </button>
    );
  };
  const fixedSlot = (cls: 'twohand' | 'bow', where: 'top' | 'bottom') => {
    const owned = !!arsenal[cls];
    const w = owned ? weaponAt(cls, arsenal[cls] as 1 | 2 | 3 | 4) : null;
    return (
      <button key={where} type="button" className={`em-wheel-slot em-wheel-${where}${hands.includes(cls) ? ' on' : ''}${owned ? '' : ' locked'}`} disabled={!owned} onClick={() => armBoth(cls)} title={w ? weaponName(w, enchants?.[cls]) : `${CLASS_NAME[cls]}: not yet forged`}>
        {w ? <><i style={{ backgroundImage: `url(${import.meta.env.BASE_URL}combat/weapons/${w.art}-solo.webp)` }} aria-hidden="true" /><small>{weaponName(w, enchants?.[cls])}</small></> : <span aria-hidden="true">🔒</span>}
      </button>
    );
  };
  const menu = side ? optionsFor(arsenal, dual, pair, pend[side === 'left' ? 'right' : 'left']) : [];
  const shownMenu = menu.slice(from, from + 3);
  /** A thumb dragging up or down the opened menu (or a mouse wheel over it) moves it along: every few finger-widths is one place. */
  const menuDrag = useRef<{ y: number; from: number; id: number; moved: boolean } | null>(null);
  const menuMax = Math.max(0, menu.length - 3);

  return createPortal(
    <div className="em-combat" role="dialog" aria-modal="true" aria-label={`The fight at ${title}`}>
      {phase === 'loading' && <div className="em-combat-loading"><RiftBar /></div>}
      {phase === 'error' && <div className="em-combat-msg">THE PICTURE WOULD NOT LOAD<br /><button type="button" className="em-btn" onClick={onExit}>BACK</button></div>}
      {phase === 'fighting' && g && (
        <>
          <div className="em-combat-bar">
            <span className="em-combat-name">{title.toUpperCase()}</span>
            <div className="em-health" aria-label="Health"><i ref={hpBar} style={{ width: `${Math.max(0, ((shownHp.current < 0 ? g.health : shownHp.current) / g.maxHealth) * 100)}%`, transition: 'none' }} /></div>
          </div>
          <div ref={box} className="em-combat-stage">
            <canvas ref={canvas} className="em-combat-canvas" width={960} height={Math.max(200, Math.round((960 * size.h) / size.w))} onContextMenu={(e) => e.preventDefault()} />
            {g.bannerT > 0 && <div className="em-combat-banner">{g.banner}</div>}
          </div>
          <div className="em-combat-flee">
            <button type="button" className={'em-switch em-combat-mute' + (sound ? ' on' : '')} aria-pressed={sound} aria-label={sound ? 'Sound on: tap to mute' : 'Sound muted: tap to turn on'} title={sound ? 'Mute the sounds' : 'Turn the sounds on'} onClick={() => { const on = !sound; setSfxOn(on); setSound(on); if (on) sfx('tap'); }}>{sound ? '♪' : '♪̸'}</button>
            <button type="button" className="em-btn em-btn-ghost" onClick={askFlee} disabled={g.outcome !== 'fighting'}>FLEE</button>
          </div>
          <div className="em-combat-dock">
            <div className="em-combat-btns">
              <button type="button" className="em-btn em-btn-ghost em-combat-weapon" onClick={openWheel} aria-label="Choose your weapon">WEAPON</button>
              <button type="button" className="em-combat-round" disabled={g.potions <= 0 || g.health >= g.maxHealth} onClick={() => { g.quaff(); sfx('potion'); tick((n) => n + 1); }} aria-label={`Drink a health potion, ${g.potions} left`} title="A health potion"><ItemIcon kind="potion" size={18} /><b>× {g.potions}</b></button>
              <button type="button" className={'em-combat-round' + (g.shouting ? ' on' : '')} disabled={g.shouts <= 0 || g.shouting} onClick={() => { g.useShout(); tick((n) => n + 1); }} aria-label={`Shout, ${g.shouts} left`} title="A shout: it slows everything"><ShoutIcon size={18} /><b>× {g.shouts}</b></button>
            </div>
            <div className="em-pad em-pad-right" role="button" aria-label="Aim pad: swipe to aim, tap to attack, hold to charge" onPointerDown={padDown} onPointerMove={padMove} onPointerUp={padUp} onPointerCancel={padUp} onContextMenu={(e) => e.preventDefault()}><i /></div>
          </div>
          {wheel && (
            <div className="em-wheel-overlay" onClick={closeWheel}>
              <div className="em-wheel-stars" aria-hidden="true" style={{ backgroundImage: STAR_SKY }} />
              <div className="em-wheel-horizon" aria-hidden="true" style={{ backgroundImage: `url(${imageUrl})`, backgroundSize: '100% auto', backgroundPosition: `0 ${-Math.max(0, horizonV.current - 0.16) * (size.w / ratio)}px` }} />
              <div className={"em-wheel-ring" + (side ? " em-wheel-shift-" + side : "")} role="group" aria-label="Choose what is in your hands" onClick={(e) => e.stopPropagation()}>
                {fixedSlot('twohand', 'top')}{handSlot('right')}{handSlot('left')}{fixedSlot('bow', 'bottom')}
                {side && (
                  <div className={'em-wheel-sub em-wheel-sub-' + side} role="menu" aria-label={side === 'left' ? 'The left hand' : 'The right hand'}
                    onPointerDown={(e) => { menuDrag.current = { y: e.clientY, from, id: e.pointerId, moved: false }; }}
                    onPointerMove={(e) => { const d = menuDrag.current; if (!d || d.id !== e.pointerId) return; const dy = d.y - e.clientY; if (!d.moved && Math.abs(dy) < 9) return; if (!d.moved) { d.moved = true; try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* the pointer ended */ } } setFrom(Math.max(0, Math.min(menuMax, d.from + Math.round(dy / 46)))); }}
                    onPointerUp={() => { window.setTimeout(() => { menuDrag.current = null; }, 60); }} onPointerCancel={() => { menuDrag.current = null; }}
                    onWheel={(e) => { if (menu.length > 3) setFrom((f) => Math.max(0, Math.min(menuMax, f + (e.deltaY > 0 ? 1 : -1)))); }}>
                    {menu.length > 3 && <button type="button" className="em-wheel-arrow" aria-label="Earlier" disabled={from <= 0} onClick={() => setFrom(Math.max(0, from - 1))}>▲</button>}
                    {shownMenu.map((it) => (
                      <button key={it.cls + it.tier} type="button" role="menuitem" className="em-wheel-opt" onClick={() => { if (menuDrag.current?.moved) return; pickHand(side, it); }} title={labelOf(it)}>
                        {isSpell(it.cls) ? <SpellIcon school={it.cls} size={44} /> : <i style={{ backgroundImage: `url(${thumbOf(it)})` }} aria-hidden="true" />}
                        <small>{labelOf(it)}</small>
                      </button>
                    ))}
                    {menu.length > 3 && <button type="button" className="em-wheel-arrow" aria-label="More" disabled={from + 3 >= menu.length} onClick={() => setFrom(Math.min(menu.length - 3, from + 1))}>▼</button>}
                  </div>
                )}
                <div className="em-wheel-hub" aria-hidden="true"><svg viewBox="0 0 100 100" width="92" height="92"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(230,236,255,0.22)" strokeWidth="0.6" /><path d="M50 3 L52.2 47.8 L97 50 L52.2 52.2 L50 97 L47.8 52.2 L3 50 L47.8 47.8 Z" fill="rgba(238,242,255,0.92)" /><circle cx="50" cy="50" r="2.2" fill="#fff" /></svg></div>
              </div>
            </div>
          )}
          {fleeAsk && !g.downed && (
            <div className="em-combat-over em-combat-ask" role="alertdialog" aria-label="Flee?"><h2>FLEE, ARE YOU SURE?</h2><p>Your guildkin may mock your cowardice.</p>
              <button type="button" className="em-btn" onClick={flee}>YES, FLEE</button>
              <button type="button" className="em-btn em-btn-ghost" onClick={stay}>RETURN TO BATTLE</button></div>
          )}
          {g.downed && (
            <div className="em-combat-over"><h2>YOU ARE STRUCK DOWN</h2><p>You have {g.potions} health potion{g.potions === 1 ? '' : 's'}.</p>
              <button type="button" className="em-btn" onClick={() => { g.drink(); tick((n) => n + 1); }}>DRINK ONE</button>
              <button type="button" className="em-btn em-btn-ghost" onClick={() => { g.fall(); tick((n) => n + 1); }}>FALL</button></div>
          )}
          {g.outcome !== 'fighting' && (
            <div className="em-combat-over"><h2>{g.outcome === 'won' ? 'THE PLACE IS CLEARED' : 'YOU FELL'}</h2>{g.outcome === 'won' && held && <p className="em-combat-held">You have purged this place from afar, but you must discover this location in your own realm in order to claim your spoils ({held.toLowerCase()}). Mount your steed and embark upon a quest!</p>}<button type="button" className="em-btn" onClick={onExit}>{g.outcome === 'won' ? 'CONTINUE' : 'RETREAT'}</button></div>
          )}
        </>
      )}
    </div>,
    document.body,
  );
}

// ---- drawing ----

/** Where the picture sits on the screen: in the middle, and zoomed in a little when it would leave a lot of black (never so far that more than about half of it is cropped away). Sizes are in canvas pixels. */
/** A computer (a fine pointer and a wide window): the picture is sized to the screen and stays so for the whole fight (the whole of it shows, the sky at the top included, and the sides are the blurred backdrop); a phone fills the screen as before. */
const deskQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(pointer: fine) and (min-width: 700px)') : null;
export function viewFor(ratio: number, cw: number, ch: number): { pw: number; ph: number; x0: number; y0: number } {
  const contain = Math.min(cw / ratio, ch), cover = Math.max(cw / ratio, ch);
  if (deskQuery?.matches) { const pw = ratio * contain; return { pw, ph: contain, x0: (cw - pw) / 2, y0: (ch - contain) / 2 }; }
  const st = Math.max(contain, Math.min(cover, cw / (0.5 * ratio), ch / 0.5));
  const pw = ratio * st, ph = st;
  return { pw, ph, x0: (cw - pw) / 2, y0: (ch - ph) / 2 };
}

/** What fills the screen around a picture that does not reach the edges: the same picture, enlarged, blurred and darkened. */
let backCache: { img: HTMLImageElement; w: number; h: number; canvas: HTMLCanvasElement } | null = null;
function backdrop(ctx: CanvasRenderingContext2D, img: HTMLImageElement, cw: number, ch: number) {
  if (!backCache || backCache.img !== img || backCache.w !== cw || backCache.h !== ch) {
    const small = document.createElement('canvas'); small.width = 40; small.height = Math.max(8, Math.round((40 * ch) / cw));
    const sc = small.getContext('2d') as CanvasRenderingContext2D;
    const k = Math.max(small.width / img.naturalWidth, small.height / img.naturalHeight);
    sc.drawImage(img, (small.width - img.naturalWidth * k) / 2, (small.height - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    sc.fillStyle = 'rgba(8,10,14,0.55)'; sc.fillRect(0, 0, small.width, small.height);
    backCache = { img, w: cw, h: ch, canvas: small };
  }
  ctx.imageSmoothingEnabled = true; ctx.drawImage(backCache.canvas, 0, 0, cw, ch);
}

let lastFrame = 0; let frameDt = 0.016;
/** How far each enemy is into its attack pose (eased, so the pose is a move and not a flip). */
const poseMix = new WeakMap<Enemy, number>();

function draw(c: HTMLCanvasElement, img: HTMLImageElement, g: Game, art: CombatAssets, zoomAt: { u: number; v: number }) {
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const nowMs = performance.now(); frameDt = Math.min(0.05, Math.max(0.001, (nowMs - (lastFrame || nowMs - 16)) / 1000)); lastFrame = nowMs;
  const CW = c.width, CH = c.height;
  const vw = viewFor(img.naturalWidth / img.naturalHeight, CW, CH);
  const W = vw.pw, H = vw.ph; // the picture's own size on the screen
  backdrop(ctx, img, CW, CH);
  ctx.save();
  // the bow draws in: the view closes in on the aim
  const bow = g.slots.find((s) => s.weapon.cls === 'bow' && s.charging);
  const zoom = bow ? 1 + 0.4 * bow.charge : 1;
  if (zoom !== 1) { const zx = vw.x0 + zoomAt.u * W, zy = vw.y0 + zoomAt.v * H; ctx.translate(zx, zy); ctx.scale(zoom, zoom); ctx.translate(-zx, -zy); }
  const sh = g.shake > 0 ? g.shake * 5 : 0;
  ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  ctx.translate(vw.x0, vw.y0);
  ctx.drawImage(img, 0, 0, W, H);

  // enemies, the farthest first
  const list = [...g.enemies].sort((a, b) => a.v - b.v);
  for (const e of list) drawEnemy(ctx, e, g, art, W, H);
  // effects
  for (const f of g.effects) {
    if (!heard.has(f)) { heard.add(f); const k = f.kind; if (k === 'slash' || k === 'miss') sfx('swing'); else if (k === 'arrow') sfx('arrow'); else if (k === 'bolt') sfx('shock'); else if (k === 'spike') sfx('frost'); else if (k === 'fireball') sfx('fire'); else if (k === 'shout') sfx('shout'); }
    drawEffect(ctx, f, W, H, CH - vw.y0);
  }
  if (g.drainOn && performance.now() - lastHum > 650) { lastHum = performance.now(); sfx('drain'); }
  if (!art.enemies.dragonb) drawBreath(ctx, g, W, H); // (the new dragon draws its own breath)
  // the drain: a beam from each hand that is draining to what it drains (two life-drain hands, two beams)
  const auraOn = new Set<number>();
  for (const hand of g.slots) {
    const drain = g.drainOn && hand.weapon.cls === 'drain' && hand.holding ? hand.drainAt : null;
    if (!drain) continue;
    const h = g.heightOf(drain);
    const hx = (g.slots.length > 1 ? (hand.hand === 'left' ? 0.35 : 0.65) : hand.hand === 'left' ? 0.4 : 0.6) * W;
    if (!auraOn.has(drain.id)) { // a faint red aura round what it is draining, breathing a little
      auraOn.add(drain.id);
      const cx = drain.u * W, cy = (drain.v - h * 0.5) * H, r = Math.max(30, h * H * 0.75), pulse = 0.5 + 0.5 * Math.sin(performance.now() / 260);
      const gr = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r); gr.addColorStop(0, `rgba(200,30,40,${0.16 + 0.07 * pulse})`); gr.addColorStop(1, 'rgba(200,30,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // (the second hand's rope waves out of step with the first, so the two read as two)
    drawDrainBeam(ctx, hx, CH - vw.y0 - H * 0.12, drain.u * W, (drain.v - h * 0.5) * H, performance.now() / 1000 + (hand.hand === 'left' ? 0.37 : 0));
  }
  ctx.restore();

  // the strike flash and the shout's glow
  if (g.hitFlash > 0) { ctx.fillStyle = `rgba(180,20,20,${0.38 * g.hitFlash})`; ctx.fillRect(0, 0, CW, CH); }
  if (g.shoutT > 0) { ctx.fillStyle = `rgba(255,220,140,${0.25 * Math.min(1, g.shoutT)})`; ctx.fillRect(0, 0, CW, CH); }
  if (g.slowLeft > 0) { ctx.fillStyle = 'rgba(120,150,255,0.07)'; ctx.fillRect(0, 0, CW, CH); }

  // the bow's aim: a dot, and the charge rings of everything charging
  if (g.holding) {
    for (const s of g.slots) {
      if (!s.charging || !s.holding) continue;
      ctx.strokeStyle = isSpell(s.weapon.cls) ? SPELL_COLOR[s.weapon.cls] : '#f4e8c6'; ctx.lineWidth = 4; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(vw.x0 + s.aim.u * W, vw.y0 + s.aim.v * H, 28 + 6 * g.slots.indexOf(s), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.charge); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (bow) { ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(vw.x0 + bow.aim.u * W, vw.y0 + bow.aim.v * H, 3.5, 0, Math.PI * 2); ctx.fill(); }
  }
  // where the hands are aimed: one blue ring and dot (the thumb pad steers it; every hand strikes at it)
  { const sl = g.slots.find((q) => q.hand === 'right') ?? g.slots[0];
    if (sl) {
      const ax = vw.x0 + sl.aim.u * W, ay = vw.y0 + sl.aim.v * H, col = '150,205,255', held = g.slots.some((q) => q.holding);
      ctx.strokeStyle = 'rgba(' + col + ',0.9)'; ctx.fillStyle = 'rgba(' + col + ',0.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ax, ay, held ? 15 : 12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(ax, ay, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(ax - 20, ay); ctx.lineTo(ax - 8, ay); ctx.moveTo(ax + 8, ay); ctx.lineTo(ax + 20, ay); ctx.moveTo(ax, ay - 20); ctx.lineTo(ax, ay - 8); ctx.moveTo(ax, ay + 8); ctx.lineTo(ax, ay + 20); ctx.stroke();
    }
  }
  // (the hands stand in the PICTURE: on a wide screen the picture is a strip with blurred bars beside it, and they must not be put out over the bars)
  { const left = Math.max(0, vw.x0), right = Math.min(CW, vw.x0 + vw.pw); drawHands(ctx, g, art, CW, CH, left, Math.max(120, right - left)); }
}

/** The points of a foe's body, from the opaque pixels of its picture, as shares of its width (-0.5..0.5) and height (-1..0, up from the feet): where the fire, frost and lightning of an enchanted weapon grow. */
const MASKS = new WeakMap<HTMLImageElement, [number, number][]>();
const ELLIPSE: [number, number][] = Array.from({ length: 160 }, (_, i) => { const a = (i * 2.399963) % (Math.PI * 2), r = Math.sqrt((i + 0.5) / 160); return [Math.cos(a) * r * 0.32, -0.5 + Math.sin(a) * r * 0.42] as [number, number]; });
function maskPoints(img: HTMLImageElement | undefined): [number, number][] {
  if (!img || !img.naturalWidth) return ELLIPSE;
  const have = MASKS.get(img); if (have) return have;
  const S = 48, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true }); if (!c) return ELLIPSE;
  c.drawImage(img, 0, 0, S, S);
  const d = c.getImageData(0, 0, S, S).data, out: [number, number][] = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 140) out.push([(x + 0.5) / S - 0.5, -(1 - (y + 0.5) / S)]);
  const pts = out.length >= 12 ? out : ELLIPSE; MASKS.set(img, pts); return pts;
}

/** A picture painted all over in one colour (kept, so it is made once). */
const TINTS = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
function tintOf(img: HTMLImageElement, rgb: string): HTMLCanvasElement {
  let m = TINTS.get(img); if (!m) { m = new Map(); TINTS.set(img, m); }
  const have = m.get(rgb); if (have) return have;
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  const c = cv.getContext('2d'); if (c) { c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = 'rgb(' + rgb + ')'; c.fillRect(0, 0, cv.width, cv.height); }
  m.set(rgb, cv); return cv;
}
const ENCH_RGB: Record<string, string> = { fire: '255,120,30', frost: '140,205,255', shock: '255,245,170' };

/**
 * The fire, frost or shock of an Enchanted weapon on the WHOLE foe (origin: the middle of its feet, width iw, height ih). The foe is TINTED the colour of the attack for as long as the effect lasts (a lingering flash that follows its shape);
 * on top of that, the flames, crystals or bolts pass through the body ONCE, as a wave: from the head to the feet (for a dragon, from the head along the body to the tail), a few, small and sparse, and then they are gone.
 * `axis` is the way the wave runs, from the head toward the tail, in the shape's own units (default: down).
 */
function drawBodyEnchant(ctx: CanvasRenderingContext2D, en: { style: string; t: number; life: number }, img: HTMLImageElement | undefined, iw: number, ih: number, id: number, now: number, shape?: [number, number][], axis?: [number, number]) {
  const env = Math.min(1, en.t / 0.18) * Math.min(1, Math.max(0, (en.life - en.t) / 0.5));
  if (env <= 0.01) return;
  /** The lingering colour of the body: 36% as long as the effect itself (the flames, crystals and bolts that pass over the body keep their own time). */
  const end = en.life * 0.36, tint = Math.min(1, en.t / 0.18) * Math.min(1, Math.max(0, (end - en.t) / Math.min(0.5, end * 0.45)));
  const rnd = (i: number) => { const v = Math.sin(i * 127.1 + id * 311.7) * 43758.5453; return v - Math.floor(v); };
  const style = en.style, fl = 0.5 + 0.5 * Math.sin(now * 33 + id);
  ctx.save();
  // 1. the colour of the body (it lingers as long as the effect does)
  if (img) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = tint * (style === 'shock' ? (Math.floor(now * 24) % 2 ? 0.6 : 0.12) : style === 'fire' ? 0.2 + 0.25 * fl : 0.3);
    ctx.drawImage(tintOf(img, ENCH_RGB[style] ?? ENCH_RGB.fire), -iw / 2, -ih, iw, ih);
    ctx.globalAlpha = 1;
    if (style === 'frost') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = tint * 0.22; ctx.drawImage(tintOf(img, '200,232,255'), -iw / 2, -ih, iw, ih); ctx.globalAlpha = 1; }
  }
  // 2. the wave: it starts at the head when the blow lands, takes about a second to reach the end, and is over
  const WAVE = 1.0;
  if (en.t > WAVE + 0.45) { ctx.restore(); return; }
  const pts = shape ?? maskPoints(img);
  const ax = axis?.[0] ?? 0, ay = axis?.[1] ?? 1;
  const proj = pts.map((q) => q[0] * ax + q[1] * ay);
  let lo = Infinity, hi = -Infinity; for (const v of proj) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = Math.max(1e-6, hi - lo), front = (en.t / WAVE) * 1.35 - 0.2;
  /** How strongly the wave is on this point of the body now: a short leading edge and a trail behind it. */
  const wave = (i: number): number => { const p = (proj[i] - lo) / span, d = front - p; return d < -0.05 ? 0 : d < 0 ? 1 + d / 0.05 : Math.max(0, 1 - d / 0.3); };
  const pick = (n: number): number => Math.floor(rnd(n) * pts.length) % pts.length;
  ctx.globalCompositeOperation = 'lighter';
  if (style === 'fire') {
    for (let i = 0; i < 36; i++) {
      const pi = pick(i * 13.3), w = wave(pi); if (w <= 0.03) continue;
      const q = pts[pi], size = ih * (0.018 + 0.04 * Math.pow(rnd(i * 2.9), 1.6)), grow = Math.pow(Math.sin(Math.PI * Math.min(1, w)), 0.8) * Math.min(1, w * 1.6);
      const hgt = size * (1.4 + 1.4 * rnd(i + 31)) * grow; if (hgt < 2) continue;
      const lean = (rnd(i + 41) - 0.5) * 0.9, wob = Math.sin(now * (7 + 6 * rnd(i + 3)) + i * 1.9), x = q[0] * iw, y = q[1] * ih, wd = size * (0.34 + 0.2 * rnd(i + 51));
      const layer = (scale: number, c0: string, c1: string, c2: string) => {
        const hh = hgt * scale, ww = wd * scale, tipx = x + lean * hh + wob * ww * 0.45;
        const gr = ctx.createLinearGradient(x, y, tipx, y - hh); gr.addColorStop(0, c0); gr.addColorStop(0.45, c1); gr.addColorStop(1, c2);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - ww, y);
        ctx.bezierCurveTo(x - ww * 1.25, y - hh * 0.35, x + lean * hh * 0.4 - ww * 0.5, y - hh * 0.7, tipx, y - hh);
        ctx.bezierCurveTo(x + lean * hh * 0.5 + ww * 0.5, y - hh * 0.62, x + ww * 1.2, y - hh * 0.3, x + ww, y); ctx.closePath(); ctx.fill();
      };
      layer(1, 'rgba(255,70,10,0.5)', 'rgba(255,120,25,0.4)', 'rgba(120,20,0,0)');
      layer(0.7, 'rgba(255,170,50,0.65)', 'rgba(255,200,80,0.45)', 'rgba(255,120,20,0)');
      layer(0.38, 'rgba(255,245,200,0.75)', 'rgba(255,220,120,0.4)', 'rgba(255,170,40,0)');
    }
    for (let i = 0; i < 10; i++) {
      const pi = pick(i * 5.1 + 70), w = wave(pi); if (w <= 0.03) continue;
      const q = pts[pi], u = 1 - w, x = q[0] * iw + Math.sin(now * 3 + i * 2.2) * ih * 0.02, y = q[1] * ih - u * ih * 0.14;
      ctx.fillStyle = 'rgba(255,' + Math.round(130 + 100 * w) + ',40,' + (0.7 * w).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, 0.8 + 1.2 * rnd(i + 75), 0, Math.PI * 2); ctx.fill();
    }
  } else if (style === 'frost') {
    for (let i = 0; i < 22; i++) {
      const pi = pick(i * 4.3), w = wave(pi); if (w <= 0.03) continue;
      const q = pts[pi], cx = q[0] * iw, cy = q[1] * ih, big = Math.pow(rnd(i + 21), 2.2), shards = 2 + Math.floor(rnd(i + 31) * 3);
      for (let j = 0; j < shards; j++) {
        const an = -Math.PI / 2 + (rnd(i * 7 + j + 41) - 0.5) * 2.8, L = ih * (0.012 + 0.036 * big) * (0.5 + rnd(i * 5 + j + 51)) * Math.min(1, w * 1.8), Wd = L * (0.14 + 0.18 * rnd(i + j + 61));
        if (L < 1.2) continue;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(an); ctx.globalAlpha = Math.min(1, w * 1.4) * (0.75 + 0.25 * rnd(i + j));
        const gr = ctx.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(150,205,245,0.95)'); gr.addColorStop(0.55, 'rgba(215,240,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(L * 0.6, -Wd * 0.9); ctx.lineTo(0, 0); ctx.lineTo(L * 0.62, Wd * 1.05); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  } else {
    // shock: a couple of short bolts at the front of the wave, redrawn a few times a second, and a few sparks
    const step = Math.floor(now * 14), sub = (n: number) => { const v = Math.sin(n * 91.7 + id * 17.3) * 43758.5453; return v - Math.floor(v); };
    const live: number[] = []; for (let i = 0; i < 60; i++) { const pi = Math.floor(sub(step * 3.1 + i * 1.7) * pts.length) % pts.length; if (wave(pi) > 0.4) live.push(pi); }
    const bolt = (x0: number, y0: number, x1: number, y1: number, seed: number, wScale: number) => {
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, n = Math.max(4, Math.round(len / 5));
      const path: [number, number][] = [[x0, y0]];
      for (let m = 1; m < n; m++) { const t = m / n, off = (sub(seed + m * 1.7) - 0.5) * len * 0.22 * Math.sin(Math.PI * t) + (sub(seed + m * 3.1) - 0.5) * 2; path.push([x0 + dx * t + nx * off, y0 + dy * t + ny * off]); }
      path.push([x1, y1]);
      const trace = () => { ctx.beginPath(); path.forEach(([px, py], m) => { if (m === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.stroke(); };
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(90,150,255,0.2)'; ctx.lineWidth = 4 * wScale; trace();
      ctx.strokeStyle = 'rgba(170,205,255,0.55)'; ctx.lineWidth = 2 * wScale; trace();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 0.9 * wScale; trace();
    };
    let drawn = 0;
    for (let i = 0; i + 1 < live.length && drawn < 2; i += 2) { const p = pts[live[i]], q = pts[live[i + 1]]; if (Math.hypot((p[0] - q[0]) * iw, (p[1] - q[1]) * ih) > ih * 0.3) continue; bolt(p[0] * iw, p[1] * ih, q[0] * iw, q[1] * ih, step * 13 + i * 31, 0.7 + 0.5 * sub(step + i)); drawn++; }
    for (let i = 0; i < 6 && i < live.length; i++) { const q = pts[live[i]], an = sub(step + i * 4.1) * Math.PI * 2, d = ih * (0.015 + 0.04 * sub(step * 3 + i)); ctx.strokeStyle = 'rgba(235,245,255,0.8)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(q[0] * iw, q[1] * ih); ctx.lineTo(q[0] * iw + Math.cos(an) * d, q[1] * ih + Math.sin(an) * d); ctx.stroke(); }
  }
  ctx.restore();
}

const BONES: HTMLImageElement | null = typeof Image !== 'undefined' ? (() => { const im = new Image(); im.src = import.meta.env.BASE_URL + 'combat/enemies/dragonbones.webp'; return im; })() : null;
interface DeathBuf { oc: HTMLCanvasElement; mc: HTMLCanvasElement; gc: HTMLCanvasElement; noise: Float32Array; cols: number; rows: number }
const DEATH = new Map<number, DeathBuf>();
/**
 * The dragon's death, in the very pose it dies in (the dead picture): flames take it; its skin chars and burns away from the head back like a burning page, the burnt edge glowing, the ash lifting off in the wind;
 * under it the bare bones of the same dragon (the same pose, painted from this picture) are left, and they fade at the end. Origin: the middle of its feet, width iw, height ih.
 */
function drawDragonDeath(ctx: CanvasRenderingContext2D, skin: HTMLImageElement, bones: HTMLImageElement | null, iw: number, ih: number, t: number, id: number, now: number) {
  const w = Math.max(8, Math.round(iw)), h = Math.max(8, Math.round(ih));
  let b = DEATH.get(id);
  if (!b || b.oc.width !== w || b.oc.height !== h) {
    const cols = Math.max(24, Math.round(w / 5)), rows = Math.max(8, Math.round(h / 5));
    const rnd = (i: number, j: number, o: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + o * 74.7 + id * 19.3) * 43758.5453; return v - Math.floor(v); };
    const noise = new Float32Array(cols * rows);
    const oct = (x: number, y: number, gx: number, gy: number, o: number) => { const fx = x * gx, fy = y * gy, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); const a = rnd(i, j, o), c = rnd(i + 1, j, o), d = rnd(i, j + 1, o), e2 = rnd(i + 1, j + 1, o); return a + (c - a) * su + (d - a) * sv + (a - c - d + e2) * su * sv; };
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const x = q / cols, y = r / rows; noise[r * cols + q] = Math.min(1, Math.max(0, 0.5 * oct(x, y, 5, 2, 1) + 0.3 * oct(x, y, 11, 4, 2) + 0.2 * oct(x, y, 23, 8, 3))) ; }
    const mk = (cw: number, ch: number) => { const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; return cv; };
    b = { oc: mk(w, h), mc: mk(cols, rows), gc: mk(cols, rows), noise, cols, rows };
    DEATH.set(id, b);
  }
  const burn = Math.max(0, Math.min(1, (t - 0.35) / 1.6));
  const smooth = (a: number, c: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (c - a))); return k * k * (3 - 2 * k); };
  const end = 1 - smooth(2.9, 3.9, t);   // the bones fade at the end
  if (end <= 0.003) return;
  // the bones under the skin: they show as the skin goes
  if (bones && bones.complete && bones.naturalWidth) {
    ctx.save(); ctx.globalAlpha = end * Math.min(1, burn * 1.8); ctx.drawImage(bones, -iw / 2, -ih, iw, ih); ctx.restore();
  }
  // the skin, charred and eaten away by a burning edge that sweeps from the head back (the noise decides which patches go first)
  if (burn < 1) {
    const { oc, mc, gc, noise, cols, rows } = b;
    const o = oc.getContext('2d'), m = mc.getContext('2d'), gl = gc.getContext('2d');
    if (o && m && gl) {
      const thr = burn * 1.12 - 0.08, band = 0.075;
      const md = m.createImageData(cols, rows), gd = gl.createImageData(cols, rows);
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const i = r * cols + q, x = q / cols, n = noise[i] * 0.78 + (1 - x) * 0.0 + x * 0.22;   // (the head is on the left: it goes first)
        const v = n - thr;
        md.data[i * 4 + 3] = v <= 0 ? 0 : v >= band ? 255 : Math.round((v / band) * 255);
        const edge = v > -0.03 && v < band * 1.6 ? 1 - Math.abs(v - band * 0.4) / (band * 1.3) : 0;
        gd.data[i * 4] = 255; gd.data[i * 4 + 1] = 140 + Math.round(90 * Math.max(0, edge)); gd.data[i * 4 + 2] = 30; gd.data[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, edge)));
      }
      m.putImageData(md, 0, 0); gl.putImageData(gd, 0, 0);
      o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, w, h); o.imageSmoothingEnabled = true; o.drawImage(skin, 0, 0, w, h);
      o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(20,10,6,' + (0.15 + 0.5 * burn).toFixed(3) + ')'; o.fillRect(0, 0, w, h);   // (it chars)
      o.globalCompositeOperation = 'destination-in'; o.drawImage(mc, 0, 0, w, h);
      o.globalCompositeOperation = 'source-atop'; o.globalAlpha = 0.95; o.drawImage(gc, 0, 0, w, h); o.globalAlpha = 1;   // (the burning edge)
      o.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.globalAlpha = end; ctx.drawImage(oc, -iw / 2, -ih, iw, ih);
      ctx.restore();
    }
  }
  // flames over it while it burns, and the ash lifting off in the wind
  if (t < 2.1) drawBodyEnchant(ctx, { style: 'fire', t, life: 2.4 }, skin, iw, ih, id, now);
  const pts = maskPoints(skin);
  ctx.save();
  for (let i = 0; i < 110; i++) {
    const r1 = (k: number) => { const v = Math.sin(i * 91.7 + k * 17.3 + id * 7.1) * 43758.5453; return v - Math.floor(v); };
    const born = 0.35 + r1(1) * 1.7, age = t - born;
    if (age < 0 || age > 1.9) continue;
    const q = pts[Math.floor(r1(2) * pts.length) % pts.length];
    const wind = ih * (0.5 + 0.9 * r1(3)), x = q[0] * iw + Math.pow(age, 1.3) * wind * 0.9 + Math.sin(age * 5 + i) * ih * 0.05, y = q[1] * ih - age * ih * (0.35 + 0.6 * r1(4)) - Math.pow(age, 2) * ih * 0.1;
    const a = Math.max(0, 1 - age / 1.9) * end * (0.55 + 0.45 * r1(5)), size = 1.2 + 3.2 * r1(6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(age * (2 + 3 * r1(7)) + r1(8) * 6);
    ctx.fillStyle = age < 0.35 ? 'rgba(255,' + Math.round(150 - age * 200) + ',40,' + a.toFixed(3) + ')' : 'rgba(' + Math.round(70 + 40 * r1(9)) + ',' + Math.round(62 + 30 * r1(9)) + ',' + Math.round(58 + 26 * r1(9)) + ',' + a.toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(-size, -size * 0.4); ctx.lineTo(size * 0.6, -size * 0.9); ctx.lineTo(size, size * 0.3); ctx.lineTo(-size * 0.3, size * 0.8); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

/** The dragon with its enchantment on it: the dragon is drawn on a spare canvas, and the fire, frost or lightning grows from the points of the body AS IT IS DRAWN THIS FRAME (wings out or in, turned, swooping), so it stays on the body whatever the dragon does. */
let DOFF: HTMLCanvasElement | null = null, DSMALL: HTMLCanvasElement | null = null;
function drawDragonEnchanted(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, art: CombatAssets, W: number, H: number): boolean {
  const en = e.ench; const now = performance.now() / 1000;
  if (!en) return drawDragon(ctx, e, g, art, W, H, now);
  const cv = ctx.canvas, m = ctx.getTransform();
  if (!DOFF) DOFF = document.createElement('canvas'); if (!DSMALL) DSMALL = document.createElement('canvas');
  if (DOFF.width !== cv.width || DOFF.height !== cv.height) { DOFF.width = cv.width; DOFF.height = cv.height; }
  const o = DOFF.getContext('2d'); const sc = DSMALL.getContext('2d', { willReadFrequently: true });
  if (!o || !sc) return drawDragon(ctx, e, g, art, W, H, now);
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, DOFF.width, DOFF.height); o.setTransform(m);
  if (!drawDragon(o, e, g, art, W, H, now)) return false;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(DOFF, 0, 0); ctx.restore();
  // the body's silhouette, small: its points, where it is, and a soft glow in the shape of it
  // (the spare canvas is the whole canvas: in the picture's own units it starts at ux0, uy0 and is UW wide and UH tall, which is the picture's size only when the picture fills the canvas)
  const ux0 = -m.e / m.a, uy0 = -m.f / m.d, UW = cv.width / m.a, UH = cv.height / m.d;
  const sw = 200, sh = Math.max(40, Math.round(200 * (cv.height / cv.width)));
  if (DSMALL.width !== sw || DSMALL.height !== sh) { DSMALL.width = sw; DSMALL.height = sh; }
  sc.globalCompositeOperation = 'source-over'; sc.clearRect(0, 0, sw, sh); sc.drawImage(DOFF, 0, 0, sw, sh);
  const d = sc.getImageData(0, 0, sw, sh).data, raw: [number, number][] = [];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (d[(y * sw + x) * 4 + 3] > 120) { const X = ux0 + ((x + 0.5) / sw) * UW, Y = uy0 + ((y + 0.5) / sh) * UH; raw.push([X, Y]); if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
  if (raw.length < 8) return true;
  const bw = Math.max(20, x1 - x0), bh = Math.max(20, y1 - y0), cx = (x0 + x1) / 2;
  const shape = raw.map(([X, Y]) => [(X - cx) / bw, (Y - y1) / bh] as [number, number]);
  sc.globalCompositeOperation = 'source-in'; sc.fillStyle = 'rgb(' + (ENCH_RGB[en.style] ?? ENCH_RGB.fire) + ')'; sc.fillRect(0, 0, sw, sh);
  const end = en.life * 0.36, env = Math.min(1, en.t / 0.18) * Math.min(1, Math.max(0, (end - en.t) / Math.min(0.5, end * 0.45)));   // (the colour of the body lasts 36% as long as the effect)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = env * (en.style === 'shock' ? (Math.floor(now * 24) % 2 ? 0.55 : 0.12) : en.style === 'fire' ? 0.2 + 0.2 * (0.5 + 0.5 * Math.sin(now * 33 + e.id)) : 0.28); ctx.imageSmoothingEnabled = true; ctx.drawImage(DSMALL, ux0, uy0, UW, UH); ctx.restore();   // (the tint of the body itself, in its own shape)
  { // the wave runs from the head along the body to the tail: sideways, toward the way it is NOT heading, while it circles; down the screen while it faces you
    const sk = e.sky, side = sk && (sk.mode === 'circle' || sk.mode === 'retreat') ? Math.sign(Math.cos(sk.ph ?? 0) * (Math.sign(sk.vel ?? sk.dir ?? 1) || 1)) || 1 : 0;
    ctx.save(); ctx.translate(cx, y1); drawBodyEnchant(ctx, en, undefined, bw, bh, e.id, now, shape, side ? [-side, 0] : [0, 1]); ctx.restore(); }
  return true;
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, g: Game, art: CombatAssets, W: number, H: number) {
  const sprites = art.enemies[e.type.art ?? e.type.id];
  const h = g.heightOf(e) * H;
  const bar = (x: number, y: number, w: number) => {
    if ((e.boss || e.type.size >= 1.5) && e.state !== 'dying') { const bw = Math.max(40, w * 0.8); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - bw / 2, y - h - 10, bw, 5); ctx.fillStyle = e.boss ? '#d8a23a' : '#b53a3a'; ctx.fillRect(x - bw / 2, y - h - 10, bw * Math.max(0, e.hp / e.maxHp), 5); }
  };
  // the dragon over a city has its own way of moving (flapping, gliding, turning, biting, breathing)
  if (e.sky && e.state === 'walking' && (e.ench ? drawDragonEnchanted(ctx, e, g, art, W, H) : drawDragon(ctx, e, g, art, W, H, performance.now() / 1000))) {
    bar(e.u * W, (e.v - e.lift) * H, h * 1.1); return;
  }
  const bite = e.sky ? e.sky.bite : 0;
  const biteK = bite > 0 ? Math.sin(Math.min(1, bite) * Math.PI * 0.5) : 0;
  // which pictures, and how much of each: the two walking pictures blend with the stride, and the attack picture is eased in and out
  const dying = e.state === 'dying';
  const target = e.state === 'striking' || e.sky?.attacking || (g.breath && e.sky) ? 1 : e.state === 'aiming' ? 0.5 + 0.5 * Math.sin(e.t * Math.PI * 2) : 0;
  const prev = poseMix.get(e) ?? 0; const attackMix = prev + (target - prev) * Math.min(1, frameDt * 11); poseMix.set(e, attackMix);
  const stride = 0.5 - 0.5 * Math.cos(e.gait * Math.PI * 2);
  const base = sprites?.frames[0];
  const dragonDying = dying && e.type.id === 'dragon';
  const first = sprites?.frames[dying ? 3 : 0], second = sprites?.frames[1], strike = sprites?.frames[2];
  const scaleOf = (img: HTMLImageElement | undefined) => (img && base ? h / base.naturalHeight : 1) * (1 + 1.5 * biteK);
  // THE FILMED MOVEMENTS: the walk toward the player, and the attack (its blow lands at the end of the 0.7 s wind-up, and the follow-through plays as it steps back)
  const atk = sprites?.attack, hit = atk?.hit ?? 0, last = (atk?.frames.length ?? 1) - 1;
  const castAge = e.castT === undefined ? 9 : g.t - e.castT;
  let anim: Anim | undefined, at = 0;
  if (!dying && !e.sky) {
    if (atk && e.state === 'striking') { anim = atk; at = Math.round(Math.min(1, e.t / 0.7) * hit); }
    else if (atk && e.state === 'retreat' && e.t < 0.45) { anim = atk; at = hit + Math.round((e.t / 0.45) * (last - hit)); }
    else if (atk && e.state === 'ready' && castAge < 0.8) { anim = atk; at = castAge < 0.3 ? Math.round((castAge / 0.3) * hit) : hit + Math.round(Math.min(1, (castAge - 0.3) / 0.5) * (last - hit)); }
    else if (sprites?.walk && e.state !== 'aiming') {
      anim = sprites.walk; const n = anim.frames.length;
      // (standing, it holds the first picture; walking, one loop of the film is two steps of its gait)
      at = e.state === 'ready' ? 0 : Math.floor(((e.gait / 2 + e.phase) % 1) * n) % n;
    }
  }
  const film = anim?.frames[at];
  const sc0 = scaleOf(first);
  const w = first ? first.naturalWidth * sc0 : h * 0.45;
  // its gait: while it walks or runs it BOUNCES with each step, rocks from foot to foot, and its two sides take turns lifting a foot (the lower part of the picture is drawn in halves, each lifted in its turn); running is deeper and quicker
  const moving = !film && !dying && !e.sky && !e.type.flying && (e.state === 'walking' || e.state === 'advance' || e.state === 'retreat');
  const run = Math.max(0, Math.min(1, e.run ?? 0));
  const lp = e.gait * Math.PI;
  const walkBob = moving ? Math.abs(Math.sin(lp)) * h * (0.012 + 0.03 * run) : 0;
  const sway = moving ? Math.sin(lp) : 0;
  const x = (e.u + (0.5 - e.u) * biteK * 0.8) * W, y = (e.v - e.lift) * H + biteK * H * 0.2 - walkBob;
  // its shadow stays on the ground
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, e.v * H, w * 0.4, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  if (dying && !dragonDying) ctx.globalAlpha = Math.max(0, 1 - Math.max(0, e.t - 0.7) / 0.9);
  else if (e.state === 'leaving') ctx.globalAlpha = Math.max(0, 1 - e.t / 1.1);
  if (e.hurt > 0 && Math.floor(e.hurt * 40) % 2 === 0) ctx.globalAlpha *= 0.65;
  const lean = moving ? sway * (0.02 + 0.035 * run) : 0;
  ctx.translate(x + sway * w * (0.015 + 0.025 * run) + (bite > 0.9 ? (Math.random() - 0.5) * 10 : 0), y); ctx.rotate(lean + (biteK > 0 ? Math.sin(biteK * 14) * 0.03 : 0));
  // it squashes a little as each foot lands and breathes while it stands
  if (moving) ctx.scale(1, 1 + Math.cos(lp * 2) * 0.012 * (1 + 2 * run));
  else if (e.state === 'ready' && !e.sky) ctx.scale(1, 1 + 0.012 * Math.sin(e.t * 2.4 + e.phase));
  { const cutK = strike && !film ? Math.max(0, 1 - Math.abs(attackMix - 0.5) / 0.3) : 0; if (cutK > 0.01) ctx.scale(1 - 0.16 * cutK, 1 - 0.05 * cutK); }
  const put = (img: HTMLImageElement, a: number) => {
    if (a <= 0.004) return;
    const sc = scaleOf(img), iw = img.naturalWidth * sc, ih = img.naturalHeight * sc;
    ctx.save(); ctx.globalAlpha *= a;
    if (moving && e.type.id === 'skeleton') {
      // the skeleton's sword hangs down across its legs, so the legs are NOT split and stepped (the tip of the sword would come away from the rest of it): the whole figure bobs with its walking pictures
      ctx.drawImage(img, -iw / 2, -ih - Math.abs(Math.sin(lp)) * ih * (0.012 + 0.03 * run), iw, ih);
    } else if (moving && e.type.id !== 'brasssphere') {
      // the body above, then the legs in two halves that take turns stepping (the overlap hides the join)
      const lift = ih * (0.022 + 0.05 * run), split = ih * 0.36, ov = Math.max(2, ih * 0.02);
      ctx.save(); ctx.beginPath(); ctx.rect(-iw / 2 - 4, -ih * 1.2, iw + 8, ih * 1.2 - split + ov); ctx.clip(); ctx.drawImage(img, -iw / 2, -ih, iw, ih); ctx.restore();
      for (const [side, up] of [[-1, Math.max(0, Math.sin(lp))], [1, Math.max(0, -Math.sin(lp))]] as const) {
        ctx.save(); ctx.translate(side * up * iw * 0.01, -up * lift);
        ctx.beginPath(); ctx.rect(side < 0 ? -iw / 2 - 4 : 0, -split - ov, iw / 2 + 4, split + ov + 6); ctx.clip();
        ctx.drawImage(img, -iw / 2, -ih, iw, ih); ctx.restore();
      }
    } else ctx.drawImage(img, -iw / 2, -ih, iw, ih);
    ctx.restore();
  };
  // (the picture now showing, for the tint and the glow of an enchanted weapon, and where it stands)
  const shown = film ?? (strike && attackMix > 0.5 ? strike : first), sc2 = scaleOf(shown);
  const dx = film && anim ? -anim.ax * sc2 : shown ? -shown.naturalWidth * sc2 / 2 : 0, dy = film && anim ? -anim.ay * sc2 : shown ? -shown.naturalHeight * sc2 : 0;
  if (film) ctx.drawImage(film, dx, dy, film.naturalWidth * sc2, film.naturalHeight * sc2);
  else if (first) {
    if (dragonDying) drawDragonDeath(ctx, first, BONES, first.naturalWidth * sc0, first.naturalHeight * sc0, e.t, e.id, performance.now() / 1000);
    else if (dying) put(first, 1);
    else {
      // one pose at a time: the strike picture takes over from the walking ones by a quick cut through a narrowing (the foe tucks in for a moment, as the dragon does), never the two painted poses laid over each other
      if (strike && attackMix > 0.5) put(strike, 1);
      else { put(first, 1); if (second) put(second, stride); }
    }
  } else { ctx.fillStyle = e.boss ? '#5a2a2a' : '#2a2f36'; ctx.fillRect(-w / 2, -h, w, h); }
  if (e.ench && !dying && shown) { ctx.save(); ctx.translate(dx + shown.naturalWidth * sc2 / 2, dy + shown.naturalHeight * sc2); drawBodyEnchant(ctx, e.ench, shown, shown.naturalWidth * sc2, shown.naturalHeight * sc2, e.id, performance.now() / 1000); ctx.restore(); }
  // a chilled foe is tinted frost-blue ON ITS BODY ONLY: its own silhouette painted over it (a rectangle with 'source-atop' on this canvas tinted the whole picture behind it, a translucent box)
  if (e.chill > 0 && !dying && shown) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.35; ctx.drawImage(tintOf(shown, '140,200,255'), dx, dy, shown.naturalWidth * sc2, shown.naturalHeight * sc2); ctx.globalAlpha = 1; }
  ctx.restore();
  bar(x, y, w);
}

/** The dragon's breath: a roaring cone of fire or ice from its mouth that swells until it fills the screen. */
function drawBreath(ctx: CanvasRenderingContext2D, g: Game, W: number, H: number) {
  const b = g.breath; if (!b) return;
  const k = Math.min(1, b.t / 1.4);
  const dr = g.enemies.find((e) => e.sky);
  const mx = (dr ? dr.u : 0.5) * W, my = (dr ? dr.v - g.heightOf(dr) * 0.55 : 0.4) * H;
  const fire = b.kind === 'fire';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const puffs = 70;
  for (let i = 0; i < puffs; i++) {
    const h1 = Math.sin(i * 91.7) * 0.5 + 0.5, h2 = Math.sin(i * 37.3 + 2) * 0.5 + 0.5, h3 = Math.sin(i * 12.9 + 5) * 0.5 + 0.5;
    const t = Math.min(1, Math.max(0, k * 1.15 - h1 * 0.35));
    const x = mx + (W * (0.5 + (h2 - 0.5) * 1.1) - mx) * t, y = my + (H * (0.95 + (h3 - 0.5) * 0.3) - my) * t;
    const r = (6 + 150 * t * t) * (0.6 + h3 * 0.8);
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (fire) { gr.addColorStop(0, `rgba(255,240,170,${0.55 * (1 - t * 0.3)})`); gr.addColorStop(0.5, `rgba(255,120,20,${0.4 * (1 - t * 0.3)})`); gr.addColorStop(1, 'rgba(160,20,0,0)'); }
    else { gr.addColorStop(0, `rgba(255,255,255,${0.55 * (1 - t * 0.3)})`); gr.addColorStop(0.5, `rgba(120,200,255,${0.4 * (1 - t * 0.3)})`); gr.addColorStop(1, 'rgba(20,80,200,0)'); }
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // at the end it washes over the whole screen
  const wash = Math.max(0, (k - 0.6) / 0.4);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = fire ? `rgba(255,110,20,${0.5 * wash})` : `rgba(150,215,255,${0.5 * wash})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawEffect(ctx: CanvasRenderingContext2D, f: Effect, W: number, H: number, bottomY: number) {
  const k = Math.min(1, f.t / f.life);
  // what starts at, or runs down to, the foot of the picture starts at, or reaches, the bottom of the screen (where the hands are)
  const yOf = (v: number) => (v >= 1 ? bottomY + (v - 1) * H : v * H);
  const x0 = f.u0 * W, y0 = yOf(f.v0), x1 = f.u * W, y1 = yOf(f.v);
  ctx.save();
  if (f.kind === 'slash') {
    ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 7 * f.size * (1 - k); ctx.lineCap = 'round'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 10;
    if (f.pose === 'sweep') {
      // a wide level sweep across the screen
      ctx.lineWidth = 9 * (1 - k * 0.6); const span = W * 0.34 * f.size * 0.55;
      ctx.beginPath(); ctx.ellipse(x1, y1, span, span * 0.28, 0, Math.PI * (1.05 + 0.1 * k), Math.PI * (1.05 + 0.1 * k + 1.1 * Math.min(1, k * 1.6))); ctx.stroke();
    } else if (f.pose === 'overhead') {
      // a heavy chop falling from above onto the foe
      const ky = Math.min(1, k * 1.8), top = y1 - H * 0.42; ctx.lineWidth = 14 * (1 - k * 0.7);
      ctx.beginPath(); ctx.moveTo(x1 + 6, top); ctx.lineTo(x1, top + (y1 - top) * ky); ctx.stroke();
      ctx.globalAlpha = 0.5 * (1 - k); ctx.lineWidth = 30 * (1 - k); ctx.beginPath(); ctx.moveTo(x1 + 6, top); ctx.lineTo(x1, top + (y1 - top) * ky); ctx.stroke();
    } else if (f.pose === 'dual') {
      // both weapons crossing at once
      // two cuts of a blade, one after the other: each a little curved, thin where it begins and ends, ragged, quick to land and then fading
      const a = 78 * f.size, fade = 1 - Math.max(0, (k - 0.45) / 0.55);
      const cuts: [number, number, number, number, number, number, number][] = [[-1.05, -0.92, 0.95, 1.08, 0.22, -0.2, 0], [1.1, -1.0, -0.9, 0.98, -0.2, -0.16, 0.1]];   // from, to, how it bows, when
      ctx.fillStyle = '#fff'; ctx.globalAlpha = fade;
      for (const [ax, ay, bx, by, cx, cy, at] of cuts) {
        const grown = Math.min(1, Math.max(0, (k - at) / 0.22));
        if (grown <= 0) continue;
        const N = 22, left: [number, number][] = [], right: [number, number][] = [];
        for (let i = 0; i <= N; i++) {
          const q = (i / N) * grown, m = 1 - q;
          const px = x1 + a * (m * m * ax + 2 * m * q * cx + q * q * bx), py = y1 + a * (m * m * ay + 2 * m * q * cy + q * q * by);
          const tx = 2 * m * (cx - ax) + 2 * q * (bx - cx), ty = 2 * m * (cy - ay) + 2 * q * (by - cy), len = Math.hypot(tx, ty) || 1;
          const half = 7.5 * f.size * Math.pow(Math.sin(Math.PI * (i / N)), 0.85) * (1 - k * 0.45) * (1 + 0.22 * Math.sin(i * 2.7 + at * 40));
          left.push([px - (ty / len) * half, py + (tx / len) * half]); right.push([px + (ty / len) * half * 0.55, py - (tx / len) * half * 0.55]);
        }
        ctx.beginPath(); left.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); right.reverse().forEach(([px, py]) => ctx.lineTo(px, py)); ctx.closePath(); ctx.fill();
      }
    } else { ctx.beginPath(); ctx.arc(x1, y1, 60 * f.size, -2.4 + k * 1.2, -0.8 + k * 1.6); ctx.stroke(); }
  } else if (f.kind === 'enchant') {
    // a little fire, frost or shock on the one foe struck: nothing across the screen
    const u = 20 * f.size, now = performance.now() / 1000;
    ctx.globalCompositeOperation = 'lighter';
    if (f.style === 'fire') {
      const gl = ctx.createRadialGradient(x1, y1, 1, x1, y1, u * 1.6); gl.addColorStop(0, `rgba(255,170,60,${0.5 * (1 - k)})`); gl.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x1, y1, u * 1.6, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const bx = x1 + (i - 2) * u * 0.55, rise = (0.35 + 0.65 * k) * u * (1.1 + 0.4 * Math.sin(now * 14 + i * 2.1)), hh = u * (0.9 + 0.5 * Math.sin(now * 11 + i)) * (1 - k * 0.7);
        const fl = ctx.createLinearGradient(bx, y1 - rise - hh, bx, y1 - rise + u * 0.5); fl.addColorStop(0, 'rgba(255,230,120,0)'); fl.addColorStop(0.5, `rgba(255,150,40,${0.85 * (1 - k)})`); fl.addColorStop(1, `rgba(220,50,10,${0.6 * (1 - k)})`);
        ctx.fillStyle = fl; ctx.beginPath(); ctx.moveTo(bx - u * 0.22, y1 - rise + u * 0.4); ctx.quadraticCurveTo(bx - u * 0.2, y1 - rise - hh * 0.5, bx, y1 - rise - hh); ctx.quadraticCurveTo(bx + u * 0.2, y1 - rise - hh * 0.5, bx + u * 0.22, y1 - rise + u * 0.4); ctx.fill();
      }
    } else if (f.style === 'frost') {
      const gl = ctx.createRadialGradient(x1, y1, 1, x1, y1, u * 1.7); gl.addColorStop(0, `rgba(170,225,255,${0.45 * (1 - k)})`); gl.addColorStop(1, 'rgba(60,140,255,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x1, y1, u * 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.9, d = u * (0.5 + 0.9 * k); ctx.globalAlpha = 1 - k * 0.8; drawIceShard(ctx, x1 + Math.cos(a) * d, y1 + Math.sin(a) * d * 0.8, a, 0.42, now); }
    } else {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.floor(now * 18) * 0.7, r1 = u * (0.5 + 0.8 * ((i * 7 + Math.floor(now * 20)) % 3) / 3), r2 = r1 + u * 0.9;
        drawLightning(ctx, x1 + Math.cos(a) * r1, y1 + Math.sin(a) * r1, x1 + Math.cos(a + 0.4) * r2, y1 + Math.sin(a + 0.4) * r2, 1 - k, 0.45, now + i);
      }
      ctx.fillStyle = `rgba(255,250,170,${0.9 * (1 - k)})`; for (let i = 0; i < 6; i++) { const a = i * 2.3 + now * 30, d = u * (0.4 + k * 1.2); ctx.fillRect(x1 + Math.cos(a) * d, y1 + Math.sin(a) * d * 0.8, 2.5, 2.5); }
    }
  } else if (f.kind === 'miss') {
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - k)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x1, y1, 50, -2.4 + k, -0.8 + k * 1.4); ctx.stroke();
  } else if (f.kind === 'arrow') {
    // it arcs a little: the middle of its flight is higher than a straight line
    // a white, worn streak (broken and ragged like the arrow's line in Skyrim), with only a slight arc
    const hgt = (f.arc ?? 0.05) * H * 0.6;
    const at = (q: number): [number, number] => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * hgt];
    const tail = Math.max(0, k - 0.3);
    ctx.lineCap = 'butt'; ctx.shadowColor = 'rgba(255,255,255,0.6)'; ctx.shadowBlur = 5;
    for (let strand = 0; strand < 3; strand++) {
      const off = (strand - 1) * 1.8 * Math.min(1, f.size + 0.3);
      ctx.strokeStyle = `rgba(255,255,255,${strand === 1 ? 0.95 : 0.45})`; ctx.lineWidth = strand === 1 ? 2.4 : 1.1;
      ctx.beginPath(); const steps = 22;
      for (let i = 0; i <= steps; i++) {
        const q = tail + (k - tail) * (i / steps); const [px, py] = at(q);
        const gap = Math.sin(i * 12.9898 + strand * 78.233) * 43758.5453, rough = gap - Math.floor(gap);   // (a fixed raggedness, so it does not flicker)
        const jx = (rough - 0.5) * 1.6, jy = (rough - 0.5) * 1.6 + off;
        if (rough > 0.82 || (i % 5 === 4 && strand !== 1)) ctx.moveTo(px + jx, py + jy); else if (i === 0) ctx.moveTo(px + jx, py + jy); else ctx.lineTo(px + jx, py + jy);
      }
      ctx.stroke();
    }
    const [hx, hy] = at(k); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 1.6 + 1.2 * Math.min(1, f.size), 0, 7); ctx.fill();
  } else if (f.kind === 'bolt') {
    drawLightning(ctx, x0, y0, x1, y1, 1 - k * 0.8, f.size, performance.now() / 1000);
  } else if (f.kind === 'spike') {
    const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
    drawIceShard(ctx, x, y, Math.atan2(y1 - y0, x1 - x0), f.size, performance.now() / 1000);
  } else if (f.kind === 'fireball') {
    const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 0.05 * H;
    drawFireball(ctx, x, y, x0, y0, f.size, performance.now() / 1000);
  } else if (f.kind === 'burst') {
    ctx.strokeStyle = `rgba(255,230,160,${1 - k})`; ctx.lineWidth = 5 * (1 - k) + 1; ctx.beginPath(); ctx.arc(x1, y1, 14 + 70 * f.size * k, 0, Math.PI * 2); ctx.stroke();
  } else if (f.kind === 'shout') {
    for (let i = 0; i < 4; i++) { const kk = Math.max(0, k - i * 0.1); ctx.strokeStyle = `rgba(255,214,120,${0.7 * (1 - kk)})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(W / 2, H, kk * W * 0.9, Math.PI, 0); ctx.stroke(); }
  } else if (f.kind === 'incoming') {
    // a shot coming at you: small and far, then rushing up large into the screen
    const e = k * k;
    const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
    if (f.style === 'arrow') {
      const x2 = x0 + (x1 - x0) * Math.max(0, e - 0.12), y2 = y0 + (y1 - y0) * Math.max(0, e - 0.12);
      ctx.strokeStyle = '#e9dcb8'; ctx.lineWidth = 2 + 5 * e; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
    } else {
      const r = 5 + 80 * e;
      const c = f.style === 'fire' ? ['#fff6c8', '#ff9a3c', 'rgba(200,40,0,0)'] : f.style === 'ice' ? ['#ffffff', '#8fd0ff', 'rgba(40,100,200,0)'] : f.style === 'dark' ? ['#ffd0e8', '#c0386e', 'rgba(60,0,40,0)'] : f.style === 'shock' ? ['#ffffff', '#9ad8ff', 'rgba(40,110,255,0)'] : ['#ffffff', '#bfa8ff', 'rgba(80,40,200,0)'];
      const gr = ctx.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, c[0]); gr.addColorStop(0.4, c[1]); gr.addColorStop(1, c[2]);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (f.kind === 'number') {
    ctx.font = `bold ${Math.round(22 * f.size)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = f.crit ? `rgba(255,214,120,${1 - k})` : `rgba(255,255,255,${1 - k})`; ctx.strokeStyle = `rgba(0,0,0,${1 - k})`; ctx.lineWidth = 3;
    ctx.strokeText(String(f.value), x1, y1 - k * 40); ctx.fillText(String(f.value), x1, y1 - k * 40);
  }
  ctx.restore();
}

/** Where the wrist is (shares of the picture) and which way the forearm runs (degrees below straight right), for the one-handed pictures: the forearm is bent about the wrist so it runs more steeply down toward the bottom of the screen
 * (the sword and the hand stay as they are), instead of off to the side and cut at the edge of the picture. */
const ARMS: Record<string, { x: number; y: number; a: number }> = {
  steel1h: { x: 0.34, y: 0.655, a: 40 }, iron1h: { x: 0.375, y: 0.64, a: 37 }, gilded1h: { x: 0.47, y: 0.53, a: 50 },
  night1h: { x: 0.37, y: 0.67, a: 45 },
};
const ARM_SIZE = 1.35;             // how much larger a one-handed picture is drawn, so its arm and hand are as big as the magic arm and hand
const ARM_TO = 40;                 // the forearm's direction, degrees below straight right: out toward the edge of the screen, so the wrist reads straight
const WRIST_OUT = -0.12;           // the hand and its weapon are turned about the wrist (radians; less than 0 is inward), so the weapon is held up and not out to the side, while the arm stays where it was
const ROOM = 0.3;                  // spare width at each side of the bent picture, as a share of it, for the turned weapon
const bentCache = new Map<string, { cv: HTMLCanvasElement; hk: number; wk: number } | null>();
function bentArm(img: HTMLImageElement, art: string, cls: string): { cv: HTMLCanvasElement; hk: number; wk: number } | null {
  if (cls !== 'onehand') return null;
  const p = ARMS[art];
  if (!p) return null;
  if (bentCache.has(art)) return bentCache.get(art) ?? null;
  const w0 = img.naturalWidth, h0 = img.naturalHeight, hk = 2.4, wk = 1 + 2 * ROOM;
  const cv = document.createElement('canvas'); cv.width = Math.round(w0 * wk); cv.height = Math.round(h0 * hk);
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.translate(w0 * ROOM, 0);
  const wx = p.x * w0, wy = p.y * h0, al = (p.a * Math.PI) / 180, theta = ((ARM_TO - p.a) * Math.PI) / 180;
  const R = Math.hypot(w0, h0 * hk) * 1.2, sw = 22;
  // how long the forearm is in the picture (from the wrist to the picture's edge); beyond that the last of the sleeve is repeated, so the arm runs on off the bottom of the screen and is never cut off short
  const L0 = Math.min((w0 - wx) / Math.cos(al), (h0 - wy) / Math.sin(al)) - 4, kMax = Math.max(1, Math.floor((0.72 * L0) / sw));
  const N = Math.ceil((L0 + h0 * 1.3) / sw), rampN = (0.35 * L0) / sw;
  // the hand and the sword, as they are: everything on the shoulder-ward side of the wrist line
  const withImage = () => { g.rotate(-al); g.translate(-wx, -wy); g.drawImage(img, 0, 0); };
  g.save(); g.translate(wx, wy); g.rotate(WRIST_OUT); g.rotate(al);
  g.beginPath(); g.rect(-R, -R, R + 0.05 * w0, 2 * R); g.clip(); withImage(); g.restore();   // (a little past the wrist, under the sleeve, so the turn leaves no notch)
  // the forearm: a chain of narrow strips, each turned a little more than the one before until the forearm points the new way
  let px = 0, py = 0;   // where the strip's near edge is, in the frame that runs along the old forearm (origin at the wrist)
  for (let k = 0; k < N; k++) {
    const u = Math.min(1, (k + 0.5) / rampN), bend = theta * (u * u * (3 - 2 * u));
    g.save();
    g.translate(wx, wy); g.rotate(al);
    g.translate(px, py); g.rotate(bend);
    if (k <= kMax) { g.translate(-k * sw, 0); g.beginPath(); g.rect(k * sw - 0.8, -R, sw + 1.6, 2 * R); g.clip(); }
    else { const S = kMax * sw; g.scale(sw / 2, 1); g.translate(-S, 0); g.beginPath(); g.rect(S, -R, 2, 2 * R); g.clip(); } // (past the picture's forearm, one thin slice of the sleeve is drawn out along it)
    withImage();
    g.restore();
    px += Math.cos(bend) * sw; py += Math.sin(bend) * sw;
  }
  const out = { cv, hk, wk };
  bentCache.set(art, out);
  return out;
}

/** The Enchanted weapons' picture with a faint blue-to-orange glimmer that runs down it every few seconds (drawn onto a copy, only where the weapon itself is). */
const glimmers = new Map<string, HTMLCanvasElement>();
/** A two-handed weapon's picture with its forearms made longer (the last of the sleeves stretched down, the hands and the weapon as they are), so when the arms rise to heave the weapon up they still run on off the bottom of the screen. */
const longCache = new Map<string, { cv: HTMLCanvasElement; hk: number }>();
function longArms(img: HTMLImageElement, art: string): { cv: HTMLCanvasElement; hk: number } {
  const have = longCache.get(art); if (have) return have;
  const w0 = img.naturalWidth, h0 = img.naturalHeight, cut = 0.8, ks = 2.4, hk = cut + (1 - cut) * ks;
  const cv = document.createElement('canvas'); cv.width = w0; cv.height = Math.round(h0 * hk);
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(img, 0, 0, w0, h0 * cut, 0, 0, w0, h0 * cut);
  g.drawImage(img, 0, h0 * cut, w0, h0 * (1 - cut), 0, h0 * cut, w0, h0 * (1 - cut) * ks);
  const out = { cv, hk }; longCache.set(art, out); return out;
}
function glimmerOf(src: HTMLImageElement | HTMLCanvasElement, key: string): HTMLCanvasElement {
  const W = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth, H = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
  let cv = glimmers.get(key);
  if (!cv) { cv = document.createElement('canvas'); glimmers.set(key, cv); }
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(src, 0, 0);
  const phase = ((performance.now() / 1000) % 2.8) / 2.8, mid = (-0.3 + phase * 1.6) * H, half = H * 0.3;
  const gr = g.createLinearGradient(0, mid - half, 0, mid + half);
  gr.addColorStop(0, 'rgba(110,185,255,0)'); gr.addColorStop(0.35, 'rgba(110,185,255,0.5)'); gr.addColorStop(0.65, 'rgba(255,165,70,0.55)'); gr.addColorStop(1, 'rgba(255,165,70,0)');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, mid - half, W, half * 2);
  g.globalCompositeOperation = 'source-over';
  return cv;
}

const heard = new WeakSet<object>();
let lastHum = 0;
/** When each spell hand last finished a cast (for the ball to grow back after it). */
const swingEnd = new WeakMap<object, number>();
/** How far a two-handed weapon had been drawn back when the finger lifted (so the blow starts from the same pose), and how far a spell hand has turned over and pointed. */
const drawnBack = new WeakMap<object, number>();
const pointing = new WeakMap<object, { v: number; t: number }>();
/** Which picture of the magic hand is showing (0 at rest on its side, cupping the flame; 1 turned over and pointing) and when it was last moved. */
const castMix = new WeakMap<object, { v: number; t: number }>();
const easeIO = (x: number) => x * x * (3 - 2 * x);
function drawHands(ctx: CanvasRenderingContext2D, g: Game, art: CombatAssets, W0: number, H: number, X0 = 0, PW = W0) {
  const W = PW;
  const pair = g.slots.length > 1;
  g.slots.forEach((s) => {
    const spell = isSpell(s.weapon.cls);
    let img = spell ? (art.weapons.palmrest ?? art.weapons.palm ?? art.weapons[s.weapon.art]) : art.weapons[s.weapon.art];
    // a one-handed weapon or a spell is a single right hand (the first), off to the right; the second hand (the left, turned round) appears only with both hands bought.
    // Two-handed weapons and the bow hold in the middle with both hands in the picture.
    const bothInPicture = s.hand === 'both';
    const left = s.hand === 'left';
    const baseX = X0 + (bothInPicture ? W * 0.5 : pair ? (left ? (spell ? W * 0.22 : W * 0.13) : (spell ? W * 0.78 : W * 0.87)) : left ? W * 0.4 : W * 0.6); // (clear of the buttons in the lower corners)
    const oneArm = s.weapon.cls === 'onehand' && !!ARMS[s.weapon.art];   // (these pictures draw the arm slimmer than the magic hand's: drawn larger, arm, hand and weapon together match it)
    const w = (bothInPicture ? 0.52 : pair ? 0.36 : 0.44) * Math.min(W, H * 0.8) * (oneArm ? ARM_SIZE : 1);
    const h = img ? w * (img.naturalHeight / img.naturalWidth) : w * 0.9;
    // pulled back while charging, then a quick swing through
    // at rest only the tops of the hands show above the bottom edge; they rise as the weapon is readied and come up fully into a strike
    // at rest the arms hang low and relaxed: the weapon is held down at the side, tilted a little outward (never both pointing straight out), swaying and bobbing a little as someone does standing
    // ready; as the finger goes down the arm lifts and straightens toward the foe, and in a strike it drives out and bends as worked out below
    const tt = performance.now() / 1000, calm = 1 - s.charge, ph = s.hand === 'left' ? 2.1 : s.hand === 'both' ? 0.6 : 0;
    const bob = Math.sin(tt * 1.7 + ph) * 0.016 * h * calm, sway = Math.sin(tt * 1.1 + ph * 1.3) * 0.012 * w * calm;
    const outward = (bothInPicture ? 0.05 : spell ? 0.06 : pair ? 0.04 : 0.1) * calm + Math.sin(tt * 1.3 + ph) * 0.025 * calm;
    let rot = outward - 0.08 * s.charge, dy = bob, dx = sway;
    if (s.weapon.cls === 'drain' && s.holding && (s.cd > 0.05 || (s.heat ?? 0) > 5.4)) { dx += (Math.random() - 0.5) * w * 0.05; dy += (Math.random() - 0.5) * h * 0.03; }
    const rest = spell ? (0.27 * calm - 0.05 * s.charge) * h : bothInPicture ? 0.24 * h * calm : (s.weapon.cls === 'onehand' && ARMS[s.weapon.art] ? 0.045 : -(0.09 + 0.02 * s.charge)) * h;   // (a one-handed weapon is carried low: at rest little but the hand and the weapon show; the forearm comes up as it is readied and struck)
    let sy = 1, sx = 1;
    /** Which picture of a two-handed weapon is shown: held, heaved up over the head (tipped back), or coming straight down (seen from behind, edge-on); and how near a change of picture it is (the weapon narrows for a moment as it turns). */
    let pose: 'hold' | 'up' | 'down' = 'hold', bump = 0;
    // a two-handed weapon held down to strike: the arms draw back, the elbows bend and the weapon rises up and back toward the shoulders, turning edge-on to the foe
    if (s.weapon.cls === 'twohand' && s.swing <= 0) {
      const c = easeIO(Math.min(1, s.charge)); drawnBack.set(s, c);
      // like a woodcutter raising an axe: the upper arms lift, the elbows bend and the forearms carry the grip up and back toward you, over the shoulders; the arms keep their width (nothing is squeezed)
      if (c > 0.02) { dy += -0.42 * h * c + Math.sin(tt * 31) * 0.004 * h * c * c; sx = sy = 1 + 0.12 * c; rot = outward * (1 - c) - 0.06 * c; dx += w * 0.03 * c; pose = c > 0.55 ? 'up' : 'hold'; bump = Math.max(0, 1 - Math.abs(c - 0.55) / 0.12); }
    }
    // a spell hand is drawn in close and low, holding the magic in its palm; to cast it comes up, turns over and points (and a life drain keeps pointing while the finger is down)
    let castAmt = 0;
    // to cast, the hand turns over (the other picture, the back of the hand showing) and reaches out pointing
    const castPose = (pt: number) => { castAmt = Math.max(castAmt, pt); dy += -0.4 * h * pt; rot += 0.16 * pt; dx += w * 0.06 * calm * pt; };
    if (spell) {
      dx += -w * 0.1 * calm;
      if (s.swing <= 0) {
        const want = s.weapon.cls === 'drain' && s.holding && s.cd <= 0 ? 1 : 0, now0 = performance.now() / 1000, st = pointing.get(s) ?? { v: 0, t: now0 };
        st.v += (want - st.v) * Math.min(1, (now0 - st.t) * 7); st.t = now0; pointing.set(s, st);
        if (st.v > 0.01) castPose(easeIO(st.v));
      }
    }
    if (s.swing > 0) {
      const k = s.swing, a = Math.sin(k * Math.PI), ease = (x: number) => x * x * (3 - 2 * x), seg = (x: number, lo: number, hi: number) => ease(Math.min(1, Math.max(0, (x - lo) / (hi - lo))));
      // the arm bends and straightens as well as turning: it draws back, then drives through
      if (oneArm && s.style !== 'hammer') {
        // the arm swings in an arc, never up off its root: out a little and then in across the foe, or (every other blow) in a little and then out. A power blow with both weapons comes from the outside, inward.
        const power = s.style === 'cross', way = s.style === 'back' ? -1 : 1;
        const draw = seg(k, 0, 0.28), cut = seg(k, 0.28, 0.62), rec = seg(k, 0.66, 1), lift = Math.sin(Math.PI * cut);
        const out = power ? 0.34 : way > 0 ? 0.16 : 0.3, inw = power ? 0.4 : way > 0 ? 0.42 : 0.2, turnOut = power ? 0.6 : way > 0 ? 0.36 : 0.5, turnIn = power ? 0.75 : way > 0 ? 0.7 : 0.38;
        const from = way > 0 ? { x: out, r: turnOut } : { x: -inw, r: -turnIn }, to = way > 0 ? { x: -inw, r: -turnIn } : { x: out, r: turnOut };
        dx = w * (from.x * draw + (to.x - from.x) * cut - to.x * rec);
        rot = from.r * draw + (to.r - from.r) * cut - to.r * rec;
        dy = h * (0.02 * draw - (power ? 0.1 : 0.07) * lift);
      } else if (s.style === 'stab') {
        const draw = seg(k, 0, 0.3), drive = seg(k, 0.3, 0.6), back = seg(k, 0.6, 1);
        dy = h * (0.16 * draw - 0.62 * drive + 0.62 * back); rot = -0.12 * draw + 0.1 * drive - 0.1 * back; sx = sy = 1 + 0.06 * draw - 0.2 * drive + 0.2 * back; dx = -0.05 * w * drive;
      } else if (s.style === 'back') {
        const draw = seg(k, 0, 0.3), cut = seg(k, 0.3, 0.75), rec = seg(k, 0.75, 1);
        dx = w * (0.28 * draw - 0.5 * cut + 0.22 * rec); dy = h * (-0.12 * draw - 0.22 * cut + 0.34 * rec) ; rot = 0.55 * draw - 1.5 * cut + 0.95 * rec;
      } else if (s.style === 'sweep') {
        const draw = seg(k, 0, 0.25), cut = seg(k, 0.25, 0.7), rec = seg(k, 0.7, 1);
        dx = w * (0.55 * draw - 1.45 * cut + 0.9 * rec); dy = h * (-0.2 * draw - 0.1 * cut + 0.3 * rec); rot = 1.05 * draw - 2.3 * cut + 1.25 * rec;
      } else if (s.style === 'hammer') {
        // it starts from the drawn-back pose and comes straight down the screen, edge-on (the back of the head, the thin side of the blade), shortening as it goes away onto the foe, then returns
        // (straight down over the head, as a woodcutter's axe falls: it comes down and away onto the foe, getting smaller as it goes, the elbows straightening, then is brought back)
        const c0 = drawnBack.get(s) ?? 1, slam = seg(k, 0.1, 0.36), rec = seg(k, 0.55, 1);
        const dy0 = -0.42 * h * c0, s0 = 1 + 0.12 * c0;
        dy = dy0 + (0.3 * h - dy0) * slam - 0.3 * h * rec; sx = sy = s0 + (0.8 - s0) * slam + 0.2 * rec; rot = -0.06 * c0 * (1 - slam) + 0.06 * slam * (1 - rec); dx = w * 0.03 * c0 * (1 - slam);
        // heaved up, then the weapon turns and comes down straight away from the player (the other picture: its back and edge), then it is brought back
        pose = k < 0.12 ? (c0 > 0.55 ? 'up' : 'hold') : k < 0.58 ? 'down' : 'hold';
        bump = Math.max(0, 1 - Math.abs(k - 0.12) / 0.06, 1 - Math.abs(k - 0.58) / 0.06);
      } else if (s.style === 'cross') {
        const draw = seg(k, 0, 0.25), cut = seg(k, 0.25, 0.7), rec = seg(k, 0.7, 1);
        dx = w * (0.32 * draw - 0.75 * cut + 0.43 * rec); dy = h * (-0.2 * draw - 0.15 * cut + 0.35 * rec); rot = 0.75 * draw - 1.7 * cut + 0.95 * rec;
      } else if (!s.weapon.melee && isSpell(s.weapon.cls)) {
        // the hand comes up from the palm, turns over and points; held a moment, then drawn back in
        const pt = seg(k, 0, 0.3) - seg(k, 0.72, 1);
        castPose(pt);
      } else { rot = (s.weapon.melee ? -0.7 : -0.12) * a * (1 - k * 0.2); dy = -0.4 * h * a; dx = s.weapon.melee ? -0.1 * w * a : 0; }
    }
    if (s.weapon.cls === 'twohand' && bump > 0) sx *= 1 - 0.2 * bump;
    if (spell && s.swing > 0) dy -= h * 0.12 * Math.sin(Math.PI * Math.min(1, s.swing));
    if (oneArm) dy -= h * (0.08 * s.charge * (s.swing > 0 ? 0 : 1) + (s.swing > 0 ? 0.18 * Math.sin(Math.PI * Math.min(1, s.swing)) : 0));
    if (spell) {
      const want = castAmt > 0.5 ? 1 : 0, nowS = performance.now() / 1000, st = castMix.get(s) ?? { v: want, t: nowS };
      st.v += (want - st.v) * Math.min(1, (nowS - st.t) * 9); st.t = nowS; castMix.set(s, st);
      if (st.v > 0.5 && art.weapons.palmcast) img = art.weapons.palmcast;
      sx *= 1 - 0.22 * Math.max(0, 1 - Math.abs(st.v - 0.5) / 0.35);   // (the turn: the hand narrows as it changes over)
    }
    // two weapons: each arm comes in from its own side and turns toward the foe (the right one tipped a little to the left, the left one the same turned the other way, mirrored), at rest, charging and striking
    // (a one-handed picture whose forearm is bent to come up from the bottom of the screen needs only a small turn toward the middle, like the magic hand's: the old big turn laid that arm over sideways)
    if (pair && !spell && !bothInPicture) rot += s.weapon.cls === 'onehand' && ARMS[s.weapon.art] ? -0.1 : -0.8;
    ctx.save();
    // lower on the screen: the forearms rise from the bottom edge, with the hand and weapon in the lower part of the picture
    if (pair && !bothInPicture && !(oneArm && s.swing > 0)) dx *= 0.5;   // (with two hands up they swing less far toward the middle, so they stay well apart in a fight)
    ctx.translate(baseX + (left ? -dx : dx), H + rest + dy); ctx.rotate(left ? -rot : rot); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    // (every one-handed picture is a right hand, the Ebony Mace's too once it is turned over for bending: the left hand mirrors it)
    if (!bothInPicture && left) ctx.scale(-1, 1);
    if (img && spell) {
      const ih = w * (img.naturalHeight / img.naturalWidth);
      ctx.drawImage(img, -w / 2, -ih * 0.92, w, ih);
      // the living ball held flat in the palm: it grows and brightens as the spell is charged, goes out into the cast and comes back after it
      const now = performance.now() / 1000;
      const back = swingEnd.get(s) ?? 0;
      if (s.swing > 0) swingEnd.set(s, now);
      const grow = s.swing > 0 ? Math.max(0, 0.25 - s.swing * 1.2) / 0.25 : Math.min(1, (now - back) / 0.5);
      if (s.weapon.cls !== 'drain' || s.holding || grow > 0) drawOrb(ctx, s.weapon.cls as 'fire' | 'frost' | 'shock' | 'drain', -w / 2 + w * 0.2, -ih * 0.92 + ih * 0.1, w * 0.13, s.weapon.cls === 'drain' ? Math.max(s.charge, s.holding ? 0.6 : 0) : s.charge, grow, now);
    }
    else if (img) {
      const alt = s.weapon.cls === 'twohand' && pose !== 'hold' ? art.weapons[`${s.weapon.art}-${pose}`] : undefined, use = alt ?? img, key = alt ? `${s.weapon.art}-${pose}` : s.weapon.art;
      const hh = w * (use.naturalHeight / use.naturalWidth);
      const bent = bentArm(use, key, s.weapon.cls) ?? (s.weapon.cls === 'twohand' ? longArms(use, key) : null); const pic = bent ? bent.cv : use;
      const wk = bent && 'wk' in bent ? (bent.wk as number) : 1;
      ctx.drawImage(s.weapon.enchanted ? glimmerOf(pic, key + (bent ? ':b' : '')) : pic, (-w * wk) / 2, -hh * 0.92, w * wk, bent ? hh * bent.hk : hh);
    }
    else { ctx.fillStyle = isSpell(s.weapon.cls) ? SPELL_COLOR[s.weapon.cls] : '#aaa'; ctx.fillRect(-w * 0.1, -h * 0.9, w * 0.2, h * 0.9); }
    ctx.restore();
  });
}

export { BOSSES, ENEMIES };
