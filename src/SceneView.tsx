import { createPortal } from 'react-dom';
import ScrollRow from './ScrollRow';
import { downloadImage, saveBlob, shareImage } from './lib/save';
import Coin from './Coin';
import Padlock from './Padlock';
import { useEffect, useRef, useState } from 'react';
import { glimpseCost, hasTownLegend, sceneFor } from './lib/scenes';
import { loreFor } from './lib/loreText';
import { kindTitle, readableInk, type Province } from './lib/lore';
import { db } from './lib/account';
import { GLIMPSE_MESSAGES, requestGlimpse, type Glimpse } from './lib/glimpse';
import CombatScreen from './CombatScreen';
import { finishRun, startRun, type RunStart } from './lib/clear';
import { STARTING_ARSENAL, planFor, worthFor, type Arsenal } from './lib/combat/data';
import { applyLoadout } from './lib/loadout';
import { lootNameIn } from './lib/loot';

interface Props {
  spot: { id: string; name: string; real: string; kind: string; note: string; lat: number; lng: number; pic?: string };
  province: Province;
  icon: string;
  signedIn: boolean;
  /** This place is the player's own home city. */
  homeCity?: boolean;
  /** The traveller's level (foes toughen with it). */
  level?: number;
  /** Said when a button that needs an account (or something not built yet) is pressed. */
  onNeedsAccount: (what: string) => void;
  /** A glimpse was paid for: the balance has changed. */
  onSpent: () => void;
  /** The place was cleared: the map marks it. */
  onCleared: (placeId: string) => void;
  /** Opens the Town Legend of the city this place belongs to. */
  onTownLegend: () => void;
  /** The building style the place is rendered in (from where it lies on the map); null for the older layout. */
  style?: string | null;
  /** This city's gates are cleared (the fogged city may be entered). */
  gateCleared?: boolean;
  /** This place may become a vacation hearth (it has been discovered in person, glimpsed and purged, and the rules are met): ESTABLISH HEARTH shows. */
  vacationOffer?: boolean;
  onEstablish?: () => void;
  /** The hearth's own card: ENTER (to the house) in place of PURGE. */
  onEnter?: () => void;
  /** This place was glimpsed (and paid for) before. */
  already?: boolean;
  /** This place was purged already. */
  purged?: boolean;
  /** Open straight into the fight (the place was glimpsed before). */
  autoPurge?: boolean;
  /** The glimpse of this place is on screen: the map remembers it as glimpsed. */
  onGlimpsed?: (placeId: string) => void;
  /** Makes this glimpsed address the traveller's home hearth. */
  onHearth?: () => void;
  /** Opens the fogged city (once its gate is cleared and an address glimpsed). */
  onFoggedCity?: () => void;
  onClose: () => void;
}

/** The scene of a place: its story, the glimpse (the paid picture of it, arriving on a wave out of the real photograph) and, for a city, the Town Legend. */
export default function SceneView({ vacationOffer = false, onEstablish, onEnter, already = false, style = null, gateCleared = false, purged = false, autoPurge = false, onGlimpsed, level = 0, homeCity = false, spot, province, icon, signedIn, onNeedsAccount, onSpent, onCleared, onFoggedCity, onHearth, onClose }: Props) {
  // the written lore of the place if it has some (the larger cities and the best-known sites), otherwise the general lines for its kind
  const [written, setWritten] = useState<string[] | null>(null);
  useEffect(() => { let live = true; void loreFor(spot.id, spot.name).then((l) => { if (live) setWritten(l); }); return () => { live = false; }; }, [spot.id, spot.name]);
  const lines = written ?? sceneFor(spot.name, spot.kind, province.id);
  const cost = glimpseCost(spot.kind);
  const [state, setState] = useState<'idle' | 'working' | 'ready'>('idle');
  const [glimpse, setGlimpse] = useState<Glimpse | null>(null);
  const [problem, setProblem] = useState('');
  // already glimpsed (paid for before): the button then shows no price, only an open lock
  const [owned, setOwned] = useState(!!already);
  useEffect(() => { if (already) setOwned(true); }, [already]);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void (async () => { const { data: u } = await db().auth.getUser(); const id = u.user?.id; if (!id) return; const { data } = await db().from('unlocks').select('place_id').eq('user_id', id).eq('place_id', spot.id).maybeSingle(); if (live && data) setOwned(true); })();
    return () => { live = false; };
  }, [signedIn, spot.id]);
  // clearing the place: the fight, and what it paid
  const [run, setRun] = useState<RunStart | null>(null);
  const [xpLine, setXpLine] = useState('');
  const [paidLine, setPaidLine] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const look = async () => {
    if (!signedIn) { onNeedsAccount('A GLIMPSE'); return; }
    setProblem(''); setState('working');
    // it can take a minute the first time anyone looks at a place: asking again is free
    for (let attempt = 0; attempt < 40 && alive.current; attempt++) {
      const r = await requestGlimpse({ id: spot.id, name: spot.real || spot.name, kind: spot.kind, lat: spot.lat, lng: spot.lng, province: province.id, style });
      if (!alive.current) return;
      if (r.kind === 'ready') { setGlimpse(r.glimpse); setState('ready'); setOwned(true); onGlimpsed?.(spot.id); if (r.glimpse.charged) onSpent(); return; }
      if (r.kind === 'error') { setProblem(GLIMPSE_MESSAGES[r.reason] ?? GLIMPSE_MESSAGES.failed); setState('idle'); return; }
      await new Promise((res) => setTimeout(res, 4000));
    }
    if (alive.current) { setProblem('IT IS TAKING A LONG TIME: OPEN IT AGAIN IN A MINUTE. YOU WILL NOT BE CHARGED TWICE'); setState('idle'); }
  };

  // opened from the PURGE button of a place already glimpsed: the picture is fetched (free, it is owned) and the fight begins
  const auto = useRef(autoPurge);
  useEffect(() => { if (auto.current && signedIn) void look(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (auto.current && state === 'ready' && glimpse) { auto.current = false; void clearOut(); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, glimpse]);

  const clearOut = async () => {
    if (!glimpse) return;
    setProblem(''); setPaidLine('');
    const r = await startRun({ id: spot.id, kind: spot.kind });
    if (!r.ok) { setProblem(r.reason === 'cleared' ? 'YOU HAVE ALREADY PURGED THIS PLACE' : r.reason === 'locked' ? 'GLIMPSE THE PLACE FIRST' : 'THE FIGHT COULD NOT BEGIN: TRY AGAIN'); return; }
    setRun(r.run);
  };
  const lootName = (id: string) => lootNameIn(id, province.id);
  const worth = run?.worth ?? worthFor(spot.kind, 10);

  return (
    <div className="em-scene-back" role="dialog" aria-modal="true" aria-label={`${spot.name}: its story`} onClick={onClose}>
      <article className="em-scene" style={{ ['--prov' as string]: readableInk(province) }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="em-card-x" onClick={onClose} aria-label="Close">×</button>
        {state === 'ready' && glimpse ? (
          <Reveal glimpse={glimpse} name={spot.name} />
        ) : (
          <>
            <div className="em-card-icon" dangerouslySetInnerHTML={{ __html: icon }} />
            <h2>{spot.name}</h2>
            <p className="em-card-kind">{kindTitle(spot.kind, province.id, spot.real)}</p>
            <div className="em-scene-lore">{lines.map((l, i) => <p key={i}>{l}</p>)}</div>
          </>
        )}
        {state === 'working' && <GlimpseProgress long={spot.kind === 'crest' || spot.kind === 'town'} />}
        {paidLine && <p className="em-fine">{paidLine}</p>}
        {xpLine && <p className="em-fine">{xpLine}</p>}
        {run && glimpse && (
          <CombatScreen title={spot.name} imageUrl={glimpse.url} plan={spot.pic === 'hearth' ? { worth, enemies: ['rathide'], boss: null, waves: [3], total: 3, exact: true } : planFor(spot.id, spot.kind, worth, province.id)} spawns={{ horizon: 0.56, points: [], buildingM: 20 }} arsenal={applyLoadout({ ...STARTING_ARSENAL, ...(run.arsenal as Arsenal) }).arsenal} spell={applyLoadout({ ...STARTING_ARSENAL, ...(run.arsenal as Arsenal) }).spell} dual={run.pack.dual} pair={!!run.pack.pair} level={level} homeCity={homeCity} potions={run.pack.potions} shouts={run.pack.shouts}
            onDone={async (res) => {
              const end = await finishRun(run.runId, res.won, province.id, spot.kind, res.potionsUsed, res.shoutsUsed, res.kills);
              if (end && end.xp) setXpLine('+' + end.xp.toFixed(1) + ' XP FOR THE FIGHT');
              if (res.won) onCleared(spot.id);
              if (res.won && end?.loot) setPaidLine(`${end.paid ? 'LOOT: ' : 'HELD UNTIL YOU VISIT IN PERSON: '}${Object.entries(end.loot).map(([id, n]) => `${n} ${lootName(id).toUpperCase()}`).join(', ')}`);
            }}
            onExit={() => setRun(null)} />
        )}
        {problem && <p className="em-note">{problem}</p>}
        <div className="em-card-buttons em-scene-buttons">
          {state !== 'ready' && (
            <button type="button" className="em-btn em-glimpse-btn" disabled={state === 'working'} onClick={() => void look()} title="See this place as it might stand in the realm">
              {state === 'working' ? <span className="em-glimpsing">GLIMPSING…</span> : owned ? <span className="em-nowrap">GLIMPSE <Padlock open size={14} /></span> : <><span className="em-nowrap">GLIMPSE <Padlock size={14} /></span><span className="em-nowrap"><Coin size={13} /> {cost}</span></>}
            </button>
          )}
          {hasTownLegend(spot.kind) && state !== 'ready' && onFoggedCity && (
            <button type="button" className={'em-btn em-btn-ghost' + (gateCleared ? '' : ' em-subdued')} onClick={() => { if (gateCleared) onFoggedCity(); else setProblem('CLEAR THE ENEMIES GUARDING THE CITY GATES FIRST: GLIMPSE THE CITY, THEN PURGE IT'); }} title="Through the gates to the map of the city, once the gate is cleared (or the Town Legend is yours)">ENTER<br />THE GATES</button>
          )}
          {state === 'ready' && (spot.pic === 'hearth' && onEnter && purged
            ? <button type="button" className="em-btn" onClick={onEnter}>ENTER</button>
            : purged
            ? <button type="button" className="em-btn em-btn-ghost em-subdued" disabled>{spot.kind === 'crest' || spot.kind === 'town' ? 'GATES CLEARED' : 'PURGED'}</button>
            : <button type="button" className="em-btn" onClick={() => void clearOut()}>PURGE</button>)}
          {state === 'ready' && <button type="button" className="em-btn em-btn-ghost" onClick={() => setState('idle')}>LEGEND</button>}
          {state === 'ready' && vacationOffer && onEstablish && <button type="button" className="em-btn em-btn-ghost" onClick={onEstablish} title="Make a house of your own here (it costs a mix of loot)">ESTABLISH HEARTH</button>}
          {state === 'ready' && spot.kind === 'house' && onHearth && <button type="button" className="em-btn em-btn-ghost" onClick={onHearth} title="Make this address your home hearth">ESTABLISH HEARTH</button>}
        </div>
      </article>
    </div>
  );
}

/** The picture arriving: a wave of light rolls out from the middle, and the real photograph of the place dissolves into the realm's version of it. */
/** The photograph holds a moment, then a rift tears open in it like the gate of Oblivion: cracks of white fire fan out from the middle, the picture rips open along a jagged edge, a red-gold vortex
 *  of fire turns inside, throws embers, and fades to show the realm's own picture beneath. */
const HOLD_MS = 1100, CRACK_MS = 0, OPEN_MS = 2300, STAND_MS = 800, REVEAL_MS = 1500;
const ease = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (p: number, q: number, t: number): number => p + (q - p) * t;
export function Reveal({ glimpse, name }: { glimpse: Glimpse; name: string }) {
  const [loaded, setLoaded] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const after = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const by = glimpse.discovered?.by;
  const [big, setBig] = useState(false);
  // replaying the opening, and saving it as a video
  const [playId, setPlayId] = useState(0);
  const [phase, setPhase] = useState<'playing' | 'done'>('playing');
  const [recording, setRecording] = useState(false);
  const before = useRef<HTMLImageElement>(null);
  const recRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null>(null);
  const onEndRef = useRef<(() => void) | null>(null);
  const canRecord = typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
  const fileName = `${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'glimpse'}.png`;

  // The gate of Oblivion: a thin line of light cracks the photograph open, widens into a tall churning portal of fire with tendrils of flame curling off its sides, holds, and then the
  // portal grows to fill the picture and the realm's own version is what is left.
  useEffect(() => {
    const box = frame.current, img = after.current, cv = canvas.current;
    if (!loaded || !box || !img || !cv) return;
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (still || !glimpse.before) { img.style.opacity = '1'; img.style.clipPath = 'none'; setPhase('done'); return; }
    setPhase('playing'); img.style.opacity = '0'; img.style.clipPath = 'none';
    let clipNow: [number, number][] | 'all' | null = null; // what shows of the new picture (for the video)
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = box.clientWidth, H = box.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.scale(dpr, dpr);
    const cx = W * 0.5, cy = H * 0.52;
    const halfH = H * 0.4, halfW = Math.min(W * 0.17, H * 0.26);
    const N = 90;
    const jag = Array.from({ length: N }, () => 0.94 + 0.12 * Math.random());
    const embers: { x: number; y: number; vx: number; vy: number; life: number; size: number }[] = [];
    const tendrils = Array.from({ length: 14 }, (_, i) => ({ side: i % 2 ? 1 : -1, y: (Math.random() - 0.5) * 0.8, len: 0.07 + Math.random() * 0.09, seed: Math.random() * 10, w: 1.2 + Math.random() * 1.6 }));
    // and the six great spikes of fire, three on each side, standing out from the middle of the gate (long, thin and curling up at the tip, like the thorns of an Oblivion gate)
    const spikes = [-1, 1].flatMap((side) => [[-0.3, -0.1, 0.36], [0, 0, 0.46], [0.3, 0.1, 0.34]].map(([ang, yo, len], j) => ({ side, ang, yo, len, seed: Math.random() * 10 + j })));
    // the magma inside: drifting cells of fire that swirl round the middle, and bubbles that swell and burst
    const cells = Array.from({ length: 30 }, () => ({ rf: 0.08 + Math.random() * 0.92, a0: Math.random() * Math.PI * 2, size: 0.2 + Math.random() * 0.22, seed: Math.random() * 10 }));
    const bubbles: { u: number; v: number; born: number; life: number; r: number }[] = [];
    let raf = 0;
    const t0 = performance.now();
    /** One frame of the whole thing drawn on the recording canvas (when one is being made): the photograph, the new picture where it has been revealed, and the fire over both. */
    const cover = (r: CanvasRenderingContext2D, el: HTMLImageElement) => { const k = Math.max(W / el.naturalWidth, H / el.naturalHeight), w = el.naturalWidth * k, h = el.naturalHeight * k; r.drawImage(el, (W - w) / 2, (H - h) / 2, w, h); };
    const compose = () => {
      const rec = recRef.current, b = before.current;
      if (!rec || !b) return;
      const r = rec.ctx; r.clearRect(0, 0, W, H); cover(r, b);
      if (clipNow) { r.save(); if (clipNow !== 'all') { r.beginPath(); clipNow.forEach(([x, y], i) => (i ? r.lineTo(x, y) : r.moveTo(x, y))); r.closePath(); r.clip(); } cover(r, img); r.restore(); }
      r.drawImage(cv, 0, 0, W, H);
    };

    const outline = (A: number, B: number, t: number): [number, number][] => Array.from({ length: N }, (_, i) => {
      const ang = (i / N) * Math.PI * 2;
      const wob = 1 + 0.04 * Math.sin(ang * 6 + t * 0.004) + 0.03 * Math.sin(ang * 13 - t * 0.006);
      return [cx + Math.cos(ang) * A * wob * jag[i], cy + Math.sin(ang) * B * wob * jag[i]];
    });
    const trace = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

    /** A tongue of the portal's own fire leaving its edge at height `yy`: the same colours as the gate, widest where it starts and tapering to a flickering tip, hardly moving. */
    const tendril = (A: number, B: number, tn: (typeof tendrils)[number], t: number, alpha: number) => {
      const yy = cy + tn.y * B, k = Math.sqrt(Math.max(0, 1 - ((yy - cy) / B) ** 2));
      const x0 = cx + tn.side * A * k * 0.98, y0 = yy;
      const len = tn.len * W * (0.94 + 0.06 * Math.sin(t * 0.0035 + tn.seed));
      const sway = Math.sin(t * 0.0028 + tn.seed) * len * 0.035;
      const wd = Math.max(3, len * 0.15 + tn.w * 1.6);
      const tx = x0 + tn.side * len, ty = y0 - len * 0.2 + sway;
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [scale, a1] of [[1.5, 0.35], [1, 0.8], [0.45, 0.9]] as const) {
        const w2 = wd * scale;
        g.beginPath(); g.moveTo(x0, y0 - w2);
        g.quadraticCurveTo(x0 + tn.side * len * 0.55, y0 - w2 * 0.9 - len * 0.1 + sway * 0.5, tx, ty);
        g.quadraticCurveTo(x0 + tn.side * len * 0.5, y0 + w2 * 0.8 - len * 0.03, x0, y0 + w2);
        g.closePath();
        const gr = g.createLinearGradient(x0, y0, tx, ty);
        gr.addColorStop(0, `rgba(255,205,100,${a1 * alpha})`); gr.addColorStop(0.45, `rgba(240,110,20,${a1 * alpha * 0.8})`); gr.addColorStop(1, 'rgba(150,30,0,0)');
        g.fillStyle = gr; g.fill();
      }
      g.restore();
    };

    /** One great spike of fire from the edge of the gate at the middle of its height: a long, thin, tapering blade of the gate's own fire that leaves almost level and curls up toward its tip, burning white-gold at the root and dark red at the point. */
    const spike = (A: number, B: number, sp: (typeof spikes)[number], t: number, alpha: number, grow: number) => {
      const x0 = cx + sp.side * A * 0.97, y0 = cy + sp.yo * B;
      const len = sp.len * W * grow * (0.97 + 0.03 * Math.sin(t * 0.003 + sp.seed));
      const lift = sp.ang - 0.18, flick = Math.sin(t * 0.0026 + sp.seed) * 0.03;
      const dirx = sp.side * Math.cos(lift), diry = Math.sin(lift);
      const wd = Math.max(2.6, W * 0.011);
      // the spine: out along its direction, then bending up toward the tip
      const bx = x0 + dirx * len * 0.55, by = y0 + diry * len * 0.55;
      const tx = x0 + sp.side * len * 0.97, ty = y0 + diry * len * 0.5 - len * (0.2 + flick);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [scale, a1] of [[1.7, 0.3], [1, 0.75], [0.45, 0.95]] as const) {
        const w2 = wd * scale;
        g.beginPath(); g.moveTo(x0, y0 - w2);
        g.quadraticCurveTo(bx, by - w2 * 0.8, tx, ty);
        g.quadraticCurveTo(bx, by + w2 * 0.8, x0, y0 + w2);
        g.closePath();
        const gr = g.createLinearGradient(x0, y0, tx, ty);
        gr.addColorStop(0, `rgba(255,215,120,${a1 * alpha})`); gr.addColorStop(0.4, `rgba(240,100,18,${a1 * alpha * 0.85})`); gr.addColorStop(1, `rgba(110,15,0,${a1 * alpha * 0.2})`);
        g.fillStyle = gr; g.fill();
      }
      g.restore();
    };

    const portal = (A: number, B: number, t: number, o: number, fade: number) => {
      const pts = outline(A, B, t);
      // the glow it throws on the air
      const halo = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(A, B) * 2.1);
      halo.addColorStop(0, `rgba(255,150,40,${0.55 * o * fade})`); halo.addColorStop(1, 'rgba(120,10,0,0)');
      g.fillStyle = halo; g.fillRect(0, 0, W, H);
      // the fire inside: bright at the heart, red at the rim, with ribbons of flame running up it and a slow turn
      g.save(); trace(pts); g.clip();
      g.globalAlpha = fade;
      const fill = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(A, B * 0.9));
      fill.addColorStop(0, '#fff2b8'); fill.addColorStop(0.3, '#ffb53a'); fill.addColorStop(0.65, '#e5560e'); fill.addColorStop(1, '#8a1604');
      g.fillStyle = fill; g.fillRect(cx - A * 1.3, cy - B * 1.3, A * 2.6, B * 2.6);
      // dark crust turning slowly in spiral arms, so the fire has something to burn through
      for (let arm = 0; arm < 3; arm++) {
        g.beginPath();
        for (let k = 0; k <= 36; k++) {
          const r = 0.04 + (k / 36) * 1.0, ang = arm * 2.094 + r * 3.4 - t * 0.0007;
          const x = cx + Math.cos(ang) * A * r, y = cy + Math.sin(ang) * B * r;
          if (k) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.strokeStyle = 'rgba(70,8,0,0.38)'; g.lineWidth = Math.max(3, A * 0.2); g.lineCap = 'round'; g.stroke();
      }
      g.globalCompositeOperation = 'lighter';
      // cells of molten fire carried round by the swirl (the middle turns faster than the rim), swelling and dimming as they go
      for (const c of cells) {
        const ang = c.a0 + t * 0.0009 * (1.7 - c.rf) , pulse = 0.6 + 0.4 * Math.sin(t * 0.003 + c.seed);
        const x = cx + Math.cos(ang) * A * c.rf * 0.92, y = cy + Math.sin(ang) * B * c.rf * 0.92 + Math.sin(t * 0.002 + c.seed) * B * 0.03;
        const rr = A * c.size * (0.8 + 0.4 * pulse);
        const hot = 0.5 + 0.5 * Math.sin(t * 0.0021 + c.seed * 3);
        const cg = g.createRadialGradient(x, y, 0, x, y, rr);
        cg.addColorStop(0, `rgba(255,${200 + Math.floor(hot * 50)},${90 + Math.floor(hot * 90)},${0.5 * pulse})`); cg.addColorStop(0.5, `rgba(255,120,20,${0.22 * pulse})`); cg.addColorStop(1, 'rgba(200,40,0,0)');
        g.fillStyle = cg; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
      }
      // bubbles rising in it: each swells, thins to a bright skin, and bursts
      if (Math.random() < 0.45 && bubbles.length < 26) { const u = Math.random() * Math.PI * 2, v = Math.sqrt(Math.random()) * 0.88; bubbles.push({ u, v, born: t, life: 700 + Math.random() * 900, r: A * (0.05 + Math.random() * 0.13) }); }
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i], p = (t - b.born) / b.life;
        if (p >= 1.25) { bubbles.splice(i, 1); continue; }
        const x = cx + Math.cos(b.u) * A * b.v, y = cy + Math.sin(b.u) * B * b.v - p * B * 0.08;
        if (p < 1) {
          const rr = b.r * (0.25 + 0.75 * ease(p));
          const bg = g.createRadialGradient(x, y, rr * 0.2, x, y, rr);
          bg.addColorStop(0, 'rgba(255,120,20,0.05)'); bg.addColorStop(0.8, `rgba(255,190,70,${0.3 * (1 - p * 0.4)})`); bg.addColorStop(1, `rgba(255,245,190,${0.8 * (1 - p * 0.3)})`);
          g.fillStyle = bg; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
          g.strokeStyle = `rgba(255,240,170,${0.6 * (1 - p * 0.5)})`; g.lineWidth = 1.2; g.stroke();
        } else {
          const q = (p - 1) / 0.25, rr = b.r * (1 + q * 0.9);   // the burst: a bright ring flung outward, and gone
          g.strokeStyle = `rgba(255,235,160,${0.7 * (1 - q)})`; g.lineWidth = 2 * (1 - q) + 0.5; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke();
        }
      }
      const core = g.createRadialGradient(cx, cy, 0, cx, cy, A * 0.7);
      core.addColorStop(0, 'rgba(255,250,215,0.5)'); core.addColorStop(1, 'rgba(255,200,80,0)');
      g.fillStyle = core; g.fillRect(cx - A, cy - B, A * 2, B * 2);
      g.restore();
      // the rim burns
      trace(pts); g.shadowColor = '#ff5a00'; g.shadowBlur = 24; g.strokeStyle = `rgba(255,226,150,${0.95 * fade})`; g.lineWidth = 3.2; g.stroke(); g.shadowBlur = 0;
      g.strokeStyle = `rgba(120,30,5,${0.8 * fade})`; g.lineWidth = 7; g.globalCompositeOperation = 'destination-over'; trace(pts); g.stroke(); g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 3; i++) { const [x, y] = pts[Math.floor(Math.random() * N)]; embers.push({ x, y, vx: (x - cx) / A * (0.4 + Math.random() * 0.8), vy: -0.4 - Math.random() * 1.2, life: 1, size: 1 + Math.random() * 2.4 }); }
      return pts;
    };

    const draw = (now: number) => {
      const t = now - t0;
      g.clearRect(0, 0, W, H);
      const tc = t - HOLD_MS;
      if (tc < 0) { compose(); raf = requestAnimationFrame(draw); return; }
      const open = ease((tc - CRACK_MS) / OPEN_MS);                 // 0 to 1 while the line widens into the gate
      const reveal = ease((tc - CRACK_MS - OPEN_MS - STAND_MS) / REVEAL_MS);
      const shake = tc < CRACK_MS + OPEN_MS * 0.6 ? Math.min(1, tc / 500) * 2.4 : 0;
      box.style.transform = shake ? `translate(${(Math.random() - 0.5) * shake}px, ${(Math.random() - 0.5) * shake}px)` : '';

      // the gate: as wide as `open` allows, and (once the standing moment has passed) growing until it is the whole picture
      const grow = 1 + reveal * 7;
      const A = lerp(1.5, halfW, open) * grow, B = lerp(halfH * 0.18, halfH, Math.min(1, open * 1.5)) * grow;
      const fade = 1 - ease(reveal * 1.6 - 0.1);
      let pts: [number, number][];
      if (reveal > 0) {
        img.style.opacity = '1';
        const edgeNow = outline(A, B, t);
        clipNow = reveal >= 1 ? 'all' : edgeNow;
        img.style.clipPath = reveal >= 1 ? 'none' : 'polygon(' + edgeNow.map(([x, y]) => `${x}px ${y}px`).join(',') + ')';
      }
      if (reveal < 1) {
        pts = portal(A, B, t, Math.max(open, 0.05), reveal > 0 ? Math.max(0, fade) * 0.9 + 0.1 * (1 - reveal) : 1);
        void pts;
        // the tendrils of flame curling off the sides, near the middle, appearing as the gate opens and drawn in as the picture takes over
        const ta = ease((open - 0.3) / 0.5) * (1 - ease(reveal * 2));
        if (ta > 0.02) for (const tn of tendrils) tendril(A, B, tn, t, ta);
        const sa = ease((open - 0.25) / 0.55) * (1 - ease(reveal * 2));
        if (sa > 0.02) for (const sp of spikes) spike(A, B, sp, t, sa, Math.min(1, 0.25 + 0.75 * ease((open - 0.25) / 0.6)));
      }
      compose();
      for (const e of embers) { e.x += e.vx; e.y += e.vy; e.vy += 0.012; e.life -= 0.016; }
      for (let i = embers.length - 1; i >= 0; i--) if (embers[i].life <= 0) embers.splice(i, 1);
      for (const e of embers) { g.fillStyle = `rgba(255,${120 + Math.floor(e.life * 100)},40,${Math.max(0, e.life)})`; g.beginPath(); g.arc(e.x, e.y, e.size, 0, Math.PI * 2); g.fill(); }
      if (reveal >= 1 && embers.length === 0) { box.style.transform = ''; g.clearRect(0, 0, W, H); compose(); setPhase('done'); const done = onEndRef.current; onEndRef.current = null; done?.(); return; }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); box.style.transform = ''; };
  }, [loaded, glimpse.before, playId]);

  const replay = () => { if (phase === 'playing' || recording) return; setPlayId((n) => n + 1); };
  const saveVideo = () => {
    const box = frame.current;
    if (!box || recording || phase !== 'done') return;
    const mime = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime) return;
    const canvas2 = document.createElement('canvas'); canvas2.width = box.clientWidth; canvas2.height = box.clientHeight;
    const ctx = canvas2.getContext('2d') as CanvasRenderingContext2D;
    recRef.current = { canvas: canvas2, ctx };
    setRecording(true);
    const recorder = new MediaRecorder(canvas2.captureStream(30), { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const parts: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) parts.push(e.data); };
    recorder.onstop = () => {
      recRef.current = null;
      const blob = new Blob(parts, { type: mime.split(';')[0] });
      void saveBlob(blob, fileName.replace(/\.png$/i, mime.startsWith('video/mp4') ? '.mp4' : '.webm'), name).finally(() => setRecording(false));
    };
    recorder.start();
    // it is played again from the start while it is recorded, and stopped a moment after the finish
    onEndRef.current = () => setTimeout(() => recorder.stop(), 700);
    setPlayId((n) => n + 1);
  };

  return (
    <figure className="em-reveal">
      <div className="em-reveal-actions">
        <ScrollRow label="Picture options">
          {!!glimpse.before && <button type="button" className="em-btn em-btn-ghost" disabled={phase !== 'done' || recording} onClick={replay}>REPLAY</button>}
          <button type="button" className="em-btn em-btn-ghost" onClick={() => void downloadImage(glimpse.url, fileName)}>SAVE</button>
          {canRecord && !!glimpse.before && <button type="button" className="em-btn em-btn-ghost" disabled={phase !== 'done' || recording} onClick={saveVideo}>{recording ? 'RECORDING…' : 'SAVE VIDEO'}</button>}
          <button type="button" className="em-btn em-btn-ghost" onClick={() => void shareImage(glimpse.url, fileName, name)}>SHARE</button>
        </ScrollRow>
      </div>
      <div className="em-reveal-frame" ref={frame} onClick={() => setBig(true)} role="button" aria-label={`${name}: tap to enlarge`}>
        {glimpse.before && <img ref={before} className="em-reveal-before" src={glimpse.before} alt="" draggable={false} crossOrigin="anonymous" />}
        <img ref={after} className="em-reveal-after" src={glimpse.url} alt={`${name}, as it might stand in the realm`} draggable={false} crossOrigin="anonymous" onLoad={() => setLoaded(true)} />
        <canvas ref={canvas} className="em-reveal-portal" aria-hidden="true" />
        {glimpse.discovered && <span className="em-discovered-by">FIRST GLIMPSED BY {(by ?? 'A TRAVELLER').toUpperCase()}</span>}
      </div>
      {big && createPortal(
        <div className="em-lightbox" role="dialog" aria-label={`${name}, full size`} onClick={() => setBig(false)}>
          <img src={glimpse.url} alt={`${name}, as it might stand in the realm`} />
          <button type="button" className="em-lightbox-x" aria-label="Close">×</button>
        </div>,
        document.body,
      )}
      <figcaption>
        <b>{name}</b>
        {glimpse.credit && glimpse.credit.photo && glimpse.credit.author !== 'Google' && (
          <small>Made from “{glimpse.credit.photo}” by {glimpse.credit.author}, {glimpse.credit.license}, via <a href={glimpse.credit.page} target="_blank" rel="noreferrer">its page</a>. Shared under the same license.</small>
        )}
        {glimpse.credit?.author === 'Google' && <small>Made from Google Street View imagery. The original is not kept.</small>}
      </figcaption>
    </figure>
  );
}

/** A bar that fills while the picture is being made. The server does not report its progress, so it fills toward the end the way a typical wait goes (a big city takes longer), and waits at the end until the picture arrives. */
function GlimpseProgress({ long }: { long: boolean }) {
  const [p, setP] = useState(0.02);
  useEffect(() => {
    const t0 = performance.now(), tau = long ? 38 : 20;
    const timer = window.setInterval(() => setP(Math.min(0.96, 1 - Math.exp(-((performance.now() - t0) / 1000) / tau))), 250);
    return () => window.clearInterval(timer);
  }, [long]);
  return (
    <div className="em-progress-wrap">
      <div className="em-progress" role="progressbar" aria-label="The picture is being made" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}><i style={{ width: `${Math.round(p * 100)}%` }} /></div>
      <p className="em-fine em-wave-note">THE RIFT OPENS… {Math.round(p * 100)}%</p>
    </div>
  );
}
