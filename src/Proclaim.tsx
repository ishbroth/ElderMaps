// The Proclaim tab (the twin of WastelandMaps' Share tab): the link to the view of the map, to copy, print or save; the anthology of every picture this traveller has paid to see (whether they or
// another traveller had it made first); the leaderboard of characters; the progress of each realm; and the top contributors of pictures.

import { createPortal } from 'react-dom';
import PinchZoom from './PinchZoom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { db, type Account } from './lib/account';
import { loadWorld } from './lib/world';
import { PROVINCES, countryOf, loreName, placeLine, type ProvinceId } from './lib/lore';
import { distanceMeters } from './lib/geo';
import { levelInfo } from './lib/points';
import { printBlob, saveBlob } from './lib/save';
import CityHold from './CityHold';
import { inMetroReach } from './lib/metroReach';
import { framed } from './lib/frame';
import { Reveal } from './SceneView';
import { gazetteerPicture, ownedGazetteers, type GazetteerItem } from './lib/gazetteerPictures';
import { isNative } from './lib/native';
import { Share as NativeShare } from '@capacitor/share';

interface Item { id: string; name: string; lat: number | null; lng: number | null; at: string; /** Set for a Viviograph of the traveller's own. */ gaz?: GazetteerItem['gaz'] }
interface Row { rank: number; name: string; points: number; places: number; mine: boolean }

/** The lands that have states, provinces or regions worth a line of their own (others show the city and the country only). */
const STATE_LANDS = new Set(['US', 'CA', 'MX', 'AU', 'RU', 'DE', 'AT', 'CH', 'BE', 'NL', 'ES', 'IT', 'FR', 'GB', 'PL']);
const stateNames = new Map<string, string | null>();
/** The name of the state a city is in: the code in the id for the US, otherwise asked of Google once. */
async function stateNameOf(id: string, lat: number, lng: number, cc: string): Promise<string | null> {
  if (cc === 'us') { const n = US_STATES[id.split('-')[1]?.toUpperCase() ?? '']; if (n) return n; }
  if (stateNames.has(id)) return stateNames.get(id) ?? null;
  let name: string | null = null;
  try {
    const { results } = await new google.maps.Geocoder().geocode({ location: { lat, lng } });
    for (const r of results) { const c = r.address_components.find((x) => x.types.includes('administrative_area_level_1')); if (c) { name = c.long_name; break; } }
  } catch { /* no name: no line */ }
  stateNames.set(id, name);
  return name;
}
const US_STATES: Record<string, string> = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia' };
const share = (p: number): string => (p <= 0 ? '0%' : p >= 1 ? `${p.toFixed(1)}%` : `${p.toFixed(Math.min(6, 1 - Math.floor(Math.log10(p)))).replace(/0+$/, '')}%`);

/** A list that shows a set number of rows and scrolls through the rest. */
function Window({ children, count, rows, label }: { children: React.ReactNode; count: number; rows: number; label: string }) {
  const ref = useRef<HTMLUListElement | null>(null);
  const [h, setH] = useState<number | null>(null);
  useLayoutEffect(() => {
    const ul = ref.current; if (!ul) return;
    const measure = () => {
      const items = Array.from(ul.children).slice(0, rows) as HTMLElement[];
      if (items.length < rows || count <= rows) { setH(null); return; }
      const v = Math.ceil(items[rows - 1].getBoundingClientRect().bottom - items[0].getBoundingClientRect().top);
      setH((p) => (p !== null && Math.abs(p - v) < 2 ? p : v));
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(ul);
    return () => ro.disconnect();
  }, [count, rows]);
  return <ul className="em-board-list" ref={ref} style={h ? { height: h } : undefined} aria-label={label}>{children}</ul>;
}

/** A poster of a view of the map, for printing or keeping: the realm's name and where the view is, with the link. */
async function posterOf(title: string, where: string, link: string): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 1600;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 1200, 1600);
  g.strokeStyle = '#c9c2b0'; g.lineWidth = 6; g.strokeRect(40, 40, 1120, 1520);
  g.lineWidth = 2; g.strokeRect(62, 62, 1076, 1476);
  g.fillStyle = '#f2f2ee'; g.textAlign = 'center';
  g.font = '300 84px serif'; g.fillText('ELDERMAPS', 600, 300);
  g.font = '300 38px serif'; g.fillStyle = '#c9c2b0'; g.fillText('Explore the Realm of Earthriel', 600, 370);
  g.fillStyle = '#f2f2ee'; g.font = '300 76px serif'; g.fillText(title.slice(0, 28), 600, 760);
  g.font = '300 36px serif'; g.fillStyle = '#c9c2b0'; g.fillText(where, 600, 840);
  g.font = '28px monospace'; g.fillStyle = '#f2f2ee';
  const lines = link.match(/.{1,48}/g) ?? [link];
  lines.forEach((l, i) => g.fillText(l, 600, 1200 + i * 40));
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? new Blob()), 'image/png'));
}

export default function Proclaim({ mapSaveBlocked, onOpenGazetteer, onOpenPlace, account, mapCenter, mapLink, mapWhere, mapTitle }: { account: Account; /** The map cannot be saved or printed now (the haze of a city whose Town Atlas is not owned). */ mapSaveBlocked?: boolean; /** Opens a place on the map with its card (by its id). */ onOpenPlace?: (id: string) => void; /** Takes the map to an owned neighbourhood. */ onOpenGazetteer?: (metroId: string, at: { lat: number; lng: number }) => void; /** Where the middle of the map is now. */ mapCenter?: () => { lat: number; lng: number } | null; /** The link to what the map shows now, and a line telling where that is. */ mapLink: () => string; mapWhere: () => string; mapTitle: () => string }) {
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const [working, setWorking] = useState(false);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [urls, setUrls] = useState<Record<string, string | 'none'>>({});
  const [metas, setMetas] = useState<Record<string, { before?: string; credit?: { photo: string; author: string; license: string; page: string } | null; discovered?: { by: string | null; at: string } | null }>>({});
  const [index, setIndex] = useState(0);
  /** A Viviograph opened large: alone, or with all the others of its city (CityHold). */
  const [hold, setHold] = useState<string | null>(null);
  /** A picture opened large (tap it). */
  const [bigUrl, setBigUrl] = useState<{ url: string; name: string } | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const asked = useRef(new Set<string>());
  const signedIn = !!account.session;
  // the order of the pictures: newest first, or nearest to home first
  const [sort, setSort] = useState<'time' | 'dist'>('time');
  const [world, setWorld] = useState<Awaited<ReturnType<typeof loadWorld>> | null>(null);
  useEffect(() => { void loadWorld().then(setWorld); }, []);
  const homeAt = account.home?.lat !== undefined && account.home?.lng !== undefined ? { lat: account.home.lat, lng: account.home.lng } : null;
  /** The Viviographs owned: listed among the pictures, in the same order. */
  const [gazetteers, setGazetteers] = useState<GazetteerItem[]>([]);
  const list = useMemo(() => {
    const rows = [...(items ?? []), ...(gazetteers as Item[])].map((it) => ({ it, d: homeAt && it.lat !== null && it.lng !== null ? distanceMeters(homeAt, { lat: it.lat, lng: it.lng }) : Number.POSITIVE_INFINITY }));
    rows.sort(sort === 'dist' ? (a, b) => a.d - b.d : (a, b) => (a.it.at < b.it.at ? 1 : a.it.at > b.it.at ? -1 : 0));
    return rows.map((r) => r.it);
  }, [items, gazetteers, sort, homeAt?.lat, homeAt?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The state or province of each picture's city (asked of Google once per city). */
  const [stateBy, setStateBy] = useState<Record<string, string>>({});
  const metroOfItem = (it: Item) => {
    if (it.lat === null || it.lng === null || !world) return null;
    if (it.gaz) return world.metros.find((m) => m.id === it.gaz!.metro) ?? null;
    let best: { m: (typeof world.metros)[number]; gap: number } | null = null;
    for (const m of world.metros) { const d = distanceMeters({ lat: it.lat, lng: it.lng }, { lat: m.lat, lng: m.lng }) / 1000; if (d <= m.radiusKm && (!best || d < best.gap)) best = { m, gap: d }; }
    return best?.m ?? null;
  };
  useEffect(() => {
    if (!world || !items) return;
    let off = false;
    const seen = new Set<string>();
    for (const it of list) {
      const m = metroOfItem(it);
      if (!m || seen.has(m.id) || stateBy[m.id] !== undefined) continue;
      seen.add(m.id);
      const cc = m.id.split('-')[0];
      void stateNameOf(m.id, m.lat, m.lng, cc).then((n) => { if (!off) setStateBy((p) => ({ ...p, [m.id]: n ?? '' })); });
    }
    return () => { off = true; };
  }, [world, list]); // eslint-disable-line react-hooks/exhaustive-deps
  /**
   * The words under a picture: the realm's full name for the place (the place, its city, the title of its state, its realm and any outpost mark), and under it, smaller, the real place with the
   * same details (the place, the city, the state, the country: no zip code). A city is only its city, state and realm.
   */
  const captionOf = (it: Item): { title: string; under: string | null } => {
    const m = metroOfItem(it);
    if (!m || !world || it.lat === null || it.lng === null) return { title: it.name, under: null };
    const at = { lat: it.lat, lng: it.lng };
    const prov = world.provinceOfSpot('', m.lat, m.lng, m.country);
    const state = stateBy[m.id] || null;
    const line = placeLine(prov, state, world.homeProvinceAt(it.lat, it.lng), countryOf(m.country));
    const cityIsIt = it.name.trim().toLowerCase() === m.name.trim().toLowerCase();
    const loreCity = loreName(m.name, prov);
    const lorePlace = it.gaz ? it.name : loreName(it.name, prov, at);   // (a neighbourhood goes by its own name, as where its Viviograph is sold)
    const country = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(m.country) ?? m.country; } catch { return m.country; } })();
    const title = [cityIsIt ? loreCity : lorePlace, cityIsIt ? '' : loreCity, line].filter(Boolean).join(', ');
    const under = [cityIsIt ? '' : it.name, m.name, state ?? '', country].filter(Boolean).join(', ');
    return { title, under };
  };
  useEffect(() => { setIndex(0); track.current?.scrollTo({ left: 0 }); }, [sort]);

  // the anthology, asked for when it is first opened
  useEffect(() => {
    if (!open || items !== null || !signedIn) return;
    let off = false;
    void db().functions.invoke('anthology', { body: {} }).then(({ data, error }) => { if (off) return; const l = (data as { items?: Item[] } | null)?.items; if (error || !l) setFailed(true); else setItems(l); });
    return () => { off = true; };
  }, [open, items, signedIn]);
  const userId = account.session?.user.id;
  useEffect(() => {
    if (!open || !userId) return;
    let off = false;
    void ownedGazetteers(userId).then((g) => { if (!off) setGazetteers(g); }).catch(() => undefined);
    return () => { off = true; };
  }, [open, userId]);
  const want = (it?: Item) => {
    if (!it || asked.current.has(it.id)) return;
    asked.current.add(it.id);
    if (it.gaz) {
      setMetas((p) => ({ ...p, [it.id]: {} }));
      void gazetteerPicture(it.gaz.dir).then((u) => setUrls((p) => ({ ...p, [it.id]: u }))).catch(() => { asked.current.delete(it.id); setUrls((p) => ({ ...p, [it.id]: 'none' })); });
      return;
    }
    void db().functions.invoke('anthology', { body: { action: 'url', id: it.id } }).then(({ data }) => { const d = data as { url?: string; before?: string; credit?: { photo: string; author: string; license: string; page: string } | null; discovered?: { by: string | null; at: string } | null } | null; setMetas((p) => ({ ...p, [it.id]: { before: d?.before, credit: d?.credit ?? null, discovered: d?.discovered ?? null } })); setUrls((p) => ({ ...p, [it.id]: d?.url ?? 'none' })); });
  };
  useEffect(() => { if (open && items) for (const k of [index, index + 1, index - 1]) want(list[k]); }, [open, index, list]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = open && items ? list[index] : undefined;
  // on a computer: arrows at the sides, and dragging with the mouse scrolls the pictures (a drag is not a tap, so it does not open the picture)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const go = (dir: number) => { const t = track.current; if (t) t.scrollBy({ left: dir * t.clientWidth, behavior: 'smooth' }); };
  const dragStart = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; const t = track.current; if (t) drag.current = { x: e.clientX, left: t.scrollLeft, moved: false }; };
  const dragMove = (e: React.PointerEvent) => { const d = drag.current, t = track.current; if (!d || !t) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 6) { d.moved = true; t.style.scrollSnapType = 'none'; t.scrollLeft = d.left - dx; } };
  const dragEnd = () => { const d = drag.current, t = track.current; if (!d || !t) return; if (d.moved) { t.style.scrollSnapType = ''; t.scrollTo({ left: Math.round(t.scrollLeft / Math.max(1, t.clientWidth)) * t.clientWidth, behavior: 'smooth' }); window.setTimeout(() => { if (drag.current === d) drag.current = null; }, 60); } else drag.current = null; };
  const onScroll = () => { const el = track.current; if (!el?.clientWidth || !items) return; const i = Math.round(el.scrollLeft / el.clientWidth); if (i !== index) setIndex(Math.max(0, Math.min(list.length - 1, i))); };

  const link = mapLink();
  const say = (t: string) => { setNote(t); window.setTimeout(() => setNote(''), 3000); };
  /** The map as it is now: a picture of the same ground and zoom from Google (in the parchment colours when the map wears them), inside the frame; a poster with the link when the picture cannot be had. */
  const picture = async (): Promise<Blob> => {
    const m = /[?&]at=(-?[\d.]+),(-?[\d.]+),(\d+)/.exec(mapLink());
    const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
    if (m && key) {
      try {
        const parch = document.documentElement.dataset.look === 'oblivion';
        const style = parch ? '&style=feature:all|element:geometry|color:0xd8c7a0&style=feature:water|element:geometry|color:0xb9a67c&style=feature:all|element:labels.text.fill|color:0x4a3520&style=feature:all|element:labels.text.stroke|color:0xe8dcb8&style=feature:poi|visibility:off&style=feature:transit|visibility:off' : '&style=feature:poi|visibility:off&style=feature:transit|visibility:off';
        const z = Math.max(3, Math.min(19, Number(m[3])));
        const res = await fetch(`https://maps.googleapis.com/maps/api/staticmap?center=${m[1]},${m[2]}&zoom=${z}&size=640x640&scale=2&maptype=roadmap${style}&key=${key}`);
        if (res.ok && (res.headers.get('content-type') ?? '').startsWith('image')) return await framed(await res.blob());
      } catch { /* the poster instead */ }
    }
    return posterOf(mapTitle(), mapWhere(), link);
  };
  const fileName = `${mapTitle().replace(/[^A-Za-z0-9]+/g, '-')}-eldermaps.png`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { /* the share menu may still do it */ }
    try {
      if (isNative()) await NativeShare.share({ title: current?.name ?? mapTitle(), text: current ? current.name : mapTitle(), url: link, dialogTitle: 'Share the link' });
      else if (navigator.share) await navigator.share({ title: current?.name ?? mapTitle(), url: link });
    } catch { /* cancelled */ }
  };
  const save = async () => { if (mapSaveBlocked) { say('THE TOWN ATLAS CLEARS THE HAZE: GET IT TO SAVE THIS MAP'); return; } setWorking(true); try { await saveBlob(await picture(), fileName, mapTitle()); } catch { say('That could not be saved'); } finally { setWorking(false); } };
  const print = async () => {
    if (mapSaveBlocked) { say('THE TOWN ATLAS CLEARS THE HAZE: GET IT TO PRINT THIS MAP'); return; }
    setWorking(true);
    try {
      if (!printBlob(await picture())) say('Allow pop-ups to print');
    } catch { say('That could not be printed'); } finally { setWorking(false); }
  };

  // the leaderboard, the progress of the realms and the top contributors
  const [rows, setRows] = useState<Row[] | null>(null);
  const [me, setMe] = useState<Row | null>(null);
  const [boardFailed, setBoardFailed] = useState(false);
  const [top, setTop] = useState<{ name: string; n: number }[] | null>(null);
  const [progress, setProgress] = useState<{ label: string; pct: number; done: number; total: number }[] | null>(null);
  /** What every traveller together has had pictured, by land (Earthriel Rendered), and the top contributors of the city the map is on. */
  const [rendered, setRendered] = useState<{ label: string; pct: number; done: number; total: number }[] | null>(null);
  const [topHere, setTopHere] = useState<{ name: string; n: number }[]>([]);
  const [topCity, setTopCity] = useState('');
  const [myLand, setMyLand] = useState<{ label: string; pct: number }[]>([]);
  const accountRef = useRef(account); accountRef.current = account;
  useEffect(() => {
    let off = false;
    void (async () => {
      const b = await db().rpc('board_top', { p_limit: 100 });
      if (off) return;
      if (b.error || !b.data) { setBoardFailed(true); setRows([]); } else setRows((b.data as { rank: number | string; name: string; points: number | string; places: number | string; mine: boolean }[]).map((r) => ({ rank: Number(r.rank), name: r.name, points: Number(r.points), places: Number(r.places), mine: !!r.mine })));
      if (signedIn) { const m = await db().rpc('board_me'); const r = (m.data as { rank: number | string; name: string; points: number | string; places: number | string }[] | null)?.[0]; if (!off && r) setMe({ rank: Number(r.rank), name: r.name, points: Number(r.points), places: Number(r.places), mine: true }); }
      const t = await db().rpc('top_contributors', { p_limit: 50 });
      if (!off) setTop(t.error || !t.data ? [] : (t.data as { name: string; n: number | string }[]).map((x) => ({ name: x.name, n: Number(x.n) })));
      const w = await loadWorld();
      const extra = (await fetch(`${import.meta.env.BASE_URL}data/placecounts.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))) as Record<string, [number, number]>;
      if (off) return;
      type M = { id: string; lat: number; lng: number; country: string; radiusKm: number; name: string; places?: number };
      const idx = w.metros as unknown as M[], byId = new Map(idx.map((m) => [m.id, m]));
      const provOf = (m: M): ProvinceId => w.provinceOfSpot('', m.lat, m.lng, m.country);
      // every pre-plotted place there is: the cities, the key places and landmarks of every metro, the wild places, each city's landmark quests and the places picked for its neighbourhoods
      const total: Partial<Record<ProvinceId, number>> = {};
      const add = (m: Partial<Record<ProvinceId, number>>, p: ProvinceId, k = 1) => { m[p] = (m[p] ?? 0) + k; };
      for (const tier of [w.cities.crest, w.cities.town, w.cities.village]) for (const c of tier) add(total, w.provinceOfSpot('', c[1], c[2], c[5]));
      for (const list of Object.values(w.keys)) for (const k of list) add(total, w.provinceOfSpot('', k[1], k[2]));
      for (const k of w.wild) add(total, w.provinceOfSpot('', k[2], k[3]));
      for (const [mid, [q, p]] of Object.entries(extra)) { const m = byId.get(mid); if (m) add(total, provOf(m), q + p); }
      const metroTotal = (m: M): number => (m.places ?? 0) + (extra[m.id]?.[0] ?? 0) + (extra[m.id]?.[1] ?? 0);
      // where a place id is: its land and its city
      const cityAt = new Map<string, [number, number, string]>(); for (const tier of [w.cities.crest, w.cities.town, w.cities.village]) for (const c of tier) cityAt.set(`c:${c[0]}:${c[1]}`, [c[1], c[2], c[5]]);
      const wildAt = new Map<string, [number, number]>(); for (const k of w.wild) wildAt.set(`w:${k[0]}`, [k[2], k[3]]);
      const metroNear = (lat: number, lng: number): M | null => { let best: { m: M; d: number } | null = null; for (const m of idx) { if (Math.abs(m.lat - lat) > 1.5 || Math.abs(m.lng - lng) > 2.5) continue; const d = distanceMeters({ lat, lng }, { lat: m.lat, lng: m.lng }) / 1000; if (d <= m.radiusKm && (!best || d < best.d)) best = { m, d }; } return best?.m ?? null; };
      const placeInfo = (id: string): { prov: ProvinceId; metro: M | null } | null => {
        const head = id.slice(0, 2);
        if (head === 'c:') { const c = cityAt.get(id); return c ? { prov: w.provinceOfSpot('', c[0], c[1], c[2]), metro: metroNear(c[0], c[1]) } : null; }
        if (head === 'w:') { const k = wildAt.get(id); return k ? { prov: w.provinceAt(k[0], k[1]), metro: metroNear(k[0], k[1]) } : null; }
        if (head === 'k:' || head === 'q:' || head === 'p:') { const m = byId.get(id.split(':')[1]); return m ? { prov: provOf(m), metro: m } : null; }
        return null;   // (a looked-up address, a hearth: not a pre-plotted place)
      };
      // the lands, as the realm explored names them (Morrowind is one; Atmora counts toward Skyrim)
      const MORROWIND: ProvinceId[] = ['morrowind', 'redoran', 'hlaalu', 'telvanni', 'velothi'];
      const SKYRIM: ProvinceId[] = ['skyrim', 'solstheim', 'atmora'];
      const groups: { label: string; ids: ProvinceId[] }[] = [{ label: 'Morrowind', ids: MORROWIND }, { label: PROVINCES.skyrim.name, ids: SKYRIM }, ...(Object.keys(PROVINCES) as ProvinceId[]).filter((id) => !MORROWIND.includes(id) && !SKYRIM.includes(id)).map((id) => ({ label: PROVINCES[id].name, ids: [id] }))];
      groups.sort((p, q) => p.label.localeCompare(q.label));
      const rowsFor = (done: Partial<Record<ProvinceId, number>>): { label: string; done: number; total: number; pct: number }[] => {
        const out: { label: string; done: number; total: number; pct: number }[] = [];
        for (const g of groups) {
          const t = g.ids.reduce((x, id) => x + (total[id] ?? 0), 0), d = g.ids.reduce((x, id) => x + Math.min(done[id] ?? 0, total[id] ?? 0), 0);
          if (t) out.push({ label: g.label, done: d, total: t, pct: (d / t) * 100 });
        }
        return out;
      };
      const withTotal = (rows: { label: string; done: number; total: number; pct: number }[], label: string, atTop: boolean) => {
        const d = rows.reduce((x, r) => x + r.done, 0), t = rows.reduce((x, r) => x + r.total, 0), tr = { label, done: d, total: t, pct: t ? (d / t) * 100 : 0 };
        return atTop ? [tr, ...rows] : [...rows, tr];
      };
      // ---- what everyone has had rendered (pre-plotted places only), by land
      const rr = await db().rpc('rendered_place_ids');
      const doneR: Partial<Record<ProvinceId, number>> = {};
      for (const r of ((rr.data ?? []) as { place_id: string }[])) { const pi = placeInfo(r.place_id); if (pi) add(doneR, pi.prov); }
      if (!off) setRendered(withTotal(rowsFor(doneR), 'Total Earthriel Rendered', false));
      if (!signedIn) { if (!off) { setProgress(null); setMyLand([]); setTopHere([]); } return; }
      // ---- what this person has discovered, by land and by city
      const mine = await db().from('discoveries').select('place_id');
      const doneP: Partial<Record<ProvinceId, number>> = {}, doneM = new Map<string, number>();
      for (const r of ((mine.data ?? []) as { place_id: string }[])) { const pi = placeInfo(r.place_id); if (!pi) continue; add(doneP, pi.prov); if (pi.metro) doneM.set(pi.metro.id, (doneM.get(pi.metro.id) ?? 0) + 1); }
      if (off) return;
      setProgress(withTotal(rowsFor(doneP), 'Total of all Earthriel', true));
      // the city the map is on (or being looked at), its state when the land has states, and its country: how much of each THIS PERSON has discovered
      const at = mapCenter?.() ?? (accountRef.current.home?.lat !== undefined && accountRef.current.home?.lng !== undefined ? { lat: accountRef.current.home.lat as number, lng: accountRef.current.home.lng as number } : null);
      const lines: { label: string; pct: number }[] = [];
      let metro: M | null = null;
      if (at) {
        metro = idx.map((m) => ({ m, d: distanceMeters(at, { lat: m.lat, lng: m.lng }) / 1000 })).filter((x) => x.d <= x.m.radiusKm * 1.3).sort((p, q) => p.d - q.d)[0]?.m ?? null;
        if (metro) {
          const prov = provOf(metro), cc = metro.id.split('-')[0];
          const cityT = metroTotal(metro);
          if (cityT > 0) lines.push({ label: loreName(metro.name, prov), pct: (Math.min(doneM.get(metro.id) ?? 0, cityT) / cityT) * 100 });
          if (STATE_LANDS.has(cc.toUpperCase())) {
            const prefix = metro.id.split('-').slice(0, 2).join('-');
            const same = idx.filter((m) => m.id.split('-').slice(0, 2).join('-') === prefix);
            const stT = same.reduce((x, m) => x + metroTotal(m), 0), stD = same.reduce((x, m) => x + Math.min(doneM.get(m.id) ?? 0, metroTotal(m)), 0);
            const name = await stateNameOf(metro.id, metro.lat, metro.lng, cc);
            if (stT > 0 && name) lines.push({ label: loreName(name, prov), pct: (stD / stT) * 100 });
          }
          const land = idx.filter((m) => m.id.split('-')[0] === cc);
          const lT = land.reduce((x, m) => x + metroTotal(m), 0), lD = land.reduce((x, m) => x + Math.min(doneM.get(m.id) ?? 0, metroTotal(m)), 0);
          const country = w.countries.find((c) => c.iso2.toLowerCase() === cc)?.name;
          if (lT > 0 && country) lines.push({ label: loreName(country, prov), pct: (lD / lT) * 100 });
        }
      }
      if (off) return;
      setMyLand(lines);
      // the top contributors of pictures in this city
      if (metro) { const t = await db().rpc('top_contributors_metro', { p_metro: metro.id, p_limit: 20 }); if (!off) { setTopHere(t.error || !t.data ? [] : (t.data as { name: string; n: number | string }[]).map((x) => ({ name: x.name, n: Number(x.n) }))); setTopCity(loreName(metro.name, provOf(metro))); } }
    })();
    return () => { off = true; };
  }, [signedIn]);
  const meIn = useMemo(() => (rows ?? []).some((r) => r.mine), [rows]);

  return (
    <div className="em-proclaim">
      <p className="em-fine">Proclaim the realm: a link to what you see, to copy, print or keep.</p>
      <div className="em-proclaim-row">
        <button type="button" className="em-btn" onClick={() => void copy()}>{copied ? 'LINK COPIED' : 'SHARE LINK'}</button>
        <button type="button" className="em-btn" disabled={working} onClick={() => void print()}>PRINT</button>
        <button type="button" className="em-btn" disabled={working} onClick={() => void save()}>{working ? 'WORKING…' : 'SAVE MAP'}</button>
      </div>
      {note && <p className="em-fine" role="status">{note}</p>}
      {(() => {
        const g = hold ? gazetteers.find((x) => x.id === hold) : undefined;
        if (!g) return null;
        const m = metroOfItem(g as Item);
        // (the city's bounds are the ones the haze of war keeps to: lib/metroReach)
        return createPortal(<CityHold items={gazetteers.filter((x) => x.gaz.metro === g.gaz.metro || (!!m && !!world && inMetroReach(x.lat, x.lng, m, world.metros)))} start={g.id} cityName={m && world ? loreName(m.name, world.provinceOfSpot('', m.lat, m.lng, m.country)) : g.name} onClose={() => setHold(null)} />, document.body);
      })()}
      {bigUrl && createPortal(<div className="em-lightbox" role="dialog" aria-label={bigUrl.name}><PinchZoom src={bigUrl.url} alt={bigUrl.name} onTap={() => setBigUrl(null)} /><button type="button" className="em-lightbox-x" aria-label="Close" onClick={() => setBigUrl(null)}>×</button></div>, document.body)}

      <section className="em-anthology" aria-label="Anthology">
        <button type="button" className="em-anthology-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}><h3>ANTHOLOGY</h3><span aria-hidden="true">{open ? '▲' : '▼'}</span></button>
        {open && (
          <div className="em-anthology-body">
            {!signedIn && <p className="em-fine">Conscript yourself to keep the pictures you have paid to see.</p>}
            {signedIn && items === null && !failed && <p className="em-fine">Gathering your pictures…</p>}
            {failed && <p className="em-fine">The anthology could not be reached. Try again in a moment.</p>}
            {items !== null && list.length === 0 && <p className="em-fine">Nothing yet. Pay for a glimpse of a place and its picture is kept here, and so are your Viviographs.</p>}
            {items !== null && list.length > 1 && (
              <div className="em-sort-toggle" role="group" aria-label="Order of the pictures">
                <button type="button" className={sort === 'dist' ? 'on' : ''} aria-pressed={sort === 'dist'} onClick={() => setSort('dist')}>DIST</button>
                <button type="button" className={sort === 'time' ? 'on' : ''} aria-pressed={sort === 'time'} onClick={() => setSort('time')}>TIME</button>
              </div>
            )}
            {items !== null && list.length > 0 && (
              <>
                <div className="em-anthology-stage">
                <button type="button" className="em-anthology-arrow prev" aria-label="Previous picture" disabled={index <= 0} onClick={() => go(-1)}>‹</button>
                <div className="em-anthology-track" ref={track} onScroll={onScroll} onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerLeave={dragEnd} onPointerCancel={dragEnd} onClickCapture={(e) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault(); } }}>
                  {list.map((it) => {
                    const u = urls[it.id];
                    return (
                      <figure className={'em-anthology-slide' + (it.gaz ? ' em-anthology-gaz' : '')} key={it.id}>
                        {u && u !== 'none' ? <Reveal instant onEnlarge={it.gaz ? () => setHold(it.id) : undefined} name={it.name} glimpse={{ url: u, before: metas[it.id]?.before, discovered: metas[it.id]?.discovered ?? null, credit: metas[it.id]?.credit ?? null, charged: false }} streetAt={!it.gaz && it.lat !== null && it.lng !== null ? { id: it.id, lat: it.lat, lng: it.lng, owned: true } : undefined} caption={(() => { const t = captionOf(it); return <button type="button" className="em-anthology-name" onClick={() => { if (it.gaz) onOpenGazetteer?.(it.gaz.metro, { lat: it.lat as number, lng: it.lng as number }); else onOpenPlace?.(it.id); }}>{it.gaz && <i>VIVIOGRAPH</i>}<b translate="no">{t.title}</b>{t.under ? <i translate="no">{t.under}</i> : null}</button>; })()} /> : <div className="em-anthology-frame"><div className="em-anthology-wait">{u === 'none' ? 'THIS PICTURE IS NOT AVAILABLE RIGHT NOW' : 'LOADING…'}</div></div>}
                      </figure>
                    );
                  })}
                </div>
                <button type="button" className="em-anthology-arrow next" aria-label="Next picture" disabled={index >= list.length - 1} onClick={() => go(1)}>›</button>
                </div>
                <p className="em-fine em-anthology-count">{Math.min(index + 1, list.length)} OF {list.length}</p>
              </>
            )}
          </div>
        )}
      </section>

      {signedIn && (
        <div className="em-board">
          <h3>REALM EXPLORED</h3>
          {myLand.length > 0 && <ul className="em-progress-rows em-myland">{myLand.map((r) => <li key={r.label}><span translate="no">{r.label}:</span> <b>{share(r.pct)}</b></li>)}</ul>}
          {progress === null ? <p className="em-fine">Counting…</p> : (
            <ul className="em-progress-rows em-progress-all">{progress.map((r, i) => <li key={r.label} className={i === 0 ? 'em-progress-total' : ''}><span>{r.label}:</span> <b>{share(r.pct)}</b></li>)}</ul>
          )}
        </div>
      )}
      <div className="em-board">
        <h3>LEADERBOARD</h3>
        {boardFailed && <p className="em-fine">The leaderboard is not open yet. Check back soon.</p>}
        {!boardFailed && !signedIn && <p className="em-fine">Conscript yourself and make your character to appear here.</p>}
        {me && <p className="em-fine">You are <b translate="no">{me.name}</b>: #{me.rank}, level {levelInfo(me.points).level}, {me.places} places.</p>}
        {!boardFailed && rows !== null && rows.length === 0 && <p className="em-fine">Nobody is on it yet.</p>}
        {rows && rows.length > 0 && (
          <Window count={rows.length} rows={10} label="Leaderboard">
            {rows.map((r) => <li key={`${r.rank}-${r.name}`} className={'em-board-row' + (r.mine ? ' mine' : '')}><span className="em-board-rank">{r.rank}</span><b translate="no">{r.name}</b><span>LV {levelInfo(r.points).level}</span><span>{r.places} {r.places === 1 ? 'PLACE' : 'PLACES'}</span></li>)}
          </Window>
        )}
        {me && !meIn && me.rank > 0 && <p className="em-fine">Your place, #{me.rank}, is below the top {rows?.length ?? 0}.</p>}
      </div>

      <div className="em-board">
        <h4>TOP CONTRIBUTORS</h4>
        {top === null ? <p className="em-fine">Loading…</p> : top.length === 0 ? <p className="em-fine">Nobody yet.</p> : (
          <Window count={top.length} rows={5} label="Top contributors">
            {top.map((r, i) => <li key={`${i}-${r.name}`} className="em-board-row"><span className="em-board-rank">{i + 1}</span><b translate="no">{r.name}</b><span /><span>{r.n} {r.n === 1 ? 'PICTURE' : 'PICTURES'}</span></li>)}
          </Window>
        )}
      </div>
      {signedIn && topHere.length > 0 && (
        <div className="em-board">
          <h4>TOP CONTRIBUTORS: {topCity.toUpperCase()}</h4>
          <Window count={topHere.length} rows={5} label="Top contributors of this city">
            {topHere.map((r, i) => <li key={`${i}-${r.name}`} className="em-board-row"><span className="em-board-rank">{i + 1}</span><b translate="no">{r.name}</b><span /><span>{r.n} {r.n === 1 ? 'PICTURE' : 'PICTURES'}</span></li>)}
          </Window>
        </div>
      )}
      {signedIn && (
        <div className="em-board">
          <h3>EARTHRIEL RENDERED:</h3>
          {rendered === null ? <p className="em-fine">Counting…</p> : (
            <ul className="em-progress-rows em-progress-all">{rendered.map((r, i) => <li key={r.label} className={i === rendered.length - 1 ? 'em-progress-total' : ''}><span>{r.label}:</span> <b>{share(r.pct)}</b></li>)}</ul>
          )}
        </div>
      )}
      <p className="em-fine em-legal-line">Map imagery belongs to Google and is for your own use. Places and streets include data from OpenStreetMap (© OpenStreetMap contributors, ODbL) and Wikidata and Wikimedia Commons (free licences; each picture's author is on its page); ElderMaps is an unofficial fan project and is not affiliated with any game publisher or developer.</p>
    </div>
  );
}
