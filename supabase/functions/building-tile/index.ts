// The building outlines of one map tile, for the textured Town Legend: read once from OpenStreetMap, made small, and kept in a public bucket so every player after the first gets it from the cache
// (with a year of caching headers, so the CDN and the phone keep it too).
//
// POST { x, y }   (the tile at zoom 16)  ->  { o: [lat0, lng0], b: [[levels, dx1, dy1, dx2, dy2, ...], ...] }
//   o: the tile's south-west corner in 1e-5 degrees; each building is its levels (0 when unknown) and then its points as steps of 1e-5 degrees from the one before (the first from o).
// Only tiles inside one of the known metros are made. Bucket: bldg (public). Deploy: supabase functions deploy building-tile

import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';

const Z = 16;
const SITE = 'https://eldermaps.com';
const MIRRORS = ['https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];

let metros: { lat: number; lng: number; radiusKm: number }[] | null = null;
async function inMetro(lat: number, lng: number): Promise<boolean> {
  if (!metros) { try { metros = await (await fetch(`${SITE}/data/metros-index.json`)).json(); } catch { metros = []; } }
  if (!metros || metros.length === 0) return true;
  return metros.some((m) => Math.hypot((m.lat - lat) * 111.32, (m.lng - lng) * 111.32 * Math.cos((lat * Math.PI) / 180)) <= m.radiusKm + 2);
}

const tileLng = (x: number): number => (x / 2 ** Z) * 360 - 180;
const tileLat = (y: number): number => { const n = Math.PI - (2 * Math.PI * y) / 2 ** Z; return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const { x, y } = (await req.json().catch(() => ({}))) as { x?: number; y?: number };
  if (!Number.isInteger(x) || !Number.isInteger(y) || (x as number) < 0 || (y as number) < 0 || (x as number) >= 2 ** Z || (y as number) >= 2 ** Z) return reply(req, { error: 'bad_tile' }, 400);
  const tx = x as number, ty = y as number;
  const west = tileLng(tx), east = tileLng(tx + 1), north = tileLat(ty), south = tileLat(ty + 1);
  if (!(await inMetro((north + south) / 2, (west + east) / 2))) return reply(req, { error: 'outside' }, 403);
  const db = serviceClient();
  const path = `${Z}/${tx}/${ty}.json`;

  // already made (another player was first)
  const have = await db.storage.from('bldg').download(path);
  if (!have.error && have.data) return new Response(await have.data.text(), { headers: { ...corsHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=31536000' } });

  const query = `[out:json][timeout:25];way["building"](${south},${west},${north},${east});out tags geom;`;
  type El = { tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] };
  // every mirror is asked at once and the first good answer wins (each gives up after twenty seconds), so one slow mirror never holds the tile up
  let elements: El[] | null = null;
  try {
    elements = await Promise.any(MIRRORS.map(async (m) => {
      const res = await fetch(m, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ElderMaps/1.0 (fan project)' }, body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error('mirror ' + res.status);
      return ((await res.json()) as { elements?: El[] }).elements ?? [];
    }));
  } catch { elements = null; }
  if (!elements) return reply(req, { error: 'busy' }, 503);

  const o: [number, number] = [Math.round(south * 1e5), Math.round(west * 1e5)];
  const b: number[][] = [];
  for (const el of elements) {
    const g = el.geometry;
    if (!g || g.length < 4) continue;
    const levels = Math.min(40, Number(el.tags?.['building:levels']) || (el.tags?.height ? Math.round(Number(el.tags.height) / 3) : 0) || 0);
    const row: number[] = [levels];
    let la = o[0], lo = o[1];
    // the closing point repeats the first: it is left out
    const pts = g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon ? g.slice(0, -1) : g;
    let last: [number, number] | null = null;
    for (const p of pts) {
      const pla = Math.round(p.lat * 1e5), plo = Math.round(p.lon * 1e5);
      if (last && last[0] === pla && last[1] === plo) continue;
      row.push(pla - la, plo - lo); la = pla; lo = plo; last = [pla, plo];
    }
    if (row.length >= 7) b.push(row);
  }
  const body = JSON.stringify({ o, b });
  await db.storage.from('bldg').upload(path, new Blob([body], { type: 'application/json' }), { contentType: 'application/json', cacheControl: '31536000', upsert: true });
  return new Response(body, { headers: { ...corsHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=31536000' } });
});
