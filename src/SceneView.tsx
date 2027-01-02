import { createPortal } from 'react-dom';
import PinchZoom from './PinchZoom';
import { createFire } from './lib/portalFx';
import { downloadImage, printBlob, saveBlob, shareBlob, shareImage } from './lib/save';
import { framed } from './lib/frame';
import { CRYSTAL_RESTING, CRYSTAL_TODAY, streetPhoto } from './lib/streetCache';
import { streetViewPictureUrl } from './lib/streetUrl';
import Coin from './Coin';
import Padlock from './Padlock';
import { useEffect, useMemo, useRef, useState } from 'react';
import { glimpseCost, hasTownLegend, sceneFor } from './lib/scenes';
import { loreFor } from './lib/loreText';
import { kindTitle, readableInk, type Province } from './lib/lore';
import { db } from './lib/account';
import { GLIMPSE_MESSAGES, peekGlimpseCost, requestGlimpse, type Glimpse } from './lib/glimpse';
import { buzz } from './lib/haptics';
import CombatScreen from './CombatScreen';
import RiftBar from './RiftBar';
import { finishRun, startRun, type RunStart } from './lib/clear';
import { showXp } from './lib/xp';
import { STARTING_ARSENAL, planFor, worthFor, type Arsenal } from './lib/combat/data';
import { applyLoadout } from './lib/loadout';
import { lootNameIn } from './lib/loot';

interface Props {
  spot: { id: string; name: string; real: string; kind: string; note: string; lat: number; lng: number; pic?: string; trade?: boolean; };
  province: Province;
  icon: string;
  /** Not yet discovered: the icon is drawn hollow, as on the map's first card. */
  unseen?: boolean;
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
  /** Opens the Town Atlas of the city this place belongs to. */
  onTownLegend: () => void;
  /** The building style the place is rendered in (from where it lies on the map); null for the older layout. */
  style?: string | null;
  /** This city's gates are cleared (the fogged city may be entered). */
  gateCleared?: boolean;
  /** This place may become a vacation hearth (it has been discovered in person, glimpsed and purged, and the rules are met): ESTABLISH HEARTH shows. */
  /** The place's line (its state, realm and land), shown under its title and kind on the legend card. */
  placeLineText?: string;
  vacationOffer?: boolean;
  onEstablish?: () => void;
  /** The hearth's own card: ENTER (to the house) in place of PURGE. */
  onEnter?: () => void;
  /** This place was glimpsed (and paid for) before. */
  already?: boolean;
  /** This place was purged already. */
  purged?: boolean;
  /** What a purge of a place not yet visited holds back until it is (empty once the place is discovered). */
  heldSpoils?: string;
  /** Begins the fight for a place already glimpsed (the card was opened without the picture yet in hand). */
  onPurge?: () => void;
  /** The Town Atlas of this city is owned: the gates open at any time, glimpse or not. */
  atlasOwned?: boolean;
  easyHearth?: boolean;
  /** A town within a city whose gates are open: it has none of its own (no CLEAR GATES, no dragon). */
  noGates?: boolean;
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

/** The scene of a place: its story, the glimpse (the paid picture of it, arriving on a wave out of the real photograph) and, for a city, the Town Atlas. */
export default function SceneView({ unseen = false, noGates = false, placeLineText = '', vacationOffer = false, onEstablish, onEnter, already = false, style = null, purged = false, heldSpoils = '', onPurge, atlasOwned = false, easyHearth = true, autoPurge = false, onGlimpsed, level = 0, homeCity = false, spot, province, icon, signedIn, onNeedsAccount, onSpent, onCleared, onFoggedCity, onHearth, onClose }: Props) {
  // the written lore of the place if it has some (the larger cities and the best-known sites), otherwise the general lines for its kind
  const [written, setWritten] = useState<string[] | null>(null);
  useEffect(() => { let live = true; void loreFor(spot.id, spot.name).then((l) => { if (live) setWritten(l); }); return () => { live = false; }; }, [spot.id, spot.name]);
  const lines = written ?? sceneFor(spot.name, spot.kind, province.id, spot.trade);
  // an address somebody has already pictured costs 100, not 400: asked of the server (which knows) when the card of an address opens
  const [peeked, setPeeked] = useState<number | null>(null);
  useEffect(() => { setPeeked(null); if (!signedIn || !spot.id.startsWith('a:')) return; let live = true; void peekGlimpseCost({ id: spot.id, name: spot.name, kind: spot.kind, lat: spot.lat, lng: spot.lng, province: province.id }).then((v) => { if (live && v !== null) setPeeked(v * 100); }); return () => { live = false; }; }, [signedIn, spot.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const cost = peeked ?? glimpseCost(spot.kind, spot.id);
  const [state, setState] = useState<'idle' | 'working' | 'ready'>('idle');
  const [glimpse, setGlimpse] = useState<Glimpse | null>(null);
  const [problem, setProblem] = useState('');
  // already glimpsed (paid for before): the button then shows no price, only an open lock
  const [owned, setOwned] = useState(!!already);
  /** Whether it is known yet if this place was glimpsed before: until it is, a loading bar stands where the buttons will be (no lock that then unlocks). */
  const [known, setKnown] = useState(!signedIn || !!already);
  useEffect(() => { if (already) { setOwned(true); setKnown(true); } }, [already]);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void (async () => { try { const { data: u } = await db().auth.getUser(); const id = u.user?.id; if (!id) return; const { data } = await db().from('unlocks').select('place_id').eq('user_id', id).eq('place_id', spot.id).maybeSingle(); if (live && data) setOwned(true); } finally { if (live) setKnown(true); } })();
    return () => { live = false; };
  }, [signedIn, spot.id]);
  // clearing the place: the fight, and what it paid
  const [run, setRun] = useState<RunStart | null>(null);
  const [xpLine, setXpLine] = useState('');
  const [foundSeptims, setFoundSeptims] = useState(0);
  const [paidLine, setPaidLine] = useState('');
  /** Opened by PURGE on a place already glimpsed: nothing of the card, the photograph or the opening is shown, only the loading bar, and then the fight; once the fight is over (or something went wrong) the card is shown as it is. */
  const [fought, setFought] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const look = async () => {
    if (!signedIn) { onNeedsAccount('A GLIMPSE'); return; }
    setProblem(''); setState('working');
    // it can take a minute the first time anyone looks at a place: asking again is free
    for (let attempt = 0; attempt < 40 && alive.current; attempt++) {
      const r = await requestGlimpse({ id: spot.id, name: spot.real || spot.name, kind: spot.kind, lat: spot.lat, lng: spot.lng, province: province.id, style });
      if (!alive.current) return;
      if (r.kind === 'ready') { buzz('success'); setGlimpse(r.glimpse); setState('ready'); setOwned(true); setKnown(true); onGlimpsed?.(spot.id); if (r.glimpse.charged) onSpent(); return; }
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

  const gated = !noGates && hasTownLegend(spot.kind);
  // between PURGE being pressed and the fight screen coming up: a bar stands in the card
  const [starting, setStarting] = useState(false);
  const clearOut = async () => {
    if (!glimpse || starting) return;
    setProblem(''); setPaidLine(''); setStarting(true);
    const r = await startRun({ id: spot.id, kind: spot.kind });
    setStarting(false);
    if (!r.ok) { setProblem(r.reason === 'cleared' ? 'YOU HAVE ALREADY PURGED THIS PLACE' : r.reason === 'locked' ? 'GLIMPSE THE PLACE FIRST' : 'THE FIGHT COULD NOT BEGIN: TRY AGAIN'); return; }
    setRun(r.run);
  };
  const [heldLoot, setHeldLoot] = useState('');
  const hush = autoPurge && !fought && !problem;
  const lootName = (id: string) => lootNameIn(id, province.id);
  const worth = run?.worth ?? worthFor(spot.kind, 10);

  return (
    <div className="em-scene-back" role="dialog" aria-modal="true" aria-label={`${spot.name}: its story`} onClick={onClose}>
      <article className="em-scene" style={{ ['--prov' as string]: readableInk(province) }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="em-card-x" onClick={onClose} aria-label="Close">×</button>
        {hush ? null : state === 'ready' && glimpse ? (
          <Reveal glimpse={glimpse} name={spot.name} instant={autoPurge} streetAt={{ id: spot.id, lat: spot.lat, lng: spot.lng, owned: !glimpse.charged }} />
        ) : (
          <>
            <div className={unseen ? 'em-card-icon em-unseen' : 'em-card-icon'} dangerouslySetInnerHTML={{ __html: icon }} />
            <h2 translate="no">{spot.name}</h2>
            <p className="em-card-kind">{kindTitle(spot.kind, province.id, spot.real)}</p>
            {placeLineText && <p className="em-card-blurb">{placeLineText}</p>}
            <div className="em-scene-lore">{lines.map((l, i) => <p key={i}>{l}</p>)}</div>
          </>
        )}
        {(starting || (hush && !run && state === 'ready')) && <RiftBar />}
        {!starting && !(hush && state === 'ready') && (state === 'working' || (hush && !run) || (!known && state === 'idle')) && <GlimpseProgress long={state === 'working' && (spot.kind === 'crest' || spot.kind === 'town')} fast={state !== 'working' && !hush} />}
        {paidLine && <p className="em-fine">{paidLine}</p>}
        {xpLine && <p className="em-fine">{xpLine}</p>}
        {foundSeptims > 0 && <p className="em-fine em-found">Found <Coin size={15} /> {foundSeptims}!</p>}
        {run && glimpse && (
          <CombatScreen enchants={run.enchants as never} held={heldLoot || heldSpoils} title={spot.name} imageUrl={glimpse.url} plan={spot.pic === 'hearth' && easyHearth ? { worth, enemies: ['rathide'], boss: null, waves: [3], total: 3, exact: true } : planFor(spot.id, noGates ? 'village' : spot.kind, worth, province.id)} spawns={{ horizon: 0.56, points: [], buildingM: 20 }} tags={glimpse.spawns ?? null} arsenal={applyLoadout({ ...STARTING_ARSENAL, ...(run.arsenal as Arsenal) }).arsenal} spell={applyLoadout({ ...STARTING_ARSENAL, ...(run.arsenal as Arsenal) }).spell} dual={run.pack.dual} pair={!!run.pack.pair} level={level} homeCity={homeCity} potions={run.pack.potions} shouts={run.pack.shouts}
            onDone={async (res) => {
              const end = await finishRun(run.runId, res.won, province.id, spot.kind, res.potionsUsed, res.shoutsUsed, res.kills);
              if (end?.septims) { setFoundSeptims(end.septims); onSpent(); }   // (septims found with the loot: a surprise, shown at the bottom of the spoils)
              if (res.potionsUsed || res.shoutsUsed) onSpent();   // (what was drunk or shouted is gone from the pack: the count shows it)
              if (end?.xp) showXp(end.xp);
              if (end && end.xp) setXpLine('+' + end.xp.toFixed(1) + ' XP FOR THE FIGHT');
              if (res.won) { onCleared(spot.id); buzz('success'); } else buzz('warn');
              if (res.won && end?.loot && !end.paid) setHeldLoot(Object.entries(end.loot).map(([id, n]) => `${n} ${lootName(id)}`).join(', '));   // (the spoils that are really waiting, not the range the card promised)
              if (res.won && end?.loot) setPaidLine(`${end.paid ? 'LOOT: ' : 'HELD UNTIL YOU VISIT IN PERSON: '}${Object.entries(end.loot).map(([id, n]) => `${n} ${lootName(id).toUpperCase()}`).join(', ')}`);
            }}
            onExit={() => { setRun(null); setFought(true); }} />
        )}
        {problem && <p className="em-note">{problem}</p>}
        {!hush && known && <div className="em-card-buttons em-scene-buttons">
          {state !== 'ready' && (
            <button type="button" className="em-btn em-glimpse-btn" disabled={state === 'working'} onClick={() => void look()} title="See this place as it might stand in the realm">
              {state === 'working' ? <span className="em-glimpsing">GLIMPSING…</span> : owned ? <span className="em-nowrap">GLIMPSE <Padlock open size={14} /></span> : <><span className="em-nowrap">GLIMPSE <Padlock size={14} /></span>{cost > 0 ? <span className="em-nowrap"><Coin size={13} /> {cost}</span> : <span className="em-nowrap">FREE</span>}</>}
            </button>
          )}
          {state !== 'ready' && state !== 'working' && owned && !purged && onPurge && <button type="button" className={'em-btn' + (gated ? ' em-btn-two' : '')} onClick={onPurge}>{gated ? <><span>CLEAR</span><span>GATES</span></> : 'PURGE'}</button>}
          {gated && onFoggedCity && (atlasOwned || purged) && (
            <button type="button" className="em-btn em-btn-two" onClick={() => { if (state === 'ready' || atlasOwned) onFoggedCity(); else setProblem(state === 'working' ? 'THE GLIMPSE IS STILL OPENING' : 'GLIMPSE THE CITY FIRST: THEN ITS TOWN ATLAS OPENS'); }} title="Through the gates to the map of the city, once the gate is cleared (or the Town Atlas is yours)"><span>ENTER</span><span>GATES</span></button>
          )}
          {state === 'ready' && (spot.pic === 'hearth' && onEnter && purged
            ? <button type="button" className="em-btn" onClick={onEnter}>ENTER</button>
            : purged
            ? (gated ? null : <button type="button" className="em-btn em-btn-ghost em-subdued" disabled>PURGED</button>)
            : <button type="button" className={'em-btn' + (gated ? ' em-btn-two' : '')} onClick={() => void clearOut()}>{gated ? <><span>CLEAR</span><span>GATES</span></> : 'PURGE'}</button>)}
          {state === 'ready' && vacationOffer && onEstablish && <button type="button" className="em-btn em-btn-ghost" onClick={onEstablish} title="Make a house of your own here (it costs a mix of loot)">ESTABLISH HEARTH</button>}
          {state === 'ready' && spot.kind === 'house' && onHearth && <button type="button" className="em-btn em-btn-ghost" onClick={onHearth} title="Make this address your home hearth">ESTABLISH HEARTH</button>}
        </div>}
      </article>
    </div>
  );
}

/** The picture arriving: a wave of light rolls out from the middle, and the real photograph of the place dissolves into the realm's version of it. */
/** The photograph holds a moment, then a rift tears open in it like the gate of Oblivion: cracks of white fire fan out from the middle, the picture rips open along a jagged edge, a red-gold vortex
 *  of fire turns inside, throws embers, and fades to show the realm's own picture beneath. */
const HOLD_MS = 1100, GROW_MS = 4400, FLASH_MS = 140, RECEDE_MS = 700;
const ease = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
export function Reveal({ glimpse: glimpse0, name, instant = false, caption, streetAt, onEnlarge }: { /** Opens the picture some other way than the plain full-size view. */ onEnlarge?: () => void; glimpse: Glimpse; name: string; instant?: boolean; /** Words to stand under the picture in place of the usual ones. */ caption?: React.ReactNode; /** Where the place is, when its picture was made from Street View (the photograph is not kept by us: for the replay it is kept on this device, and asked for again only within the limits). */ streetAt?: { id: string; lat: number; lng: number; owned: boolean } }) {
  const [street, setStreet] = useState<{ url: string | null; note?: string } | null>(null);
  const wantsStreet = !glimpse0.before && glimpse0.credit?.author === 'Google' && !!streetAt;
  useEffect(() => {
    if (!wantsStreet || !streetAt) return;
    let off = false;
    void streetPhoto(streetAt.id, streetAt.owned, () => streetViewPictureUrl({ lat: streetAt.lat, lng: streetAt.lng })).then((r) => { if (!off) setStreet({ url: r.kind === 'photo' ? r.url : null, note: r.kind === 'cooling' ? CRYSTAL_RESTING : r.kind === 'limit' ? CRYSTAL_TODAY : undefined }); });
    return () => { off = true; };
  }, [wantsStreet, streetAt?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const glimpse = useMemo(() => ({ ...glimpse0, before: glimpse0.before ?? street?.url ?? undefined }), [glimpse0, street?.url]);
  const instantRef = useRef(instant);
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

  // The gate of Oblivion: a thin line of light cracks the photograph open and the portal opens at one steady pace, churning with fire and reaching out with fingers of electric flame, until
  // it swallows the whole picture; the screen goes white for a split second, then the portal quickly recedes and closes, and the realm's own picture is left.
  useEffect(() => {
    const box = frame.current, img = after.current, cv = canvas.current;
    if (!loaded || !box || !img || !cv) return;
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // a place already glimpsed opens on its ORIGINAL photograph each time (the one kept on the device, or asked for within the day's gates): the finished picture is held back until that is known, then the portal opens on it
    if (wantsStreet && street === null && !(instantRef.current && playId === 0)) { img.style.opacity = '0'; return; }
    if (still || (instantRef.current && playId === 0) || !glimpse.before) { img.style.opacity = '1'; img.style.clipPath = 'none'; setPhase('done'); return; }
    setPhase('playing'); img.style.opacity = '0'; img.style.clipPath = 'none';
    let clipNow: [number, number][] | 'all' | null = null; // what shows of the new picture (for the video)
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = box.clientWidth, H = box.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.scale(dpr, dpr);
    const cx = W * 0.5, cy = H * 0.52;
    const N = 90;
    const jag = Array.from({ length: N }, () => 0.94 + 0.12 * Math.random());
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

    const fx = createFire();
    const portal = (A: number, B: number, t: number, dt: number, o: number, fade: number) => {
      const pts = outline(A, B, t);
      // the glow it throws on the air
      const halo = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(A, B) * 1.9);
      halo.addColorStop(0, `rgba(255,140,30,${0.5 * o * fade})`); halo.addColorStop(0.5, `rgba(200,50,5,${0.2 * o * fade})`); halo.addColorStop(1, 'rgba(120,10,0,0)');
      g.fillStyle = halo; g.fillRect(0, 0, W, H);
      g.save(); trace(pts); g.clip();
      fx.interior(g, cx, cy, A, B, t, fade);
      g.globalCompositeOperation = 'lighter';
      g.restore();
      // the rim burns, and flames leap from it
      trace(pts); g.shadowColor = '#ff5a00'; g.shadowBlur = 22; g.strokeStyle = `rgba(255,226,150,${0.9 * fade})`; g.lineWidth = 2.6; g.stroke(); g.shadowBlur = 0;
      fx.flames(g, cx, cy, A, B, t, dt, 0.5 * o * fade, 1);
      return pts;
    };

    let last = performance.now();
    const draw = (now: number) => {
      const t = now - t0, dt = Math.min(60, now - last); last = now;
      g.clearRect(0, 0, W, H);
      const tc = t - HOLD_MS;
      if (tc < 0) { compose(); raf = requestAnimationFrame(draw); return; }
      // one steady opening: s climbs at an even pace from the crack until the gate has swallowed the screen
      const s = Math.min(1, tc / GROW_MS);
      const tr = tc - GROW_MS - FLASH_MS;                        // the time since the white flash let go
      const q = tr > 0 ? Math.min(1, tr / RECEDE_MS) : 0;        // 0 to 1 while the gate recedes
      const growing = tc < GROW_MS;
      const sz = growing ? s : tr > 0 ? Math.pow(1 - ease(q), 1.2) : 1;   // how big the gate is
      box.style.transform = growing && s < 0.9 ? `translate(${(Math.random() - 0.5) * Math.min(1, tc / 500) * 2.2}px, ${(Math.random() - 0.5) * Math.min(1, tc / 500) * 2.2}px)` : '';
      const A = W * (0.004 + 0.9 * Math.pow(sz, 1.5)), B = H * (0.07 + 0.78 * Math.pow(sz, 0.8)) * (tr > 0 ? Math.min(1, sz * 3) : 1);
      const showNew = !growing;
      if (showNew) { img.style.opacity = '1'; img.style.clipPath = 'none'; clipNow = 'all'; }
      const o = ease(Math.min(1, sz / 0.3));
      let white = growing ? ease((s - 0.86) / 0.14) : tr > 0 ? 1 - ease(q * 2.2) : 1;
      if (q >= 1) white = 0;
      if (!(q >= 1)) {
        portal(A, B, t, dt, Math.max(o, 0.05), 1);
        const fa = growing ? ease((s - 0.1) / 0.22) * (1 - ease((s - 0.62) / 0.28)) : 0;
        fx.fingers(g, cx, cy, A, B, W, t, Math.min(1, 0.15 + 0.85 * ease((s - 0.1) / 0.5)), fa);
      } else {
        fx.flames(g, cx, cy, 1, 1, t, dt, 0, 1);
      }
      if (white > 0.002) { g.fillStyle = `rgba(255,252,240,${white})`; g.fillRect(0, 0, W, H); }
      compose();
      if (q >= 1 && fx.alive() === 0) { box.style.transform = ''; g.clearRect(0, 0, W, H); compose(); setPhase('done'); const done = onEndRef.current; onEndRef.current = null; done?.(); return; }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); box.style.transform = ''; };
  }, [loaded, glimpse.before, playId, street]);

  const replay = () => { if (phase === 'playing' || recording) return; setPlayId((n) => n + 1); };
  /** The picture inside the frame the map is wearing (parchment, or none). */
  const framedBlob = async () => framed(await (await fetch(glimpse.url)).blob(), glimpse.discovered ? 'FIRST GLIMPSED BY ' + (by ?? 'A TRAVELLER').toUpperCase() : undefined);
  const saveFramed = async () => { try { const b = await framedBlob(); await saveBlob(b, b.type === 'image/jpeg' ? fileName.replace(/\.png$/, '.jpg') : fileName, name); } catch { await downloadImage(glimpse.url, fileName); } };
  const shareFramed = async () => { try { await shareBlob(await framedBlob(), fileName, name); } catch { await shareImage(glimpse.url, fileName, name); } };
  const printFramed = async () => { try { if (!printBlob(await framedBlob())) window.alert('Allow pop-ups to print'); } catch { /* not possible */ } };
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
        <div className="em-reveal-row" role="group" aria-label="Picture options">
          {!!glimpse.before && <button type="button" className="em-btn em-btn-ghost" disabled={phase !== 'done' || recording} onClick={replay}>REPLAY</button>}
          <button type="button" className="em-btn em-btn-ghost" onClick={() => void saveFramed()}>SAVE</button>
          <button type="button" className="em-btn em-btn-ghost" onClick={() => void printFramed()}>PRINT</button>
          {canRecord && !!glimpse.before && <button type="button" className="em-btn em-btn-ghost" disabled={phase !== 'done' || recording} onClick={saveVideo}>{recording ? 'RECORDING…' : 'SAVE VIDEO'}</button>}
          <button type="button" className="em-btn em-btn-ghost em-share-ico" aria-label="Share" title="Share" onClick={() => void shareFramed()}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></button>
        </div>
      </div>
      <div className="em-reveal-frame" ref={frame} onClick={() => (onEnlarge ? onEnlarge() : setBig(true))} role="button" aria-label={`${name}: tap to enlarge`}>
        {glimpse.before && <img ref={before} className="em-reveal-before" src={glimpse.before} alt="" draggable={false} crossOrigin="anonymous" />}
        <img ref={after} className="em-reveal-after" src={glimpse.url} alt={`${name}, as it might stand in the realm`} draggable={false} crossOrigin="anonymous" onLoad={() => setLoaded(true)} />
        <canvas ref={canvas} className="em-reveal-portal" aria-hidden="true" />
        {glimpse.discovered && <span className="em-discovered-by">FIRST GLIMPSED BY {(by ?? 'A TRAVELLER').toUpperCase()}</span>}
      </div>
      {big && createPortal(
        <div className="em-lightbox" role="dialog" aria-label={`${name}, full size`}>
          <PinchZoom src={glimpse.url} alt={`${name}, as it might stand in the realm`} onTap={() => setBig(false)} />
          <div className="em-lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Share this picture" title="Share" onClick={() => void shareImage(glimpse.url, fileName, name)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></button>
            <button type="button" aria-label="Close" onClick={() => setBig(false)}>×</button>
          </div>
        </div>,
        document.body,
      )}
      {street?.note && <p className="em-fine" role="status">{street.note}</p>}
      {caption ? <figcaption>{caption}</figcaption> : <figcaption>
        <b>{name}</b>
        {glimpse.credit && glimpse.credit.photo && glimpse.credit.author !== 'Google' && (
          <small>Made from “{glimpse.credit.photo}” by {glimpse.credit.author}, {glimpse.credit.license}, via <a href={glimpse.credit.page} target="_blank" rel="noreferrer">its page</a>. Shared under the same license.</small>
        )}
        {glimpse.credit?.author === 'Google' && <small>Made from Google Street View imagery. The original is not kept.</small>}
      </figcaption>}
    </figure>
  );
}

/** A bar that fills while the picture is being made. The server does not report its progress, so it fills toward the end the way a typical wait goes (a big city takes longer), and waits at the end until the picture arrives. */
export function GlimpseProgress({ long, fast = false }: { long: boolean; fast?: boolean }) {
  const [p, setP] = useState(0.02);
  useEffect(() => {
    const t0 = performance.now(), tau = fast ? 1.2 : long ? 38 : 20;
    const timer = window.setInterval(() => setP(Math.min(0.96, 1 - Math.exp(-((performance.now() - t0) / 1000) / tau))), 250);
    return () => window.clearInterval(timer);
  }, [long, fast]);
  return (
    <div className="em-progress-wrap">
      <div className="em-progress" role="progressbar" aria-label="The picture is being made" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}><i style={{ width: `${Math.round(p * 100)}%` }} /></div>
      <p className="em-fine em-wave-note">THE RIFT OPENS… {Math.round(p * 100)}%</p>
    </div>
  );
}
