// The Viviograph: the rendered picture of ONE NEIGHBOURHOOD of a city and every place travellers have rendered in it. Bought once per neighbourhood for 12 credits (1,200 septims).
// The id is '<metro id>:<neighbourhood id>' (see public/atlas/hoods/<metro>.json); a plain metro id still works (the old whole-city Town Atlas, kept for those who bought it).
//
// POST { action: 'status', metroId }  ->  { unlocked, count, cost }      (count: how many glimpsed places there are in that metro)
// POST { action: 'unlock', metroId }  ->  { ok, charged } | { error: 'no_credits' }
// POST { action: 'border', metroId }  ->  { text }   (the defined border of a neighbourhood in words: 'From 4th St. to the river, Broad St. to Maple Ave.'; made from OpenStreetMap once and kept in the bucket)
// POST { action: 'places', metroId }  ->  { places: [{ id, name, kind, lat, lng }] }   (only for a metro they have bought)
// Deploy: supabase functions deploy town-legend

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';

const COST = 12;
const SITE = 'https://eldermaps.com';

let known: Set<string> | null = null;
async function metroExists(id: string): Promise<boolean> {
  if (!known) {
    try { known = new Set(((await (await fetch(`${SITE}/data/metros-index.json`)).json()) as { id: string }[]).map((m) => m.id)); } catch { known = new Set(); }
  }
  return known.size === 0 ? /^[a-z0-9-]{3,80}$/.test(id) : known.has(id);
}
type Hood = { id: string; south: number; west: number; north: number; east: number };
/** The small form of a city's neighbourhoods (the same reader as src/lib/hoodsPack.ts): { v: 2, st, o: [south, west] (1e-5 deg), h: [[name, south, west, height, width, styleIndex, dir?, id?], ...] }. */
const slugOf = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
// deno-lint-ignore no-explicit-any
function unpackHoods(p: any): Hood[] {
  if (p?.v !== 2) return p?.hoods ?? [];
  const U = 1e5;
  // deno-lint-ignore no-explicit-any
  return p.h.map((r: any[]) => { const s = (p.o[0] + r[1]) / U, w = (p.o[1] + r[2]) / U; return { id: r[7] || slugOf(r[0]), south: +s.toFixed(5), west: +w.toFixed(5), north: +(s + r[3] / U).toFixed(5), east: +(w + r[4] / U).toFixed(5) }; });
}

let hoods: Record<string, Hood[]> | null = null;
async function hoodOf(key: string): Promise<{ metro: string; hood: Hood | null } | null> {
  const [metro, hid] = key.split(':');
  if (!(await metroExists(metro))) return null;
  if (!hid) return { metro, hood: null };
  if (!hoods) hoods = {};
  if (!hoods[metro]) {
    // the new 1.25 km neighbourhoods are kept in the bucket in a small form (see src/lib/hoodsPack.ts); a city not in it yet has its old list on the site
    try {
      const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/gazetteer/hoods/${metro}.json`);
      if (!r.ok) throw new Error('none');
      hoods[metro] = unpackHoods(await r.json());
    } catch { try { hoods[metro] = ((await (await fetch(`${SITE}/atlas/hoods/${metro}.json`)).json()) as { hoods: Hood[] }).hoods; } catch { hoods[metro] = []; } }
  }
  const hood = hoods[metro].find((h) => h.id === hid);
  return hood ? { metro, hood } : null;
}

type Bounds = { south: number; west: number; north: number; east: number };
const MIRRORS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
// deno-lint-ignore no-explicit-any
async function overpass(q: string): Promise<any | null> {
  for (const u of [...MIRRORS, ...MIRRORS]) {
    try {
      const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps/1.0 (fan project)' }, signal: AbortSignal.timeout(25000) });
      if (r.ok) { const t = await r.text(); if (t.startsWith('{')) return JSON.parse(t); }
    } catch { /* the next mirror */ }
  }
  return null;
}
const ABBR: [RegExp, string][] = [[/\bStreet\b/g, 'St.'], [/\bAvenue\b/g, 'Ave.'], [/\bBoulevard\b/g, 'Blvd.'], [/\bDrive\b/g, 'Dr.'], [/\bRoad\b/g, 'Rd.'], [/\bPlace\b/g, 'Pl.'], [/\bCourt\b/g, 'Ct.'], [/\bLane\b/g, 'Ln.'], [/\bHighway\b/g, 'Hwy.'], [/\bParkway\b/g, 'Pkwy.']];
const abbr = (n: string): string => ABBR.reduce((t, [re, to]) => t.replace(re, to), n);
/** The border of a neighbourhood in words. West to east and then south to north, but where water touches it the line leads with the furthest street from the water, to the water, and then the other two sides.
 *  The water is called what it is (the bay, the harbor, the river, the lake, the ocean ...); a second edge on the water is named by a street that runs along the waterfront or by a landmark on it (a park, a pier, an attraction), never the same word twice. */
// deno-lint-ignore no-explicit-any
function borderText(b: Bounds, els: any[]): string | null {
  const cosL = Math.cos(((b.south + b.north) / 2) * Math.PI / 180), mLat = 111320, mLng = 111320 * cosL;
  const W = (b.east - b.west) * mLng, Hh = (b.north - b.south) * mLat, BAND = 70, WBAND = 420;
  const toM = (p: { lat: number; lon: number }): [number, number] => [(p.lon - b.west) * mLng, (p.lat - b.south) * mLat];
  // the four edges: 0 west (x = 0), 1 east (x = W), 2 south (y = 0), 3 north (y = Hh)
  const edgeOf = (e: number): { vertical: boolean; pos: number; span: number } => ({ vertical: e < 2, pos: e === 1 ? W : e === 3 ? Hh : 0, span: e < 2 ? Hh : W });
  const rel = els.find((e) => e.type === 'relation' && e.tags?.name), lakeName: string | null = rel ? rel.tags.name : els.some((e) => e.type === 'way' && !e.tags && e.geometry) ? '' : null;
  const streets: Record<string, number>[] = [{}, {}, {}, {}], nearest: Record<string, number>[] = [{}, {}, {}, {}];
  const water = [0, 0, 0, 0], coastLen = [0, 0, 0, 0], riverLen = [0, 0, 0, 0], waterKind: string[] = ['', '', '', ''], waterRank = [0, 0, 0, 0];
  const waterPts: [number, number][] = [], roadPts: { name: string; pts: [number, number][] }[] = [];
  const SKIP = new Set(['service', 'footway', 'path', 'cycleway', 'steps', 'track', 'pedestrian', 'bridleway', 'construction', 'proposed', 'corridor']);
  // what the water is called: from the nearest named bay, harbour, sound or sea, else by what it is
  const features: { name: string; kind: string; x: number; y: number; tags: Record<string, string> }[] = [];
  for (const el of els) {
    const t = el.tags;
    const lat = el.center?.lat ?? el.lat, lon = el.center?.lon ?? el.lon;
    if (!t?.name || lat === undefined || el.type === 'relation' && !el.center) continue;
    const [x, y] = toM({ lat, lon });
    if (t.natural === 'bay' || t.place === 'sea' || t.place === 'ocean' || t.harbour || t.natural === 'strait') features.push({ name: t.name, kind: 'waterword', x, y, tags: t });
    else if (t.leisure === 'park' || t.leisure === 'garden' || t.man_made === 'pier' || t.tourism === 'attraction' || t.tourism === 'museum' || t.tourism === 'zoo' || t.tourism === 'aquarium' || t.historic === 'ship' || t.amenity === 'marketplace') features.push({ name: t.name, kind: 'landmark', x, y, tags: t });
  }
  const wordOf = (name: string): string | null => {
    const n = name.toLowerCase();
    for (const [k, v] of [['harbor', 'harbor'], ['harbour', 'harbor'], ['bay', 'bay'], ['sound', 'sound'], ['inlet', 'inlet'], ['gulf', 'gulf'], ['strait', 'strait'], ['channel', 'channel'], ['ocean', 'ocean'], ['sea', 'sea'], ['lake', 'lake'], ['river', 'river'], ['canal', 'canal'], ['bayou', 'bayou'], ['creek', 'creek'], ['lagoon', 'lagoon']]) if (new RegExp('\\b' + k + '\\b').test(n)) return v;
    return null;
  };
  const nearbyWord = (): string | null => {
    let best: string | null = null, d = 1e9;
    for (const f of features) if (f.kind === 'waterword') { const dd = Math.hypot(f.x - W / 2, f.y - Hh / 2); if (dd < d && dd < 3500) { d = dd; best = wordOf(f.name) ?? (f.tags.place === 'ocean' ? 'ocean' : f.tags.place === 'sea' ? 'sea' : 'bay'); } }
    return best;
  };
  const seaWord = nearbyWord();
  for (const el of els) {
    if (el.type !== 'way' || !el.geometry) continue;
    const t = el.tags ?? (lakeName !== null ? { natural: 'water', name: lakeName || undefined } : {}), pts = (el.geometry as { lat: number; lon: number }[]).map(toM);
    const road = !!t.highway && !!t.name && !SKIP.has(t.highway), wat = t.natural === 'coastline' || t.natural === 'water' || t.waterway === 'riverbank' || t.waterway === 'river' || t.waterway === 'canal';
    if (!road && !wat) continue;
    if (wat && t.natural === 'water' && !t.waterway) { let total = 0; for (let i = 0; i + 1 < pts.length; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (total < 1500 && el.tags) continue; }   // (a pond, a fountain or a basin is not the water of a neighbourhood: only a lake, a sea or a river is)
    // what kind of water this is, as a word
    const kind = t.waterway === 'canal' ? 'canal' : t.waterway ? 'river' : t.natural === 'coastline' ? (seaWord ?? (features.some((f) => f.tags.man_made === 'pier') ? 'harbor' : 'waterfront')) : t.water === 'river' || t.water === 'canal' || t.water === 'lake' || t.water === 'reservoir' || t.water === 'pond' ? (t.water === 'reservoir' || t.water === 'pond' ? 'lake' : t.water) : (wordOf(t.name ?? lakeName ?? '') ?? 'water');
    const rank = !el.tags && lakeName ? 4 : t.natural === 'coastline' ? 3 : t.name ? 2 : 1;
    if (road) roadPts.push({ name: t.name, pts });
    else for (const p of pts) waterPts.push(p);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a2 = pts[i], c = pts[i + 1], len = Math.hypot(c[0] - a2[0], c[1] - a2[1]), dx = Math.abs(c[0] - a2[0]), dy = Math.abs(c[1] - a2[1]);
      if (len < 1) continue;
      for (let e = 0; e < 4; e++) {
        const { vertical, pos, span } = edgeOf(e);
        const ca = vertical ? a2[0] : a2[1], cc = vertical ? c[0] : c[1], along = vertical ? a2[1] : a2[0], along2 = vertical ? c[1] : c[0];
        if (Math.max(along, along2) < 0 || Math.min(along, along2) > span) continue;
        if (road) {
          { const d = Math.min(Math.abs(ca - pos), Math.abs(cc - pos)); if (d < 250) nearest[e][t.name] = Math.min(nearest[e][t.name] ?? 1e9, d); }
          if (Math.abs(ca - pos) > BAND || Math.abs(cc - pos) > BAND) continue;
          if ((vertical ? dy : dx) < 1.5 * (vertical ? dx : dy)) continue;   // (a street counts only if it runs ALONG the edge)
          streets[e][t.name] = (streets[e][t.name] ?? 0) + len;
        } else if (Math.abs(ca - pos) <= WBAND && Math.abs(cc - pos) <= WBAND) { water[e] += len; if (t.natural === 'coastline') coastLen[e] += len; if (t.waterway === 'river' || t.waterway === 'riverbank' || t.water === 'river') riverLen[e] += len; if (rank > waterRank[e]) { waterRank[e] = rank; waterKind[e] = kind; } }
      }
    }
  }
  const best = (e: number): string | null => {
    let n: string | null = null, m = 100;
    for (const [k, v] of Object.entries(streets[e])) if (v > m) { m = v; n = k; }
    if (!n) { let d = 1e9; for (const [k, v] of Object.entries(nearest[e])) if (v < d) { d = v; n = k; } }   // (no street runs along this edge: the nearest street to it)
    return n ? abbr(n) : null;
  };
  for (let e = 0; e < 4; e++) if (coastLen[e] >= 200) waterKind[e] = seaWord ?? (features.some((f) => f.tags.man_made === 'pier') ? 'harbor' : 'waterfront');
  for (let e = 0; e < 4; e++) if (waterKind[e] === 'water' && riverLen[e] >= 150) waterKind[e] = 'river';   // (a river drawn as a plain area of water is still a river)
  const isWater = water.map((v) => v >= 300);
  for (const [lo, hi] of [[0, 1], [2, 3]]) if (isWater[lo] && isWater[hi]) { if (water[lo] >= water[hi]) isWater[hi] = false; else isWater[lo] = false; }
  // a street that runs along the waterfront of this edge (its vertices keep close to the water), or a landmark on it
  const used = new Set<string>();
  const waterfrontRoad = (e: number): string | null => {
    const { vertical, pos, span } = edgeOf(e); let bestName: string | null = null, bestScore = 1e9;
    for (const r of roadPts) {
      let sum = 0, n = 0, inBand = 0;
      for (const [x, y] of r.pts) {
        const across = vertical ? x : y, along = vertical ? y : x;
        if (Math.abs(across - pos) > WBAND + 150 || along < -50 || along > span + 50) continue;
        inBand++;
        let d = 1e9; for (let i = 0; i < waterPts.length; i += 2) { const q = waterPts[i]; const dd = Math.hypot(q[0] - x, q[1] - y); if (dd < d) d = dd; }
        sum += d; n++;
      }
      if (n >= 3 && inBand >= 3 && sum / n < 140 && sum / n < bestScore && !used.has(abbr(r.name))) { bestScore = sum / n; bestName = abbr(r.name); }
    }
    return bestName;
  };
  const landmarkOn = (e: number): string | null => {
    const { vertical, pos, span } = edgeOf(e); let bestName: string | null = null, bestD = 1e9;
    for (const f of features) {
      if (f.kind !== 'landmark' || used.has(f.name)) continue;
      const across = vertical ? f.x : f.y, along = vertical ? f.y : f.x;
      if (Math.abs(across - pos) > 330 || along < 0 || along > span) continue;
      let d = 1e9; for (let i = 0; i < waterPts.length; i += 3) { const q = waterPts[i]; const dd = Math.hypot(q[0] - f.x, q[1] - f.y); if (dd < d) d = dd; }
      if (d < bestD && d < 260) { bestD = d; bestName = f.name; }
    }
    return bestName;
  };
  // the water edges, in reading order: the first takes the water's own word, a second a street along the waterfront or a landmark (never the same twice)
  const label: (string | null)[] = [null, null, null, null];
  const waterEdges = [0, 1, 2, 3].filter((e) => isWater[e]);
  waterEdges.forEach((e, i) => {
    const noun = 'the ' + (waterKind[e] || 'waterfront');
    let pick: string | null = null;
    if (i === 0) pick = noun; else pick = waterfrontRoad(e) ?? landmarkOn(e) ?? (noun === label[waterEdges[0]] ? 'the waterfront' : noun);
    if (pick === label[waterEdges[0]] && i > 0) pick = waterfrontRoad(e) ?? landmarkOn(e) ?? 'the waterfront';
    if (pick) used.add(pick);
    label[e] = pick;
  });
  const names = [0, 1, 2, 3].map((e) => (isWater[e] ? label[e] : best(e)));
  if (names.filter(Boolean).length < 3) return null;
  const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
  const axes: [number, number][] = [[0, 1], [2, 3]];   // [west, east], [south, north]
  const waterAxis = axes.findIndex(([lo, hi]) => (isWater[lo] ? 1 : 0) + (isWater[hi] ? 1 : 0) === 1);
  const phrase = (ax: number): string | null => {
    const [lo, hi] = axes[ax], x1 = names[lo], x2 = names[hi];
    if (!x1 || !x2) return null;
    if (isWater[lo] && !isWater[hi]) return x2 + ' to ' + x1;   // (from the furthest street to the water)
    return x1 + ' to ' + x2;
  };
  let lead = 0;
  if (waterAxis >= 0) { const other = 1 - waterAxis, wsum = (ax: number): number => (isWater[axes[ax][0]] ? water[axes[ax][0]] : 0) + (isWater[axes[ax][1]] ? water[axes[ax][1]] : 0); lead = wsum(other) > wsum(waterAxis) ? other : waterAxis; }
  const p1 = phrase(lead), p2 = phrase(1 - lead);
  if (!p1 || !p2) return null;
  return cap('from ' + p1 + ', ' + p2 + '.').replace(/\.\.$/, '.');   // (no double full stop after an abbreviation)
}

/** A neighbourhood whose picture failed every try is closed to buyers until the owner has decided (viviograph-review). */
const paused = async (db: ReturnType<typeof serviceClient>, dir: string): Promise<boolean> => ((await db.storage.from('gazetteer').list('paused', { search: `${dir}.json` })).data ?? []).some((f) => f.name === `${dir}.json`);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const { action, metroId } = (await req.json().catch(() => ({}))) as { action?: string; metroId?: string };
  const where = metroId ? await hoodOf(metroId) : null;
  if (!metroId || !where) return reply(req, { error: 'bad_metro' }, 400);
  const db = serviceClient();
  const { data: has } = await db.from('metro_unlocks').select('metro_id').eq('user_id', user).eq('metro_id', metroId).maybeSingle();

  if (action === 'border') {
    const hood = where.hood;
    if (!hood) return reply(req, { text: null });
    const path = `borders/${where.metro}/${hood.id}.json`;
    const cached = await db.storage.from('gazetteer').download(path);
    if (!cached.error && cached.data) { try { return reply(req, JSON.parse(await cached.data.text())); } catch { /* made again */ } }
    const m = 0.0008, bb = `${hood.south - m},${hood.west - m},${hood.north + m},${hood.east + m}`, wide = `${hood.south - 0.03},${hood.west - 0.03},${hood.north + 0.03},${hood.east + 0.03}`;
    const j = await overpass(`[out:json][timeout:25];(way["highway"]["name"](${bb});way["natural"="coastline"](${bb});way["natural"="water"](${bb});way["waterway"~"^(river|riverbank|canal)$"](${bb}););out geom 4000;rel["natural"="water"]["name"](${bb})->.wr;.wr out tags;way(r.wr)(${bb});out geom 4000;(nwr["natural"~"^(bay|strait)$"]["name"](${wide});nwr["place"~"^(sea|ocean)$"]["name"](${wide});nwr["harbour"]["name"](${wide});way["leisure"~"^(park|garden)$"]["name"](${bb});way["man_made"="pier"]["name"](${bb});nwr["tourism"~"^(attraction|museum|zoo|aquarium)$"]["name"](${bb});nwr["amenity"="marketplace"]["name"](${bb}););out center tags 300;`);
    if (!j) return reply(req, { text: null });
    const text = borderText(hood, j.elements ?? []);
    const body = { text };
    if (text) await db.storage.from('gazetteer').upload(path, new Blob([JSON.stringify(body)], { type: 'application/json' }), { upsert: true, contentType: 'application/json' });
    return reply(req, body);
  }
  if (action === 'status') {
    const { count } = await db.from('renders').select('place_id', { count: 'exact', head: true })
      .eq('metro_id', where.metro).eq('status', 'ready').gte('lat', where.hood?.south ?? -90).lte('lat', where.hood?.north ?? 90).gte('lng', where.hood?.west ?? -180).lte('lng', where.hood?.east ?? 180);
    return reply(req, { unlocked: !!has, count: count ?? 0, cost: COST, paused: !has && !!where.hood && (await paused(db, `${where.metro}-${where.hood.id}`)) });
  }
  if (action === 'unlock') {
    if (!has && where.hood && (await paused(db, `${where.metro}-${where.hood.id}`))) return reply(req, { error: 'paused' }, 409);
    const { data: spent, error } = await db.rpc('unlock_metro', { p_user: user, p_metro: metroId, p_cost: COST });
    if (error) return reply(req, { error: 'server' }, 500);
    if (spent === 'no_credits') return reply(req, { error: 'no_credits', cost: COST }, 402);
    // a neighbourhood with no picture yet goes on the renderer's queue (one job per purchase key; the worker draws it, checks it, and refunds the buyer if it cannot)
    if (spent === 'spent' && where.hood) {
      const dir = `${where.metro}-${where.hood.id}`;
      const { data: files } = await db.storage.from('gazetteer').list(dir, { limit: 5 });
      if (!(files ?? []).some((f) => f.name === 'meta.json')) {
        await db.from('render_jobs').upsert({ metro: where.metro, hood_id: where.hood.id, unlock_key: metroId, requested_by: user }, { onConflict: 'unlock_key', ignoreDuplicates: true });
        // an earlier try that was refunded or held is still on file under this key: buying again puts it back in the queue (one already waiting or being drawn is left alone)
        await db.from('render_jobs').update({ status: 'queued', attempt: 0, last_note: null, requested_by: user, hood_id: where.hood.id, updated_at: new Date().toISOString() }).eq('unlock_key', metroId).in('status', ['refunded', 'needs_look', 'done']);
        // wake the renderer at once (a GitHub Actions workflow) instead of waiting for its timer; only when the token secret is set, and a failure here never spoils the purchase
        const gh = Deno.env.get('GITHUB_DISPATCH_TOKEN');
        if (gh) { try { await fetch('https://api.github.com/repos/ishbroth/ElderMaps/actions/workflows/render-worker.yml/dispatches', { method: 'POST', headers: { Authorization: `Bearer ${gh}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ElderMaps-town-legend' }, body: JSON.stringify({ ref: 'main' }), signal: AbortSignal.timeout(6000) }); } catch { /* the timer will pick it up */ } }
      }
    }
    // A PICTURE ALREADY DRAWN that carries nobody's name is credited to the first who buys that neighbourhood (a failure here never spoils the purchase)
    if (spent === 'spent' && where.hood) {
      try {
        const path = `${where.metro}-${where.hood.id}/meta.json`;
        const { data: file } = await db.storage.from('gazetteer').download(path);
        const meta = file ? JSON.parse(await file.text()) : null;
        if (meta && (!meta.plottedBy || /Cartographers/.test(meta.plottedBy))) {
          const { data: who } = await db.from('profiles').select('character_name').eq('user_id', user).maybeSingle();
          meta.plottedBy = who?.character_name || 'a Traveller';
          await db.storage.from('gazetteer').upload(path, new Blob([JSON.stringify(meta)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
        }
      } catch (e) { console.error('credit', e); }
    }
    return reply(req, { ok: true, charged: spent === 'spent' });
  }
  if (action === 'places') {
    if (!has) return reply(req, { error: 'locked' }, 403);
    const { data } = await db.from('renders').select('place_id,place_name,kind,lat,lng').eq('metro_id', where.metro).eq('status', 'ready').gte('lat', where.hood?.south ?? -90).lte('lat', where.hood?.north ?? 90).gte('lng', where.hood?.west ?? -180).lte('lng', where.hood?.east ?? 180).limit(3000);
    return reply(req, { places: (data ?? []).map((r) => ({ id: r.place_id, name: r.place_name, kind: r.kind ?? 'landmark', lat: r.lat, lng: r.lng })) });
  }
  return reply(req, { error: 'bad_action' }, 400);
});
