import { distanceMeters } from './lib/geo';
import { purgedTag } from './lib/purge';
import Proclaim from './Proclaim';
import { STARTER } from './lib/starter';
import Coin from './Coin';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Spot } from './App';
import { CHARACTER_TYPES, deleteAccount, type Account } from './lib/account';
import { levelInfo } from './lib/points';
import { enemyById, lootRangeFor, planFor, worthFor } from './lib/combat/data';
import { ShopBody } from './Shop';
import { Emblem, Quill } from './Sigil';
import { voiceAvailable } from './lib/voice';
import { hapticsAvailable } from './lib/haptics';
import { glyph, glyphForCategory } from './lib/glyphs';
import { crestSvg } from './lib/crests';
import { kindTitle, oldTongue } from './lib/lore';
import { LOOT, lootNameIn } from './lib/loot';

type Tab = 'quests' | 'inventory' | 'proclaim';

interface Props {
  account: Account;
  /** The places discovered, newest last, as marks the map can open. */
  found: Spot[];
  cleared: Set<string>;
  /** Whether a place has gates, and whether they are shut (App.tsx). */
  gatesOf: (s: Spot) => 'shut' | 'open' | 'none';
  /** The place whose card is open on the map, for the Herald to share. */
  selected: Spot | null;
  onOpenSpot: (s: Spot) => void;
  onAccount: () => void;
  onShop: () => void;
  onBuy: () => void;
  /** Shares a link to where the map is now. */
  onShareMap: () => void;
  /** The search for a city, a keep or a waterfall (it sits above the tabs, off the map). */
  query: string;
  onQuery: (q: string) => void;
  /** Offered on the empty search field after the hearthstile: the vacation hearths, then the places most recently travelled to. */
  suggested?: string[];
  onSearch: (e: React.FormEvent) => void;
  /** A suggestion from the list under the search was chosen: search for it. */
  onPick: (text: string, picked?: Picked) => void;
  /** AUTO-DISCOVER: following where the phone is and finding places as they are reached. */
  following: boolean;
  onToggleFollow: () => void;
  voiceOn: boolean;
  onToggleVoice: () => void;
  hapticsOn: boolean;
  /** Signed out: the CONSCRIPT button beside the switches, which opens the sign-in. */
  onConscript?: () => void;
  onToggleHaptics: () => void;
  /** Takes the large map to a city. */
  onTryCity: (c: { name: string; lat: number; lng: number }) => void;
  onHouse: () => void;
  /** What the map shows now; and, while a Town Atlas is open, what it shows (null when none is open). */
  nearby: Spot[];
  legendSpots: Spot[] | null;
  legendName: string | null;
  /** A real city's name under the realm's name for it. */
  invent: (name: string, iso: string, at?: { lat: number; lng: number }) => string;
  /** The sigil city under its realm name (the real name is never shown). */
  originName: string | null;
  /** The home as it reads in the realm (its city under its realm's name). */
  homeAddress?: string | null;
  /** Which realm the traveller is in now: the herbs are called by the names of it. */
  region?: string | null;
  /** The places this traveller has had glimpsed, and how far the map is zoomed (the lists put the larger places first when it is far out). */
  glimpsed?: Set<string>;
  zoom?: number;
  /** What the Proclaim tab shares: the link to what the map shows, where that is, and what it is called. */
  mapLink?: () => string;
  mapWhere?: () => string;
  /** Opens a place by its id on the map, with its card. */
  onOpenPlaceId?: (id: string) => void;
  /** Takes the map to a neighbourhood whose Viviograph is owned. */
  onOpenGazetteer?: (metroId: string, at: { lat: number; lng: number }) => void;
  /** The map cannot be saved or printed now (haze without the Town Atlas). */
  mapSaveBlocked?: boolean;
  /** Every id the traveller has found (the catalogue cannot name an address or a hearth, so these would otherwise be left out of the found list). */
  seenIds?: Set<string>;
  /** Where the middle of the map is now (for the progress of the city being looked at). */
  mapCenter?: () => { lat: number; lng: number } | null;
  mapTitle?: () => string;
}

/** The cities that welcome a new traveller (free glimpse, an easy first fight), each takes the map there. */
const TRY_CITIES = STARTER;
void (null as unknown as typeof TRY_CITIES_OLD);
const TRY_CITIES_OLD: { name: string; iso: string; lat: number; lng: number }[] = [
  { name: 'Savannah', iso: 'US', lat: 32.08, lng: -81.09 }, { name: 'Kuala Lumpur', iso: 'MY', lat: 3.14, lng: 101.69 }, { name: 'St. Louis', iso: 'US', lat: 38.63, lng: -90.2 }, { name: 'Paris', iso: 'FR', lat: 48.86, lng: 2.35 },
  { name: 'Seattle', iso: 'US', lat: 47.61, lng: -122.33 }, { name: 'Edinburgh', iso: 'GB', lat: 55.95, lng: -3.19 }, { name: 'Cairo', iso: 'EG', lat: 30.04, lng: 31.24 }, { name: 'Kyoto', iso: 'JP', lat: 35.01, lng: 135.77 },
  { name: 'Istanbul', iso: 'TR', lat: 41.01, lng: 28.98 }, { name: 'Rome', iso: 'IT', lat: 41.9, lng: 12.5 }, { name: 'Oslo', iso: 'NO', lat: 59.91, lng: 10.75 }, { name: 'New Orleans', iso: 'US', lat: 29.95, lng: -90.07 },
  { name: 'Mumbai', iso: 'IN', lat: 19.08, lng: 72.88 }, { name: 'Lisbon', iso: 'PT', lat: 38.72, lng: -9.14 }, { name: 'Prague', iso: 'CZ', lat: 50.08, lng: 14.44 }, { name: 'Anchorage', iso: 'US', lat: 61.22, lng: -149.9 },
];

/** A list that shows eight rows and scrolls through the rest. */
function Window({ children, count }: { children: React.ReactNode; count: number }) {
  const ref = useRef<HTMLUListElement | null>(null);
  const [h, setH] = useState<number | null>(null);
  useLayoutEffect(() => {
    const ul = ref.current; if (!ul) return;
    const measure = () => {
      const items = Array.from(ul.children).slice(0, 5) as HTMLElement[];
      if (items.length < 5 || count <= 5) { setH(null); return; }
      const r4 = items[4].getBoundingClientRect();
      const v = Math.ceil(items[3].getBoundingClientRect().bottom - items[0].getBoundingClientRect().top + 0.7 * r4.height);
      setH((p) => (p !== null && Math.abs(p - v) < 2 ? p : v));
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(ul);
    return () => ro.disconnect();
  }, [count]);
  return <ul className="em-ledger-list em-quest-window" ref={ref} style={h ? { height: h } : undefined}>{children}</ul>;
}

const iconOf = (s: Spot, seen: boolean): string => (s.kind === 'crest' ? crestSvg(s.real, s.iso2, seen) : glyph(s.pic ?? (s.kind === 'landmark' ? glyphForCategory(s.note) : s.kind), seen));

/** The foes that hold a place and the spoils it pays. */
export function questOf(s: Spot, ordinary = false): { foes: string; spoils: string } {
  const worth = worthFor(s.kind, 10);
  const plan = planFor(s.id, ordinary ? 'village' : s.kind, worth, s.province);   // (a town with no gates is fought like any place: no dragon)
  const foes = [...plan.enemies.map((e) => enemyById(e).plural), ...(plan.boss ? [enemyById(plan.boss).name] : [])];
  const [lo, hi] = lootRangeFor(worth);
  return { foes: [...new Set(foes)].join(', '), spoils: lo + ' to ' + hi + ' pieces of loot' };
}

/** The privacy and support pages (shown signed in or not). */
function Legal() {
  const base = import.meta.env.BASE_URL;
  return <p className="em-fine em-legal"><a href={base + 'privacy.html'} target="_blank" rel="noreferrer">Privacy policy</a> · <a href={base + 'support.html'} target="_blank" rel="noreferrer">Support</a> · <a href={base + 'age-rating.html'} target="_blank" rel="noreferrer">Age suitability</a></p>;
}

/** Deleting the account: the word DELETE and the serf number, then everything is gone. */
function DeleteLine({ onDeleted }: { onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [word, setWord] = useState('');
  const [serf, setSerf] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (!asking) return <p className="em-delete-line"><button type="button" onClick={() => setAsking(true)}>Delete my account</button></p>;
  return (
    <div className="em-delete" role="alertdialog" aria-label="Delete my account">
      <p><b>Delete your account?</b> Everything is lost for good: your character, level, septims, loot, weapons, the places you have found and your house.</p>
      <label className="em-field">TYPE DELETE<input value={word} autoComplete="off" onChange={(e) => setWord(e.target.value)} /></label>
      <label className="em-field">YOUR SERF NUMBER<input value={serf} inputMode="numeric" maxLength={4} onChange={(e) => setSerf(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
      {note && <p className="em-note">{note}</p>}
      <div className="em-card-buttons">
        <button type="button" className="em-btn em-danger" disabled={busy || word !== 'DELETE' || serf.length !== 4} onClick={async () => { setBusy(true); const r = await deleteAccount(serf); setBusy(false); if (r) setNote(r); else onDeleted(); }}>{busy ? 'DELETING…' : 'DELETE FOREVER'}</button>
        <button type="button" className="em-btn em-btn-ghost" disabled={busy} onClick={() => { setAsking(false); setNote(''); }}>CANCEL</button>
      </div>
    </div>
  );
}

/** The Wayfarer's Ledger: the places found, the traveller's record and what can be shared (the twin of WastelandMaps' Locations, Data and Share tabs). */
/** A suggestion that was chosen: Google's mark for the place, and whether it is a business (whose name is kept as offered). */
export interface Picked { placeId: string; business: boolean }

export default function Ledger({ gatesOf, mapSaveBlocked, seenIds, onOpenPlaceId, onOpenGazetteer, mapCenter, account, found, cleared, onOpenSpot, onAccount, onBuy, query: placeQuery, onQuery, suggested = [], onSearch, onPick, following, onToggleFollow, voiceOn, onToggleVoice, hapticsOn, onToggleHaptics, onConscript, homeAddress, region, onTryCity, originName, nearby, legendSpots, legendName, invent, glimpsed, zoom, mapLink, mapWhere, mapTitle }: Props) {
  const [tab, setTab] = useState<Tab>('quests');
  const tryRow = useRef<HTMLDivElement>(null);
  // the addresses and places Google suggests as you type, a short wait after the last key
  const [tips, setTips] = useState<string[]>([]);
  const picks = useRef(new Map<string, Picked>());   // (what each suggestion offered stands for)
  const [focused, setFocused] = useState(false);
  // only a phone (a touch screen, or a narrow window) gives the whole screen to the typing; on a computer the list drops down right under the field
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse), (max-width: 760px)').matches);
  useEffect(() => { const m = window.matchMedia('(pointer: coarse), (max-width: 760px)'); const f = () => setPhone(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const searchInput = useRef<HTMLInputElement>(null);
  /** Typing an address takes over the screen (the field at the top, the list under it); choosing one, or cancelling, gives the screen back. */
  const endSearch = () => { searchInput.current?.blur(); setFocused(false); };
  useLayoutEffect(() => { if (focused && phone) searchInput.current?.focus(); }, [focused, phone]);
  const tipToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  useEffect(() => {
    const q = placeQuery.trim();
    if (q.length < 3) { setTips([]); return; }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary;
        tipToken.current ??= new AutocompleteSessionToken();
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: tipToken.current });
        if (!cancelled) for (const { placePrediction: p } of suggestions) if (p) picks.current.set(p.text.text, { placeId: p.placeId, business: p.types.some((k) => k === 'establishment' || k === 'point_of_interest') });
        if (!cancelled) setTips(suggestions.map((x) => x.placePrediction?.text.text).filter((x): x is string => !!x).slice(0, 5));
      } catch { if (!cancelled) setTips([]); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [placeQuery]);
  const [view] = useState<'near' | 'found'>('near');
  /** The completed list: the newest first, or the nearest first. */
  const [doneSort, setDoneSort] = useState<'time' | 'dist'>('time');
  const [query] = useState('');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...found].reverse().filter((s) => (!q || s.name.toLowerCase().includes(q) || s.real.toLowerCase().includes(q)));
  }, [found, cleared, query]);
  const type = CHARACTER_TYPES.find((c) => c.id === account.profile?.characterType);
  // what is about: inside an open Town Atlas, that city's places; otherwise what the large map shows
  const shownNear = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (legendSpots ?? nearby).filter((s) => !q || s.name.toLowerCase().includes(q)).slice(0, 80);
  }, [legendSpots, nearby, query]);
  // (every id the traveller has found, not only the ones the map's catalogue can name: an address, a hearth or another place of their own has no catalogue entry, and was left out, so a place found, glimpsed and purged still sat under ACTIVE with its loot 'held')
  const foundIds = useMemo(() => new Set([...found.map((s) => s.id), ...(seenIds ?? [])]), [found, seenIds]);
  // (filled in the lists only once discovered, as on the map and its cards: a glimpse or a purge alone leaves it hollow)
  const discovered = (s: Spot): boolean => !!seenIds?.has(s.id) || s.pic === 'hearth' || s.id.startsWith('a:');
  // the quests of what is about, in four lists: undiscovered ones are AVAILABLE; ACTIVE are the discovered but unfinished, then the purged but undiscovered, then the glimpsed only; COMPLETED are discovered, glimpsed and purged
  const sections = useMemo(() => {
    const far = (zoom ?? 5) < 8;
    const rank = (s: Spot): number => (far ? (s.kind === 'crest' ? 0 : s.kind === 'town' ? 1 : 2) : 0);
    const sorted = [...shownNear].sort((a, b) => rank(a) - rank(b));
    const gl = (s: Spot) => !!glimpsed?.has(s.id), pu = (s: Spot) => cleared.has(s.id), di = (s: Spot) => foundIds.has(s.id);
    const available = sorted.filter((s) => !di(s) && !pu(s) && !gl(s));
    const at = mapCenter?.() ?? (account.home?.lat !== undefined && account.home?.lng !== undefined ? { lat: account.home.lat as number, lng: account.home.lng as number } : null);
    const order = new Map(found.map((s, i) => [s.id, i]));
    const doneRows = sorted.filter((s) => di(s) && gl(s) && pu(s)).sort(doneSort === 'dist' && at
      ? (a, b) => distanceMeters(at, { lat: a.lat, lng: a.lng }) - distanceMeters(at, { lat: b.lat, lng: b.lng })
      : (a, b) => (order.get(b.id) ?? 0) - (order.get(a.id) ?? 0));
    // active: first what is purged but not yet discovered (its loot held), then discovered and glimpsed but not purged, then discovered with neither, then glimpsed but undiscovered
    const g1 = sorted.filter((s) => !di(s) && pu(s));
    const g2 = sorted.filter((s) => di(s) && gl(s) && !pu(s));
    const g3 = sorted.filter((s) => !di(s) && gl(s) && !pu(s));
    const g4 = sorted.filter((s) => di(s) && !gl(s) && !pu(s));
    const g5 = sorted.filter((s) => di(s) && !gl(s) && pu(s));
    return [
      { id: 'available', title: 'AVAILABLE', rows: available },
      { id: 'active', title: 'ACTIVE', rows: [...g1, ...g2, ...g4, ...g3, ...g5] },
      { id: 'done', title: 'COMPLETED', rows: doneRows },
    ];
  }, [shownNear, glimpsed, cleared, foundIds, zoom, doneSort, found]); // eslint-disable-line react-hooks/exhaustive-deps
  const level = levelInfo(account.points);
  // the hearthstile is always the first address offered: on the empty field when it is touched, and above what Google suggests as you type
  const homeTip = account.home?.address ?? null;
  const shownTips = (() => {
    const q = placeQuery.trim().toLowerCase();
    if (!focused) return []; // (tapping away from the field closes the list)
    if (q.length === 0) { const first = homeTip ? [homeTip] : []; const list = [...first, ...suggested]; if (list.length) return list.slice(0, 7); }
    if (q.length < 1) return tips;
    const rest = tips.filter((t) => t !== homeTip);
    return homeTip && homeTip.toLowerCase().includes(q) ? [homeTip, ...rest].slice(0, 6) : tips;
  })();

  return (
    <aside className="em-ledger" aria-label="The ledger">
      <div className="em-ledger-searchwrap">
        <form className="em-ledger-search" onSubmit={(e) => { setTips([]); endSearch(); onSearch(e); }}>
          <input value={placeQuery} onChange={(e) => onQuery(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => { if (!phone) window.setTimeout(() => setFocused(false), 200); }} placeholder="Seek a city, a keep, a waterfall…" aria-label="Search for a place" />
          {placeQuery.length > 0 && <button type="button" className="em-ledger-clear" aria-label="Clear the search" title="Clear" onMouseDown={(e) => e.preventDefault()} onClick={() => { onQuery(''); setTips([]); }}>×</button>}
          <button type="submit" aria-label="Search">⌕</button>
        </form>
        {!phone && focused && shownTips.length > 0 && (
          <ul className="em-ledger-tips em-tips-drop" role="listbox" aria-label="Suggestions">
            {shownTips.map((t, i) => <li key={t}><button type="button" role="option" aria-selected="false" className={homeTip && i === 0 ? 'home' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => { setTips([]); endSearch(); onPick(t, picks.current.get(t)); }}>{homeTip && i === 0 ? '⌂ ' : ''}{t}</button></li>)}
          </ul>
        )}
      </div>
      {/* typing an address: the field and its list take over the whole screen from the top (in a layer of its own on the page, so the phone's keyboard and scrolling cannot carry it off the screen) */}
      {focused && phone && createPortal(
        <div className="em-takeover-layer" role="dialog" aria-label="Search for a place">
          <form className="em-ledger-search" onSubmit={(e) => { setTips([]); endSearch(); onSearch(e); }}>
            <input ref={searchInput} autoFocus value={placeQuery} onChange={(e) => onQuery(e.target.value)} onBlur={() => window.setTimeout(() => setFocused(false), 200)} placeholder="Seek a city, a keep, a waterfall…" aria-label="Search for a place" />
            <button type="button" className="em-ledger-clear" aria-label={placeQuery.length > 0 ? 'Clear the search' : 'Close the search'} title={placeQuery.length > 0 ? 'Clear' : 'Close'} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (placeQuery.length > 0) { onQuery(''); setTips([]); } else endSearch(); }}>×</button>
            <button type="submit" aria-label="Search">⌕</button>
          </form>
          {(shownTips.length > 0) && (
            <ul className="em-ledger-tips" role="listbox" aria-label="Suggestions">
              {shownTips.map((t, i) => <li key={t}><button type="button" role="option" aria-selected="false" className={homeTip && i === 0 ? 'home' : ''} onClick={() => { setTips([]); endSearch(); onPick(t, picks.current.get(t)); }}>{homeTip && i === 0 ? '⌂ ' : ''}{t}</button></li>)}
            </ul>
          )}
        </div>,
        document.body,
      )}
      <div className="em-ledger-switches">
        <button type="button" className={'em-switch-wide' + (following ? ' on' : '')} aria-pressed={following} onClick={onToggleFollow} title="Find places as you walk, drive or ride">{following ? '◉ AUTO-DISCOVER ON' : '○ AUTO-DISCOVER OFF'}</button>
        {voiceAvailable() && <button type="button" className={'em-switch' + (voiceOn ? ' on' : '')} aria-pressed={voiceOn} aria-label={voiceOn ? 'Mute the road\'s voice' : 'Unmute the road\'s voice'} title={voiceOn ? 'Mute the voice' : 'Unmute the voice'} onClick={onToggleVoice}>{voiceOn ? '♪' : '♪̸'}</button>}
        {hapticsAvailable() && <button type="button" className={'em-switch' + (hapticsOn ? ' on' : '')} aria-pressed={hapticsOn} aria-label={hapticsOn ? 'Turn the buzz off' : 'Turn the buzz on'} title={hapticsOn ? 'Buzz on' : 'Buzz off'} onClick={onToggleHaptics}>{hapticsOn ? '≋' : '—'}</button>}
        {onConscript && <button type="button" className="em-switch em-conscript" onClick={onConscript} title="Sign in or make your account">CONSCRIPT</button>}
      </div>
      <div className="em-try">
        <button type="button" className="em-try-arrow" aria-label="Scroll the cities left" onClick={() => tryRow.current?.scrollBy({ left: -220, behavior: 'smooth' })}>‹</button>
        <div className="em-try-row" ref={tryRow} translate="no">{TRY_CITIES.map((c) => ({ c, n: invent(c.name, c.iso, c) })).filter((t) => t.n).map(({ c }) => <button key={c.name} type="button" onClick={() => onTryCity(c)}>{invent(c.name, c.iso, c)}</button>)}</div>
        <button type="button" className="em-try-arrow" aria-label="Scroll the cities right" onClick={() => tryRow.current?.scrollBy({ left: 220, behavior: 'smooth' })}>›</button>
      </div>
      <div className="em-ledger-tabs" role="tablist">
        {([['quests', 'QUESTS'], ['inventory', 'INVENTORY'], ['proclaim', 'PROCLAIM']] as [Tab, string][]).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div className="em-ledger-body">
        {tab === 'quests' && (
          <>
            {view === 'near' ? (
              <>
                {legendName && <p className="em-fine em-quest-head">{'INSIDE ' + legendName.toUpperCase()}</p>}
                {sections.map((sec) => (
                  (sec.rows.length > 0 || (sec.id === 'done' && shownNear.length > 0)) && (
                    <div key={sec.id} className="em-quest-sec">
                      <h4><span>{sec.title}</span>{sec.id === 'done' && sec.rows.length > 1 && <span className="em-sort-toggle em-quest-sort" role="group" aria-label="Order of the completed places"><button type="button" className={doneSort === 'dist' ? 'on' : ''} aria-pressed={doneSort === 'dist'} onClick={() => setDoneSort('dist')}>DIST</button><button type="button" className={doneSort === 'time' ? 'on' : ''} aria-pressed={doneSort === 'time'} onClick={() => setDoneSort('time')}>TIME</button></span>}<span>{sec.rows.length}</span></h4>
                      <Window count={sec.rows.length}>
                        {sec.rows.map((s) => {
                          const gates = gatesOf(s), q = questOf(s, gates === 'none'), pur = cleared.has(s.id), disc = foundIds.has(s.id), gl = !!glimpsed?.has(s.id);
                          return (
                            <li key={s.id}>
                              <button type="button" onClick={() => onOpenSpot(s)}>
                                <span className={discovered(s) ? 'em-ledger-ico' : 'em-ledger-ico em-unseen'} dangerouslySetInnerHTML={{ __html: iconOf(s, discovered(s)) }} />
                                <span className="em-ledger-name">
                                  <b translate="no">{s.name}</b>
                                  {sec.id === 'done' ? (
                                    <><small>In the Old Tongue: <span translate="no">{oldTongue(s.real)}</span> · {purgedTag(s.kind).toUpperCase()}</small></>
                                  ) : (
                                    <>
                                      <small>In the Old Tongue: <span translate="no">{oldTongue(s.real)}</span>{disc ? ' · [FOUND]' : ''}{gl ? ' · [GLIMPSED]' : ''}{pur ? ' · ' + purgedTag(s.kind).toUpperCase() : ''}</small>
                                      {!pur && gates !== 'open' && <small className="em-quest-line">{gates === 'shut' ? '[GATES UNDER SIEGE]' : `FOES: ${q.foes}`}</small>}
                                      {!disc && <small className="em-quest-line">{pur ? 'HELD' : 'SPOILS'}: {q.spoils}</small>}
                                    </>
                                  )}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </Window>
                    </div>
                  )
                ))}
                {false && <p className="em-fine">.</p>}
                {shownNear.length === 0 && <p className="em-fine">{legendSpots ? 'Nothing is mapped inside this city yet.' : 'Nothing is shown at this distance. Come in on the map and the places about will be listed here, with the foes that hold them and the spoils they pay.'}</p>}
              </>
            ) : (
              <>
                {found.length === 0 && <p className="em-fine">Nothing found yet. Walk to a place on the map (turn on ME) and it is yours, with its story and a glimpse to buy.</p>}
                <ul className="em-ledger-list">
                  {list.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => onOpenSpot(s)}>
                        <span className={discovered(s) ? 'em-ledger-ico' : 'em-ledger-ico em-unseen'} dangerouslySetInnerHTML={{ __html: iconOf(s, discovered(s)) }} />
                        <span className="em-ledger-name"><b>{s.name}</b><small>{kindTitle(s.kind, s.province, s.real)}{cleared.has(s.id) ? ` · ${purgedTag(s.kind).toUpperCase()}` : ''}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
                {found.length > 0 && list.length === 0 && <p className="em-fine">None of your places match.</p>}
              </>
            )}
          </>
        )}

        {tab === 'inventory' && (
          account.session ? (
            <div className="em-record">
              <div className="em-level">
                <div className="em-level-head"><b>LEVEL {level.level}</b></div>
                <div className="em-level-bar" role="progressbar" aria-valuemin={0} aria-valuemax={level.needed} aria-valuenow={level.into} aria-label={'Progress to level ' + (level.level + 1)}><div style={{ width: Math.min(100, Math.round((level.into / level.needed) * 100)) + '%' }} /></div>
                <div className="em-level-xp">{level.into} / {level.needed} XP</div>
              </div>
              <div className="em-record-who">
                <Emblem type={account.profile?.characterType ?? null} sex={account.profile?.characterSex ?? null} city={account.profile?.sigilCity ?? null} iso={account.profile?.sigilIso ?? null} size={40} />
                <div><b>{account.profile?.characterName ?? 'TRAVELLER'}</b><small>{type?.name.toUpperCase() ?? ''} · {account.email}</small></div>
                <button type="button" className="em-quill" aria-label="Edit your character" title="Edit" onClick={onAccount}><Quill size={20} /></button>
                <button type="button" className="em-btn em-btn-ghost em-small" onClick={() => void account.signOut()}>SIGN OUT</button>
              </div>
              <p className="em-fine em-origin"><b>ORIGIN</b> {originName ?? 'not chosen'}</p>
              <p className="em-fine em-origin"><b>{(account.home?.hearthName ?? 'HEARTHSTILE').toUpperCase()}</b> {homeAddress ?? account.home?.address ?? 'none yet: glimpse the place you live and make it your hearth'}</p>
              <p className="em-septims"><Coin size={20} /> {account.septims.toLocaleString('en-US')}</p>
              <div className="em-card-buttons"><button type="button" className="em-btn" onClick={onBuy}>EXCHANGE TENDER</button></div>
              <h4>LOOT</h4>
              <div className="em-lootbook" aria-label="Your loot">
                <div className="em-lootbook-title">LEDGER OF STORES</div>
                <div className="em-lootbook-grid">
                  {LOOT.map((l) => { const n = account.loot[l.id] ?? 0; return (
                    <div key={l.id} className={'em-lootbook-row' + (n === 0 ? ' none' : '')}><span>{lootNameIn(l.id, region)}</span><i /><b>{n}</b></div>
                  ); })}
                </div>
              </div>
              <ShopBody onBought={() => void account.refresh()} region={region} septims={account.septims} />
              <Legal />
              <DeleteLine onDeleted={() => void account.refresh()} />
            </div>
          ) : (
            <div className="em-record"><p className="em-fine">Sign in to keep your inventory: your character, level, septims, loot and every place you have found.</p><button type="button" className="em-btn" onClick={onAccount}>ENTER THE REALM</button><Legal /></div>
          )
        )}

        {tab === 'proclaim' && (
          <>
            <Proclaim account={account} mapSaveBlocked={mapSaveBlocked} onOpenPlace={onOpenPlaceId} onOpenGazetteer={onOpenGazetteer} mapCenter={mapCenter} mapLink={mapLink ?? (() => window.location.href)} mapWhere={mapWhere ?? (() => '')} mapTitle={mapTitle ?? (() => 'The Realm')} />
            <Legal />
          </>
        )}
      </div>
    </aside>
  );
}
