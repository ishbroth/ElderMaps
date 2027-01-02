import { levelInfo } from './lib/points';
import { touchScreen, useBigMap } from './lib/bigMap';
import { landmarkName } from './lib/placeNames';
import CrossPromo, { PROMO_KEY } from './CrossPromo';
import House, { HouseTest, type VacationApi } from './House';
import { signedOutByChoice } from './lib/faceid';
import { carEnd, carUpdate, onCarEndRequested, type CarPayload } from './lib/carplay';
import { isNative, onAppUrl, onResume, openExternal, storeUrl } from './lib/native';
/** How long the realm lit under Holds is kept after the app is left (the rest of the map's state is kept for good). */
const HOLD_KEEP_MS = 10 * 60 * 1000;
import { keepScreenOn } from './lib/awake';
import { Share as NativeShare } from '@capacitor/share';
import { completeSignInFromUrl } from './lib/account';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { distanceMeters, getFix, watchFixes, type LatLng } from './lib/geo';
import { findPlace, loadGoogle } from './lib/google';
import { createHtmlMarker, type HtmlMarkerHandle } from './lib/htmlMarker';
import { glyph, glyphForCategory } from './lib/glyphs';
import { settlementPic, wildPic } from './lib/glyphsMore';
import { variantPic } from './lib/glyphsVariety';
import { crestSvg, loadCrests } from './lib/crests';
import { KIND_TITLE, PROVINCES, cardLine, SEAS, loreName, wildName, saintWords, placeLine, countryOf, readableInk, type ProvinceId, oldTongue } from './lib/lore';
import XpPopups from './XpPop';
import LevelUp from './LevelUp';
import { showXp } from './lib/xp';
import { distanceParts, estimateSeconds, ferryUrl, flightsUrl, isFerryByName, formatDistance, formatDistanceLong, formatMinutes, isOverseas, progressAlong, requestRoute, routeBearingAt, setUnits, snapToRoute, streetOf, unitsForCountry, type NavRoute } from './lib/navigation';
import NavArrow from './NavArrow';
import { setBuildingHeading } from './lib/buildings';
import { districtLabels, hoodLabels } from './lib/districtNames';
import { townCentre } from './lib/townCentre';
import { LOCAL_STYLE, PALETTE, WORLD_STYLES, localStyleFor, roadKitFor, roadKitName, type LookId } from './lib/styles';
import { createStreetLayer, setStreetHoles, type StreetLayer } from './lib/streets';
import { lazy, Suspense } from 'react';
import SceneView, { GlimpseProgress, Reveal } from './SceneView';
const BannerArt = import.meta.env.DEV ? lazy(() => import('./dev/bannerArt')) : null;
const StairArtTest = import.meta.env.DEV ? lazy(() => import('./dev/stairArt')) : null;
import { purgedTag } from './lib/purge';
import TownLegend from './TownLegend';
import Shop, { ShopBody } from './Shop';
import type { ShopState } from './lib/shop';
import Ledger, { type Picked } from './Ledger';
import { spotById } from './lib/spots';
import BuySeptims from './BuySeptims';
import { startPurchases } from './lib/iap';
import CombatScreen from './CombatScreen';
import { planFor } from './lib/combat/data';
import { questOf } from './Ledger';
import { metroForSpot } from './lib/townLegend';
import { bearingBetween, riderSvg } from './lib/rider';
import { createVivid, type Vivid } from './lib/vivid';
import AccountModal from './Account';
import { accountsEnabled, db, loadFound, keepFound, reportDiscovery, useAccount, welcomeBonus } from './lib/account';
import FaceIdOffer from './FaceIdOffer';
import RatePrompt from './RatePrompt';
import DragonCount from './DragonCount';
import { createWorldLayer, hasWorld, worldHold, zonesOf } from './lib/worldLayer';
import { GAZETTEER_ZOOM, createTileLayer, hoodAt, hoodKey, hoodsOf, renderAttempt, renderedDirs, tilesOfHoods, type Hood } from './lib/atlasTiles';
import { enableNotifications, pushNotice } from './lib/notify';
import { SCRIBED_EVENT, checkScribing, unwatchScribing, watchScribing } from './lib/scribeWatch';
import { businessLabel, loadRecentTrips, placeOfTrip, pushRecentTrip, rememberSpot } from './lib/recentTrips';
import { createBuildingLayer, type BuildingLayer } from './lib/buildings';
import { setFrameStyle } from './lib/frame';
import { landWhoosh, pinTap } from './lib/mapSfx';
import { legendBaseSpots, legendGlimpsed } from './lib/legendSpots';
import { addressPic } from './lib/addressIcons';
import { businessAt } from './lib/businessAt';
import { businessIn, tradeName } from './lib/tradeNames';
import { savedFaceIds } from './lib/faceid';
import { buzz, hapticsEnabled, setHapticsEnabled } from './lib/haptics';
import VoiceButton from './VoiceButton';
import HorseRider from './HorseRider';
import { aheadLine, distanceSaid, nordify, recalcLine, setVoiceEnabled, speak, stopSpeaking, voiceAvailable, voiceEnabled } from './lib/voice';
import { loadWorld, type Metro, type World } from './lib/world';
import { inMetroReach } from './lib/metroReach';
import { isClear, openLands, type ClearDisc } from './lib/openLands';
import { FOLK_FROM, FolkLayer, releaseFolk } from './lib/folk';
import { SHIPS_FROM, ShipLayer } from './lib/ships';
import TornFrame from './TornFrame';
import TintLayer from './TintLayer';
import HoldsButton, { type Hold } from './HoldsButton';
import AppBar from './AppBar';
import { loadStyleMap, PROVINCE_OF_STYLE, styleOfSpot, type StyleMap } from './lib/styleMap';

/** One thing on the map that can be picked. */
export interface Spot {
  id: string;
  kind: string;
  real: string;
  name: string;
  province: ProvinceId;
  lat: number;
  lng: number;
  fame: number;
  /** A line about it (a hold capital's metro size, a wild place's kind). */
  note: string;
  /** Which pictogram, when the kind has more than one (farm, mill or mine for a village). */
  pic?: string;
  /** The country, for the crest of a city. */
  iso2?: string;
  /** The city whose shield is shown small in the middle of the traveller's hearth. */
  sigilCity?: string;
  /** On a hearth: how many banners fly over it (1 for the home, 2 for the first vacation hearth, and so on). */
  flags?: number;
  /** A looked-up business: it shows under a made-up name, and `oldName` is what it is called in the old tongue. */
  trade?: boolean;
  oldName?: string;
}

/** (dev only) a made-up forge for ?forgetest, to look at the screen without an account */
const FORGE_PREVIEW: ShopState = { items: [...(['onehand', 'twohand', 'bow', 'shock', 'frost', 'fire', 'drain'] as const).flatMap((cls) => (cls === 'onehand' || cls === 'twohand' || cls === 'bow' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4]).map((tier) => ({ id: cls + tier, name: cls, kind: 'weapon' as const, cls, tier, cost: { iron: 3 + tier, wood: 2, herb_a: 0 }, herbs: 0, owned: false, locked: false, canBuy: tier === 3 }))), { id: 'potion', name: 'Health Potion', kind: 'potion' as const, cost: { herb_a: 2, herb_c: 1 }, herbs: 0, owned: false, locked: false, canBuy: true }, { id: 'shout', name: 'Shout', kind: 'shout' as const, cost: { herb_b: 3 }, herbs: 0, owned: false, locked: false, canBuy: true }, { id: 'dual', name: 'Dual Agony', kind: 'dual' as const, cost: { gold: 1, iron: 1, stone: 1, herb_a: 1, herb_b: 1, herb_c: 1 }, herbs: 0, owned: false, locked: false, canBuy: true }], loot: { iron: 9, wood: 9, gold: 3, stone: 3, herb_a: 5, herb_b: 4, herb_c: 2 }, pack: { potions: 3, shouts: 2, dual: false }, arsenal: { onehand: 5, twohand: 1, fire: 1 }, enchants: { onehand: 'frost' }, windowEnds: Date.now() + 5400000 };
const MAX_ZOOM = 11; // the map stops at about city level: the crest over downtown and the key places round it
const SEEN_KEY = 'eldermaps:seen';

const townCount = (zoom: number): number => (zoom < 5 ? 0 : zoom === 5 ? 140 : zoom === 6 ? 520 : 1e9);
const villageCount = (zoom: number): number => (zoom < 6 ? 0 : zoom === 6 ? 150 : zoom === 7 ? 700 : 1e9);
/** Which capitals show at each zoom, by the size of the metro: fully zoomed out the big ones of the world (a higher bar in China and India, which have so many), more as you come in. */
const crestOk = (zoom: number, pop: number, iso2: string, name = ''): boolean => {
  if (name === 'Anchorage' && iso2 === 'US') return true;
  const asia = iso2 === 'CN' || iso2 === 'IN';
  if (zoom <= 3) return pop >= (asia ? 10e6 : 4e6);
  if (zoom === 4) return pop >= (asia ? 6e6 : 2.5e6);
  if (zoom === 5) return pop >= (asia ? 3e6 : 1.5e6);
  return true;
};
/** A few world-famous natural landmarks and parks that stay on the map even fully zoomed out (the rest come in as you zoom). */
const FAMOUS_LOW = new Set(['Yellowstone National Park', 'Victoria Falls', 'Iguaçu Falls', 'Angel Falls', 'Grand Canyon National Park', 'Serengeti National Park', 'Galápagos National Park', 'Niagara Falls', 'Mount Everest', 'Mont Blanc', 'Uluru', 'Mount Kilimanjaro', 'Great Barrier Reef']);
const famousFar = (name: string, type: string, fame: number): boolean => FAMOUS_LOW.has(name) || (fame >= 125 && type !== 'keep' && type !== 'fort' && type !== 'tower');
const wildFame = (zoom: number): number => (zoom <= 3 ? 1e9 : zoom === 4 ? 110 : zoom === 5 ? 55 : zoom === 6 ? 26 : zoom === 7 ? 12 : zoom === 8 ? 6 : 0);

function loadSeen(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]); } catch { return new Set(); }
}

/** Back up to the map (the page scrolls, upright): used whenever a map icon is tapped, even when its card was already the open one. */
const showMap = () => { const go = () => { const app = document.querySelector('.em-app'); if (app && app.scrollTop > 4) app.scrollTo({ top: 0, behavior: 'smooth' }); if (window.scrollY > 2) window.scrollTo({ top: 0, behavior: 'smooth' }); }; go(); window.setTimeout(go, 350); };

/** The hearth: a large castle whose door is the traveller's own shield, reshaped into an arched door. */
function hearthSvg(sigilCity: string | undefined, sigilIso: string | undefined, flags = 1): string {
  // the banners over the castle: one for the home, one more for each vacation hearth, standing from the middle outward in both directions
  const n = Math.max(1, Math.min(4, flags));
  let banners = '';
  for (let i = 0; i < n; i++) {
    const x = 24 + (i - (n - 1) / 2) * 7;
    banners += `<path d="M${x} 12V-7" stroke="#14110d" stroke-width="1.2" stroke-linecap="round"/><path d="M${x} -7l7 3-7 3z" fill="#b8312f" stroke="#14110d" stroke-width="1" stroke-linejoin="round"/>`;
  }
  const shield = sigilCity ? crestSvg(sigilCity, sigilIso ?? '', true) : '';
  return '<svg viewBox="0 0 48 48" width="100%" height="100%" overflow="visible" aria-hidden="true">'
    + banners
    + '<path d="M4 44V14h5v-4h3v4h3v-4h3v4h4V8h-3V4h10v4h-3v6h4v-4h3v4h3v-4h3v4h5v30z" fill="#8f8776" stroke="#14110d" stroke-width="1.8" stroke-linejoin="round"/>'
    + '<path d="M4 44h40v2H4z" fill="#3a342a" stroke="#14110d" stroke-width="1.2"/>'
    + '<path d="M9 22v3M15 22v3M33 22v3M39 22v3" stroke="#14110d" stroke-width="1.6" stroke-linecap="round"/>'
    + '<defs><clipPath id="hearth-door"><path d="M17.5 44V34.5a6.5 6.5 0 0 1 13 0V44z"/></clipPath></defs>'
    + '<path d="M16 44V34.5a8 8 0 0 1 16 0V44z" fill="#2a241b" stroke="#14110d" stroke-width="1.6"/>'
    + (shield ? '<g clip-path="url(#hearth-door)"><svg x="15" y="24" width="18" height="27" viewBox="0 0 24 24" preserveAspectRatio="none">' + shield.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</svg></g>' : '')
    + '<path d="M17.5 44V34.5a6.5 6.5 0 0 1 13 0V44z" fill="none" stroke="#14110d" stroke-width="1"/>'
    + '<path d="M24 28v16" stroke="#14110d" stroke-width="0.5" opacity="0.5"/>'
    + '<circle cx="27.6" cy="39.5" r="0.7" fill="#d8c89a" stroke="#14110d" stroke-width="0.3"/>'
    + '</svg>';
}

/** What a double click on an icon does on the large map (set by the app: it knows the map and the gates). */
let pinDouble: ((s: Spot) => void) | null = null;
function pinElement(spot: Spot, ink: string, seen: boolean, labelled: boolean, cleared: boolean, onPick: () => void): HTMLElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.ll = `${spot.lat},${spot.lng}`;
  el.className = `em-pin em-k-${spot.kind}${spot.pic?.startsWith('addr') ? ' em-addr' : ''}${seen ? ' em-seen' : ''}${spot.pic === 'hearth' ? ' em-hearth' : ''}`;
  el.style.setProperty('--pin', ink);
  el.setAttribute('aria-label', spot.name);
  const icon = document.createElement('span');
  icon.className = 'em-ico';
  icon.innerHTML = spot.pic === 'hearth' ? hearthSvg(spot.sigilCity, spot.iso2, spot.flags) : spot.kind === 'crest' ? crestSvg(spot.real, spot.iso2, seen) : glyph(spot.pic ?? (spot.kind === 'landmark' ? glyphForCategory(spot.note) : spot.kind), seen);
  el.appendChild(icon);
  if (cleared) { const c = document.createElement('span'); c.className = 'em-cleared'; c.textContent = purgedTag(spot.kind); el.appendChild(c); }
  if (labelled) {
    const label = document.createElement('span');
    label.className = 'em-lab';
    label.textContent = spot.name;
    el.appendChild(label);
  }
  el.addEventListener('click', (e) => { e.stopPropagation(); onPick(); });
  el.addEventListener('dblclick', (e) => { e.stopPropagation(); e.preventDefault(); pinDouble?.(spot); });
  return el;
}

function wordLabel(text: string, className: string, color: string): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  el.style.color = color;
  return el;
}

export default function App() {
  const mapBox = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  // which building style each part of the world is in (the washes on the map and what a glimpse is rendered in)
  const [styleMap, setStyleMap] = useState<StyleMap | null>(null);
  useEffect(() => { void loadStyleMap().then(setStyleMap); }, []);
  const [problem, setProblem] = useState('');
  const [ready, setReady] = useState(false);
  const [look, setLook] = useState<LookId>(() => { const l = localStorage.getItem('eldermaps:look'); return l === 'oblivion' || l === 'vivid' ? l : 'vivid'; }); // the northern look is retired from the picker (see _archive/NORTHERN-LOOK.md)
  // the vivid look's two layers (the relief and the clouds), and whether the clouds are on
  const vividRef = useRef<Vivid | null>(null);
  const [cloudsOn, setCloudsOn] = useState(true);
  const cloudsRef = useRef(true);
  const [selected, setSelected] = useState<Spot | null>(null);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [seen, setSeen] = useState<Set<string>>(() => loadSeen());
  const [voiceOn, setVoiceOn] = useState(() => voiceEnabled());
  const [hapticsOn, setHapticsOn] = useState(() => hapticsEnabled());
  const [houseOpen, setHouseOpen] = useState(() => { try { return sessionStorage.getItem('eldermaps:resume') !== null; } catch { return false; } });
  /** Which house is open: the home (null) or one of the vacation hearths (its place's id). */
  const [houseKey, setHouseKey] = useState<string | null>(() => { try { const v = sessionStorage.getItem('eldermaps:resume'); return v && v !== 'home' ? v : null; } catch { return null; } });
  useEffect(() => { try { if (houseOpen) sessionStorage.setItem('eldermaps:resume', houseKey ?? 'home'); else sessionStorage.removeItem('eldermaps:resume'); } catch { /* fine */ } }, [houseOpen, houseKey]);
  /** The vacation hearths (second, third and fourth houses), and how many rooms the home house has (twelve are needed to make one). */
  const [vacations, setVacations] = useState<{ placeId: string; name: string; lat: number; lng: number }[]>([]);
  const [homeRooms, setHomeRooms] = useState(0);
  const loadVacations = useCallback(async () => {
    const { data } = await db().functions.invoke('vacation-hearth', { body: { action: 'check' } });
    const d = data as { vacations?: { placeId: string; name: string; lat: number; lng: number }[]; rooms?: number } | null;
    if (d?.vacations) setVacations(d.vacations);
    if (typeof d?.rooms === 'number') setHomeRooms(d.rooms);
  }, []);
  const [recentTrips, setRecentTrips] = useState<string[]>([]);
  const vacationsRef = useRef(vacations);
  vacationsRef.current = vacations;
  useEffect(() => { refresh(); }, [vacations]); // eslint-disable-line react-hooks/exhaustive-deps
  const openHouse = (key: string | null) => { setHouseKey(key); setHouseOpen(true); };
  /** What the large map shows now (for the Quests list), and what the open Town Atlas shows. */
  const [nearby, setNearby] = useState<Spot[]>([]);
  const [legendSpots, setLegendSpots] = useState<Spot[]>([]);
  const [trip, setTrip] = useState<{ to: Spot; route: NavRoute; step: number; toTurn: number; remaining: number; gps: boolean; walking?: boolean } | null>(null);
  const [zoomShown, setZoomShown] = useState(4);
  /** The realm the traveller is in now (the map's middle): the herbs are called by its names. */
  const [region, setRegion] = useState<string | null>(null);

  const pins = useRef(new Map<string, { handle: HtmlMarkerHandle; key: string }>());
  const labels = useRef<HtmlMarkerHandle[]>([]);
  const tripRef = useRef(trip);
  const lookRef = useRef(look);
  const seenRef = useRef(seen);
  const [viewing, setViewing] = useState<Spot | null>(null);
  const foundSpots = useMemo(() => {
    if (!world) return [] as Spot[];
    const out: Spot[] = [];
    for (const id of seen) { const sp = spotById(world, id); if (sp) out.push(sp); }
    return out;
  }, [world, seen]);
  const shareMap = async () => {
    const map = mapRef.current; if (!map) return;
    const c = map.getCenter(); if (!c) return;
    const url = `${window.location.origin}/?at=${c.lat().toFixed(4)},${c.lng().toFixed(4)},${map.getZoom() ?? 5}`;
    // the phone's own share menu (the app's, or the browser's); on a computer with none, the mail program with the link in it
    try { if (isNative()) { await NativeShare.share({ title: 'ElderMaps', text: 'A look at the realm on ElderMaps', url, dialogTitle: 'Share the map' }); return; } } catch { return; /* cancelled */ }
    if (navigator.share) { try { await navigator.share({ title: 'ElderMaps', text: 'A look at the realm on ElderMaps', url }); return; } catch { return; /* cancelled */ } }
    window.location.href = `mailto:?subject=${encodeURIComponent('A look at the realm on ElderMaps')}&body=${encodeURIComponent('A look at the realm on ElderMaps: ' + url)}`;
  };
  // the places this person has cleared (a small [Cleared] shows under their marks)
  const [cleared, setCleared] = useState<Set<string>>(new Set());
  // the places this person has had glimpsed (their PURGE button shows on the first card until they are cleared)
  const [glimpsed, setGlimpsed] = useState<Set<string>>(new Set());
  const [purgeNow, setPurgeNow] = useState(false);
  /** The note given when ME goes in under the haze of war: it stays up until it is answered, and is not shown again to a signed-in traveller who has answered it. */
  const [bearings, setBearings] = useState(false);
  /** Whether this person's ledger (glimpsed, purged, legends) has been read yet: until it has, a loading bar shows where the buttons of a card will be, so nothing locks, unlocks and changes before their eyes. */
  const [ledgerReady, setLedgerReady] = useState(true);
  const [legendsOwned, setLegendsOwned] = useState<Set<string>>(new Set());
  const legendsRef = useRef<Set<string>>(new Set());
  legendsRef.current = legendsOwned;
  const clearedRef = useRef(cleared);
  // the Town Atlas (the map of a whole city) that is open, if any
  const [legend, setLegend] = useState<Metro | null>(null);
  /** The neighbourhoods the city map is divided into (the Viviographs sold), and the one under the middle of the map now. */
  const [hoodList, setHoodList] = useState<Hood[]>([]);
  const [hoodNow, setHoodNow] = useState<Hood | null>(null);
  // a neighbourhood whose Viviograph failed every try is closed until the owner has decided: the offer line says so instead
  const [pausedHood, setPausedHood] = useState('');
  useEffect(() => {
    const m = fogMetro.current, base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    setPausedHood('');
    if (!m || !hoodNow || !base) return;
    let off = false;
    void fetch(`${base}/storage/v1/object/public/gazetteer/paused/${m.id}-${hoodNow.id}.json?t=${Date.now()}`).then((r) => { if (!off && r.ok) setPausedHood(hoodNow.id); }).catch(() => undefined);
    return () => { off = true; };
  }, [hoodNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const [legendHood, setLegendHood] = useState<Hood | null>(null);
  /** The city's own map dressed in its Town Atlas (the textured buildings, every place and address rendered there): on in place, when the legend is owned. */
  /** The realm lit on the map ('Holds' at the lower left): 'all' lights nothing. */
  // (the realm lit is kept for about ten minutes after the app is left, the site is navigated away from or the person signs out; after that it goes back to All: the rest of what the map showed is kept for good)
  const [hold, setHoldState] = useState<Hold>(() => { try { const h = localStorage.getItem('eldermaps:hold'), seen = Number(localStorage.getItem('eldermaps:holdSeen') || 0); return h && Date.now() - seen <= HOLD_KEEP_MS ? (h as Hold) : 'all'; } catch { return 'all'; } });
  const setHold = (h: Hold) => { setHoldState(h); try { localStorage.setItem('eldermaps:hold', h); localStorage.setItem('eldermaps:holdSeen', String(Date.now())); } catch { /* not kept */ } };
  useEffect(() => {
    // while the app is in front the stamp is kept fresh; the moment it goes away the stamp is where the ten minutes count from, and on return, if more than ten have passed, the realm goes back to All
    const stamp = () => { try { localStorage.setItem('eldermaps:holdSeen', String(Date.now())); } catch { /* not kept */ } };
    stamp();
    const timer = window.setInterval(() => { if (!document.hidden) stamp(); }, 30000);
    const away = () => { if (document.hidden) stamp(); };
    const back = onResume(() => {
      let seen = 0; try { seen = Number(localStorage.getItem('eldermaps:holdSeen') || 0); } catch { /* none */ }
      if (Date.now() - seen > HOLD_KEEP_MS) setHold('all'); else stamp();
    });
    document.addEventListener('visibilitychange', away); window.addEventListener('pagehide', stamp);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', away); window.removeEventListener('pagehide', stamp); back(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { worldHold.style = hold === 'all' ? null : hold; const m = mapRef.current; if (m) google.maps.event.trigger(m, 'idle'); }, [hold]);
  const [legendSkin, setLegendSkin] = useState(false);
  /** How far the Town Atlas has got in loading (0 to 1) while it is, otherwise null: the map shows a loading bar over it. */
  const [atlasLoad, setAtlasLoad] = useState<number | null>(null);
  const [scribeDone, setScribeDone] = useState(0);   // (counts the neighbourhoods whose picture has finished since the map was opened)
  const legendSkinRef = useRef(false);
  /** A pre-rendered tile atlas is on the map: it is locked in position (no heading-up turning). */
  const tilesOn = useRef(false);
  legendSkinRef.current = legendSkin;
  const skinLayer = useRef<BuildingLayer | null>(null);
  const skinPins = useRef<HtmlMarkerHandle[]>([]);
  // (while developing, ?legendtest=<metro id> opens that city's map straight away)
  useEffect(() => {
    if (!import.meta.env.DEV || !world) return;
    const id = new URLSearchParams(window.location.search).get('legendtest');
    const m = id ? world.metros.find((x) => x.id === id) : null;
    if (m) setLegend(m);
  }, [world]);
  // the state or province a tapped place is in (asked of Google once per place)
  const [regionName, setRegionName] = useState<string | null>(null);
  const regionCache = useRef(new Map<string, string | null>());
  const account = useAccount();

  /** The home as it reads in the realm: the city in the address under its realm's name (as the origin is). */
  const homeAddress = (() => {
    const a = account.home?.address; if (!a || !world) return null;
    const m = world.metros.find((x) => x.id === account.home?.metro) ?? (account.home?.lat !== undefined && account.home?.lng !== undefined ? world.metros.map((x) => ({ x, d: distanceMeters({ lat: x.lat, lng: x.lng }, { lat: account.home!.lat!, lng: account.home!.lng! }) / 1000 })).filter((q) => q.d <= q.x.radiusKm).sort((p, q) => p.d - q.d)[0]?.x : undefined);
    if (!m) return a;
    const prov = world.provinceOfSpot('', m.lat, m.lng, m.country);
    const lore = loreName(m.name, prov);
    return a.replace(m.name, lore);
  })();
  /** A place that may become a vacation hearth (discovered in person, glimpsed and purged, at least 80 km from home, in no metro that already holds a house of theirs, the home house at twelve rooms, fewer than four made): the button shows only then. */
  const vacationOfferFor = (sp: Spot | null): boolean => {
    const h = account.home;
    if (!sp || !account.session || !h?.placeId || h.lat === undefined || h.lng === undefined || sp.pic === 'hearth' || sp.kind === 'house') return false;
    if (homeRooms < 12 || vacations.length >= 4 || vacations.some((v) => v.placeId === sp.id)) return false;
    if (!cleared.has(sp.id) || !seen.has(sp.id)) return false;
    if (distanceMeters({ lat: h.lat, lng: h.lng }, { lat: sp.lat, lng: sp.lng }) / 1000 < 80) return false;
    return !vacations.some((v) => distanceMeters(v, sp) / 1000 < 60);
  };
  /** The places that can take a vacation hearth now (or take over `replace`): discovered and purged, at least 80 km (50 miles) from home, no other house of theirs within 60 km, nearest first. */
  const vacationChoicesFor = (replace?: string): { placeId: string; name: string; miles: number }[] => {
    const h = account.home;
    if (!account.session || !h?.placeId || h.lat === undefined || h.lng === undefined) return [];
    const home = { lat: h.lat, lng: h.lng };
    return foundSpots
      .filter((sp) => sp.pic !== 'hearth' && sp.kind !== 'house' && cleared.has(sp.id) && seen.has(sp.id) && !vacations.some((v) => v.placeId === sp.id)
        && distanceMeters(home, { lat: sp.lat, lng: sp.lng }) / 1000 >= 80 && !vacations.some((v) => v.placeId !== replace && distanceMeters(v, sp) / 1000 < 60))
      .map((sp) => ({ placeId: sp.id, name: sp.name, miles: Math.round((distanceMeters(home, { lat: sp.lat, lng: sp.lng }) / 1609.34)) }))
      .sort((p, q) => p.miles - q.miles);
  };
  const vacationApi: VacationApi = {
    mine: vacations.map((v) => ({ placeId: v.placeId, name: v.name })),
    count: vacations.length,
    ready: homeRooms >= 12,
    choicesFor: vacationChoicesFor,
    mix: async () => { const { data } = await db().functions.invoke('vacation-hearth', { body: { action: 'recipe' } }); const d = data as { recipe?: Record<string, number>; window?: number } | null; return d?.recipe && typeof d.window === 'number' ? { recipe: d.recipe, window: d.window } : null; },
    unlock: async (placeId, replace, window) => {
      const { data, error } = await db().functions.invoke('vacation-hearth', { body: { action: 'unlock', placeId, replace, window } });
      const d = data as { ok?: boolean } | null;
      if (error || !d?.ok) {
        let reason = 'failed';
        const response = (error as { context?: Response } | null)?.context;
        if (response) { try { reason = ((await response.json()) as { error?: string }).error ?? 'failed'; } catch { /* no body */ } }
        const says: Record<string, string> = { loot: 'NOT ENOUGH LOOT', too_few_rooms: 'YOUR HOUSE NEEDS TWELVE ROOMS FIRST', full: 'YOU HAVE ALL FOUR VACATION HEARTHS', metro_taken: 'A HOUSE OF YOURS STANDS IN THIS CITY ALREADY', too_close: 'THIS PLACE IS TOO CLOSE TO HOME', not_cleared: 'PURGE THIS PLACE FIRST', not_found_by_you: 'DISCOVER IT IN PERSON FIRST', not_yours: 'THAT HEARTH IS NOT YOURS TO MOVE' };
        return says[reason] ?? 'THE HEARTH COULD NOT BE ESTABLISHED: NOTHING WAS TAKEN';
      }
      await loadVacations(); void account.refresh();
      openHouse(placeId);
      return null;
    },
  };
  const establishVacation = async (sp: Spot) => {
    const { data, error } = await db().functions.invoke('vacation-hearth', { body: { action: 'unlock', placeId: sp.id } });
    const d = data as { ok?: boolean } | null;
    if (error || !d?.ok) {
      let reason = 'failed';
      const response = (error as { context?: Response } | null)?.context;
      if (response) { try { reason = ((await response.json()) as { error?: string }).error ?? 'failed'; } catch { /* no body */ } }
      const says: Record<string, string> = { loot: 'NOT ENOUGH LOOT FOR A HEARTH HERE', too_few_rooms: 'YOUR HOUSE NEEDS TWELVE ROOMS FIRST', full: 'YOU HAVE ALL FOUR VACATION HEARTHS', metro_taken: 'A HOUSE OF YOURS STANDS IN THIS CITY ALREADY', too_close: 'THIS PLACE IS TOO CLOSE TO HOME', not_cleared: 'PURGE THIS PLACE FIRST', not_found_by_you: 'DISCOVER IT IN PERSON FIRST' };
      say(says[reason] ?? 'THE HEARTH COULD NOT BE ESTABLISHED: NOTHING WAS TAKEN');
      return;
    }
    await loadVacations(); void account.refresh(); setViewing(null); say('A VACATION HEARTH IS ESTABLISHED');
  };
  const originName = (() => { const c = account.profile?.sigilCity; if (!c) return null; if (!world) return null; const iso = account.profile?.sigilIso ?? ''; const hit = [...world.cities.crest, ...world.cities.town, ...world.cities.village].find((x) => x[0] === c && x[5] === iso); return loreName(c, hit ? world.provinceOfSpot(`c:${hit[0]}:${hit[1]}`, hit[1], hit[2], hit[5]) : world.provinceOfCountry(iso)); })();
  const [accountOpen, setAccountOpen] = useState(false);
  // in the app, opening signed out with an account saved behind Face ID: the sign-in opens by itself and starts the check
  const [accountAuto, setAccountAuto] = useState(false);
  const autoFaceTried = useRef(false);
  useEffect(() => {
    if (account.session) autoFaceTried.current = true;   // (signed in at the start, or signed in since: the check is for opening the app signed out)
    if (autoFaceTried.current || !isNative() || !accountsEnabled || !account.loaded || account.session) return;
    autoFaceTried.current = true;
    if (savedFaceIds().length > 0 && !signedOutByChoice()) { setAccountAuto(true); setAccountOpen(true); }   // (not after signing out on purpose: then the check waits for the button)
  }, [account.loaded, account.session]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const ended = () => say('SIGNED OUT: YOU SIGNED IN ON ANOTHER DEVICE');
    window.addEventListener('em-session-ended', ended);
    return () => window.removeEventListener('em-session-ended', ended);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [shopOpen, setShopOpen] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);
  // coming back from Stripe: the septims arrive a moment after the payment, so the balance is looked at a few times
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('purchase');
    if (!result) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (result === 'success') { [1500, 4000, 9000].forEach((ms) => window.setTimeout(() => void accountRef.current?.refresh(), ms)); window.setTimeout(() => say('PAYMENT RECEIVED: YOUR SEPTIMS ARE ON THE WAY'), 400); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // a new sign-in opens the making of a character by itself, once
  const setupShown = useRef(false);
  useEffect(() => {
    if (setupShown.current || !account.session || !account.loaded) return;
    if (!account.profile?.characterName || !account.home?.hearthNumber) { setupShown.current = true; setAccountOpen(true); }
  }, [account.session, account.loaded, account.profile?.characterName, account.home?.hearthNumber]);
  const toastTimer = useRef<number | undefined>(undefined);
  const roadLayers = useRef<{ line?: google.maps.Polyline; halo?: google.maps.Polyline; casing?: google.maps.Polyline; pulse?: google.maps.Polyline; glow?: google.maps.Polyline; trails?: google.maps.Polyline[]; end?: HtmlMarkerHandle; me?: HtmlMarkerHandle }>({});
  /** How far along the road each of its points is (meters), for the pulse; and how fast the rider is going (meters a second), for when the turns are called. */
  const routeCum = useRef<number[]>([]);
  const speedRef = useRef(0);
  const lastFixAt = useRef<{ pos: LatLng; t: number } | null>(null);
  const stage = useRef({ step: -1, n: 0 });
  const savedView = useRef<{ center: LatLng; zoom: number } | null>(null);
  const spokenStep = useRef(-1);
  const spokenNear = useRef(-1);

  useEffect(() => { tripRef.current = trip; }, [trip]);
  useEffect(() => { lookRef.current = look; localStorage.setItem('eldermaps:look', look); document.documentElement.dataset.look = look; setFrameStyle(look === 'oblivion' ? 'parchment' : 'plain'); }, [look]);
  // the state or province of a tapped place, for its card (asked of Google once per place)
  useEffect(() => {
    const spot = viewing ?? selected;
    if (!spot) { setRegionName(null); return; }
    const key = spot.lat.toFixed(3) + ',' + spot.lng.toFixed(3);
    if (regionCache.current.has(key)) { setRegionName(regionCache.current.get(key) ?? null); return; }
    setRegionName(null);
    let off = false;
    new google.maps.Geocoder().geocode({ location: { lat: spot.lat, lng: spot.lng } }).then(({ results }) => {
      const part = results.flatMap((r) => r.address_components).find((c) => c.types.includes('administrative_area_level_1'));
      const name = part?.long_name ?? null;
      regionCache.current.set(key, name);
      if (!off) setRegionName(name);
    }).catch(() => { regionCache.current.set(key, null); });
    return () => { off = true; };
  }, [selected, viewing]);
  // signed in, the places found on the account fill in on the map (with what this device already knew)
  useEffect(() => { setRecentTrips(loadRecentTrips(account.session?.user.id ?? 'anon')); }, [account.session]);
  /** What the search field offers on an empty field after the hearthstile: the vacation hearths, then the places most recently travelled to. */
  const suggested = useMemo(() => { const out: string[] = [], home = account.home?.address; for (const t of [...vacations.map((v) => v.name), ...recentTrips]) if (t && t !== home && !out.includes(t)) out.push(t); return out.slice(0, 6); }, [vacations, recentTrips, account.home?.address]);
  const accountRef = useRef(account);
  // in the iPhone app: a purchase that was paid for but never reached the server is picked up again here
  const signedUser = account.session?.user.id;
  useEffect(() => { if (signedUser) void loadVacations(); else { setVacations([]); setHomeRooms(0); } }, [signedUser, loadVacations]);
  const signedInUser = account.session?.user.id;
  const wasSigned = useRef<string | undefined>(signedInUser);
  useEffect(() => { if (signedInUser && !wasSigned.current) buzz('success'); wasSigned.current = signedInUser; }, [signedInUser]);
  useEffect(() => (signedInUser ? startPurchases(() => void accountRef.current?.refresh()) : undefined), [signedInUser]);
  useEffect(() => { accountRef.current = account; }, [account]);
  useEffect(() => {
    const id = account.session?.user.id;
    if (!id) return;
    // (the server's list is the truth for a signed-in account: a place no longer found there is not shown as found from an old copy kept on the device; the account's own address marks stay)
    void loadFound(id).then((ids) => { setSeen((prev) => new Set([...ids, ...[...prev].filter((p) => p.startsWith('a:'))])); });
  }, [account.session?.user.id]);
  useEffect(() => { clearedRef.current = cleared; }, [cleared]);
  // signing out: the Town Atlas leaves the city map (back to the plain PLAT map, with no ATLAS button), and the lists of quests go back to what anyone sees: only the places available
  const hadUser = useRef(false);
  useEffect(() => {
    if (signedInUser) { hadUser.current = true; return; }
    if (!hadUser.current) return;   // (a guest who never signed in keeps what was found on this phone)
    hadUser.current = false;
    setLegendsOwned(new Set()); setLegendSkin(false); setGlimpsed(new Set()); setSeen(new Set());
  }, [signedInUser]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = account.session?.user.id;
    if (!id) { setCleared(new Set()); setLedgerReady(true); return; }
    setLedgerReady(false);
    void Promise.all([
      db().from('metro_unlocks').select('metro_id').eq('user_id', id).then((r) => setLegendsOwned(new Set(((r.data ?? []) as { metro_id: string }[]).map((x) => x.metro_id)))),
      db().from('unlocks').select('place_id').eq('user_id', id).then((r) => setGlimpsed(new Set(((r.data ?? []) as { place_id: string }[]).map((x) => x.place_id)))),
      db().from('raid_runs').select('place_id').eq('user_id', id).eq('won', true).then((r) => setCleared(new Set(((r.data ?? []) as { place_id: string }[]).map((x) => x.place_id)))),
    ]).catch(() => undefined).finally(() => setLedgerReady(true));
  }, [account.session?.user.id]);
  useEffect(() => { seenRef.current = seen; try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch { /* storage unavailable */ } }, [seen]);

  useEffect(() => onAppUrl((url) => { void completeSignInFromUrl(url).then((ok) => { if (ok) void account.refresh(); }); }), [account]);

  // anything opened from the info section (a place, the account, the shop, the house...) shows on the map: the page is brought back up to it
  useEffect(() => { if (selected || viewing || legend || accountOpen || shopOpen || buyOpen || houseOpen || toast || trip) showMap(); }, [selected, viewing, legend, accountOpen, shopOpen, buyOpen, houseOpen, toast, trip]);

  const say = useCallback((text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 4200);
  }, []);

  // the welcome gift: in the app, 500 septims the first time they are signed in (once per email and per phone; the server decides)
  const giftAsked = useRef<string | null>(null);
  /** The website's reminder that the gift waits in the app: only the words, fading in, flashing once and away. */
  const [giftNote, setGiftNote] = useState(false);
  useEffect(() => {
    const id = account.session?.user.id;
    if (!id || giftAsked.current === id) return;
    giftAsked.current = id;
    void welcomeBonus().then(async (r) => {
      if (r.granted) { await account.refresh(); say(`WELCOME, TRAVELLER: +${r.septims ?? 500} SEPTIMS`); }
      else if (r.waiting) { setGiftNote(true); window.setTimeout(() => setGiftNote(false), 6000); }   // (on the website: the gift is waiting in the app)
    });
  }, [account.session]); // eslint-disable-line react-hooks/exhaustive-deps
  // the traveller's own hearths (the home and each vacation hearth) are found places from the day they are made: an address is not one the discovery loops can ever reach, so they were never put on the found list and sat under ACTIVE with their spoils held
  useEffect(() => {
    const who = account.session?.user.id; if (!who || !ledgerReady) return;
    const mine: { id: string; name: string; lat: number; lng: number }[] = [];
    const hh = account.home; if (hh?.placeId && hh.lat !== undefined && hh.lng !== undefined) mine.push({ id: hh.placeId, name: (hh.address ?? 'Your hearth').split(',')[0], lat: hh.lat as number, lng: hh.lng as number });
    for (const v of vacations) mine.push({ id: v.placeId, name: v.name, lat: v.lat, lng: v.lng });
    const missing = mine.filter((m) => !seenRef.current.has(m.id)); if (!missing.length) return;
    setSeen((prev) => new Set([...prev, ...missing.map((m) => m.id)]));
    for (const m of missing) void keepFound(who, m);
  }, [account.session?.user.id, account.home?.placeId, vacations, ledgerReady]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const scribed = (e: Event) => say(`THE VIVIOGRAPH OF ${String((e as CustomEvent).detail).toUpperCase()} IS SCRIBED`);
    window.addEventListener(SCRIBED_EVENT, scribed);
    return () => window.removeEventListener(SCRIBED_EVENT, scribed);
  }, [say]);
  // the experience as last counted here, so that two finds close together do not both (or neither) announce the same new level
  const counted = useRef({ who: '', points: 0 });
  const levelled = useCallback((added: number) => {
    const who = accountRef.current?.session?.user.id ?? '';
    const base = Math.max(counted.current.who === who ? counted.current.points : 0, accountRef.current?.points ?? 0);
    counted.current = { who, points: base + added };
    const level = levelInfo(base + added).level;
    if (level <= levelInfo(base).level) return;
    void pushNotice('Level up', `You reached level ${level}.`);
  }, []);
  const discover = useCallback((spot: Spot, here?: LatLng, metroId?: string, gazetteer?: string) => {
    if (seenRef.current.has(spot.id)) return;
    setSeen((prev) => new Set(prev).add(spot.id));
    say(`DISCOVERED: ${spot.name.toUpperCase()}`); buzz('success');
    void pushNotice('Discovered', spot.name);   // (with the phone in a pocket the toast is not seen: the phone's own notification says it)
    // signed in and on the spot: the server checks the position, keeps the place on the account and gives the points
    const who = accountRef.current?.session;
    if (who && here) void reportDiscovery(who.user.id, spot, here, metroId, gazetteer).then((r) => { if (r && r.added > 0) { say(`DISCOVERED: ${spot.name.toUpperCase()}${r.septims ? ` · FOUND ${r.septims} SEPTIMS!` : ''}`); if (r.septims) void pushNotice(`Discovered ${spot.name}`, `Found ${r.septims} septims!`); showXp(r.added); levelled(r.added); void accountRef.current?.refresh(); } else if (r?.septims) { say(`FOUND ${r.septims} SEPTIMS!`); void accountRef.current?.refresh(); } });
  }, [say]);

  // ---- start: Google and the world's data ----
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadGoogle(), loadWorld(), loadCrests()]).then(([, w]) => {
      if (cancelled || !mapBox.current) return;
      setWorld(w);
      const map = new google.maps.Map(mapBox.current, {
        center: { lat: 40, lng: -98 }, zoom: 4, minZoom: 3, maxZoom: MAX_ZOOM, mapTypeId: 'terrain', disableDefaultUI: true, zoomControl: false,
        zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM }, gestureHandling: 'greedy', clickableIcons: false, disableDoubleClickZoom: touchScreen(),
        backgroundColor: PALETTE[lookRef.current].backdrop, styles: WORLD_STYLES[lookRef.current], keyboardShortcuts: false,
      });
      mapRef.current = map; if (import.meta.env.DEV) (window as unknown as { __em_map?: google.maps.Map }).__em_map = map;
      map.data.addGeoJson(w.geojson);
      if (import.meta.env.DEV) (window as unknown as { __em?: google.maps.Map }).__em = map;
      setReady(true);
    }).catch((e: Error) => { if (!cancelled) setProblem(e.message); });
    return () => { cancelled = true; };
  }, []);

  // the map keeps its size when the ledger comes and goes or the phone is turned, and a shared link (?at=lat,lng,zoom) opens it on that view
  useEffect(() => {
    const map = mapRef.current; const box = mapBox.current;
    if (!map || !box || !ready) return;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => google.maps.event.trigger(map, 'resize')) : null;
    ro?.observe(box);
    const at = new URLSearchParams(window.location.search).get('at');
    const m = at ? /^(-?[\d.]+),(-?[\d.]+),(\d+)$/.exec(at) : null;
    if (m) { map.setCenter({ lat: Number(m[1]), lng: Number(m[2]) }); map.setZoom(Math.min(MAX_ZOOM, Number(m[3]))); }
    return () => ro?.disconnect();
  }, [ready]);

  // ---- the look: the map's style, the tint over each province ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (!tripRef.current && !localRef.current) map.setOptions({ styles: WORLD_STYLES[look], backgroundColor: PALETTE[look].backdrop });
    cloudsRef.current = cloudsOn;
    // the vivid look swaps Google's own map for our relief, with the clouds over it; the others are Google's terrain map as before
    if (!tripRef.current && !localRef.current) {
      map.overlayMapTypes.clear();
      if (look === 'vivid' && world) {
        vividRef.current ??= createVivid(world.provinceAt, world.onLand);
        map.mapTypes.set('vivid', vividRef.current.base);
        map.setMapTypeId('vivid');
        if (cloudsOn) map.overlayMapTypes.push(vividRef.current.clouds);
      } else map.setMapTypeId('terrain');
    }
    // no country outlines on the vivid map (the parchment looks draw their own borders)
    map.data.setStyle(() => ({ visible: false, clickable: false }));
  }, [look, ready, world, cloudsOn]);

  // ---- what is on the map at this view ----
  const refresh = useCallback(() => {
    const map = mapRef.current;
    // the [Gates Cleared] / [Purged] marks only show from the 4th level in (zoom 6): the far map keeps just the shields
    if (map) mapBox.current?.setAttribute('data-far', (map.getZoom() ?? 4) < 6 ? '1' : '0');
    if (localRef.current && pins.current.size) { pins.current.forEach((p) => p.handle.setMap(null)); pins.current.clear(); }   // (on the city's own map the large map's pins must not be left standing: the hearth is drawn there by the city map itself, and was seen twice)
    if (!map || !world || tripRef.current || localRef.current) return;
    const zoom = Math.round(map.getZoom() ?? 4);
    setZoomShown(zoom);
    { const mc = map.getCenter(); if (mc) { const pr = world.provinceAt(mc.lat(), mc.lng()); setRegion((prev) => (prev === pr ? prev : pr)); } }
    // the shields and marks grow a little as you come in: half as big again at the closest zoom as fully zoomed out
    mapBox.current?.style.setProperty('--pin-scale', String(1 + 0.5 * Math.min(1, Math.max(0, ((map.getZoom() ?? 3) - 3) / (MAX_ZOOM - 3)))));
    const view = map.getBounds()?.toJSON();
    if (!view) return;
    const padLat = (view.north - view.south) * 0.15;
    const padLng = (view.east > view.west ? view.east - view.west : 360 - view.west + view.east) * 0.15;
    const inView = (lat: number, lng: number) => lat <= view.north + padLat && lat >= view.south - padLat && (view.east >= view.west ? lng >= view.west - padLng && lng <= view.east + padLng : lng >= view.west - padLng || lng <= view.east + padLng);
    const ink = PALETTE[lookRef.current].ink;
    const wanted = new Map<string, { spot: Spot; labelled: boolean }>();
    // nothing sits on top of anything else: a pin yields to one placed before it (cities first) within a few pixels, and a name is only written where it has room
    const proj = map.getProjection();
    const scale = 256 * 2 ** (map.getZoom() ?? zoom);
    const taken: { x: number; y: number; room: number }[] = [];
    const grow = 1 + 0.5 * Math.min(1, Math.max(0, ((map.getZoom() ?? 3) - 3) / (MAX_ZOOM - 3))); // (the icons grow as you come in)
    const written: { x: number; y: number; w: number }[] = [];
    // the map shows only icons and shields: a place's name is on its card when it is tapped
    const add = (spot: Spot, _wantsName: boolean) => {
      let labelled = false;
      if (wanted.has(spot.id)) return; // (a hearth already stands where this place is)
      if (wanted.size >= 700) return;
      let x = 0, y = 0;
      if (proj) {
        const pt = proj.fromLatLngToPoint(new google.maps.LatLng(spot.lat, spot.lng));
        if (pt) { x = pt.x * scale; y = pt.y * scale; }
        // how big this icon is drawn (the shield 44, a town 27, a village 20, the rest 22), so two icons are kept apart by half of each, with a little to spare
        const room = (spot.kind === 'crest' || spot.pic === 'hearth' ? 46 : spot.kind === 'town' ? 29 : spot.kind === 'village' ? 22 : 24) * grow;
        if (taken.some((q) => Math.abs(q.x - x) < (room + q.room) / 2 && Math.abs(q.y - y) < (room + q.room) / 2)) return; // (what lies under a city's icon gives way: the cities are placed first)
        taken.push({ x, y, room });
        const w = Math.min(190, spot.name.length * 9);
        if (labelled && written.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 8 && Math.abs(q.y - y) < 25)) labelled = false;
        if (labelled) written.push({ x, y, w });
      }
      wanted.set(spot.id, { spot, labelled });
    };

    // the traveller's own hearth: a large castle with their shield in it, put down before everything else so that nothing crowds it, and seen even fully zoomed out
    { const hh = accountRef.current?.home; const pf = accountRef.current?.profile; if (hh && hh.lat !== undefined && hh.lng !== undefined && hh.placeId && inView(hh.lat, hh.lng)) { add({ id: hh.placeId, kind: 'house', real: hh.address ?? 'Your hearth', name: (hh.address ?? 'Your hearth').split(',')[0], province: world.provinceAt(hh.lat, hh.lng), lat: hh.lat, lng: hh.lng, fame: 999, pic: 'hearth', note: 'Your hearth', flags: 1, iso2: pf?.sigilIso ?? undefined, sigilCity: pf?.sigilCity ?? undefined }, false); if (wanted.has(hh.placeId)) seenRef.current.add(hh.placeId); } }
    for (const [vi, v] of vacationsRef.current.entries()) { if (inView(v.lat, v.lng)) { const pf = accountRef.current?.profile; add({ id: v.placeId, kind: 'house', real: v.name, name: v.name, province: world.provinceAt(v.lat, v.lng), lat: v.lat, lng: v.lng, fame: 999, pic: 'hearth', note: 'Your vacation hearth', flags: vi + 2, iso2: pf?.sigilIso ?? undefined, sigilCity: pf?.sigilCity ?? undefined }, false); seenRef.current.add(v.placeId); } }
    // the cities, biggest first and more of them as you come in: crests (the anchors of metros over a million), towns (smaller metros that stand alone),
    // and villages (every other city over 60,000, drawn as a farm, a mill or a mine)
    const tiers: [typeof world.cities.crest, number, 'crest' | 'town' | 'village', number][] = [
      [world.cities.crest, 1e9, 'crest', 260], [world.cities.town, townCount(zoom), 'town', 220], [world.cities.village, villageCount(zoom), 'village', 260],
    ];
    for (const [list, allowed, kind, cap] of tiers) {
      let shown = 0;
      for (let i = 0; i < list.length && i < allowed && shown < cap; i++) {
        const [name, lat, lng, pop, , iso2] = list[i];
        if (!inView(lat, lng) || (kind === 'crest' && !crestOk(zoom, pop, iso2, name))) continue;
        const province = world.provinceOfSpot(`c:${name}:${lat}`, lat, lng, iso2);
        const pic = kind === 'village' || kind === 'town' ? settlementPic(kind, name, pop, province) : undefined;
        add({ id: `c:${name}:${lat}`, kind, real: name, name: loreName(name, province, { lat, lng }), province, lat, lng, fame: pop, pic, iso2,
          note: kind === 'village' ? 'A settlement of farms, mills and mines about a bigger place' : `${Math.round(pop / 1000).toLocaleString('en-US')} thousand souls` }, kind !== 'village' || zoom >= 7);
        shown++;
      }
    }
    // the key places round a city: the keep, the best-known landmarks, the towns and villages about it
    // the key places only gather round the cities marked as crests or towns
    const anchors = new Set([...world.cities.crest, ...world.cities.town].map((c) => `${c[0]}|${c[5]}`));
    if (zoom >= 9) {
      let count = 0;
      // how many of each kind round a city, by how close in the view is: a few at first, all of them at the closest
      const room = zoom === 9 ? 2 : zoom === 10 ? 4 : 7;
      for (const m of world.metros) {
        if (count > 160) break;
        if (!anchors.has(`${m.name}|${m.country}`) || !inView(m.lat, m.lng)) continue;
        const province = world.provinceOfSpot('', m.lat, m.lng, m.country);
        const used = { landmark: 0, town: 0, keep: 0 };
        for (const [name, lat, lng, kind, category, fame] of world.keys[m.id] ?? []) {
          if (kind === 'town' || used[kind] >= room + (kind === 'landmark' && m.id === 'us-ny-new-york-city' ? 1 : 0)) continue;   // (New York has one more tower than the rest)
          // the keep stands where the crest does unless the seat of government is out in the city
          if (kind === 'keep' && distanceMeters({ lat, lng }, { lat: m.lat, lng: m.lng }) < 2500) continue;
          used[kind]++;
          add({ id: `k:${m.id}:${name}`, kind, real: name, name: kind === 'keep' ? `${loreName(m.name, province)} Keep` : landmarkName(name, m.name, province, { lat, lng }, category), province, lat, lng, fame, note: kind === 'landmark' ? category : `Round ${loreName(m.name, province)}` }, kind !== 'landmark' || zoom >= 10);
          count++;
        }
      }
    }
    // the countryside: waterfalls, caves, ruins, forts, camps, beacons, fire mountains, springs, passes, glaciers, groves, shrines and peaks
    const fameFloor = wildFame(zoom);
    if (zoom >= 3) {
      let count = 0;
      for (const [id, name, lat, lng, type, fame] of world.wild) {
        if (count > 420) break;
        if ((fame < fameFloor && !(zoom <= 4 && famousFar(name, type, fame))) || !inView(lat, lng)) continue;
        const province = world.provinceAt(lat, lng);
        add({ id: `w:${id}`, kind: type, real: name, name: wildName(name, type, province), province, lat, lng, fame, pic: wildPic(type, name), note: KIND_TITLE[type] ?? type }, zoom >= 7);
        count++;
      }
    }

    // the Quests list: what is in this view (nothing at the farthest zoom)
    setNearby([...wanted.values()].map((w) => w.spot).sort((x, y) => y.fame - x.fame).slice(0, 120));

    // pins are added and taken away one by one, so the rest does not flicker
    for (const [id, pin] of pins.current) {
      const want = wanted.get(id);
      const key = want ? `${want.labelled}|${seenRef.current.has(id)}|${clearedRef.current.has(id)}|${lookRef.current}` : '';
      if (!want || key !== pin.key) { pin.handle.setMap(null); pins.current.delete(id); }
    }
    for (const [id, { spot, labelled }] of wanted) {
      if (pins.current.has(id)) continue;
      const isSeen = seenRef.current.has(id);
      const isCleared = clearedRef.current.has(id);
      const handle = createHtmlMarker({ position: { lat: spot.lat, lng: spot.lng }, element: pinElement(spot, ink, isSeen, labelled, isCleared, () => { pinTap(spot.kind, spot.pic, spot.real); setSelected(spot); showMap(); }), zIndex: spot.pic === 'hearth' ? 10 : spot.kind === 'crest' ? 9 : spot.kind === 'town' ? 8 : spot.kind === 'village' ? 7 : 5 }); // (a city's icon is above everything round it)
      handle.setMap(map);
      pins.current.set(id, { handle, key: `${labelled}|${isSeen}|${isCleared}|${lookRef.current}` });
    }
  }, [world]);

  // the names of the provinces and the seas, written across the land and water at the far-out views
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    labels.current.forEach((h) => h.setMap(null));
    labels.current = [];
    if (trip || zoomShown > 7) return;
    const pal = PALETTE[look];
    if (zoomShown <= 6) {
      for (const p of Object.values(PROVINCES)) {
        if (!p.label) continue;
        const el = document.createElement('div');
        el.className = 'em-province';
        el.style.color = look !== 'oblivion' ? '#f2f2ee' : '#3b2a1a';
        el.innerHTML = `<b>${p.name}</b>`;
        const h = createHtmlMarker({ position: p.label, element: el, zIndex: 2 });
        h.setMap(map);
        labels.current.push(h);
      }
    }
    for (const sea of SEAS) {
      if (zoomShown > (sea.big ? 6 : 7) || (!sea.big && zoomShown < 4)) continue;
      const h = createHtmlMarker({ position: sea.at, element: wordLabel(sea.name, sea.big ? 'em-sea em-sea-big' : 'em-sea', pal.ocean), zIndex: 1 });
      h.setMap(map);
      labels.current.push(h);
    }
  }, [ready, look, zoomShown, trip]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const handle = map.addListener('idle', refresh);
    refresh();
    return () => handle.remove();
  }, [ready, refresh]);
  // a look or a discovery changes how pins are drawn
  useEffect(() => { refresh(); }, [look, seen, cleared, refresh]);

  // ---- search ----
  const search = async (e: React.FormEvent) => { e.preventDefault(); await searchFor(query); };
  const searchFor = async (text: string, picked?: Picked) => {
    const q = text.trim();
    const map = mapRef.current;
    if (!q || !map) return;
    // a place already travelled to is where it was; a suggestion is looked up by Google's own mark for it
    const known = placeOfTrip(q);
    const found = known ? { name: q, center: known, bounds: null } : await findPlace(q, picked?.placeId);
    if (!found) { say('NO SUCH PLACE ON THE MAP'); return; }
    const hit = picked?.business ? { ...found, name: q } : found;   // (a business keeps its name as it was offered, not the bare street address)
    // a house or a building (a small result) inside a city: the fogged city opens on it with its card
    const spanKm = hit.bounds ? Math.hypot((hit.bounds.north - hit.bounds.south) * 111, (hit.bounds.east - hit.bounds.west) * 111 * Math.cos((hit.center.lat * Math.PI) / 180)) : 0;
    if (world && spanKm < 1.2) {
      const m = metroForSpot(world, { real: hit.name, lat: hit.center.lat, lng: hit.center.lng });
      if (m && distanceMeters(hit.center, { lat: m.lat, lng: m.lng }) / 1000 <= m.radiusKm) {
        const province = world.provinceOfSpot('', m.lat, m.lng, m.country);
        const addr: Spot = { id: `a:${hit.center.lat.toFixed(5)},${hit.center.lng.toFixed(5)}:${encodeURIComponent(hit.name.slice(0, 80))}`, kind: 'house', real: hit.name, name: hit.name.split(',')[0], province, lat: hit.center.lat, lng: hit.center.lng, fame: 0, note: hit.name };
        await openFogged(m, hit.center, 'lookup', undefined, addr);
        return;
      }
    }
    if (localRef.current) leaveLocal();
    const far = !(map.getBounds()?.contains(hit.center));
    if (hit.bounds) map.fitBounds(hit.bounds, 0); else { map.setCenter(hit.center); map.setZoom(10); }
    if ((map.getZoom() ?? 0) > 10) map.setZoom(10);
    if (far) landWhoosh(); else buzz('tap');
    say(hit.name.toUpperCase());
  };

  // ---- find myself, and discover what is within reach ----
  // AUTO-DISCOVER is on from the first opening (so the phone asks for its permissions at once) and stays on every time the app is opened, until the traveller turns it off
  const [following, setFollowing] = useState(() => { try { return localStorage.getItem('eldermaps:follow') !== 'off'; } catch { return true; } });
  // the light load: after three minutes without moving a block the position is watched lazily (long moves only, a rough fix), and while the screen is off the places are looked at every ten seconds at most; on a journey it is watched closely
  const [resting, setResting] = useState(false);
  const restRef = useRef(false);
  const stillAnchor = useRef<LatLng | null>(null);
  const stillSince = useRef(Date.now());
  useEffect(() => { restRef.current = resting; }, [resting]);
  // (the phone is asked once for permission to show a notice when a place is found with the app in a pocket)
  useEffect(() => { if (following) void enableNotifications(); }, [following]);
  useEffect(() => {
    if (!following || trip) { setResting(false); return; }
    stillSince.current = Date.now();
    const timer = window.setInterval(() => { if (!restRef.current && Date.now() - stillSince.current > 180_000) setResting(true); }, 20_000);
    const wake = () => { if (document.visibilityState === 'visible') { stillSince.current = Date.now(); setResting(false); } };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); };
  }, [following, !!trip]); // eslint-disable-line react-hooks/exhaustive-deps
  /** AUTO-DISCOVER on or off is kept on the traveller's profile, so it is as they left it the next time (and on another device). */
  const rememberFollow = (on: boolean) => { try { if (on) localStorage.removeItem('eldermaps:follow'); else localStorage.setItem('eldermaps:follow', 'off'); } catch { /* fine */ } const id = accountRef.current?.session?.user.id; if (id) void db().from('profiles').upsert({ user_id: id, auto_discover: on }); };
  useEffect(() => {
    const id = account.session?.user.id;
    if (!id) return;
    void db().from('profiles').select('auto_discover').eq('user_id', id).maybeSingle().then((r) => { if ((r.data as { auto_discover?: boolean } | null)?.auto_discover) setFollowing(true); });
  }, [account.session?.user.id]);
  // where you stand, on the map: a shield with a pointer (the horse and rider take its place once a journey begins)
  const addrMark = useRef<HtmlMarkerHandle | null>(null);
  useEffect(() => {
    addrMark.current?.setMap(null); addrMark.current = null;
    const map = mapRef.current;
    if (!selected || !selected.id.startsWith('a:') || selected.pic === 'hearth' || !map) return;   // (a hearth is already on the map: no second icon is laid over it)
    // the same picture as on the card, on the spot, above everything (the top-down streets of a Town Atlas too)
    const el = pinElement(selected, readableInk(PROVINCES[selected.province]), true, false, false, () => undefined);
    el.classList.add('em-addr-pin');
    addrMark.current = createHtmlMarker({ position: { lat: selected.lat, lng: selected.lng }, element: el, zIndex: 30 });
    addrMark.current.setMap(map);
    return () => { addrMark.current?.setMap(null); addrMark.current = null; };
  }, [selected]);
  // every address this person has paid to glimpse keeps its small icon on their own map, with or without a Viviograph (the id carries the spot and the name: "a:lat,lng:name")
  const paidMarks = useRef<HtmlMarkerHandle[]>([]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !world) return;
    const hh = account.home;
    for (const id of glimpsed) {
      const hit = /^a:(-?[\d.]+),(-?[\d.]+):(.*)$/.exec(id);
      if (!hit) continue;
      const lat = Number(hit[1]), lng = Number(hit[2]);
      let real = hit[3];
      try { real = decodeURIComponent(real); } catch { /* a name cut mid-letter stays as it is */ }
      // (a hearth has its own icon: no second one is laid on it)
      if (hh && hh.lat !== undefined && hh.lng !== undefined && distanceMeters({ lat, lng }, { lat: hh.lat, lng: hh.lng }) < 35) continue;
      if (vacations.some((v) => distanceMeters({ lat, lng }, { lat: v.lat, lng: v.lng }) < 35)) continue;
      const shop = businessIn(real);
      const spot: Spot = { id, kind: 'house', real, name: shop ? tradeName(shop, world.provinceAt(lat, lng)) : real.split(',')[0], trade: shop ? true : undefined, oldName: shop || undefined, province: world.provinceAt(lat, lng), lat, lng, fame: 0, pic: addressPic(real, id), note: real };
      const el = pinElement(spot, readableInk(PROVINCES[spot.province]), true, false, cleared.has(id), () => { pinTap(spot.kind, spot.pic, spot.real); setSelected(spot); showMap(); });
      const h = createHtmlMarker({ position: { lat, lng }, element: el, zIndex: 11 });
      h.setMap(map); paidMarks.current.push(h);
    }
    return () => { paidMarks.current.forEach((h) => h.setMap(null)); paidMarks.current = []; };
  }, [glimpsed, cleared, ready, world, look, account.home, vacations]); // eslint-disable-line react-hooks/exhaustive-deps
  // a looked-up address that is really a business (or one of the city's own plotted places) takes that place's made-up name: its street number is not shown as its name
  useEffect(() => {
    const spot = selected;
    if (!spot || !spot.id.startsWith('a:') || spot.pic === 'hearth' || spot.trade !== undefined) return;
    let off = false;
    void (async () => {
      const found = businessIn(spot.real) || (await businessAt(spot.real, spot.lat, spot.lng));
      if (off) return;
      const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
      const plotted = found ? cityQuests.find((q) => plain(q.real) === plain(found) && distanceMeters({ lat: q.lat, lng: q.lng }, spot) < 120) : undefined;
      setSelected((now) => (now && now.id === spot.id ? { ...now, trade: !!found, ...(found ? { name: plotted?.name ?? tradeName(found, now.province), oldName: found } : {}) } : now));
    })();
    return () => { off = true; };
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const youMark = useRef<HtmlMarkerHandle | null>(null);
  /** Is this spot at the traveller's own hearth (within a block of it)? There the shield is drawn over the castle. */
  const atHome = (p: LatLng): boolean => { const hh = accountRef.current?.home; return !!hh && hh.lat !== undefined && hh.lng !== undefined && distanceMeters(p, { lat: hh.lat, lng: hh.lng }) < 60; };
  const showYou = (here: LatLng | null) => {
    const map = mapRef.current;
    if (!here || !map) { youMark.current?.setMap(null); youMark.current = null; return; }
    if (!youMark.current) {
      // the traveller on the map is the shield (the same as the button that finds them), with a ring of pale gold light that goes out from it when it is found
      const el = document.createElement('div');
      el.className = 'em-you';
      el.innerHTML = `<span class="em-you-ring"></span><span class="em-you-ring em-you-ring2"></span><img src="${import.meta.env.BASE_URL}nav-shield.webp" alt="" draggable="false" />`;
      youMark.current = createHtmlMarker({ position: here, element: el, zIndex: 8 });
      youMark.current.setMap(map);
    } else youMark.current.setPosition(here);
    youMark.current.setZIndex(atHome(here) ? 40 : 8);
  };
  /** The shield shines: a ring of ethereal light goes out from it. */
  const pulseYou = () => {
    const node = document.querySelector('.em-you') as HTMLElement | null;
    if (!node) return;
    node.classList.remove('pulse'); void node.offsetWidth; node.classList.add('pulse');
    window.setTimeout(() => node.classList.remove('pulse'), 2200);
  };
  useEffect(() => { if (!following) showYou(null); }, [following]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The places travellers have pictured in each neighbourhood whose Viviograph is owned (asked for again every ten minutes while near it). */
  const gazPlaces = useRef(new Map<string, { at: number; places: Spot[] }>());
  /** Passing a pictured place in an owned neighbourhood discovers it, whether or not the Viviograph is showing: driving, walking, the phone in a pocket. */
  const passGazetteers = (here: LatLng, accuracy: number) => {
    if (!world || !accountRef.current?.session) return;
    const reach = Math.max(245, Math.min(Number.isFinite(accuracy) ? accuracy : 0, 400));   // (the same reach as WastelandMaps: about 800 ft, or the phone's own accuracy when that is worse)
    for (const key of legendsRef.current) {
      const m = world.metros.find((x) => x.id === key.split(':')[0]);
      if (!m || distanceMeters(here, { lat: m.lat, lng: m.lng }) > (m.radiusKm + 5) * 1000) continue;
      let have = gazPlaces.current.get(key);
      if (!have || Date.now() - have.at > 600_000) {
        const entry = { at: Date.now(), places: have?.places ?? [] };
        gazPlaces.current.set(key, (have = entry));
        void legendGlimpsed(m, world.provinceAt(m.lat, m.lng), key).then((list) => { if (list.length) entry.places = list; }).catch(() => undefined);
      }
      for (const sp of have.places) if (!/^[ckw]:/.test(sp.id) && distanceMeters(here, { lat: sp.lat, lng: sp.lng }) < reach) discover(sp, here, undefined, key);
    }
  };
  useEffect(() => {
    if (!following || !world) return;
    let stopFn: (() => void) | null = null, cancelled = false, lastWork = 0;
    void watchFixes((fix) => {
      void checkScribing();
      const here = { lat: fix.lat, lng: fix.lng };
      // moved more than a block from where the phone last sat: not resting any more
      const still = stillAnchor.current;
      if (!still || distanceMeters(still, here) > 30) { stillAnchor.current = here; stillSince.current = Date.now(); if (restRef.current) setResting(false); }
      if (document.hidden && !tripRef.current && Date.now() - lastWork < 10_000) return;
      lastWork = Date.now();
      showYou(tripRef.current ? null : here);
      passGazetteers(here, fix.accuracy);
      if (!tripRef.current) {
        for (const m of world.metros.slice(0, 1500)) {
          if (Math.abs(m.lat - here.lat) > 0.2 || Math.abs(m.lng - here.lng) > 0.3) continue;
          for (const [name, lat, lng, kind, category] of world.keys[m.id] ?? []) {
            if (distanceMeters(here, { lat, lng }) < 500) discover({ id: `k:${m.id}:${name}`, kind, real: name, name: kind === 'keep' ? name : landmarkName(name, m.name, world.provinceAt(lat, lng), { lat, lng }, category), province: 'cyrodiil', lat, lng, fame: 0, note: '' }, here);
          }
        }
        for (const [id, name, lat, lng, type] of world.wild) {
          if (Math.abs(lat - here.lat) < 0.01 && Math.abs(lng - here.lng) < 0.015 && distanceMeters(here, { lat, lng }) < 500) discover({ id: `w:${id}`, kind: type, real: name, name, province: 'cyrodiil', lat, lng, fame: 0, note: '' }, here);
        }
      }
      // a big city is discovered by going into its area, at least half a mile in
      if (!tripRef.current) {
        for (const m of world.metros) {
          if (Math.abs(m.lat - here.lat) > m.radiusKm / 111 + 0.05 || Math.abs(m.lng - here.lng) > m.radiusKm / (111 * Math.max(0.2, Math.cos((m.lat * Math.PI) / 180))) + 0.05) continue;
          if (!inMetroReach(here.lat, here.lng, m, world.metros)) continue;
          let anchor: [string, number, number, number, 'crest' | 'town' | 'village', string] | null = null; let gap = 25_000;
          for (const c of [...world.cities.crest, ...world.cities.town]) { const d = distanceMeters({ lat: c[1], lng: c[2] }, { lat: m.lat, lng: m.lng }); if (d < gap) { gap = d; anchor = c; } }
          if (!anchor) continue;
          const prov = world.provinceOfSpot(`c:${anchor[0]}:${anchor[1]}`, anchor[1], anchor[2], anchor[5]);
          discover({ id: `c:${anchor[0]}:${anchor[1]}`, kind: anchor[4], real: anchor[0], name: loreName(anchor[0], prov, { lat: anchor[1], lng: anchor[2] }), province: prov, lat: anchor[1], lng: anchor[2], fame: anchor[3], note: '', iso2: anchor[5] }, here, m.id);
        }
      }
      if (localRef.current && fogCircles.current.length) { fogCircles.current[0] = { lat: here.lat, lng: here.lng, r: 900 }; drawFog(); }
      // on the road
      const t = tripRef.current;
      if (t) {
        // off the plotted road for a few fixes running (a different turn was taken): the road is found again from where the rider is
        // (a clear miss: two fixes running; a road running beside the plotted one, a service road next to a highway, sits only a few lanes off: it is told by staying that far off for several fixes while really moving)
        // (the phone's own accuracy reading sets how much a miss counts for: a poor reading (a block or more off) is not taken for leaving the road, and a good one is held to a tighter line)
        const acc = Number.isFinite(fix.accuracy) && fix.accuracy > 0 ? fix.accuracy : 15, poor = acc > 120;
        // (riding: a clear miss, or a road beside the plotted one told by staying a few lanes off for several readings; walking: held to a tight line, since a walker's path is exact)
        const foot = !!t.walking;
        const onFar = snapToRoute(t.route, here, foot ? Math.max(12, Math.min(30, acc * 1.2)) : Math.max(30, Math.min(75, acc * 1.8))), onNear = foot ? onFar : snapToRoute(t.route, here, Math.max(12, Math.min(26, acc)));
        if (poor) { /* a reading this loose says little about the road */ }
        else if (!onFar) offCount.current += 1; else offCount.current = 0;
        if (!poor && !foot && onFar && !onNear && speedRef.current > 3) nearOff.current += 1; else if (!poor) nearOff.current = 0;
        // riding: going against the way the road runs (a U-turn, the wrong way down it) for three readings in a row, each far enough on to tell
        if (!foot) {
          const prev = wayFrom.current;
          if (!prev) wayFrom.current = here;
          else if (distanceMeters(prev, here) >= 8) {
            const rb = routeBearingAt(t.route, here);
            const diff = rb === null ? 0 : Math.abs(((bearingBetween(prev, here) - rb + 540) % 360) - 180);
            wrongStreak.current = diff > 125 ? wrongStreak.current + 1 : 0;
            wayFrom.current = here;
          }
        }
        const wayBack = !foot && wrongStreak.current >= 3;
        // walking, but plainly on a horse (over 4.5 m/s as an average over eight seconds): back to the riding road
        { const now = Date.now(), tr = speedTrail.current; tr.push({ t: now, p: here }); while (tr.length && now - tr[0].t > 14_000) tr.shift();
          if (foot && tr.length >= 4 && (now - tr[0].t) / 1000 >= 8 && distanceMeters(tr[0].p, here) / ((now - tr[0].t) / 1000) > 4.5 && !rerouting.current) { speedTrail.current = []; say('MOVING TOO FAST TO WALK: BACK TO RIDING'); void rerouteFrom(here, false); } }
        if ((offCount.current >= (foot ? 3 : 2) || nearOff.current >= 5 || wayBack) && !rerouting.current && Date.now() - lastReroute.current > (foot ? 8000 : 6000)) { nearOff.current = 0; offCount.current = 0; wrongStreak.current = 0; wayFrom.current = null; void rerouteFrom(here); }
        const p = progressAlong(t.route, here);
        { const now = Date.now(), lf = lastFixAt.current; if (lf && now - lf.t > 400) { const v = distanceMeters(lf.pos, here) / ((now - lf.t) / 1000); speedRef.current = speedRef.current ? speedRef.current * 0.6 + v * 0.4 : v; lastFixAt.current = { pos: here, t: now }; } else if (!lf) lastFixAt.current = { pos: here, t: now }; }
        setTrip({ ...t, step: p.step, toTurn: p.toTurn, remaining: p.remaining, gps: true });
        // the rider is drawn ON the road: a reading a few metres to one side is put on the road itself
        // (riding, the mark is put on the road within what the reading's accuracy allows; walking it stays where the phone says, since a walker is as often on the pavement beside the road as on it)
        const snapR = t.walking ? 0 : Math.max(22, Math.min(45, acc * 1.5)), onTheRoad = snapR > 0 ? snapToRoute(t.route, here, snapR) : null;
        const onRoad = onTheRoad?.point ?? here;
        roadLayers.current.me?.setPosition(onRoad);
        aimRef.current(onRoad, !snapToRoute(t.route, here, Math.max(30, snapR)) && moveBearing.current !== null ? moveBearing.current : undefined);
        if (followCam.current) mapRef.current?.panTo(onRoad);
        if (lastHere.current && distanceMeters(lastHere.current, here) > 4) { moveBearing.current = bearingBetween(lastHere.current, here); faceRider(moveBearing.current); lastHere.current = here; } else if (!lastHere.current) lastHere.current = here;
        // arrived: about 25 feet before the end of the road
        if (p.remaining < Math.max(18, Math.min(32, speedRef.current * 1.5)) + 8) arrive(t.to);
      }
    },
    // only a refusal turns it off: a moment without a signal (a tunnel, a bad fix) must not end a journey
    (code) => { if (code === 1) { setFollowing(false); say('THE ROAD CANNOT FIND YOU: LOCATION IS OFF'); } },
    { lowPower: !trip, idle: resting && !trip, background: { title: 'ElderMaps is exploring', message: 'Discovering places as you move. Turn AUTO-DISCOVER off to stop.' } },
    ).then((off) => { if (cancelled) off(); else stopFn = off; });
    return () => { cancelled = true; stopFn?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [following, world, discover, !!trip, resting]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the local view: ME zooms into the city, drawn like the Town Atlas's streets, with everything beyond your neighbourhood (and what you have paid to have pictured) in fog ----
  const localRef = useRef(false);
  const [local, setLocal] = useState(false);
  const fogCv = useRef<HTMLCanvasElement>(null);
  // the road: the map layer that turns heading-up, the fog beyond the road, which of the two maps (large / city) shows, and where the rider is
  const rotBox = useRef<HTMLDivElement>(null);
  // two taps on open map: the map takes the whole screen under its own title and buttons (lib/bigMap.ts)
  const appBox = useRef<HTMLDivElement>(null);
  const bigMap = useBigMap({ map: () => mapBox.current, ignore: '.em-pin, button, a, [role="button"], .gm-style-iw', chrome: '.em-head, .em-title, .em-title *', off: !!trip });
  useEffect(() => {
    const map = mapRef.current, c = map?.getCenter();
    if (bigMap) appBox.current?.scrollTo(0, 0);
    const t = window.setTimeout(() => { if (map) { google.maps.event.trigger(map, 'resize'); if (c) map.setCenter(c); } }, 90);
    return () => window.clearTimeout(t);
  }, [bigMap]);
  const heading = useRef(0);
  const navLevel = useRef<'wide' | 'city' | null>(null);
  const overviewUntil = useRef(0);
  const navRegion = useRef('cyrodiil');
  const fogRoute = useRef<LatLng[]>([]);
  const navFogRef = useRef(false);
  const [navFog, setNavFog] = useState(false);
  const riderPos = useRef<LatLng | null>(null);
  const fogCircles = useRef<{ lat: number; lng: number; r: number }[]>([]);
  const fogMetro = useRef<Metro | null>(null);
  /** The metros whose haze is lifted (this one, and any neighbour whose gates are open too): each a clear disc of its own radius. */
  const fogClear = useRef<ClearDisc[]>([]);
  const fogOpenRef = useRef(false);
  const hazeSheet = useRef<HTMLCanvasElement | null>(null);
  const [fogOpen, setFogOpen] = useState(false);
  const drawFog = useCallback(() => {
    const map = mapRef.current, cv = fogCv.current, box = mapBox.current;
    if (!map || !cv || !box) return;
    // when no haze is wanted the canvas is wiped (it kept the last haze drawn on it, which showed as a dark large map when a journey began from inside a city)
    if (!localRef.current && !navFogRef.current) { cv.getContext('2d')?.clearRect(0, 0, cv.width, cv.height); return; }
    const edgeHaze = localRef.current && fogOpenRef.current;   // (the gates cleared: the city and its suburbs are clear, the haze of war waits beyond its edge)
    if (edgeHaze && !fogClear.current.length) { cv.getContext('2d')?.clearRect(0, 0, cv.width, cv.height); return; }
    const proj = map.getProjection(), bounds = map.getBounds();
    if (!proj || !bounds) return;
    const W = box.clientWidth, H = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d') as CanvasRenderingContext2D;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const zoom = map.getZoom() ?? 15, scale = 2 ** zoom;
    const nw = proj.fromLatLngToPoint(new google.maps.LatLng(bounds.getNorthEast().lat(), bounds.getSouthWest().lng()));
    if (!nw) return;
    const onRoad = !!tripRef.current; // (on a journey the haze draws back: more of the way is clear, and it is thinner)
    g.fillStyle = onRoad ? 'rgba(11, 13, 16, 0.8)' : 'rgba(11, 13, 16, 0.94)';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    if (edgeHaze) {
      // every open metro is a wide clear disc (its own radius, suburbs and all) with a soft rim; the haze closes in beyond
      const mpp = (156543.03392 * Math.cos(((map.getCenter()?.lat() ?? 0) * Math.PI) / 180)) / 2 ** zoom;
      for (const c of fogClear.current) {
        const pt = proj.fromLatLngToPoint(new google.maps.LatLng(c.lat, c.lng));
        if (!pt) continue;
        const x = (pt.x - nw.x) * scale, y = (pt.y - nw.y) * scale, rin = (c.r * 1000) / mpp, rout = rin * 1.18;
        // each disc is made on a sheet of its own, trimmed where a neighbour's shut gates begin, and then cut out of the haze
        const sheet = (hazeSheet.current ??= document.createElement('canvas'));
        if (sheet.width !== cv.width || sheet.height !== cv.height) { sheet.width = cv.width; sheet.height = cv.height; }
        const q = sheet.getContext('2d') as CanvasRenderingContext2D;
        q.setTransform(dpr, 0, 0, dpr, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H);
        const gr = q.createRadialGradient(x, y, rin, x, y, rout);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        q.fillStyle = gr; q.beginPath(); q.arc(x, y, rout, 0, Math.PI * 2); q.fill();
        q.globalCompositeOperation = 'destination-out';
        for (const k of c.cuts) {
          const at = (k.max * 1000) / mpp, soft = 600 / mpp, far = rout * 3;
          const line = q.createLinearGradient(x + k.ux * (at - soft), y - k.uy * (at - soft), x + k.ux * (at + soft), y - k.uy * (at + soft));
          line.addColorStop(0, 'rgba(0,0,0,0)'); line.addColorStop(1, 'rgba(0,0,0,1)');
          q.save();
          q.beginPath(); q.arc(x + (k.nx * 1000) / mpp, y - (k.ny * 1000) / mpp, (k.r * 1000) / mpp, 0, Math.PI * 2); q.clip();   // (only the neighbour's own ground)
          q.translate(x, y); q.rotate(Math.atan2(-k.uy, k.ux)); q.beginPath(); q.rect(at - soft, -far, far, far * 2); q.setTransform(dpr, 0, 0, dpr, 0, 0);
          q.fillStyle = line; q.fill();
          q.restore();
        }
        g.drawImage(sheet, 0, 0, W, H);
      }
    }
    for (const c of edgeHaze ? [] : fogCircles.current) {
      const pt = proj.fromLatLngToPoint(new google.maps.LatLng(c.lat, c.lng));
      if (!pt) continue;
      const x = (pt.x - nw.x) * scale, y = (pt.y - nw.y) * scale;
      const r = (onRoad ? c.r * 2 : c.r) / ((156543.03392 * Math.cos((c.lat * Math.PI) / 180)) / 2 ** zoom);
      const gr = g.createRadialGradient(x, y, r * 0.55, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // on the road: the way ahead stays clear, with a soft edge, and the fog closes in on both sides
    const way = fogRoute.current;
    if (way.length > 1) {
      const lat0 = way[0].lat, pxm = scale / (156543.03392 * Math.cos((lat0 * Math.PI) / 180));
      const px = way.map((p) => { const pt = proj.fromLatLngToPoint(new google.maps.LatLng(p.lat, p.lng)); return pt ? { x: (pt.x - nw.x) * scale, y: (pt.y - nw.y) * scale } : null; });
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [wm, a] of [[420, 0.22], [310, 0.3], [220, 0.5], [150, 0.9]] as [number, number][]) {
        g.strokeStyle = `rgba(0,0,0,${a})`; g.lineWidth = Math.max(6, wm * pxm * (onRoad ? 1.9 : 1));
        g.beginPath(); let pen = false;
        for (const q of px) { if (!q) { pen = false; continue; } if (!pen) { g.moveTo(q.x, q.y); pen = true; } else g.lineTo(q.x, q.y); }
        g.stroke();
      }
    }
    // the zoom buttons stay bright: a clear window is cut in the haze round them
    const zc = box.querySelector('.gm-bundled-control') as HTMLElement | null;
    if (zc) { const zr = zc.getBoundingClientRect(), br = box.getBoundingClientRect(); g.fillStyle = '#000'; g.fillRect(zr.left - br.left - 10, zr.top - br.top - 10, zr.width + 20, zr.height + 20); }
    g.globalCompositeOperation = 'source-over';
  }, []);
  const leaveLocal = useCallback(() => {
    const map = mapRef.current;
    if (!localRef.current || !map) return;
    localRef.current = false; setLocal(false); setLegendSkin(false);
    streets.current?.detach(); streets.current = null;
    map.setOptions({ styles: WORLD_STYLES[lookRef.current], maxZoom: MAX_ZOOM, backgroundColor: PALETTE[lookRef.current].backdrop });
    if (lookRef.current === 'vivid' && vividRef.current) {
      map.mapTypes.set('vivid', vividRef.current.base); map.setMapTypeId('vivid'); map.overlayMapTypes.clear();
      if (cloudsRef.current) map.overlayMapTypes.push(vividRef.current.clouds);
      map.data.setStyle(() => ({ visible: false, clickable: false }));
    } else map.setMapTypeId('terrain');
    map.setZoom(Math.min(MAX_ZOOM, 10));
    window.setTimeout(() => refresh(), 250);
  }, [refresh]);
  // zooming out past the city goes back to the large map; the fog follows every move
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !local) return;
    /** The size of the plotted places on the city map grows from a little over their size at the far view to three times it close in. */
    const cityScale = () => { const z = map.getZoom() ?? 15; mapBox.current?.style.setProperty('--city-k', (1.2 + 1.8 * Math.max(0, Math.min(1, (z - 13) / 4))).toFixed(2)); };
    cityScale();
    const hs = [map.addListener('drag', () => {
      const c = fogCtx.current;
      if (!c.canPan && c.lock) { map.setCenter(c.lock); flashNote(c.mode === 'me' ? NAV_NOTE : GATE_NOTE); } else flashNote(NAV_NOTE);
    }), map.addListener('zoom_changed', () => { cityScale(); if ((map.getZoom() ?? 15) < 12) leaveLocal(); else drawFog(); }), map.addListener('bounds_changed', drawFog), map.addListener('idle', drawFog)];
    drawFog();
    // a finger held on a house or a building (without moving) asks what stands there: the address, with its card
    const box = mapBox.current;
    let timer = 0, down: { x: number; y: number } | null = null;
    const cancel = () => { window.clearTimeout(timer); down = null; };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest('button, .em-fog-note')) return;
      down = { x: e.clientX, y: e.clientY };
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (down) void whatStandsAt(down.x, down.y); down = null; }, 650);
    };
    const onMove = (e: PointerEvent) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) cancel(); };
    box?.addEventListener('pointerdown', onDown); box?.addEventListener('pointermove', onMove); box?.addEventListener('pointerup', cancel); box?.addEventListener('pointercancel', cancel);
    return () => { hs.forEach((h) => h.remove()); cancel(); box?.removeEventListener('pointerdown', onDown); box?.removeEventListener('pointermove', onMove); box?.removeEventListener('pointerup', cancel); box?.removeEventListener('pointercancel', cancel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local, leaveLocal, drawFog]);

  /** What stands at a point of the screen on the city's map: its address, as a card (the same as one looked up in the address bar). */
  const whatStandsAt = async (clientX: number, clientY: number) => {
    const map = mapRef.current, box = mapBox.current, proj = map?.getProjection(), c = map?.getCenter();
    if (!map || !box || !proj || !c || !world) return;
    const r = box.getBoundingClientRect();
    const scale = 2 ** (map.getZoom() ?? 15), wc = proj.fromLatLngToPoint(c);
    if (!wc) return;
    const pt = proj.fromPointToLatLng(new google.maps.Point(wc.x + (clientX - r.left - r.width / 2) / scale, wc.y + (clientY - r.top - r.height / 2) / scale));
    if (!pt) return;
    const { results } = await new google.maps.Geocoder().geocode({ location: pt }).catch(() => ({ results: [] as google.maps.GeocoderResult[] }));
    const hit = results.find((x) => x.types.includes('street_address') || x.types.includes('premise')) ?? results[0];
    if (!hit) { say('NOTHING IS KNOWN OF THAT SPOT'); return; }
    const center = { lat: hit.geometry.location.lat(), lng: hit.geometry.location.lng() };
    const m = fogMetro.current;
    const province = m ? world.provinceOfSpot('', m.lat, m.lng, m.country) : world.provinceAt(center.lat, center.lng);
    const name = hit.formatted_address;
    const addr: Spot = { id: `a:${center.lat.toFixed(5)},${center.lng.toFixed(5)}:${encodeURIComponent(name.slice(0, 80))}`, kind: 'house', real: name, name: name.split(',')[0], province, lat: center.lat, lng: center.lng, fame: 0, note: name };
    setSelected(addr);
    showMap();
  };

  /** The shield-city of a metro whose dragon waits at its gates (the nearest one within 30 km). */
  const anchorOf = (metro: Metro): string | null => { let id: string | null = null, gap = 30; for (const c of [...world!.cities.crest, ...world!.cities.town]) { const d = distanceMeters({ lat: c[1], lng: c[2] }, { lat: metro.lat, lng: metro.lng }) / 1000; if (d < gap) { gap = d; id = `c:${c[0]}:${c[1]}`; } } return id; };
  /** Are the gates of this metro open to the traveller? Then the haze is gone and the city map may be entered and left freely (the rules: lib/openLands). */
  const lands = () => openLands(world!.metros, [...world!.cities.crest, ...world!.cities.town], clearedRef.current);
  const metroOpen = (m: Metro): boolean => !!world && lands().isOpen(m);
  /** How a city or town stands with its gates: 'shut' (under siege), 'open' (the shield of a city whose gates are open) or 'none' (no gates: an ordinary place, which every town within an open city is). */
  const gatesOf = (s: Spot): 'shut' | 'open' | 'none' => {
    if (s.kind !== 'crest' && s.kind !== 'town') return 'none';
    if (cleared.has(s.id)) return 'open';
    if (!world) return 'shut';
    const within = world.metros.filter((m) => distanceMeters({ lat: s.lat, lng: s.lng }, { lat: m.lat, lng: m.lng }) / 1000 <= m.radiusKm * 1.05 && metroOpen(m));
    // (a city or town with a metro of its own keeps its gates until that metro is open: a suburb of a neighbouring city, open by that city's victory, must not open them for it)
    const own = metroForSpot(world, s);
    if (own && anchorOf(own) === s.id && !metroOpen(own)) return 'shut';
    return !within.length ? 'shut' : within.some((m) => anchorOf(m) === s.id) ? 'open' : 'none';
  };
  /** The rules of the fogged city for this person: the Town Atlas bought; the city's own glimpse paid and its guard (the dragon or foes it gave) cleared; and the bubbles of what they have paid to have pictured. */
  const gateOf = async (metro: Metro) => {
    const cityId = anchorOf(metro);
    let owned = (import.meta.env.DEV && new URLSearchParams(window.location.search).has('legendtest')) || [...legendsRef.current].some((k) => k === metro.id || k.startsWith(metro.id + ':')); // (while developing, ?legendtest owns every legend)
    const bubbles: { lat: number; lng: number; r: number }[] = [];
    if (account.session) {
      const uid = account.session.user.id;
      const [mu, un] = await Promise.all([db().from('metro_unlocks').select('metro_id').eq('user_id', uid), db().from('unlocks').select('place_id').eq('user_id', uid)]);
      // (an atlas already known to be owned stays owned: a lookup that fails or comes back empty on the way back in from the large map must not take it away)
      owned = owned || [...legendsRef.current].some((k) => k === metro.id || k.startsWith(metro.id + ':')) || (!mu.error && ((mu.data ?? []) as { metro_id: string }[]).some((r) => r.metro_id === metro.id || r.metro_id.startsWith(metro.id + ':')));
      for (const r of (un.data ?? []) as { place_id: string }[]) {
        if (r.place_id === cityId) continue; // the city's own picture does not light up its streets
        const sp = spotById(world!, r.place_id);
        if (sp && distanceMeters({ lat: sp.lat, lng: sp.lng }, { lat: metro.lat, lng: metro.lng }) / 1000 <= metro.radiusKm * 1.1) bubbles.push({ lat: sp.lat, lng: sp.lng, r: 450 });
      }
    }
    return { owned, cleared: (import.meta.env.DEV && new URLSearchParams(window.location.search).has('legendtest')) || (!!cityId && cleared.has(cityId)) || metroOpen(metro), bubbles, cityId };
  };
  /** How the open fogged view behaves: whether it may be panned, where it is held, and how it came about. */
  const fogCtx = useRef<{ canPan: boolean; lock: { lat: number; lng: number } | null; mode: 'me' | 'lookup' | 'card'; lastNote: number }>({ canPan: false, lock: null, mode: 'me', lastNote: 0 });
  const fogBar = !!local && !!fogMetro.current && !fogOpen;
  /** The Town Atlas is offered on the city map once the gates are cleared (the dragon slain) and it is not yet owned. */
  // after the first level, once: an invitation to the other world (back on the map first, where nothing else is open)
  const [promo, setPromo] = useState(false);
  const promoLevel = levelInfo(account.points).level;
  useEffect(() => {
    if (promo || promoLevel < 1 || viewing || houseOpen || accountOpen || trip) return;
    try { if (localStorage.getItem(PROMO_KEY)) return; } catch { return; }
    const t = window.setTimeout(() => { try { localStorage.setItem(PROMO_KEY, '1'); } catch { /* fine */ } showMap(); setPromo(true); }, 2200);
    return () => window.clearTimeout(t);
  }, [promo, promoLevel, viewing, houseOpen, accountOpen, trip]); // eslint-disable-line react-hooks/exhaustive-deps
  // on a trip the zoom buttons and the shield rise above the arrival bubble, however tall it is
  const [navLift, setNavLift] = useState(120);
  useEffect(() => {
    if (!trip) return;
    let ro: ResizeObserver | null = null;
    const t = window.setInterval(() => {
      const el = document.querySelector<HTMLElement>('.em-nav-bottom');
      if (!el) return;
      window.clearInterval(t);
      const fit = () => setNavLift(Math.max(120, Math.round(el.offsetHeight + 12 + 10 - 52 + 28)));
      fit(); ro = new ResizeObserver(fit); ro.observe(el);
    }, 200);
    return () => { window.clearInterval(t); ro?.disconnect(); };
  }, [trip]);
  const atlasOffer = !!local && !!fogMetro.current && fogOpen && !!hoodNow && !(!!fogMetro.current && legendsOwned.has(hoodKey(fogMetro.current.id, hoodNow))); // (gone over a neighbourhood whose Viviograph is already owned)
  // (the banner stays up over the whole city map as it is panned; only the name of the neighbourhood changes)
  const GATE_NOTE = 'A HAZE OF SMOKE AND ASH CLOUDS THIS CITY. SLAY THE DRAGON AT THE GATES, OR MOUNT YOUR STEED AND LET THE VOICE OF THE QUEST GUIDE YOU TO THIS LOCATION.';
  const NAV_NOTE = GATE_NOTE;
  // out past the open city, in the haze of war, a word says why (for as long as the middle of the map is out there)
  const [inHaze, setInHaze] = useState(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!local || !fogOpen || trip || !map) { setInHaze(false); return; }
    const look = () => { const c = map.getCenter(); if (c) setInHaze(fogClear.current.length > 0 && !isClear(fogClear.current, c.lat(), c.lng())); };
    look();
    const h = map.addListener('center_changed', look);
    return () => h.remove();
  }, [local, fogOpen, trip, fogMetro.current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const flashNote = (text: string) => { if (fogOpenRef.current) return; const now = Date.now(); if (now - fogCtx.current.lastNote > 3500) { fogCtx.current.lastNote = now; say(text); } };

  /** Opens the fogged city: ME (your neighbourhood), a looked-up address, or the city's card. The Town Atlas, if bought, opens the whole city instead. */
  const openFogged = async (metro: Metro, center: { lat: number; lng: number }, mode: 'me' | 'lookup' | 'card', here?: { lat: number; lng: number }, address?: Spot, keepZoom?: number) => {
    const map = mapRef.current;
    if (!map || !world) return;
    if (!localRef.current && mode !== 'me') landWhoosh();   // (the large map coming down into a city; ME does its own)
    const gate = await gateOf(metro);
    const owned = gate.owned;   // (a Viviograph owned here: only a neighbourhood's own picture; it opens nothing else)
    const open = gate.cleared;   // (the dragon slain: no haze, and the whole city may be explored)
    fogOpenRef.current = open; setFogOpen(open);
    const canPan = open;
    if (mode === 'card' && !canPan) { say(GATE_NOTE); return; }
    const region = world.provinceAt(center.lat, center.lng);
    const kit = roadKitFor(region);
    pins.current.forEach((p) => p.handle.setMap(null)); pins.current.clear();
    labels.current.forEach((h) => h.setMap(null)); labels.current = [];
    setSelected(null);
    map.setOptions({ styles: localStyleFor(region), maxZoom: 19, backgroundColor: kit.ground });
    map.setMapTypeId('roadmap'); map.overlayMapTypes.clear();
    map.data.setStyle(() => ({ visible: false, clickable: false }));
    streets.current?.detach();
    streets.current = createStreetLayer(map, kit, roadKitName(region));
    setNearby([]);
    const circles = open ? [] : [...(here ? [{ ...here, r: 900 }] : []), ...gate.bubbles, ...(address ? [{ lat: address.lat, lng: address.lng, r: 450 }] : [])];
    fogCircles.current = circles;
    fogMetro.current = metro;
    fogClear.current = open ? lands().discs(metro) : [];
    fogCtx.current = { canPan, lock: canPan ? null : center, mode, lastNote: 0 };
    localRef.current = true; setLocal(true); setLegendSkin(owned);
    map.setCenter(center); map.setZoom(keepZoom ?? (mode === 'lookup' ? 17 : owned && mode === 'card' ? 14 : 15));
    if (address) setSelected(address);
    if (!canPan) { const who = accountRef.current?.session?.user.id; if (!who || !localStorage.getItem('eldermaps:bearings:' + who)) setBearings(true); }
  };


  /** Goes to a place from the large map: to the closest zoom of the large map over it (its card stays open); but a city or town whose gates are cleared goes down into the city map, centred on its downtown. */
  const focusSpot = (spot: Spot) => {
    const map = mapRef.current;
    if (!map || !world || localRef.current) return;
    if (spot.kind === 'crest' || spot.kind === 'town') {
      const m = metroForSpot(world, spot);
      if (m && (cleared.has(spot.id) || metroOpen(m))) { setSelected(null); void openFogged(m, { lat: m.lat, lng: m.lng }, 'card'); return; }
    }
    map.panTo({ lat: spot.lat, lng: spot.lng });
    map.setZoom(MAX_ZOOM);
  };
  const focusRef = useRef(focusSpot); focusRef.current = focusSpot;
  useEffect(() => { pinDouble = (sp) => focusRef.current(sp); return () => { pinDouble = null; }; }, []);
  // (the name on a card: a tap on a phone or tablet, a double click on a computer; a tap that is also reported as a double click goes once)
  const lastFocus = useRef(0);
  const cardNameFocus = (sp: Spot, kind: 'tap' | 'double') => { const coarse = window.matchMedia?.('(pointer: coarse)').matches; if ((kind === 'tap') !== !!coarse) return; const t = Date.now(); if (t - lastFocus.current < 600) return; lastFocus.current = t; focusRef.current(sp); };

  /** With a Town Atlas, zooming in over its city (pinch, or the + button, at the closest the large map goes) goes down into the city's own map, and zooming out leaves it again: freely, both ways. */
  // (the newest of these, not the ones from when the map was set up: they know who is signed in and which atlases they own)
  const latestGate = useRef<{ open: typeof openFogged; isOpen: typeof metroOpen } | null>(null);
  latestGate.current = { open: openFogged, isOpen: metroOpen };
  /** The city the zoom is aimed at when its gates are not yet cleared: the DOMINANT city of the area (the biggest of those the middle of the map lies in or close to), so two cities near each other give one popup, over the bigger. */
  const gateFlashMarker = useRef<{ setMap(m: google.maps.Map | null): void } | null>(null);
  const flashGateCity = (): boolean => {
    const map = mapRef.current, c = map?.getCenter();
    if (!map || !world || !c) return false;
    const at = { lat: c.lat(), lng: c.lng() };
    let best: Metro | null = null;
    for (const m of world.metros) { const d = distanceMeters(at, { lat: m.lat, lng: m.lng }) / 1000; if (d <= Math.max(m.radiusKm, 12) && (!best || m.pop > best.pop)) best = m; }
    if (!best || latestGate.current?.isOpen(best)) return false;   // (a city whose gates are cleared is not flashed at)
    gateFlashMarker.current?.setMap(null);
    const el = document.createElement('div'); el.className = 'em-gate-flash'; el.textContent = 'CLEAR THE GATES TO ENTER THIS CITY';
    const mk = createHtmlMarker({ position: { lat: best.lat, lng: best.lng }, element: el, zIndex: 20 }); mk.setMap(map); gateFlashMarker.current = mk;
    window.setTimeout(() => { if (gateFlashMarker.current === mk) { mk.setMap(null); gateFlashMarker.current = null; } }, 2400);
    return true;
  };
  const enterAtlas = useCallback((): boolean => {
    const map = mapRef.current;
    if (!map || !world || localRef.current || tripRef.current) return false;
    const c = map.getCenter();
    if (!c || (map.getZoom() ?? 0) < MAX_ZOOM) return false;
    const at = { lat: c.lat(), lng: c.lng() };
    // the metro is chosen the way the locator shield chooses it: the NEAREST one the point lies within (not the first in the list, which could be another city whose area overlaps), and then it is opened like any
    let metro: Metro | null = null, best = Infinity;
    for (const m of world.metros) { const d = distanceMeters(at, { lat: m.lat, lng: m.lng }) / 1000; if (d <= m.radiusKm && d < best) { best = d; metro = m; } }
    if (metro && latestGate.current?.isOpen(metro)) { void latestGate.current.open(metro, at, 'card', undefined, undefined, 13); return true; }
    return false;
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !world || local || trip) return;
    let t = 0;
    const h = map.addListener('zoom_changed', () => { window.clearTimeout(t); t = window.setTimeout(() => { enterAtlas(); }, 250); });
    return () => { window.clearTimeout(t); h.remove(); };
  }, [ready, world, local, trip, enterAtlas]);

  useEffect(() => { if (!local && hold === 'dwarven') setHold('all'); }, [local, hold]); // eslint-disable-line react-hooks/exhaustive-deps
  // DISTRICTS on the city maps (PLAT, PARCHMENT and over a VIVIOGRAPH): with a style chosen, the districts of the other styles are veiled and that style's stay clear (a Viviograph takes no tint of its own: it is veiled or clear like the district it lies in)
  const veilPoly = useRef<google.maps.Polygon | null>(null);
  useEffect(() => {
    veilPoly.current?.setMap(null); veilPoly.current = null;
    const map = mapRef.current, m = fogMetro.current;
    if (!local || hold === 'all' || !map || !m || trip) return;
    let off = false;
    // by the city's squares (the Viviograph neighbourhoods), each of which is wholly one people's: the same squares that are painted and sold
    const near = world?.metros.filter((x) => x.id !== m.id && fogClear.current.some((c) => c.lat === x.lat && c.lng === x.lng)) ?? [];   // (the neighbours whose haze is lifted too)
    // (the open city's own squares come first: a neighbouring town's list may lay squares of its own over the city, on another grid and of other peoples, and those are left out where they lie on it)
    const own = (l: Hood[][]): Hood[] => l.slice(1).reduce((all, more) => all.concat(more.filter((h) => !all.some((o) => Math.min(o.north, h.north) - Math.max(o.south, h.south) > 0.0015 && Math.min(o.east, h.east) - Math.max(o.west, h.west) > 0.0015))), l[0] ?? []);
    void Promise.all([zonesOf(m.id, 'imperial'), Promise.all([m, ...near].map((x) => hoodsOf(x.id))).then(own)]).then(([z, hoods]) => {
      if (off || !mapRef.current) return;
      // a square with soft, rounded corners (holes run the other way round from the outer ring). A corner is rounded only where the shape really turns there: two squares of one people side by side stay joined.
      const square = (h: Hood): google.maps.LatLngLiteral[] => {
        const ry = (h.north - h.south) * 0.22, rx = (h.east - h.west) * 0.22, out: google.maps.LatLngLiteral[] = [];
        const kin = (lat: number, lng: number): boolean => hoods.some((o) => o !== h && o.style === h.style && lat > o.south && lat < o.north && lng > o.west && lng < o.east);
        const midLat = (h.north + h.south) / 2, midLng = (h.west + h.east) / 2, dLat = (h.north - h.south) * 0.6, dLng = (h.east - h.west) * 0.6;
        // north-west, south-west, south-east, north-east: for each, which way it lies and the arc (in quarter turns) that rounds it
        for (const [sy, sx, from] of [[1, -1, 1], [-1, -1, 2], [-1, 1, 3], [1, 1, 0]] as const) {
          const cLat = sy > 0 ? h.north : h.south, cLng = sx > 0 ? h.east : h.west;
          if (kin(midLat + sy * dLat, midLng + sx * (dLng * 0.5)) || kin(midLat + sy * (dLat * 0.5), midLng + sx * dLng)) { out.push({ lat: cLat, lng: cLng }); continue; }
          for (let i = 0; i <= 6; i++) { const t = ((from + i / 6) * Math.PI) / 2; out.push({ lat: cLat - sy * ry + Math.sin(t) * ry, lng: cLng - sx * rx + Math.cos(t) * rx }); }
        }
        return out;
      };
      const paths: google.maps.LatLngLiteral[][] = [];
      if (z.home === hold) { for (const h of hoods) if (h.style && h.style !== hold) paths.push(square(h)); }   // (the open land round the city is the home people's)
      else {
        const R = (m.radiusKm + 400) * 1000, dLat = R / 111320, dLng = R / (111320 * Math.cos((m.lat * Math.PI) / 180));
        paths.push([{ lat: m.lat + dLat, lng: m.lng - dLng }, { lat: m.lat + dLat, lng: m.lng + dLng }, { lat: m.lat - dLat, lng: m.lng + dLng }, { lat: m.lat - dLat, lng: m.lng - dLng }]);
        for (const h of hoods) if (h.style === hold) paths.push(square(h));
      }
      if (!paths.length) return;
      veilPoly.current = new google.maps.Polygon({ map: mapRef.current, paths, fillColor: '#06080c', fillOpacity: 0.5, strokeWeight: 0, clickable: false, zIndex: 1 });
    });
    return () => { off = true; veilPoly.current?.setMap(null); veilPoly.current = null; };
  }, [local, legendSkin, hold, trip, fogMetro.current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // ICONS: ALL / NONE over a Viviograph: with the icons off, the marks that stand on a drawn neighbourhood of the traveller's own (the pre-plotted ones and the ones rendered into it) are hidden so the picture can be seen clean
  const [iconsOff, setIconsOff] = useState(false);
  /** Is a Viviograph picture showing right now (the map is close enough and its middle is over a drawn neighbourhood of the traveller's own)? The Icons button is there only then. */
  const [gazShowing, setGazShowing] = useState(false);
  const drawnHoods = useRef<Hood[]>([]);
  /** Which neighbourhood pictures are laid on the map (the little folk are there as long as these are). */
  const [drawnKey, setDrawnKey] = useState('');
  useEffect(() => {
    const map = mapRef.current;
    if (!local || !map) return;
    const apply = () => {
      const box = mapBox.current; if (!box) return;
      box.querySelectorAll<HTMLElement>('.em-pin[data-ll]').forEach((el) => {
        const [la, lo] = (el.dataset.ll ?? '').split(',').map(Number);
        const inside = iconsOff && !!hoodAt(drawnHoods.current, la, lo);
        if (inside) { if (el.style.display !== 'none') el.style.display = 'none'; } else if (el.style.display === 'none') el.style.display = '';
      });
    };
    apply();
    let raf = 0; const sched = (): void => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; apply(); }); };
    const hs = [map.addListener('idle', apply), map.addListener('zoom_changed', () => window.setTimeout(apply, 60)), map.addListener('bounds_changed', sched), map.addListener('center_changed', sched)];
    const mo = new MutationObserver(sched);   // (a mark the map draws anew while panning is hidden the moment it appears, so it never shows, or sticks, for a second or two)
    if (mapBox.current) mo.observe(mapBox.current, { childList: true, subtree: true });
    const t = window.setInterval(apply, 1500);   // (marks are added a little after the map settles)
    return () => { hs.forEach((h) => h.remove()); mo.disconnect(); if (raf) cancelAnimationFrame(raf); window.clearInterval(t); };
  }, [local, iconsOff, legendSkin, scribeDone, hoodNow?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // how close in the map is: the ships and the little folk are not even loaded farther out (a phone runs short of memory and starts the app over)
  const [folkNear, setFolkNear] = useState(false);
  const [shipsNear, setShipsNear] = useState(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!local || !map) { setFolkNear(false); setShipsNear(false); return; }
    const look = () => { const z = map.getZoom() ?? 0; setFolkNear(z >= FOLK_FROM - 0.4); setShipsNear(z >= SHIPS_FROM - 0.4); };
    look();
    const h = map.addListener('zoom_changed', look);
    return () => h.remove();
  }, [local]);
  // THE LITTLE FOLK: while Viviograph pictures are on the map, small people of the district's own peoples walk their streets (lib/folk.ts). It is not taken down by a zoom or a pan
  useEffect(() => {
    const map = mapRef.current, box = mapBox.current;
    if (!local || !legendSkin || !drawnKey || !folkNear || !map || !box || !drawnHoods.current.length) return;
    const layer = new FolkLayer(map, box, drawnHoods.current, fogMetro.current?.id ?? null);
    return () => { layer.destroy(); releaseFolk(); };   // (zoomed out again, their pictures are let go of)
  }, [local, legendSkin, drawnKey, scribeDone, folkNear]); // eslint-disable-line react-hooks/exhaustive-deps
  // SHIPS: a neighbourhood that is largely water has a few old sailing ships on it (lib/ships.ts)
  useEffect(() => {
    const map = mapRef.current, box = mapBox.current;
    if (!local || !legendSkin || !drawnKey || !shipsNear || !map || !box || !drawnHoods.current.length) return;
    const layer = new ShipLayer(map, box, drawnHoods.current);
    return () => layer.destroy();
  }, [local, legendSkin, drawnKey, scribeDone, shipsNear]); // eslint-disable-line react-hooks/exhaustive-deps
  // the traveller's hearth stays on the city's own map too (when their home is within the city's view)
  const homeLocal = useRef<HtmlMarkerHandle | null>(null);
  const vacationLocal = useRef<HtmlMarkerHandle[]>([]);
  // (a vacation hearth too: the castle with one more flag for each, at the address, in place of the plain address mark)
  useEffect(() => {
    vacationLocal.current.forEach((h) => h.setMap(null)); vacationLocal.current = [];
    const map = mapRef.current, pf = account.profile;
    if (!local || !map || !world) return;
    vacations.forEach((v, vi) => {
      const spot: Spot = { id: v.placeId, kind: 'house', real: v.name, name: v.name, province: world.provinceAt(v.lat, v.lng), lat: v.lat, lng: v.lng, fame: 999, pic: 'hearth', note: 'Your vacation hearth', flags: vi + 2, iso2: pf?.sigilIso ?? undefined, sigilCity: pf?.sigilCity ?? undefined };
      const el = pinElement(spot, readableInk(PROVINCES[spot.province]), true, false, false, () => { pinTap(spot.kind, spot.pic, spot.real); setSelected(spot); showMap(); });
      const h = createHtmlMarker({ position: { lat: v.lat, lng: v.lng }, element: el, zIndex: 24 }); h.setMap(map); vacationLocal.current.push(h);
    });
    return () => { vacationLocal.current.forEach((h) => h.setMap(null)); vacationLocal.current = []; };
  }, [local, vacations, account.profile?.sigilCity, world]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    homeLocal.current?.setMap(null); homeLocal.current = null;
    const map = mapRef.current; const hh = account.home; const pf = account.profile;
    if (!local || !map || !world || !hh || hh.lat === undefined || hh.lng === undefined || !hh.placeId) return;
    const c = map.getCenter(); const m = fogMetro.current;
    if (c && distanceMeters({ lat: c.lat(), lng: c.lng() }, { lat: hh.lat, lng: hh.lng }) > Math.max(30000, (m?.radiusKm ?? 30) * 1000)) return;
    const spot: Spot = { id: hh.placeId, kind: 'house', real: hh.address ?? 'Your hearth', name: (hh.address ?? 'Your hearth').split(',')[0], province: world.provinceAt(hh.lat, hh.lng), lat: hh.lat, lng: hh.lng, fame: 999, pic: 'hearth', note: 'Your hearth', flags: 1, iso2: pf?.sigilIso ?? undefined, sigilCity: pf?.sigilCity ?? undefined };
    const el = pinElement(spot, readableInk(PROVINCES[spot.province]), true, false, false, () => { pinTap(spot.kind, spot.pic, spot.real); setSelected(spot); showMap(); });
    { const w = pins.current.get(hh.placeId); if (w) { w.handle.setMap(null); pins.current.delete(hh.placeId); } }
    homeLocal.current = createHtmlMarker({ position: { lat: hh.lat, lng: hh.lng }, element: el, zIndex: 25 });
    homeLocal.current.setMap(map);
    return () => { homeLocal.current?.setMap(null); homeLocal.current = null; };
  }, [local, account.home?.lat, account.home?.lng, account.home?.placeId, account.profile?.sigilCity, world]); // eslint-disable-line react-hooks/exhaustive-deps

  // the names of the city's districts, floated over its map (the Old Dwarven District near downtown, a Dunmer Slums, an Altmer Terrace, a Little Orsinium...): while the city's own map is open, in a middle range of zoom
  useEffect(() => {
    const map = mapRef.current; const m = fogMetro.current;
    if (!local || !map || !m) return;
    let dead = false; const made: HtmlMarkerHandle[] = []; const els: HTMLElement[] = [];
    const show = () => { const z = map.getZoom() ?? 0; els.forEach((e) => { const hood = e.classList.contains('em-hood'); const on = hood ? z >= 14.5 && z <= 17.5 : z >= 13 && z <= 16.5; e.style.display = on ? '' : 'none'; }); };
    void districtLabels(m).then(async (fixed) => {
      const hoods = world ? await hoodLabels(m, (real, styleName) => (styleName === 'dwarven' && townCentre(real, 'dwarven', (t) => loreName(t, 'cyrodiil'))) || loreName(real, PROVINCE_OF_STYLE[styleName as keyof typeof PROVINCE_OF_STYLE] ?? 'cyrodiil'), fixed) : [];
      const list = [...fixed, ...hoods];
      if (dead) return;
      for (const d of list) {
        const el = document.createElement('div'); el.className = d.kind === 'hood' ? 'em-district em-hood' : 'em-district'; el.textContent = d.name; el.setAttribute('translate', 'no');
        const h = createHtmlMarker({ position: { lat: d.lat, lng: d.lng }, element: el, zIndex: 3 });
        h.setMap(map); made.push(h); els.push(el);
      }
      show();
    });
    const zl = map.addListener('zoom_changed', show);
    return () => { dead = true; zl.remove(); made.forEach((h) => h.setMap(null)); };
  }, [local, world, fogMetro.current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (local && look === 'vivid') setLook('skyrim'); else if (!local && look === 'skyrim') setLook('vivid'); }, [local]); // eslint-disable-line react-hooks/exhaustive-deps
  // the famous buildings of the city (its own quests), on the city's map only: large marks so they are seen well even when zoomed out, and in the Quests lists while in the city
  const [cityQuests, setCityQuests] = useState<Spot[]>([]);
  /** The city map's view now, so the places of its neighbourhoods can appear as it is zoomed in and panned (one in each neighbourhood at first, then more). */
  const [cityView, setCityView] = useState<{ z: number; n: number; s: number; e: number; w: number } | null>(null);
  const hoodRank = useRef(new Map<string, number>());
  useEffect(() => {
    const map = mapRef.current;
    if (!local || !map) { setCityView(null); return; }
    const upd = () => { const b = map.getBounds()?.toJSON(), z = Math.round(map.getZoom() ?? 15); if (b) setCityView((p) => (p && p.z === z && Math.abs(p.n - b.north) < 1e-4 && Math.abs(p.e - b.east) < 1e-4 && Math.abs(p.s - b.south) < 1e-4 && Math.abs(p.w - b.west) < 1e-4 ? p : { z, n: b.north, s: b.south, e: b.east, w: b.west })); };
    upd();
    const l = [map.addListener('idle', upd), map.addListener('zoom_changed', upd)];
    return () => l.forEach((x) => x.remove());
  }, [local]);
  /** The city's places that are showing now: its landmark quests always; the places picked for its neighbourhoods by zoom (the first in each at the city map's first level, three at the second, all from the third in); only what is in view. */
  const cityShown = useMemo(() => {
    const v = cityView;
    const per = !v || v.z >= 15 ? 99 : v.z === 14 ? 3 : 1;
    const padLat = v ? (v.n - v.s) * 0.1 : 0, padLng = v ? (v.e - v.w) * 0.1 : 0;
    return cityQuests.filter((q) => {
      if (q.id.startsWith('p:') && (hoodRank.current.get(q.id) ?? 0) >= per) return false;
      return !v || (q.lat <= v.n + padLat && q.lat >= v.s - padLat && q.lng <= v.e + padLng && q.lng >= v.w - padLng);
    });
  }, [cityQuests, cityView]);
  const questMarks = useRef<HtmlMarkerHandle[]>([]);
  useEffect(() => {
    const m = fogMetro.current;
    if (!local || !m || !world || !fogOpen) { setCityQuests([]); return; }
    let off = false;
    type Q = { id: string; real: string; name: string; kind: string; pic: string; lat: number; lng: number; lore: string };
    const get = (f: string): Promise<Q[]> => fetch(`${import.meta.env.BASE_URL}data/${f}.json`).then((r) => (r.ok ? r.json() : null)).then((d: { quests?: Q[]; places?: Q[] } | null) => d?.quests ?? d?.places ?? []).catch(() => []);
    // the city's landmark quests, and the shops, taverns and markets picked for each of its neighbourhoods (both appear once the dragon is cleared; neither needs a Viviograph)
    void Promise.all([get(`cityquests/${m.id}`), get(`hoodplaces/${m.id}`)]).then(([quests, shops]) => {
      if (off) return;
      { const seen2 = new Map<string, number>(); hoodRank.current = new Map(); for (const sp of shops as (Q & { hood?: string })[]) { const k = sp.hood ?? ''; const r = seen2.get(k) ?? 0; seen2.set(k, r + 1); hoodRank.current.set(sp.id, r); } }
      setCityQuests([...quests, ...shops].map((q) => { const prov = world.provinceAt(q.lat, q.lng); return { id: q.id, kind: q.kind, real: q.real, name: saintWords(q.name, prov), province: prov, lat: q.lat, lng: q.lng, fame: 500, pic: variantPic((q as { cat?: string }).cat, q.pic, q.id), note: saintWords(q.lore, prov) }; }));
    });
    return () => { off = true; };
  }, [local, world, fogOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // a plotted quest whose very building the person has already paid to have pictured (as a landmark of the large map) counts as theirs: glimpsed, purged and found the same way
  useEffect(() => {
    const m = fogMetro.current;
    if (!m || !world || !cityQuests.length) return;
    const keys = world.keys[m.id] ?? [];
    const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
    const g: string[] = [], c: string[] = [], n: string[] = [];
    for (const q of cityQuests) {
      const twin = keys.find((k) => norm(k[0]) === norm(q.real) || distanceMeters({ lat: k[1], lng: k[2] }, { lat: q.lat, lng: q.lng }) < 40);
      if (!twin) continue;
      const tid = `k:${m.id}:${twin[0]}`;
      if (glimpsed.has(tid) && !glimpsed.has(q.id)) g.push(q.id);
      if (cleared.has(tid) && !cleared.has(q.id)) c.push(q.id);
      if (seen.has(tid) && !seen.has(q.id)) n.push(q.id);
    }
    if (g.length) setGlimpsed((p) => new Set([...p, ...g]));
    if (c.length) setCleared((p) => new Set([...p, ...c]));
    if (n.length) setSeen((p) => new Set([...p, ...n]));
  }, [cityQuests, glimpsed, cleared, seen, world]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    questMarks.current.forEach((h) => h.setMap(null)); questMarks.current = [];
    const map = mapRef.current;
    if (!local || !map || !cityShown.length) return;
    for (const q of cityShown) {
      const el = pinElement(q, readableInk(PROVINCES[q.province]), seenRef.current.has(q.id), false, cleared.has(q.id), () => { pinTap(q.kind, q.pic, q.real); setSelected(q); showMap(); });
      const h = createHtmlMarker({ position: { lat: q.lat, lng: q.lng }, element: el, zIndex: 20 });
      h.setMap(map); questMarks.current.push(h);
    }
    return () => { questMarks.current.forEach((h) => h.setMap(null)); questMarks.current = []; };
  }, [local, cityShown, cleared]); // eslint-disable-line react-hooks/exhaustive-deps
  // the Town Atlas skin on the city's own map, in place (it keeps up with panning because it is drawn by the map's own overlay): the textured buildings, the marks of the whole city and every address rendered there
  useEffect(() => {
    skinLayer.current?.detach(); skinLayer.current = null; tilesOn.current = false; mapRef.current?.getDiv().classList.remove('em-world-on');
    skinPins.current.forEach((h) => h.setMap(null)); skinPins.current = [];
    const map = mapRef.current, m = fogMetro.current;
    if (!local || !map || !world || !m) { setLegendSpots([]); return; }
    let off = false; const lockL: google.maps.MapsEventListener[] = [];
    // the Viviograph: the pictures of the neighbourhoods this person owns, laid on the plat. Panning over one switches it on (the map is then held north-up, from the third level of the city map in); elsewhere the plat shows.
    const ownedAll = hoodList.filter((h) => legendsOwned.has(hoodKey(m.id, h)));
    // the street grid of the plat stays OUTSIDE every rendered square of the Viviograph (whatever part of one is in view, even when the middle of the map has moved on to the next neighbourhood); with the toggle on the plat it is back everywhere
    void renderedDirs(m.id, ownedAll).then((dirs) => {
    if (off) return;
    const ownedHoods = ownedAll.map((h) => (!h.dir && dirs.has(h.id) ? { ...h, dir: dirs.get(h.id) } : h));   // (one drawn since the list was made is drawn from the bucket)
    setStreetHoles(legendSkin ? ownedHoods.filter((h) => h.dir).map((h) => ({ south: h.south, west: h.west, north: h.north, east: h.east })) : []);
    if (legendSkin && ownedHoods.length) {
      void tilesOfHoods(ownedHoods).then((tiles) => {
        if (off || !tiles.length) return;
        skinLayer.current = createTileLayer(map, tiles);
        // "<neighbourhood>, plotted by ...": a tiny fixed-size credit at the lower-left corner of each neighbourhood's picture, from the third zoom in after the pictures appear (map markers do not grow as the map is zoomed, so it stays the same size)
        const credits = tiles.filter((x) => x.plottedBy).map((x) => { const el = document.createElement('div'); el.className = 'em-plotted'; el.textContent = x.name ? `${x.name}, plotted by ${x.plottedBy}` : 'Plotted by ' + x.plottedBy; const h = createHtmlMarker({ position: { lat: x.bounds.south, lng: x.bounds.west }, element: el, zIndex: 5 }); h.setMap(map); skinPins.current.push(h); return el; });
        const drawn = ownedHoods.filter((h) => h.dir);
        drawnHoods.current = drawn; setDrawnKey(drawn.map((h) => h.dir).join(','));
        // Over a Viviograph the closest RESTING zoom is one level back (18): the painting blurs beyond it. A pinch may still go on in for a look; when the fingers lift it springs back.
        // The plat's own closest (19) holds only when what would be seen at 19 is all plat, and the pictures are mostly off the screen.
        const cap = () => {
          const z = map.getZoom() ?? 0, b = map.getBounds()?.toJSON(), c = map.getCenter();
          if (!b || !c) return 19;
          const latSpan = b.north - b.south, lngSpan = b.east - b.west, k = Math.min(1, 2 ** (z - 19));   // (k: how much of this view would still be seen at 19)
          const overlap = (s: number, n: number, w: number, e: number) => drawn.reduce((sum, h) => sum + Math.max(0, Math.min(n, h.north) - Math.max(s, h.south)) * Math.max(0, Math.min(e, h.east) - Math.max(w, h.west)), 0);
          const near = overlap(c.lat() - (latSpan * k) / 2, c.lat() + (latSpan * k) / 2, c.lng() - (lngSpan * k) / 2, c.lng() + (lngSpan * k) / 2) > 0;
          return near || overlap(b.south, b.north, b.west, b.east) > latSpan * lngSpan * 0.25 ? 18 : 19;
        };
        let fingers = 0, back = 0;
        const settle = (wait: number) => {
          window.clearTimeout(back);
          if (fingers > 0 || (map.getZoom() ?? 0) <= 18.02) return;
          back = window.setTimeout(() => { const to = cap(); if (fingers === 0 && (map.getZoom() ?? 0) > to + 0.02) map.setZoom(to); }, wait);
        };
        const box = map.getDiv(), touch = (e: TouchEvent) => { fingers = e.touches.length; if (fingers > 0) window.clearTimeout(back); else settle(600); };
        for (const t of ['touchstart', 'touchend', 'touchcancel'] as const) box.addEventListener(t, touch, { capture: true, passive: true });
        lockL.push({ remove: () => { window.clearTimeout(back); for (const t of ['touchstart', 'touchend', 'touchcancel'] as const) box.removeEventListener(t, touch, { capture: true }); } } as google.maps.MapsEventListener);
        lockL.push(map.addListener('zoom_changed', () => settle(900)), map.addListener('idle', () => settle(900)));
        const lock = () => {
          const z = map.getZoom() ?? 0, c = map.getCenter(), inside = !!c && z >= GAZETTEER_ZOOM && !!hoodAt(drawn, c.lat(), c.lng());
          const was = tilesOn.current; tilesOn.current = inside; setGazShowing((p) => (p === inside ? p : inside)); map.getDiv().classList.toggle('em-world-on', inside);
          if (was !== inside && tripRef.current) window.setTimeout(() => navSettleRef.current?.(), 0);   // (over a neighbourhood of one's own the turned, heading-up map turns back to north; off it, it turns up again)
          credits.forEach((el) => { el.style.display = z >= GAZETTEER_ZOOM + 3 ? '' : 'none'; });
          if (inside && (map.getHeading?.() ?? 0) !== 0) map.setHeading?.(0);
        };
        lockL.push(map.addListener('idle', lock), map.addListener('zoom_changed', lock), map.addListener('center_changed', lock)); lock(); settle(900);
      });
    }
    });
    const province = world.provinceOfSpot('', m.lat, m.lng, m.country);
    const put = (spot: Spot, glimpsed: boolean) => {
      if (spot.pic === 'hearth') return;   // (the traveller's hearths are drawn once, by the city map itself)
      { const hh = accountRef.current?.home; if (hh && hh.lat !== undefined && hh.lng !== undefined && spot.pic !== 'hearth' && distanceMeters({ lat: spot.lat, lng: spot.lng }, { lat: hh.lat, lng: hh.lng }) < 35) return; }
      if (spot.pic !== 'hearth' && vacationsRef.current.some((v) => distanceMeters({ lat: spot.lat, lng: spot.lng }, { lat: v.lat, lng: v.lng }) < 35)) return;   // (the hearth is drawn once: its own icon, not a second one of the address it stands on)
      const el = pinElement(spot, readableInk(PROVINCES[spot.province]), seenRef.current.has(spot.id), false, cleared.has(spot.id), () => { pinTap(spot.kind, spot.pic, spot.real); setSelected(spot); showMap(); });
      const h = createHtmlMarker({ position: { lat: spot.lat, lng: spot.lng }, element: el, zIndex: glimpsed ? 9 : 6 });
      h.setMap(map); skinPins.current.push(h);
    };
    const base = legendBaseSpots(world, m, province);
    base.forEach((sp) => put(sp, false));
    setLegendSpots(base);
    if (legendSkin) for (const h of ownedAll) void legendGlimpsed(m, province, hoodKey(m.id, h)).then((list) => { if (off) return; list.forEach((sp) => put(sp, true)); setLegendSpots((prev) => [...prev, ...list]); });
    return () => { off = true; if (localRef.current) mapRef.current?.setOptions({ maxZoom: 19 }); drawnHoods.current = []; setDrawnKey(''); setGazShowing(false); setStreetHoles([]); lockL.forEach((l) => l.remove()); tilesOn.current = false; setAtlasLoad(null); mapRef.current?.getDiv().classList.remove('em-world-on'); skinLayer.current?.detach(); skinLayer.current = null; skinPins.current.forEach((h) => h.setMap(null)); skinPins.current = []; };
  }, [local, legendSkin, world, hoodList, legendsOwned, scribeDone]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Scribing...": a neighbourhood that is owned but whose picture is still being drawn shows a small bar over its square; the map can be panned and used meanwhile, and the picture comes up by itself when it is done
  useEffect(() => {
    const map = mapRef.current, m = fogMetro.current;
    if (!local || !map || !m || !legendSkin) return;
    const pending = hoodList.filter((h) => legendsOwned.has(hoodKey(m.id, h)) && !h.dir);
    if (!pending.length) return;
    let off = false, timer = 0;
    const marks = new Map<string, HtmlMarkerHandle>(), tries = new Map<string, number>();   // (tries: which attempt each bar shows)
    const check = async () => {
      const dirs = await renderedDirs(m.id, pending);
      if (off) return;
      let done = false;
      for (const [id] of dirs) { marks.get(id)?.setMap(null); marks.delete(id); done = true; }
      // an order that failed every try is refunded and its purchase taken back: the bar goes, and they are told
      const uid = account.session?.user.id, waiting = pending.filter((h) => !dirs.has(h.id));
      if (uid && waiting.length && !(import.meta.env.DEV && new URLSearchParams(window.location.search).has('legendtest'))) {
        const r = await db().from('metro_unlocks').select('metro_id').eq('user_id', uid).in('metro_id', waiting.map((h) => hoodKey(m.id, h)));
        if (off) return;
        const have = new Set(((r.data ?? []) as { metro_id: string }[]).map((x) => x.metro_id)), gone = r.error ? [] : waiting.filter((h) => !have.has(hoodKey(m.id, h)));
        if (gone.length) {
          gone.forEach((h) => unwatchScribing(m.id, h.id));
          setLegendsOwned((p) => { const n = new Set(p); gone.forEach((h) => n.delete(hoodKey(m.id, h))); return n; });   // (the effect runs again without them)
          say(`${gone.map((h) => h.name).join(', ')} COULD NOT BE SCRIBED: YOUR SEPTIMS ARE RETURNED`);
          void account.refresh();
          return;
        }
      }
      for (const h of pending) {
        if (dirs.has(h.id)) continue;
        watchScribing(m.id, h);
        // a picture that failed its checks is drawn again: the bar starts over and says so
        const attempt = (await renderAttempt(m.id, h.id)) ?? 1;
        if (off) return;
        if (marks.has(h.id)) { if (attempt <= (tries.get(h.id) ?? 1)) continue; marks.get(h.id)?.setMap(null); marks.delete(h.id); }
        tries.set(h.id, attempt);
        const el = document.createElement('div'); el.className = 'em-scribe';
        const bar = document.createElement('div'); bar.className = 'em-scribe-bar'; bar.appendChild(document.createElement('i'));
        const label = document.createElement('span'); label.textContent = attempt > 1 ? 'Re-scribing\u2026' : 'Scribing\u2026';
        el.append(bar, label);
        const mk = createHtmlMarker({ position: { lat: (h.south + h.north) / 2, lng: (h.west + h.east) / 2 }, element: el, zIndex: 7 });
        mk.setMap(map); marks.set(h.id, mk);
      }
      if (done) setScribeDone((n) => n + 1);
      if (marks.size) timer = window.setTimeout(check, 30_000);
    };
    void check();
    return () => { off = true; window.clearTimeout(timer); marks.forEach((x) => x.setMap(null)); };
  }, [local, legendSkin, hoodList, legendsOwned]); // eslint-disable-line react-hooks/exhaustive-deps
  // the neighbourhoods of the open city, and which one is under the middle of the map
  useEffect(() => {
    const map = mapRef.current, m = fogMetro.current;
    if (!local || !map || !m) { setHoodList([]); setHoodNow(null); return; }
    let off = false; let l: google.maps.MapsEventListener | null = null;
    void hoodsOf(m.id).then((list) => {
      if (off) return;
      setHoodList(list);
      if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('legendtest') && !new URLSearchParams(window.location.search).has('nogaz')) setLegendsOwned(new Set(list.map((h) => hoodKey(m.id, h))));   // (developing: every neighbourhood is owned)
      const upd = () => { const c = map.getCenter(); const h = c ? hoodAt(list, c.lat(), c.lng()) : null; setHoodNow((p) => (p?.id === h?.id ? p : h)); };
      upd(); l = map.addListener('idle', upd);
    });
    return () => { off = true; l?.remove(); };
  }, [local, fogMetro.current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const locate = async () => {
    const map = mapRef.current;
    if (!map || !world) return;
    buzz('success'); if (!localRef.current) landWhoosh();   // (felt and heard at once, while the position is still being found; the whoosh only when it takes the large map down into the city)
    try {
      const fix = await getFix();
      const here = { lat: fix.lat, lng: fix.lng };
      setFollowing(true); rememberFollow(true);
      showYou(here); window.setTimeout(pulseYou, 60);
      let metro: Metro | null = null, best = Infinity;
      for (const m of world.metros) { const d = distanceMeters(here, { lat: m.lat, lng: m.lng }) / 1000; if (d <= m.radiusKm && d < best) { best = d; metro = m; } }
      if (!metro) { map.setCenter(here); map.setZoom(10); return; }
      await openFogged(metro, here, 'me', here);
    } catch { say('THE ROAD CANNOT FIND YOU: LOCATION IS OFF'); }
  };

  // ---- venture: the road to a place, on the flat sketched map ----
  const streets = useRef<StreetLayer | null>(null);
  // the rider on the road: its element (turned to face the way it goes) and where it was last, to know which way that is
  const riderEl = useRef<HTMLElement | null>(null);
  const lastHere = useRef<LatLng | null>(null);
  /** Once the whole road has been shown, the map comes in to street level and follows the rider. */
  const followCam = useRef(false);
  const NAV_ZOOM = 17;
  const CITY_ZOOM = 12; // from here in the city's own map shows, below it the large map
  /** Fewer points of a long road (every n-th), for drawing the whole of it at once. */
  const thin = (path: LatLng[], max: number): LatLng[] => { if (path.length <= max) return path; const k = Math.ceil(path.length / max); const out = path.filter((_, i) => i % k === 0); out.push(path[path.length - 1]); return out; };
  /** Shows the large map (the look the traveller chose) or the city's map (with its streets) under the road. */
  const navApply = (level: 'wide' | 'city') => {
    const map = mapRef.current;
    if (!map || navLevel.current === level) return;
    navLevel.current = level;
    if (level === 'city') {
      const kit = roadKitFor(navRegion.current);
      map.setOptions({ styles: world ? localStyleFor(navRegion.current) : LOCAL_STYLE, maxZoom: 19, backgroundColor: kit.ground });
      map.setMapTypeId('roadmap');
      map.overlayMapTypes.clear();
      streets.current?.detach();
      streets.current = createStreetLayer(map, kit, roadKitName(navRegion.current));
      skinLayer.current?.detach(); skinLayer.current = null;
      const c = map.getCenter();
      const here = c && world ? world.metros.find((x) => distanceMeters({ lat: c.lat(), lng: c.lng() }, { lat: x.lat, lng: x.lng }) / 1000 <= x.radiusKm) : null;
      if (here && false /* (the old live Town Atlas skin is gone: the Viviograph is the pre-rendered picture) */) { /* none */ }
    } else {
      streets.current?.detach(); streets.current = null;
      if (!localRef.current) { skinLayer.current?.detach(); skinLayer.current = null; }
      map.setOptions({ styles: WORLD_STYLES[lookRef.current], maxZoom: 19, backgroundColor: PALETTE[lookRef.current].backdrop });
      if (lookRef.current === 'vivid' && vividRef.current) { map.mapTypes.set('vivid', vividRef.current.base); map.setMapTypeId('vivid'); map.overlayMapTypes.clear(); } else { map.setMapTypeId('terrain'); map.overlayMapTypes.clear(); }
    }
    map.data.setStyle(() => ({ visible: false, clickable: false }));
  };
  /** What follows the map's level: the fog beyond the road (inside a city whose Town Atlas is not owned), and the turned, heading-up layer (city map, once the overview is over). */
  const navSettleRef = useRef<(() => void) | null>(null);
  const navSettle = () => {
    const map = mapRef.current, box = rotBox.current;
    if (!map || !box || !tripRef.current) return;
    const city = navLevel.current === 'city';
    let fog = false;
    const c = map.getCenter();
    if (city && c && world) {
      let best = Infinity, owned = false;
      for (const m of world.metros) { const d = distanceMeters({ lat: c.lat(), lng: c.lng() }, { lat: m.lat, lng: m.lng }) / 1000; if (d <= m.radiusKm && d < best) { best = d; owned = metroOpen(m); fog = !owned; } }
    }
    if (navFogRef.current !== fog) { navFogRef.current = fog; setNavFog(fog); }
    if (fog) window.setTimeout(drawFog, 30);
    const want = city && !tilesOn.current && Date.now() >= overviewUntil.current;   // (a pre-rendered atlas never turns: it is locked north-up)
    if (box.classList.contains('em-nav-rot') !== want) {
      box.classList.toggle('em-nav-rot', want);
      window.setTimeout(() => { google.maps.event.trigger(map, 'resize'); const p = riderPos.current; if (p) map.setCenter(p); drawFog(); }, 80);
    }
  };
  navSettleRef.current = navSettle;
  /** The map turns so the way ahead is straight up the screen, and the fog's clear path is cut along the road ahead of the rider. */
  const aimMap = (pos: LatLng, goingTo?: number) => {
    riderPos.current = pos;
    const t = tripRef.current, box = rotBox.current;
    if (!t || !box || Date.now() < overviewUntil.current) return;
    const path = t.route.path;
    if (goingTo !== undefined) {
      // off the plotted road: the map turns by the way the rider is really going, so ahead stays straight up
      faceRider(goingTo);
      let dlt = ((goingTo - (heading.current % 360)) % 360 + 540) % 360 - 180;
      if (Math.abs(dlt) < 1.5) dlt = 0;
      heading.current += dlt * 0.5;
      box.style.setProperty('--nav-rot', `${(-heading.current).toFixed(1)}deg`);
      box.style.setProperty('--nav-unrot', `${heading.current.toFixed(1)}deg`);
      return;
    }
    const ky = 110_540, kx = 111_320 * Math.cos((pos.lat * Math.PI) / 180);
    let from = 0, bestD = Infinity;
    for (let j = 0; j + 1 < path.length; j++) {
      const ax = (path[j].lng - pos.lng) * kx, ay = (path[j].lat - pos.lat) * ky, bx = (path[j + 1].lng - pos.lng) * kx, by = (path[j + 1].lat - pos.lat) * ky;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, u = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
      const dd = Math.hypot(ax + dx * u, ay + dy * u);
      if (dd < bestD - 1e-6) { bestD = dd; from = j + 1; }
    }
    let target: LatLng | null = null, walked = 0, last = pos;
    const ahead: LatLng[] = [pos];
    for (let j = from; j < path.length; j++) {
      const q = path[j];
      walked += distanceMeters(last, q); last = q;
      if (walked < 7000) ahead.push(q);
      if (!target && walked >= 35 && distanceMeters(pos, q) >= 25) target = q;
      if (target && walked >= 7000) break;
    }
    fogRoute.current = ahead;
    fogCircles.current = [{ lat: pos.lat, lng: pos.lng, r: 350 }];
    if (navFogRef.current) drawFog();
    if (!target) return;
    const r = Math.PI / 180;
    const y = Math.sin((target.lng - pos.lng) * r) * Math.cos(target.lat * r);
    const x = Math.cos(pos.lat * r) * Math.sin(target.lat * r) - Math.sin(pos.lat * r) * Math.cos(target.lat * r) * Math.cos((target.lng - pos.lng) * r);
    const bearing = (Math.atan2(y, x) / r + 360) % 360;
    faceRider(bearing); // the rider faces the way ahead, which the turned map shows as up
    let delta = ((bearing - (heading.current % 360)) % 360 + 540) % 360 - 180;
    if (Math.abs(delta) < 1.5) delta = 0;
    heading.current += delta * 0.6;
    box.style.setProperty('--nav-rot', `${(-heading.current).toFixed(1)}deg`);
    box.style.setProperty('--nav-unrot', `${heading.current.toFixed(1)}deg`);
  };
  const aimRef = useRef<(pos: LatLng, goingTo?: number) => void>(aimMap);
  aimRef.current = aimMap;
  /** The rider's head: the map is turned so the road ahead is up, so the rider only ever faces within a quarter-turn of up either way (never backward, however the fixes jitter at a light or mid-turn), and the angle is kept continuous so it never spins the long way round. */
  // the angle of the rider from straight up, kept between fixes: it starts at 0 (up), follows the road only while the road's bearing is steady and the rider is really moving, and otherwise eases back to up
  const faceRel = useRef({ rel: 0, last: 0, steady: 0 });
  const faceRider = (deg: number) => {
    const h = heading.current, st = faceRel.current;
    const want = Math.max(-80, Math.min(80, ((deg - h) % 360 + 540) % 360 - 180));
    // a jump of the wanted angle (the phone is unsure which way it faces, or a jitter at a light) is not believed: the count of steady readings starts again
    if (Math.abs(want - st.last) > 35) st.steady = 0; else st.steady = Math.min(6, st.steady + 1);
    st.last = want;
    const moving = speedRef.current > 1.2;
    if (moving && st.steady >= 3) st.rel += (want - st.rel) * 0.3;   // (really moving, and the bearing has held: it turns with the road)
    else st.rel += (0 - st.rel) * 0.2;                              // (any doubt: back to the top of the phone)
    riderEl.current?.style.setProperty('--turn', `${(h + st.rel).toFixed(0)}deg`);
  };
  const clearRoad = useCallback(() => {
    streets.current?.detach();
    streets.current = null;
    const r = roadLayers.current;
    r.line?.setMap(null); r.halo?.setMap(null); r.casing?.setMap(null); r.pulse?.setMap(null); r.glow?.setMap(null); r.trails?.forEach((t) => t.setMap(null)); r.end?.setMap(null); r.me?.setMap(null);
    routeCum.current = []; speedRef.current = 0; lastFixAt.current = null;
    roadLayers.current = {};
  }, []);

  const [arrivedUi, setArrivedUi] = useState(false);
  const endTrip = useCallback(() => {
    setArrivedUi(false);
    stopSpeaking();
    setBuildingHeading(null); if (!localRef.current) { skinLayer.current?.detach(); skinLayer.current = null; }
    clearRoad();
    const map = mapRef.current;
    setTrip(null);
    tripRef.current = null;
    followCam.current = false;
    navLevel.current = null; overviewUntil.current = 0; heading.current = 0; fogRoute.current = []; fogCircles.current = []; navFogRef.current = false; setNavFog(false);
    if (map) {
      map.setOptions({ styles: WORLD_STYLES[lookRef.current], maxZoom: MAX_ZOOM, backgroundColor: PALETTE[lookRef.current].backdrop });
      // back to the map the look calls for (the vivid relief with its clouds, or Google's terrain)
      if (lookRef.current === 'vivid' && vividRef.current) {
        map.mapTypes.set('vivid', vividRef.current.base);
        map.setMapTypeId('vivid');
        map.overlayMapTypes.clear();
        if (cloudsRef.current) map.overlayMapTypes.push(vividRef.current.clouds);
        map.data.setStyle(() => ({ visible: false, clickable: false }));
      } else map.setMapTypeId('terrain');
      if (savedView.current) { map.setCenter(savedView.current.center); map.setZoom(Math.min(MAX_ZOOM, savedView.current.zoom)); }
    }
  }, [clearRoad]);
  /** END pressed before the arrival: the road is closed and the guide says the route was cut short. */
  const endEarly = useCallback(() => {
    const early = tripRef.current !== null && !arrived.current;
    { const t = tripRef.current; const at = lastFixAt.current?.pos; if (t && !arrived.current && (t.remaining < 150 || (!!at && distanceMeters(at, { lat: t.to.lat, lng: t.to.lng }) < 76))) { void keepTrip(t.to); } }   // (ended at the door, or within 250 feet of the place: it still counts as a place travelled to)
    endTrip();
    if (early && voiceEnabled()) speak('Quest Abandoned');
  }, [endTrip]);
  // The car's screen (CarPlay / Android Auto), when a car is connected: the route and the next turn, sent about once a second. With no car these calls do nothing.
  useEffect(() => {
    if (!trip) { carEnd(); return; }
    const flat = (pts: { lat: number; lng: number }[]) => pts.flatMap((p) => [Math.round(p.lat * 1e5) / 1e5, Math.round(p.lng * 1e5) / 1e5]);
    const send = () => {
      const t = tripRef.current; if (!t) return;
      const at = lastFixAt.current?.pos ?? t.route.steps[t.step]?.start ?? t.route.path[0];
      const payload: CarPayload = {
        active: true, destination: t.to.name, destLat: t.to.lat, destLng: t.to.lng, hereLat: at.lat, hereLng: at.lng,
        path: flat(t.route.path), steps: t.route.steps.map((st) => ({ text: st.text, meters: st.meters, path: flat(st.path.length ? st.path : [st.start, st.end]) })), step: t.step,
        instruction: t.route.steps[t.step]?.text ?? '', distanceToTurn: t.toTurn, remainingMeters: t.remaining, remainingSeconds: t.route.seconds, markers: [],
      };
      carUpdate(payload);
    };
    send();
    const id = window.setInterval(send, 1200);
    return () => window.clearInterval(id);
  }, [trip]);
  // the trip was ended on the car's own screen
  useEffect(() => onCarEndRequested(endEarly), [endEarly]);

  /** A place travelled to goes into the list under the search: an address as it stands, a business or landmark of the map with its street, city, state and country after its name. */
  async function keepTrip(to: Spot) {
    let text = (to.real || to.name || '').trim();
    if (!text) return;
    if ((to.id.startsWith('q:') || to.id.startsWith('k:')) && !text.includes(',')) text = await businessLabel(text, to);
    rememberSpot(text, to);
    setRecentTrips(pushRecentTrip(accountRef.current?.session?.user.id ?? 'anon', text));
  }

  function arrive(to: Spot) {
    if (arrived.current) return; // (every position fix near the end came here, and the line was started over each time)
    arrived.current = true;
    setArrivedUi(true);
    void keepTrip(to);
    buzz('success');
    discover(to);
    say(`YOU HAVE ARRIVED AT ${to.name.toUpperCase()}`);
    // the line is said to its end before the road is closed (closing the road stops all speech); if it cannot be said, or never ends, the road closes anyway
    let closed = false;
    const close = () => { if (!closed) { closed = true; window.setTimeout(endTrip, 2200); } }; // (the road stays open a few seconds after the arrival, with END still there, so the voice is never cut off by the map snapping back)
    if (voiceEnabled()) { speak(nordify('Arrive at your destination'), close); window.setTimeout(close, 6500); } else window.setTimeout(close, 1500);
  }

  // parked and still: a phone that has stayed put for a minute and a half within 250 feet of the place has arrived
  useEffect(() => {
    if (!trip) return;
    let anchor: { p: LatLng; t: number } | null = null;
    const timer = window.setInterval(() => {
      const t = tripRef.current, at = lastFixAt.current?.pos;
      if (!t || !at || arrived.current) return;
      if (!anchor || distanceMeters(anchor.p, at) > 25) anchor = { p: at, t: Date.now() };
      else if (Date.now() - anchor.t > 90_000 && distanceMeters(at, { lat: t.to.lat, lng: t.to.lng }) < 76) arrive(t.to);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [!!trip]); // eslint-disable-line react-hooks/exhaustive-deps

  // the screen stays awake while a road is being followed (and is let go again at the end)
  useEffect(() => { void keepScreenOn(!!trip); return () => { if (trip) void keepScreenOn(false); }; }, [!!trip]); // eslint-disable-line react-hooks/exhaustive-deps
  const arrived = useRef(false);
  const toldEnd = useRef<unknown>(null);
  const offCount = useRef(0);
  const nearOff = useRef(0);
  const wayFrom = useRef<LatLng | null>(null);
  const wrongStreak = useRef(0);
  const speedTrail = useRef<{ t: number; p: LatLng }[]>([]);
  /** The way the rider is really going (from the last fixes), for turning the map while the plotted road is not the one being followed. */
  const moveBearing = useRef<number | null>(null);
  const lastReroute = useRef(0);
  const rerouting = useRef(false);
  /** The rider has left the way: a new road to the same place from here; the line, the steps and the voice start over on it. */
  const rerouteFrom = async (here: LatLng, walkingNow?: boolean) => {
    const t = tripRef.current, map = mapRef.current;
    if (!t || !map || rerouting.current) return;
    rerouting.current = true; lastReroute.current = Date.now();
    try {
      const onFoot = walkingNow ?? !!t.walking;
      if (walkingNow === undefined) say('FINDING THE ROAD AGAIN…');
      const answer = await requestRoute(here, { lat: t.to.lat, lng: t.to.lng }, onFoot);
      const cur = tripRef.current;
      if (answer.kind !== 'route' || !cur) return;
      const route = answer.route;
      roadLayers.current.casing?.setPath(route.path); roadLayers.current.halo?.setPath(route.path);
      { const cum = [0]; for (let i = 1; i < route.path.length; i++) cum.push(cum[i - 1] + distanceMeters(route.path[i - 1], route.path[i])); routeCum.current = cum; }
      fogRoute.current = thin(route.path, 1500);
      offCount.current = 0; nearOff.current = 0; overviewUntil.current = 0;
      const nt = { ...cur, route, step: 0, toTurn: route.steps[0]?.meters ?? 0, remaining: route.meters, walking: onFoot };
      tripRef.current = nt; setTrip(nt);
      stage.current = { step: -1, n: 0 };
      spokenStep.current = -1; spokenNear.current = -1;
      if (walkingNow === undefined) speak(recalcLine());
    } finally { rerouting.current = false; }
  };
  // the rider on the map gets down from the horse when walking is chosen, and up on it again when riding is
  const riderMode = useRef<'ride' | 'walk'>('ride');
  const riderTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const el = riderEl.current;
    if (!trip) { riderMode.current = 'ride'; return; }
    if (!el) return;
    const want: 'ride' | 'walk' = trip.walking ? 'walk' : 'ride';
    if (riderMode.current === want) { if (!el.dataset.mode) el.dataset.mode = want; return; } // a new marker (after a re-route) starts in the right way of travelling
    riderMode.current = want;
    window.clearTimeout(riderTimer.current);
    el.dataset.mode = want === 'walk' ? 'dismount' : 'mount';
    riderTimer.current = window.setTimeout(() => { el.dataset.mode = want; }, 1450);
  }, [trip?.walking, !!trip, trip?.route]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The walking man: on foot instead of riding (and back): the road is asked for again, the other way of travelling, from where the rider is. */
  const toggleWalking = async () => {
    const t = tripRef.current;
    if (!t || rerouting.current) return;
    const fix = await getFix({ timeout: 5000, maximumAge: 30_000 }).then((x) => ({ lat: x.lat, lng: x.lng })).catch(() => null);
    const here = fix ?? t.route.steps[t.step]?.start ?? t.route.path[0];
    await rerouteFrom(here, !t.walking);
  };
  // how far a place on the open card is from the person, and about how long it takes
  const [cardFix, setCardFix] = useState<LatLng | null>(null);
  useEffect(() => {
    if (!selected) return;
    let off = false;
    void getFix({ timeout: 5000, maximumAge: 300_000 }).then((f) => { if (!off) setCardFix({ lat: f.lat, lng: f.lng }); }).catch(() => undefined);
    return () => { off = true; };
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The road is being found: the screen is under a haze of war until the route is plotted, and a second tap cannot start a second journey. */
  const [roadSearch, setRoadSearch] = useState(false);
  const roadBusy = useRef(false);
  const startTravel = async (to: Spot) => {
    if (roadBusy.current) return;
    roadBusy.current = true; setRoadSearch(true);
    try { await startTravelNow(to); } finally { roadBusy.current = false; setRoadSearch(false); }
  };
  const startTravelNow = async (to: Spot) => {
    buzz('tap');
    const map = mapRef.current;
    if (!map) return;
    say('FINDING THE ROAD…');
    showYou(null); // the shield gives way to the horse and rider
    const here = await getFix({ timeout: 8000 }).then((f) => ({ lat: f.lat, lng: f.lng })).catch(() => null);
    const from = here ?? { lat: map.getCenter()?.lat() ?? to.lat, lng: map.getCenter()?.lng() ?? to.lng };
    const dest = { lat: to.lat, lng: to.lng };
    // a place across the sea, or on an island: no road, so (as a joke, the same as in WastelandMaps) the search opens for flights or for ferries
    const placeWords = [to.real, to.iso2 ? (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(to.iso2 as string) ?? ''; } catch { return ''; } })() : ''].filter(Boolean).join(', ');
    const byBoat = isFerryByName(to.real) || isFerryByName(to.name);
    if (byBoat) { say(`NO ROAD: FERRIES TO ${to.real.toUpperCase()}`); void openExternal(ferryUrl(to.real)); return; }
    if (isOverseas(from, dest)) {
      say(`TOO FAR FOR ANY ROAD: FLIGHTS TO ${to.real.toUpperCase()}`);
      void openExternal(flightsUrl(placeWords));
      return;
    }
    arrived.current = false; offCount.current = 0; lastReroute.current = 0;
    {
      // the units of the road are those of the country the rider is in (asked of Google; the nearest city is only the fallback, and near a border it can be the one across it)
      let country: string | undefined;
      try {
        const { Geocoder } = (await google.maps.importLibrary('geocoding')) as google.maps.GeocodingLibrary;
        const found = await Promise.race([new Geocoder().geocode({ location: from }), new Promise<null>((r) => window.setTimeout(() => r(null), 2500))]);
        country = found?.results?.flatMap((r) => r.address_components).find((c) => c.types.includes('country'))?.short_name;
      } catch { /* the nearest city, then */ }
      if (!country) { let near: { country: string } | null = null, gap = 200_000; for (const m of world?.metros ?? []) { const d = distanceMeters(from, { lat: m.lat, lng: m.lng }); if (d < gap) { gap = d; near = m; } } country = near?.country; }
      setUnits(unitsForCountry(country));
    }
    const answer = await requestRoute(from, dest);
    if (answer.kind === 'no_route') { say(`NO ROAD LEADS THERE: FLIGHTS TO ${to.real.toUpperCase()}`); void openExternal(flightsUrl(placeWords)); return; }   // (it is across the water)
    if (answer.kind !== 'route') { say('THE ROAD CANNOT BE DRAWN RIGHT NOW'); return; }
    const route = answer.route;
    savedView.current = { center: { lat: map.getCenter()?.lat() ?? from.lat, lng: map.getCenter()?.lng() ?? from.lng }, zoom: map.getZoom() ?? 6 };
    pins.current.forEach((p) => p.handle.setMap(null));
    pins.current.clear();
    labels.current.forEach((h) => h.setMap(null));
    labels.current = [];
    setSelected(null);
    // the flat map
    // the streets are drawn in the style of the region the journey starts in (cold stone tracks in the north, cobbles in the heartland, ash roads, sand, mud...)
    if (localRef.current) { localRef.current = false; setLocal(false); }
    const region = world ? world.provinceAt(from.lat, from.lng) : 'cyrodiil';
    navRegion.current = region;
    // the whole road is shown first: inside one city it is the city's map zoomed out to hold the route; to somewhere beyond, the large map at a zoom that holds it all
    const inMetro = !!world && world.metros.some((m) => distanceMeters(from, { lat: m.lat, lng: m.lng }) / 1000 <= m.radiusKm && distanceMeters(dest, { lat: m.lat, lng: m.lng }) / 1000 <= m.radiusKm);
    navLevel.current = null;
    overviewUntil.current = Date.now() + 3600;
    heading.current = 0; faceRel.current = { rel: 0, last: 0, steady: 0 };
    navApply(inMetro ? 'city' : 'wide');
    drawFog();
    // with the Town Atlas of the city the journey is in, and its look chosen, the houses stand up from the road as the atlas draws them (they lean toward the top of the screen as the map turns)
    { const here0 = world?.metros.find((m) => false && distanceMeters(from, { lat: m.lat, lng: m.lng }) / 1000 <= m.radiusKm); skinLayer.current?.detach(); skinLayer.current = null; if (here0 && legendSkinRef.current) { setBuildingHeading(() => parseFloat(rotBox.current?.style.getPropertyValue('--nav-rot') || '0') || 0); const at = here0.id; void hasWorld(at).then((yes) => { if (!legendSkinRef.current || skinLayer.current) return; if (yes) { map.getDiv().classList.add('em-world-on'); skinLayer.current = createWorldLayer(map, at, 'hlaalu'); } else skinLayer.current = createBuildingLayer(map); }); } }
    const bounds = new google.maps.LatLngBounds();
    route.path.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 90);
    fogRoute.current = thin(route.path, 1500);
    fogCircles.current = [{ lat: (route.path[0] ?? from).lat, lng: (route.path[0] ?? from).lng, r: 350 }];
    riderPos.current = route.path[0] ?? from;
    // the way is a pale trail with hoofprints pressed along it (a line of paired prints, turned to follow the road)
    roadLayers.current.casing = new google.maps.Polyline({ map, path: route.path, strokeColor: '#0f2a45', strokeWeight: 16, strokeOpacity: 0.55, zIndex: 2 });
    roadLayers.current.halo = new google.maps.Polyline({ map, path: route.path, strokeColor: '#dff0ff', strokeWeight: 11, strokeOpacity: 0.85, zIndex: 3 });
    roadLayers.current.glow = new google.maps.Polyline({ map, path: [], strokeColor: '#4aa8ff', strokeWeight: 26, strokeOpacity: 0, zIndex: 4 });
    // the hoofprints of an ethereal horse: a pair of horseshoes (one a little ahead of the other, to either side of the way), blue, shown where the shout has gone and left to fade behind it
    const shoe = (x: number, y: number): string => `M${x - 2.5} ${y + 3} C${x - 3.1} ${y - 1.2} ${x - 1.7} ${y - 3.4} ${x} ${y - 3.4} C${x + 1.7} ${y - 3.4} ${x + 3.1} ${y - 1.2} ${x + 2.5} ${y + 3} L${x + 1.2} ${y + 3} C${x + 1.6} ${y - 0.7} ${x + 0.95} ${y - 2} ${x} ${y - 2} C${x - 0.95} ${y - 2} ${x - 1.6} ${y - 0.7} ${x - 1.2} ${y + 3} Z`;
    const printPath = shoe(-1.6, -5.5) + ' ' + shoe(1.6, 5.5);   // (small, one behind the other down the middle of the road, so they never leave its lines)
    const prints = (opacity: number, edge: number): google.maps.IconSequence[] => [{ icon: { path: printPath, fillColor: '#cfeeff', fillOpacity: opacity, strokeColor: '#2f9bff', strokeOpacity: edge, strokeWeight: 0.8, scale: 0.95 }, offset: '0', repeat: '26px' }];
    roadLayers.current.pulse = new google.maps.Polyline({ map, path: [], strokeColor: '#9fdcff', strokeWeight: 8, strokeOpacity: 0, zIndex: 6, icons: prints(1, 0.9) });
    roadLayers.current.trails = [[0.62, 0.55], [0.34, 0.3], [0.16, 0.14]].map(([o, e]) => new google.maps.Polyline({ map, path: [], strokeOpacity: 0, zIndex: 5, icons: prints(o, e) }));
    { const cum = [0]; for (let i = 1; i < route.path.length; i++) cum.push(cum[i - 1] + distanceMeters(route.path[i - 1], route.path[i])); routeCum.current = cum; }
    const endEl = pinElement(to, '#7a2a1a', true, true, false, () => undefined);
    roadLayers.current.end = createHtmlMarker({ position: dest, element: endEl, zIndex: 6 });
    roadLayers.current.end.setMap(map);
    const meEl = document.createElement('div');
    meEl.className = 'em-rider';
    meEl.innerHTML = `<div class="em-rider-body">${riderSvg(accountRef.current?.profile?.characterType, accountRef.current?.profile?.characterSex)}</div>`;
    meEl.dataset.mode = riderMode.current;
    riderEl.current = meEl;
    lastHere.current = null;
    faceRider(route.path.length > 1 ? bearingBetween(route.path[0], route.path[Math.min(8, route.path.length - 1)]) : 0);
    roadLayers.current.me = createHtmlMarker({ position: route.path[0] ?? from, element: meEl, zIndex: 7 });
    roadLayers.current.me.setMap(map);
    spokenStep.current = -1;
    spokenNear.current = -1;
    stage.current = { step: -1, n: 0 };
    speedRef.current = 0; lastFixAt.current = null;
    const t = { to, route, step: 0, toTurn: route.steps[0]?.meters ?? 0, remaining: route.meters, gps: !!here };
    tripRef.current = t;
    setTrip(t);
    setFollowing(!!here);
    // the whole road is shown for a moment, then the map comes in to street level on the rider and follows
    followCam.current = false;
    window.setTimeout(() => navSettle(), 60);
    window.setTimeout(() => {
      const m = mapRef.current;
      if (!m || !tripRef.current) return;
      overviewUntil.current = 0;
      navApply('city');
      m.setZoom(NAV_ZOOM);
      m.setCenter(route.path[0] ?? from);
      for (let i = 0; i < 10; i++) aimMap(route.path[0] ?? from); // the map swings to face the way at once (each call turns it most of the way)
      navSettle();
      followCam.current = true;
    }, 3600);
  };

  if (import.meta.env.DEV) (window as unknown as { __travel?: typeof startTravel }).__travel = startTravel; // for taking screenshots
  if (import.meta.env.DEV) (window as unknown as { __fog?: (id: string, lat: number, lng: number) => void }).__fog = (id, lat, lng) => { const m = world?.metros.find((x) => x.id === id); if (m) void openFogged(m, { lat, lng }, 'card'); }; // (the city map in its town atlas, for screenshots)
  if (import.meta.env.DEV) (window as unknown as { __legend?: (id: string) => void }).__legend = (id: string) => { const m = world?.metros.find((x) => x.id === id); if (m) setLegend(m); }; // (and the town atlas)

  // the road calls each turn by how fast you are going: far ahead (about half a minute before it), nearer (about ten seconds), and as you come to it; and, if the turn went by unsaid, at once
  useEffect(() => {
    if (!trip) return;
    const step = trip.route.steps[trip.step];
    if (!step) return;
    const next = trip.route.steps[trip.step + 1];
    const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
    const TRIV0 = /^(continue( straight| on| onto)?|keep (straight|going)|head (out|straight)|stay (on|left|right))\b|\bstay on\b/i;   // (a 'continue on' is never said: there is no other way to go)
    const FORK = /\bfork\b|\b(?:keep|stay|bear)\s+(?:left|right)\b/i;   // (but keeping left or right at a fork, or where a ramp splits in two, is said: it is what tells which way to go)
    const TRIV = { test: (t: string): boolean => TRIV0.test(t) && !FORK.test(t) };
    const exitShort = (t: string): string => { const m = /\btake the (exit|ramp)(?:\s+on the (left|right))?/i.exec(t); return m ? `Take the ${m[1].toLowerCase()}${m[2] ? ` on the ${m[2].toLowerCase()}` : ''}` : /\bexit\b/i.test(t) ? 'Take the exit' : 'Take the ramp'; };
    if (stage.current.step !== trip.step) {
      const first = stage.current.step === -1, missed = stage.current.step === trip.step - 1 && stage.current.n < 3;
      stage.current = { step: trip.step, n: 0 };
      const endStep = /destination|^arrive|you have arrived/i.test(step.text);   // (the last step's words are not said as it begins: 'ahead' is said as the end nears, and 'arrived' only on arriving)
      if (endStep) { /* nothing yet */ }
      else if (first) speak(`${nordify(step.text)}.${TRIV.test(step.text) ? '' : ` Then ${distanceSaid(step.meters)}.`}`);
      else if ((missed || !trip.gps) && !TRIV.test(step.text)) speak(nordify(step.text));
      return;
    }
    if (!trip.gps) return;
    if (arrived.current) return;
    const v = Math.max(4, speedRef.current), d = trip.toTurn, n = stage.current.n;
    // one warning ahead (half a mile, for a highway exit only) and one instruction about 150 feet before the turn: no running count down
    const big = !!next && /exit|ramp|merge|highway|freeway|interstate|\bI-\d|\bUS-\d|turnpike/i.test(next.text);
    const far = big ? 805 : 0, LEAD = trip.walking ? 0 : 30.5, near = trip.walking ? 25 : (big ? clamp(v * 8, 150, 330) : clamp(v * 6, 46, 220)) + LEAD;   // (driving: the instruction comes 100 feet earlier than it did)
    // (the end of the road is said as 'ahead', and 'arrived' only when it is; it is not said again if the last turn already told it)
    if (!next || /^(?:your )?destination|^arrive|you have arrived/i.test(next.text)) { if (d < near && n < 2 && toldEnd.current !== trip.route) { stage.current.n = 2; speak(aheadLine(d)); } return; }
    // the last turn comes just before the end: it is said together with how far the end is, so the turn is not lost behind 'your destination is ahead'
    const after = trip.route.steps[trip.step + 2];
    const tail = (!after || /^(?:your )?destination|^arrive|you have arrived/i.test(after.text)) && next.meters < 160 ? `, then in ${distanceSaid(next.meters)} you will reach your destination` : '';
    if (TRIV.test(next.text)) return;
    if (!trip.walking && /\b(exit|ramp)\b/i.test(next.text) && !FORK.test(next.text)) {
      const reach = clamp(v * 5, 90, 200);
      if (d < reach && n < 3) { stage.current.n = 3; if (tail) toldEnd.current = trip.route; speak(`${exitShort(next.text)}${tail}.`); }
      else if (d < 305 && d > reach + 40 && n < 2) { stage.current.n = 2; speak(`In 1000 feet, ${nordify(next.text)}.`); }
      else if (d < 805 && d > 345 && n < 1) { stage.current.n = 1; speak(`In half a mile, ${nordify(next.text)}`); }
      return;
    }
    if (d < near && n < 2) { stage.current.n = 3; const left = Math.max(0, d - (trip.walking ? 0 : speedRef.current) * 2.5); if (tail) toldEnd.current = trip.route; speak(left >= (trip.walking ? 35 : 100) ? `In ${distanceSaid(left)}, ${nordify(next.text)}${tail}.` : `${nordify(next.text)}${tail}.`); }
    else if (big && d < far && d > near + 80 && n < 1) { stage.current.n = 1; speak(`In half a mile, ${nordify(next.text)}`); }
  }, [trip]);

  // the pulse: a shout of pale blue light goes out from the rider down the road ahead, fading as it goes, and goes out again
  useEffect(() => {
    if (!trip) return;
    let raf = 0, last = 0, idx = 0;
    const PULSE_MS = 2600, REACH = 520, BAND = 170;
    const at = (cum: number[], path: LatLng[], dist: number): LatLng => {
      let lo = 0, hi = cum.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < dist) lo = mid + 1; else hi = mid; }
      const k = Math.max(1, lo), span = cum[k] - cum[k - 1] || 1, t = Math.max(0, Math.min(1, (dist - cum[k - 1]) / span));
      return { lat: path[k - 1].lat + (path[k].lat - path[k - 1].lat) * t, lng: path[k - 1].lng + (path[k].lng - path[k - 1].lng) * t };
    };
    const loop = (nowMs: number) => {
      raf = window.requestAnimationFrame(loop);
      if (nowMs - last < 70 || document.visibilityState === 'hidden') return;
      last = nowMs;
      const r = roadLayers.current, t = tripRef.current, cum = routeCum.current, rp = riderPos.current;
      if (!r.pulse || !r.glow || !t || cum.length < 2 || !rp) return;
      const path = t.route.path;
      // where the rider is along the road: the nearest point of it, looking a little behind and well ahead of where it was last
      let bestD = Infinity, bestI = idx;
      for (let k = Math.max(0, idx - 6); k < Math.min(path.length, idx + 60); k++) { const d = distanceMeters(rp, path[k]); if (d < bestD) { bestD = d; bestI = k; } }
      idx = bestI;
      const here = cum[idx], total = cum[cum.length - 1];
      const phase = (nowMs % PULSE_MS) / PULSE_MS;
      const head = Math.min(total, here + phase * REACH), tail = Math.max(here, head - BAND * (0.35 + phase));
      // the stretch of the road between two distances along it
      const sub = (from: number, to: number): LatLng[] => {
        const out: LatLng[] = [at(cum, path, from)];
        for (let k = idx + 1; k < cum.length && cum[k] < to; k++) if (cum[k] > from) out.push(path[k]);
        out.push(at(cum, path, to));
        return out;
      };
      // behind the shout the prints stay a while, fading, until the next shout begins
      const TR = 85;
      (r.trails ?? []).forEach((tr, i) => { const e = tail - i * TR, st = Math.max(here, e - TR); tr.setPath(e - st > 6 ? sub(st, e) : []); });
      if (head - tail < 4) { r.pulse.setOptions({ strokeOpacity: 0 }); r.glow.setOptions({ strokeOpacity: 0 }); r.pulse.setPath([]); return; }
      const pts = sub(tail, head);
      const a = Math.pow(1 - phase, 1.15) * Math.min(1, phase * 9);
      r.pulse.setPath(pts); r.glow.setPath(pts);
      r.pulse.setOptions({ strokeOpacity: 0.95 * a, strokeWeight: 6 + 4 * phase });
      r.glow.setOptions({ strokeOpacity: 0.6 * a, strokeWeight: 22 + 24 * phase });
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [!!trip]);

  /** The shield button on the road: the map comes back in on the rider, facing the way ahead, and follows again. */
  const recenterNav = () => {
    const m = mapRef.current, p = riderPos.current;
    if (!m || !tripRef.current) return;
    overviewUntil.current = 0;
    navApply('city'); m.setZoom(NAV_ZOOM);
    if (p) { m.setCenter(p); for (let i = 0; i < 4; i++) aimMap(p); }
    navSettle();
    followCam.current = true;
  };
  // without a position to follow, the traveller steps along by hand
  const nextStep = () => {
    const t = tripRef.current;
    if (!t) return;
    const next = t.step + 1;
    if (next >= t.route.steps.length) { arrive(t.to); return; }
    const from = t.route.steps[next].start;
    const stepPath = t.route.steps[next].path.length > 1 ? t.route.steps[next].path : [t.route.steps[next].start, t.route.steps[next].end];
    faceRider(bearingBetween(stepPath[0], stepPath[Math.min(3, stepPath.length - 1)]));
    roadLayers.current.me?.setPosition(from);
    for (let i = 0; i < 6; i++) aimMap(from);
    mapRef.current?.panTo(from);
    if ((mapRef.current?.getZoom() ?? 0) < NAV_ZOOM) mapRef.current?.setZoom(NAV_ZOOM);
    const rest = t.route.steps.slice(next).reduce((a, s) => a + s.meters, 0);
    setTrip({ ...t, step: next, toTurn: t.route.steps[next].meters, remaining: rest });
  };

  // while on the road: the layer is made big enough to turn without its corners showing, one finger cannot drag the map off the rider, two fingers zoom (between the large map and the city's)
  const navigatingNow = !!trip;
  useEffect(() => {
    const map = mapRef.current, box = rotBox.current, stage = box?.parentElement;
    if (!map || !box || !stage || !navigatingNow) return;
    const size = () => {
      const w = stage.clientWidth, h = stage.clientHeight, shift = Math.round(h * 0.18);
      box.style.setProperty('--nav-d', `${Math.ceil(Math.hypot(w, h) + 2 * shift)}px`);
      box.style.setProperty('--nav-shift', `${shift}px`);
    };
    size();
    const resized = () => { size(); window.setTimeout(() => { google.maps.event.trigger(map, 'resize'); const p = riderPos.current; if (p) map.setCenter(p); }, 120); };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resized) : null;
    ro?.observe(stage);
    map.setOptions({ gestureHandling: 'none' });
    const pts = new Map<number, { x: number; y: number }>();
    let base = 0;
    const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    // let go of the pinch, wherever the map was left (the large map, or any zoom), and within a few seconds it comes back in on the rider
    let snap = 0, pinched = false;
    const snapBack = () => {
      const m = mapRef.current;
      pinched = false;
      if (!m || !tripRef.current || Date.now() < overviewUntil.current) return;
      navApply('city'); m.setZoom(NAV_ZOOM);
      const p = riderPos.current;
      if (p) { m.setCenter(p); for (let i = 0; i < 4; i++) aimMap(p); }
      navSettle();
      followCam.current = true;
    };
    // one finger drags the map about while the road is followed (the map is turned to face the way, so the drag is turned back by the same angle); a few seconds after it lets go the map comes back to the rider
    let travelled = 0, dragged = false;
    const down = (e: PointerEvent) => { window.clearTimeout(snap); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); travelled = 0; if (pts.size === 2) base = gap(); };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      const old = pts.get(e.pointerId) as { x: number; y: number };
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1 && Date.now() >= overviewUntil.current && !(e.target as HTMLElement | null)?.closest?.('.em-nav, .em-nav-bottom, .em-zoom, .em-locate')) {
        const dx = e.clientX - old.x, dy = e.clientY - old.y;
        travelled += Math.hypot(dx, dy);
        if (travelled > 6) {
          const R = ((parseFloat(rotBox.current?.style.getPropertyValue('--nav-rot') || '0') || 0) * Math.PI) / 180;
          map.panBy(-(dx * Math.cos(R) + dy * Math.sin(R)), -(-dx * Math.sin(R) + dy * Math.cos(R)));
          followCam.current = false; dragged = true; window.clearTimeout(snap);
        }
        return;
      }
      if (pts.size !== 2 || base <= 0) return;
      const ratio = gap() / base, z = map.getZoom() ?? NAV_ZOOM;
      if (ratio > 1.28 && z < 19) { map.setZoom(z + 1); base = gap(); pinched = true; } else if (ratio < 0.78 && z > 4) { map.setZoom(z - 1); base = gap(); pinched = true; }
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); base = 0; if (pts.size === 0 && (pinched || dragged)) { dragged = false; window.clearTimeout(snap); snap = window.setTimeout(snapBack, pinched ? 3500 : 7000); } };
    stage.addEventListener('pointerdown', down, true); stage.addEventListener('pointermove', move, true);
    stage.addEventListener('pointerup', up, true); stage.addEventListener('pointercancel', up, true);
    stage.style.touchAction = 'none';
    // pinching out leaves the city's map for the large one, and in again returns to it
    const level = () => { if (Date.now() < overviewUntil.current) return; navApply((map.getZoom() ?? NAV_ZOOM) >= CITY_ZOOM ? 'city' : 'wide'); navSettle(); };
    const hs = [map.addListener('zoom_changed', level), map.addListener('bounds_changed', () => { if (navFogRef.current) drawFog(); }), map.addListener('idle', () => { if (navFogRef.current) drawFog(); })];
    return () => {
      window.clearTimeout(snap);
      hs.forEach((h) => h.remove());
      ro?.disconnect();
      stage.removeEventListener('pointerdown', down, true); stage.removeEventListener('pointermove', move, true);
      stage.removeEventListener('pointerup', up, true); stage.removeEventListener('pointercancel', up, true);
      stage.style.touchAction = '';
      box.classList.remove('em-nav-rot');
      box.style.removeProperty('--nav-d'); box.style.removeProperty('--nav-shift'); box.style.removeProperty('--nav-rot'); box.style.removeProperty('--nav-unrot');
      map.setOptions({ gestureHandling: 'greedy' });
      window.setTimeout(() => { google.maps.event.trigger(map, 'resize'); const v = savedView.current; if (v) { map.setCenter(v.center); map.setZoom(Math.min(MAX_ZOOM, v.zoom)); } }, 120);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigatingNow]);
  useEffect(() => { if (navFog) drawFog(); }, [navFog, drawFog]);

  const pal = PALETTE[look];
  const step = trip?.route.steps[trip.step];
  // what the panel shows: at the very start the way to set out; after that the turn still to come, with the distance to it
  const upcoming = trip && step ? (trip.step === 0 && trip.toTurn > step.meters - 60 ? step.text : trip.route.steps[trip.step + 1]?.text ?? `Arrive at ${trip.to.name}`) : '';
  const province = selected ? PROVINCES[selected.province] : null;
  const hint = '';

  return (
    <div ref={appBox} className={`em-app${bigMap ? ' em-bigmap' : ''} em-${look}${local && !trip ? ' em-citymap' : ''}${trip ? (look === 'oblivion' ? ' em-trip em-road' : ' em-trip') : ''}`} style={{ background: pal.backdrop, ['--zoom-lift' as string]: trip ? navLift + 'px' : '17px' /* 17px on every map: half what the Viviograph line used to push the buttons, so they no longer move when it appears */ }}>
      <div className="em-stage">
        {roadSearch && <div className="em-haze" role="status" aria-live="polite" onPointerDown={(e) => e.stopPropagation()}><span>FINDING THE ROAD…</span></div>}
        {atlasLoad !== null && <div className="em-atlas-load" role="status" aria-live="polite"><span>LOADING THE ATLAS…</span><div className="em-atlas-bar"><i style={{ width: `${Math.round(atlasLoad * 100)}%` }} /></div></div>}
        <div ref={rotBox} className="em-maprot">
          <div ref={mapBox} className="em-map" />
          {(local || navFog) && <canvas ref={fogCv} className="em-fog" aria-hidden="true" />}
        </div>
        <div className="em-zoom">
          <button type="button" aria-label="Zoom in" onClick={() => { const m = mapRef.current; if (!m) return; if (!local && !trip && (m.getZoom() ?? 5) >= MAX_ZOOM && (enterAtlas() || flashGateCity())) return; m.setZoom(Math.min(19, (m.getZoom() ?? 5) + 1)); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg></button>
          <button type="button" aria-label="Zoom out" onClick={() => { const m = mapRef.current; if (m) m.setZoom(Math.max(3, (m.getZoom() ?? 5) - 1)); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" /></svg></button>
        </div>
        {inHaze && <div className="em-haze-note" role="status">The haze of war clouds the nearby villages...clear their gates to reveal the plat of this land.</div>}
        {atlasOffer && fogMetro.current && (
          hoodNow && pausedHood === hoodNow.id ? <div className="em-fog-note"><span>THE VIVIOGRAPH FOR {hoodNow.name.toUpperCase()} CANNOT BE SCRIBED AT THIS MOMENT. TRY AGAIN AFTER THE NEXT MOONRISE.</span></div> : <div className="em-fog-note"><span>VIEW THE VIVIOGRAPH FOR {hoodNow ? hoodNow.name.toUpperCase() : 'THIS VILLAGE'}!</span><button type="button" className="em-btn em-legend-buy" onClick={() => { const m = fogMetro.current; if (m && hoodNow) { setLegendHood(hoodNow); setLegend(m); } }}><span>GLANCE</span></button></div>
        )}
        {ready && world && <TintLayer map={mapRef.current} world={world} look={look} styleMap={styleMap} hold={hold === 'dwarven' ? 'all' : hold} />}
        {!trip && <HoldsButton hold={hold} onHold={setHold} word={local ? 'Districts' : 'Holds'} icons={local && legendSkin && gazShowing ? { off: iconsOff, onToggle: () => setIconsOff((v) => !v) } : undefined} />}
        <div className="em-vignette" aria-hidden="true" />
        {look === 'oblivion' && !trip && <TornFrame />}

        {!trip && (
          <header className="em-head">
            <div className="em-title"><h1>ELDERMAPS</h1><small>Explore the Realm of Earthriel</small></div>
            <div className="em-tools">
              {look === 'vivid' && !local && <button type="button" className={'em-cloud' + (cloudsOn ? ' on' : '')} aria-pressed={cloudsOn} aria-label={cloudsOn ? 'Clouds on' : 'Clouds off'} onClick={() => setCloudsOn(!cloudsOn)} title="Clouds over the map (yesterday's, from a satellite)"><svg viewBox="0 0 24 24" width="20" height="20" fill={cloudsOn ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 8.5a4.5 4.5 0 0 1 .5 9.5Z" /></svg></button>}
                            <div className="em-look-switch" role="group" aria-label="Look of the map">
                {local
                  ? <button type="button" className={look === 'oblivion' || legendSkin ? '' : 'on'} aria-pressed={look !== 'oblivion' && !legendSkin} onClick={() => { setLegendSkin(false); setLook('skyrim'); }}>PLAT</button>
                  : <button type="button" className={look === 'vivid' ? 'on' : ''} aria-pressed={look === 'vivid'} onClick={() => setLook('vivid')}>DRAGONVIEW</button>}
                <button type="button" className={look === 'oblivion' && !legendSkin ? 'on' : ''} aria-pressed={look === 'oblivion' && !legendSkin} onClick={() => { setLegendSkin(false); setLook('oblivion'); }}>PARCHMENT</button>
                {local && fogMetro.current && hoodList.some((h) => legendsOwned.has(hoodKey(fogMetro.current!.id, h))) && <button type="button" className={legendSkin ? 'on' : ''} aria-pressed={legendSkin} onClick={() => { setLegendSkin(true); if (look === 'oblivion') setLook('skyrim'); }}>VIVIOGRAPH</button>}
              </div>
            </div>
          </header>
        )}

        <button type="button" className={'em-locate' + (following ? ' on' : '')} onClick={() => (trip ? recenterNav() : void locate())} title={trip ? 'Bring the map back to the rider' : 'Find where you stand and discover what is near'} aria-label={trip ? 'Recenter on the rider' : 'Find where you stand'}>
          <img src={`${import.meta.env.BASE_URL}nav-shield.webp`} alt="" draggable={false} />
        </button>
        {!trip && <button type="button" className="em-mapshare" aria-label="Share this map" title="Share the map" onClick={() => void shareMap()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></button>}
        {!trip && <div className="em-compass" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 3 29 24 24 45 19 24Z" fill="currentColor" /><path d="M3 24 24 19 45 24 24 29Z" fill="currentColor" opacity="0.5" /><text x="24" y="14" textAnchor="middle" fontSize="9" fill="#000">N</text></svg></div>}
        {bearings && (
          <div className="em-bearings" role="dialog" aria-label="Your bearings">
            <p>A HAZE OF SMOKE AND ASH CLOUDS THIS CITY. SLAY THE DRAGON AT THE GATES, OR MOUNT YOUR STEED AND LET THE VOICE OF THE QUEST GUIDE YOU TO THIS LOCATION.</p>
            <button type="button" className="em-btn" onClick={() => { const who = account.session?.user.id; if (who) { try { localStorage.setItem('eldermaps:bearings:' + who, '1'); } catch { /* fine */ } } setBearings(false); }}>YES, M'LORD</button>
          </div>
        )}

        {!ready && !problem && <div className="em-loading">UNFURLING THE MAP…</div>}
        {problem && <div className="em-loading em-problem">{problem}</div>}
        {toast && <div className="em-toast" role="status">{toast}</div>}

        {selected && province && !trip && (
          <aside className={'em-card' + (atlasOffer ? ' em-card-fog' : '')} style={{ ['--prov' as string]: readableInk(province) }}>
            <button type="button" className="em-card-x" onClick={() => setSelected(null)} aria-label="Close">×</button>
            <div className="em-card-head">
              <div className={seen.has(selected.id) || selected.pic === 'hearth' || selected.id.startsWith('a:') ? 'em-card-icon' : 'em-card-icon em-unseen'} dangerouslySetInnerHTML={{ __html: selected.kind === 'crest' ? crestSvg(selected.real, selected.iso2, seen.has(selected.id)) : glyph(selected.pic ?? (selected.kind === 'landmark' ? glyphForCategory(selected.note) : selected.kind), seen.has(selected.id) || selected.pic === 'hearth' || selected.id.startsWith('a:')) }} />
              <div className="em-card-titles">
                <h2 onClick={() => cardNameFocus(selected, 'tap')} onDoubleClick={() => cardNameFocus(selected, 'double')} style={{ cursor: 'pointer' }} title="Go to this place"><span translate="no">{selected.name}</span></h2>
                <p className="em-card-kind">{selected.pic === 'hearth' && selected.id === account.home?.placeId ? (account.home?.hearthName || 'Hearthstile') : local && fogMetro.current
                  // on a city's own map the land is already known: the card says which city and state
                  ? [loreName(fogMetro.current.name, province.id, { lat: fogMetro.current.lat, lng: fogMetro.current.lng }), regionName ? loreName(regionName, province.id) : ''].filter(Boolean).join(', ')
                  : cardLine(province.id, world ? world.homeProvinceAt(selected.lat, selected.lng) : undefined)}</p>
              </div>
            </div>
            <p className="em-card-statusline">{cleared.has(selected.id) ? <span className="em-status">{purgedTag(selected.kind).toUpperCase()}</span> : <>{glimpsed.has(selected.id) ? <span className="em-status">[GLIMPSED]</span> : seen.has(selected.id) ? <span className="em-status">[FOUND]</span> : <span className="em-status">[UNCHARTED]</span>}{gatesOf(selected) === 'shut' && <span className="em-status">[GATES UNDER SIEGE]</span>}</>}</p>
            {selected.real !== selected.name && <p className="em-card-real">In the Old Tongue: {selected.oldName ?? oldTongue(selected.real)}</p>}
            {selected.id.startsWith('q:') && <p className="em-card-blurb em-quest-lore">{selected.note}</p>}
            {cardFix && (() => { const m = distanceMeters(cardFix, { lat: selected.lat, lng: selected.lng }); return <p className="em-card-trip">{formatDistance(m)} from you · {formatMinutes(estimateSeconds(m))}</p>; })()}
            {(!cleared.has(selected.id) || !seen.has(selected.id)) && (() => { const gates = gatesOf(selected); const q = questOf(selected, gates === 'none'); const done = cleared.has(selected.id); return <>{!done && gates === 'none' && <p className="em-card-blurb em-card-foes">{`Foes: ${q.foes}`}</p>}<p className="em-card-blurb em-card-foes em-card-spoils">{done ? 'HELD' : 'SPOILS'}: {q.spoils}</p></>; })()}
            {account.session && !ledgerReady ? <GlimpseProgress long={false} fast /> : <div className="em-card-buttons em-card-buttons-one">
              <button type="button" className="em-btn em-embark" onClick={() => void startTravel(selected)} aria-label="Embark: ride there" title="Embark: ride to this place"><HorseRider className="em-embark-icon" sex={account.profile?.characterSex ?? "m"} /></button>
              <button type="button" className="em-btn em-btn-ghost" onClick={() => { setPurgeNow(false); setViewing(selected); }}>LEGEND</button>
              {selected.pic === 'hearth' && (cleared.has(selected.id) || vacations.some((v) => v.placeId === selected.id))
                ? <button type="button" className="em-btn" onClick={() => openHouse(vacations.some((v) => v.placeId === selected.id) ? selected.id : null)}>ENTER</button>
                : gatesOf(selected) === 'open' && world && metroForSpot(world, selected)
                ? <button type="button" className="em-btn em-btn-two" onClick={() => { const m = metroForSpot(world, selected); if (!m) return; setSelected(null); void openFogged(m, { lat: selected.lat, lng: selected.lng }, 'card'); }}><span>ENTER</span><span>GATES</span></button>
                : glimpsed.has(selected.id) && !cleared.has(selected.id) && <button type="button" className={'em-btn' + (gatesOf(selected) === 'shut' ? ' em-btn-two' : '')} onClick={() => { setPurgeNow(true); setViewing(selected); }}>{gatesOf(selected) === 'shut' ? <><span>CLEAR</span><span>GATES</span></> : 'PURGE'}</button>}
            </div>}
          </aside>
        )}

        {viewing && !trip && (
          <SceneView placeLineText={placeLine(PROVINCES[viewing.province].id, viewing.id === selected?.id ? regionName : null, world ? world.homeProvinceAt(viewing.lat, viewing.lng) : undefined, countryOf(world ? metroForSpot(world, viewing)?.country : null))} onEnter={() => { const vk = vacations.some((v) => v.placeId === viewing.id) ? viewing.id : null; setViewing(null); setSelected(null); openHouse(vk); }} vacationOffer={vacationOfferFor(viewing)} onEstablish={() => void establishVacation(viewing)} already={glimpsed.has(viewing.id)} style={styleOfSpot(styleMap, viewing)} key={viewing.id + (purgeNow ? ':p' : '')} gateCleared={cleared.has(viewing.id) || (!!world && !!metroForSpot(world, viewing) && legendsOwned.has(metroForSpot(world, viewing)!.id))} purged={cleared.has(viewing.id)} atlasOwned={!!world && !!metroForSpot(world, viewing) && legendsOwned.has(metroForSpot(world, viewing)!.id)} onPurge={() => setPurgeNow(true)} noGates={gatesOf(viewing) === 'none'} heldSpoils={seen.has(viewing.id) ? '' : questOf(viewing).spoils} easyHearth={!(viewing.id === account.home?.placeId && (account.home?.changes ?? 0) > 3)} autoPurge={purgeNow} onGlimpsed={(id) => setGlimpsed((prev) => new Set(prev).add(id))} onHearth={undefined} level={levelInfo(account.points).level} homeCity={!!viewing && !!world && !!account.home?.metro && (account.home.changes ?? 0) <= 3 && (viewing.kind === 'crest' || viewing.kind === 'town') && metroForSpot(world, viewing)?.id === account.home.metro} spot={viewing} province={PROVINCES[viewing.province]} unseen={!(seen.has(viewing.id) || viewing.pic === 'hearth' || viewing.id.startsWith('a:'))} icon={viewing.kind === 'crest' ? crestSvg(viewing.real, viewing.iso2, seen.has(viewing.id)) : glyph(viewing.pic ?? (viewing.kind === 'landmark' ? glyphForCategory(viewing.note) : viewing.kind), seen.has(viewing.id) || viewing.pic === 'hearth' || viewing.id.startsWith('a:'))}
            signedIn={!!account.session} onSpent={() => void account.refresh()} onCleared={(id) => setCleared((prev) => new Set(prev).add(id))}
            onTownLegend={() => { const m = world ? metroForSpot(world, viewing) : null; if (!m) { say('THIS PLACE HAS NO CITY MAP'); return; } setViewing(null); setSelected(null); setLegend(m); }}
            onFoggedCity={() => { const m = world ? metroForSpot(world, viewing) : null; if (!m) return; setViewing(null); setSelected(null); void openFogged(m, { lat: m.lat, lng: m.lng }, 'card'); }}
            onNeedsAccount={(what) => { if (accountsEnabled && !account.session) { setViewing(null); setAccountOpen(true); } else say(`${what} IS NOT OPEN YET: IT COMES NEXT`); }} onClose={() => { setViewing(null); setPurgeNow(false); }} />
        )}

        {legend && world && !trip && (
          <TownLegend metro={legend} province={world.provinceOfSpot('', legend.lat, legend.lng, legend.country)} signedIn={!!account.session} septims={account.septims}
            onNeedsAccount={() => { setLegend(null); setAccountOpen(true); }} onSpent={() => void account.refresh()} hood={legendHood} onOwned={(m, key) => { setLegend(null); setLegendHood(null); setLegendsOwned((p) => new Set(p).add(key)); if (localRef.current) setLegendSkin(true); else void openFogged(m, { lat: m.lat, lng: m.lng }, 'card'); }} onClose={() => { setLegend(null); setLegendHood(null); }} />
        )}

        {import.meta.env.DEV && new URLSearchParams(window.location.search).has('revealtest') && <div style={{ position: 'fixed', inset: 0, zIndex: 90, background: '#0b0d10', padding: 20 }}><Reveal glimpse={{ url: '/_test-wide.png', before: '/_test-before.png', credit: null, discovered: { by: 'Test', at: '' } } as never} name="Reveal test" /></div>}
        {import.meta.env.DEV && StairArtTest && new URLSearchParams(window.location.search).has('stairtest') && <Suspense fallback={null}><StairArtTest /></Suspense>}
        {import.meta.env.DEV && BannerArt && new URLSearchParams(window.location.search).has('bannerart') && <Suspense fallback={null}><BannerArt /></Suspense>}
        {import.meta.env.DEV && new URLSearchParams(window.location.search).has('combattest') && (
          <CombatScreen title="Chicago" imageUrl={new URLSearchParams(window.location.search).get("img") || "/_test.png"} plan={planFor('x', new URLSearchParams(window.location.search).get('combattest') || 'ruin', 50, 'cyrodiil')} spawns={{ horizon: 0.6, points: [], buildingM: 20 }} arsenal={{ onehand: 5, twohand: 5, bow: 5, shock: 2, frost: 2, fire: 2, drain: 2 }} enchants={{ onehand: (new URLSearchParams(window.location.search).get('ench') || 'fire') as never, twohand: (new URLSearchParams(window.location.search).get('ench') || 'fire') as never, bow: (new URLSearchParams(window.location.search).get('ench') || 'fire') as never }} spell="fire" dual={new URLSearchParams(window.location.search).has("dual")} level={0} potions={1} shouts={2} onDone={() => undefined} onExit={() => undefined} />
        )}

        {accountOpen && !trip && <AccountModal account={account} auto={accountAuto} onClose={() => { setAccountOpen(false); setAccountAuto(false); }} />}
        <FaceIdOffer />
        {promo && <CrossPromo onClose={() => setPromo(false)} />}
        <AppBar />
        {giftNote && <a className="em-gift" href={storeUrl()} target="_blank" rel="noreferrer">DOWNLOAD THE APP AND GET 500 FREE SEPTIMS</a>}
        <RatePrompt quiet={!!trip || accountOpen || houseOpen || shopOpen || buyOpen || !!viewing} />
        <XpPopups />
        <LevelUp userId={account.session?.user.id ?? null} level={account.loaded ? levelInfo(account.points).level : null} />
        {typeof window !== 'undefined' && window.location.search.includes('housetest') && <HouseTest onClose={() => { window.location.href = window.location.pathname; }} />}
        {houseOpen && !trip && account.session && <House key={houseKey ?? 'home'} account={account} vaultKey={houseKey ?? undefined} vacation={vacationApi} onSwitch={(key) => { setHouseKey(key); }} title={houseKey ? vacations.find((v) => v.placeId === houseKey)?.name : undefined} onClose={() => setHouseOpen(false)} />}
        {(buyOpen || (import.meta.env.DEV && new URLSearchParams(window.location.search).has('buytest'))) && !trip && <BuySeptims onBought={() => void account.refresh()} onClose={() => setBuyOpen(false)} />}
        {import.meta.env.DEV && new URLSearchParams(window.location.search).has('forgetest') && <div className="em-scene-back"><article className="em-scene em-shop"><ShopBody region={new URLSearchParams(window.location.search).get('forgetest') || 'skyrim'} onBought={() => undefined} preview={FORGE_PREVIEW} /></article></div>}
        {shopOpen && !trip && <Shop onClose={() => setShopOpen(false)} onBought={() => void account.refresh()} />}

        {trip && step && (
          <div className="em-nav">
            <div className="em-nav-turn">
              <span className="em-nav-arrow" aria-hidden="true"><NavArrow text={upcoming} /></span>
              <div className="em-nav-text"><b>{formatDistanceLong(trip.toTurn)}</b><span>{streetOf(upcoming, trip.to.name)}</span></div>
            </div>
          </div>
        )}
        {trip && step && (() => {
          const secs = (trip.remaining / Math.max(1, trip.route.meters)) * trip.route.seconds;
          const eta = new Date(Date.now() + secs * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '');
          const [dn, du] = distanceParts(trip.remaining);
          const mins = Math.max(1, Math.round(secs / 60)), hm = mins >= 60 ? `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}` : String(mins);
          return (
          <div className="em-nav-bottom">
            <div className="em-nav-stats">
              <div><b>{eta}</b><small>arrival</small></div>
              <div><b>{dn}</b><small>{du}</small></div>
              <div><b>{hm}</b><small>{mins >= 60 ? 'hr:min' : 'minutes'}</small></div>
            </div>
            <div className="em-nav-buttons">
              {voiceAvailable() && <VoiceButton on={voiceOn} onToggle={() => { setVoiceEnabled(!voiceOn); setVoiceOn(!voiceOn); }} onNote={say} signedIn={!!account.session} septims={account.septims} onNeedsAccount={() => setAccountOpen(true)} onSpent={() => void account.refresh()} />}
              <button type="button" className={'em-btn em-nav-walk' + (trip.walking ? ' on' : ' em-btn-ghost')} onClick={() => void toggleWalking()} aria-pressed={!!trip.walking} aria-label={trip.walking ? 'Back to riding directions' : 'Walking directions'} title={trip.walking ? 'Walking directions' : 'Riding directions'}>
                {trip.walking ? <HorseRider className="em-embark-icon" sex={account.profile?.characterSex ?? "m"} /> : <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="13.5" cy="4.2" r="1.9" fill="currentColor" /><path d="M12.6 8.6 11 14.2M12.6 9.6 9.2 12.4M12.8 9.6l3.6 2.4M11 14.2l-3 7M11 14.2l3.4 3.2.8 4" /></svg>}
              </button>
              {!trip.gps && <button type="button" className="em-btn em-btn-ghost" onClick={nextStep}>NEXT</button>}
              <button type="button" className={'em-btn' + (arrivedUi ? ' em-nav-arrived' : '')} onClick={endEarly}>{arrivedUi ? 'ARRIVED' : 'END'}</button>
            </div>
          </div>
          );
        })()}
      </div>
      {!trip && <div className="em-count"><DragonCount text={`${(() => { const have = new Set(foundSpots.map((x) => x.id)); return (local ? [...legendSpots, ...cityShown] : nearby).filter((x) => !(have.has(x.id) && glimpsed.has(x.id) && cleared.has(x.id))).length; })()} QUESTS AVAILABLE${hint ? ` · ${hint}` : ''}`} /></div>}
      {!trip && (
        <Ledger gatesOf={gatesOf} mapSaveBlocked={!!(local && fogBar && fogMetro.current)} seenIds={seen} onOpenGazetteer={(metroId, at) => { const m = world?.metros.find((x) => x.id === metroId); setViewing(null); setSelected(null); showMap(); if (m && latestGate.current?.isOpen(m)) void latestGate.current.open(m, at, 'card', undefined, undefined, 15); else { mapRef.current?.panTo(at); mapRef.current?.setZoom(15); } }} onOpenPlaceId={(id) => { const sp = world ? spotById(world, id) : null; if (sp) { { const b = mapRef.current?.getBounds(); if (!localRef.current && b && b.contains({ lat: sp.lat, lng: sp.lng })) pinTap(sp.kind, sp.pic, sp.real); else if (localRef.current) pinTap(sp.kind, sp.pic, sp.real); else landWhoosh(); } setViewing(null); setSelected(sp); showMap(); mapRef.current?.panTo({ lat: sp.lat, lng: sp.lng }); } }} mapCenter={() => { const c = mapRef.current?.getCenter(); return c ? { lat: c.lat(), lng: c.lng() } : null; }} mapLink={() => { const m = mapRef.current; const c = m?.getCenter(); return c ? `${window.location.origin}/?at=${c.lat().toFixed(4)},${c.lng().toFixed(4)},${m?.getZoom() ?? 5}` : window.location.origin; }} mapWhere={() => { const c = mapRef.current?.getCenter(); return c ? `${Math.abs(c.lat()).toFixed(2)}°${c.lat() >= 0 ? 'N' : 'S'}  ${Math.abs(c.lng()).toFixed(2)}°${c.lng() >= 0 ? 'E' : 'W'}` : ''; }} mapTitle={() => (region ?? 'The Realm')} glimpsed={glimpsed} zoom={zoomShown} account={account} found={foundSpots} cleared={cleared} selected={selected} onOpenSpot={(sp) => { landWhoosh(); setViewing(null); setSelected(sp); showMap(); mapRef.current?.panTo({ lat: sp.lat, lng: sp.lng }); }}
          onAccount={() => setAccountOpen(true)} onShop={() => setShopOpen(true)} onBuy={() => setBuyOpen(true)} onShareMap={() => void shareMap()} query={query} onQuery={setQuery} suggested={suggested} onSearch={(e) => void search(e)} onPick={(t, picked) => { setQuery(t); showMap(); void searchFor(t, picked); }}
          following={following} onToggleFollow={() => { if (following) { setFollowing(false); rememberFollow(false); } else { say('KEEP AUTO-DISCOVER ON ALL THE TIME: THE REALM IS BEST PLAYED THAT WAY, WITH PLACES FOUND AS YOU TRAVEL'); void locate(); } }} voiceOn={voiceOn} onToggleVoice={() => { setVoiceEnabled(!voiceOn); setVoiceOn(!voiceOn); }}
          onConscript={accountsEnabled && !account.session ? () => { buzz('tap'); setAccountOpen(true); } : undefined} onHouse={() => setHouseOpen(true)} nearby={local && cityQuests.length ? cityShown : nearby} legendSpots={local && fogMetro.current ? [...legendSpots, ...cityQuests] : null} legendName={local && fogMetro.current && world ? loreName(fogMetro.current.name, world.provinceOfSpot('', fogMetro.current.lat, fogMetro.current.lng, fogMetro.current.country)) : null} invent={(name, iso, at) => { if (!world) return ''; if (at) { for (const tier of ['crest', 'town', 'village'] as const) { const m = world.cities[tier].find((x) => x[0] === name && Math.abs(x[1] - at.lat) < 0.5); if (m) return loreName(m[0], world.provinceOfSpot(`c:${m[0]}:${m[1]}`, m[1], m[2], m[5]), { lat: m[1], lng: m[2] }); } } return loreName(name, world.provinceOfCountry(iso)); }} originName={originName} homeAddress={homeAddress} region={region} hapticsOn={hapticsOn} onToggleHaptics={() => { setHapticsEnabled(!hapticsOn); setHapticsOn(!hapticsOn); }} onTryCity={(c) => { const m = mapRef.current; if (!m) return; m.panTo({ lat: c.lat, lng: c.lng }); m.setZoom(Math.min(MAX_ZOOM, 9)); }} />
      )}
      {!trip && (
        <footer className="em-foot">
          ElderMaps is an unofficial fan project, not affiliated with, endorsed or sponsored by any game publisher or developer.
          Map © Google. Places and streets include data from Wikidata (CC0) and © OpenStreetMap contributors (ODbL); city sizes from GeoNames (CC BY 4.0). Pictures are made from free-licensed photos from Wikimedia Commons, adapted with credit.
        </footer>
      )}
    </div>
  );
}
