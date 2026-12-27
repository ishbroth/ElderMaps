// What is water in each city's squares, and what each square should be called:
//   node _tools/water-hoods.mjs [metro id ...]     (none = every city in a state with a sea or Great Lakes shore; reads the live lists, writes _data/water/<metro>.json, changes nothing online)
//   _data/water/<metro>.json  { drop: [ids only open ocean or Great Lake], wet: [ids under 15% land], names: { id: name of the neighbourhood that is really inside it } }
// balance-hoods.mjs applies it. Bays, harbours, rivers and inland lakes are part of a city and are never dropped.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'water'); fs.mkdirSync(OUT, { recursive: true });
const BASE = 'https://spzkqfjdbzdbjemolhlx.supabase.co/storage/v1/object/public/gazetteer/hoods/';
const MIRRORS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const INLAND = /^us-(az|ar|co|id|ia|ks|ky|mo|mt|ne|nv|nm|nd|ok|sd|tn|ut|vt|wv|wy)-/;
const U = 1e5, LAND_WET = 0.15, LAND_NONE = 0.02, N = 12;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';

async function overpass(q) {
  for (let t = 0; t < 4; t++) {
    for (const url of MIRRORS) {
      try {
        const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'eldermaps-gazetteer/1.0 (map game; water check)' }, signal: AbortSignal.timeout(150000) });
        const j = r.ok ? await r.json() : null;
        if (j && !j.remark) return j.elements;
      } catch { /* the next mirror */ }
      await sleep(2000);
    }
    await sleep(8000 * (t + 1));
  }
  return null;
}

/** Shore segments in km, found fast by a 1 km grid. */
function shoreIndex(ways) {
  const grid = new Map();
  for (const w of ways) for (let i = 0; i + 1 < w.length; i++) {
    const s = [w[i][0], w[i][1], w[i + 1][0], w[i + 1][1]];
    for (let x = Math.floor(Math.min(s[0], s[2])); x <= Math.floor(Math.max(s[0], s[2])); x++)
      for (let y = Math.floor(Math.min(s[1], s[3])); y <= Math.floor(Math.max(s[1], s[3])); y++) {
        const k = x + ':' + y; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s);
      }
  }
  const at = (x, y) => grid.get(x + ':' + y) ?? [];
  /** The nearest segment within `reach` km: [distance, side] (side < 0: to the right of the way, which on a coastline is the sea). */
  const nearest = (px, py, reach = 20) => {
    let best = reach, side = 0, along = -1;
    for (let ring = 0; ring <= reach && ring - 1 <= best; ring++) {
      for (let x = Math.floor(px) - ring; x <= Math.floor(px) + ring; x++) for (let y = Math.floor(py) - ring; y <= Math.floor(py) + ring; y++) {
        if (Math.max(Math.abs(x - Math.floor(px)), Math.abs(y - Math.floor(py))) !== ring) continue;
        for (const [ax, ay, bx, by] of at(x, y)) {
          const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy || 1e-12;
          const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
          const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
          const cross = (dx * (py - ay) - dy * (px - ax)) / Math.sqrt(len);
          // (at a shared point two segments are equally near: the one the point is most squarely beside decides)
          if (d < best - 1e-9 || (d < best + 1e-9 && Math.abs(cross) > along)) { best = d; side = Math.sign(cross); along = Math.abs(cross); }
        }
      }
    }
    return [best, side];
  };
  /** Whether a straight ray of `far` km from the point meets any shore. */
  const hits = (px, py, ang, far) => {
    const ex = Math.cos(ang), ey = Math.sin(ang), seen = new Set();
    for (let r = 0; r <= far; r += 0.7) {
      const k = Math.floor(px + ex * r) + ':' + Math.floor(py + ey * r); if (seen.has(k)) continue; seen.add(k);
      for (const [ax, ay, bx, by] of grid.get(k) ?? []) {
        const dx = bx - ax, dy = by - ay, den = ex * dy - ey * dx; if (Math.abs(den) < 1e-12) continue;
        const t = ((ax - px) * dy - (ay - py) * dx) / den, u = ((ax - px) * ey - (ay - py) * ex) / den;
        if (t > 0 && t <= far && u >= 0 && u <= 1) return true;
      }
    }
    return false;
  };
  return { nearest, hits, empty: !grid.size };
}

/** The squares of a packed list as plain boxes. */
export const squaresOf = (j) => j.h.map((r) => { const s = (j.o[0] + r[1]) / U, w = (j.o[1] + r[2]) / U; return { r, id: r[7] || slug(r[0]), name: r[0], south: s, west: w, north: s + r[3] / U, east: w + r[4] / U, painted: !!r[6] }; });

async function nodesOf(metro, box) {
  const f = path.join(ROOT, '_data', 'geo', metro + '.json');
  const out = [];
  if (fs.existsSync(f)) for (const n of JSON.parse(fs.readFileSync(f, 'utf8')).names ?? []) out.push({ name: n[0], lat: n[1], lng: n[2], kind: n[3] });
  const have = new Set(out.map((n) => n.name));
  for (const h of HOODS[metro] ?? []) if (!have.has(h[0])) out.push({ name: h[0], lat: h[1] / 1e4, lng: h[2] / 1e4, kind: 'neighbourhood' });
  return out.filter((n) => n.lat > box[0] && n.lat < box[2] && n.lng > box[1] && n.lng < box[3]);
}
const HOODS = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'hoods.json'), 'utf8')).m;
const RANK = { borough: 5, suburb: 4, quarter: 3, neighbourhood: 2, city_block: 1 };

export async function waterOf(metro) {
  const r = await fetch(BASE + metro + '.json?t=' + Date.now()); if (!r.ok) return null;
  const j = await r.json(); if (j.v !== 2 || !j.h.length) return null;
  const list = squaresOf(j);
  const box = [Math.min(...list.map((h) => h.south)) - 0.12, Math.min(...list.map((h) => h.west)) - 0.15, Math.max(...list.map((h) => h.north)) + 0.12, Math.max(...list.map((h) => h.east)) + 0.15];
  const bb = box.map((v) => v.toFixed(4)).join(',');
  const coast = await overpass(`[out:json][timeout:120];way["natural"="coastline"](${bb});out geom;`); if (!coast) throw new Error('coastline not read');
  const lat0 = (box[0] + box[2]) / 2, KX = 111.32 * Math.cos((lat0 * Math.PI) / 180), KY = 111.32;
  const km = (g) => g.map((p) => [(p.lon - box[1]) * KX, (p.lat - box[0]) * KY]);
  const sea = shoreIndex(coast.filter((e) => e.geometry).map((e) => km(e.geometry)));
  // the Great Lakes are not coastline in OpenStreetMap: their shore is the lake's own outline, and which side is water is told by counting crossings from a named neighbourhood (which is on land)
  let lake = null;
  if (lat0 > 40.5 && lat0 < 49.5 && box[1] < -75 && box[3] > -93) {
    const l = await overpass(`[out:json][timeout:120];rel(${bb})["natural"="water"]["name"~"^Lake (Michigan|Huron|Erie|Ontario|Superior)$"];way(r)(${bb});out geom;`); if (!l) throw new Error('lake shore not read');
    const ways = l.filter((e) => e.geometry).map((e) => km(e.geometry));
    if (ways.length) lake = { segs: ways.flatMap((w) => w.slice(1).map((p, i) => [w[i], p])), index: shoreIndex(ways) };
  }
  const nodes = await nodesOf(metro, box);
  const crosses = (a, b, c, d) => { const s = (p, q, r2) => Math.sign((q[0] - p[0]) * (r2[1] - p[1]) - (q[1] - p[1]) * (r2[0] - p[0])); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
  const drop = [], wet = [], land = {};
  for (const h of list) {
    let dry = 0, open = 0;
    const mid = [(((h.west + h.east) / 2) - box[1]) * KX, (((h.south + h.north) / 2) - box[0]) * KY];
    // (a square with no shore near it is all land: nothing to sample)
    if (sea.nearest(mid[0], mid[1], 3)[0] >= 2.9 && sea.nearest(mid[0], mid[1], 20)[1] >= 0 && (!lake || lake.index.nearest(mid[0], mid[1], 3)[0] >= 2.9)) { land[h.id] = 1; continue; }
    let ref = null;
    if (lake) ref = nodes.map((n) => [(n.lng - box[1]) * KX, (n.lat - box[0]) * KY]).sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1]))[0] ?? null;
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
      const x = ((h.west + ((h.east - h.west) * (i + 0.5)) / N) - box[1]) * KX, y = ((h.south + ((h.north - h.south) * (k + 0.5)) / N) - box[0]) * KY;
      let water = sea.empty ? false : sea.nearest(x, y)[1] < 0, shores = sea;
      if (!water && lake && ref && lake.index.nearest(x, y, 20)[0] < 20) {
        const inLake = lake.segs.reduce((n, s) => n + (crosses([x, y], ref, s[0], s[1]) ? 1 : 0), 0) % 2 === 1;
        if (inLake) { water = true; shores = lake.index; }
      }
      if (!water) { dry++; continue; }
      // OPEN water sees shore on no more than about half the horizon; a bay or harbour is closed round
      let n = 0; for (let a = 0; a < 16; a++) if (shores.hits(x, y, (a / 16) * Math.PI * 2 + 0.05, 14)) n++;
      if (n <= 9) open++;
    }
    const share = dry / (N * N); land[h.id] = share;
    if (!h.painted && share <= LAND_NONE && open > (N * N - dry) * 0.5) drop.push(h.id);
    else if (share < LAND_WET) wet.push(h.id);
  }
  // NAMES: a square is called for a neighbourhood that is really inside it; a neighbourhood's name does not sit out on the water beside it
  const gone = new Set(drop), wetSet = new Set(wet), kept = list.filter((h) => !gone.has(h.id)), names = {};
  const holder = new Map(); for (const h of kept) holder.set(h.name, h);
  const inside = (n, h) => n.lat >= h.south && n.lat < h.north && n.lng >= h.west && n.lng < h.east;
  const best = new Map();
  for (const n of [...nodes].sort((a, b) => (RANK[b.kind] ?? 0) - (RANK[a.kind] ?? 0))) {
    const h = kept.find((q) => inside(n, q)); if (!h || h.id === 'downtown' || /^downtown /i.test(h.name)) continue;
    if (!best.has(h.id)) best.set(h.id, []); best.get(h.id).push(n);
  }
  const taken = new Set(kept.map((h) => h.name));
  for (const h of kept) {
    const own = best.get(h.id); if (!own || wetSet.has(h.id) || own.some((n) => n.name === h.name)) continue;
    // its own name is kept unless a real neighbourhood inside it is free, or is held by a square that does not contain it
    // a name moves only off a square that is mostly water; a square already painted takes a new name only that way
    const pick = own.find((n) => { const o = holder.get(n.name); return o ? wetSet.has(o.id) : !h.painted; });
    if (!pick) continue;
    const other = holder.get(pick.name);
    if (other && other !== h) { const o = `${other.name.replace(/ (Waterfront|Bayfront)$/, '')} Waterfront`; names[other.id] = o; holder.set(o, other); taken.add(o); }
    names[h.id] = pick.name; holder.set(pick.name, h); taken.add(pick.name);
  }
  // a mostly-water square called for a neighbourhood that lies elsewhere says it is that neighbourhood's waterfront
  for (const h of kept) if (wetSet.has(h.id) && !names[h.id] && !/ (Waterfront|Bayfront)$/.test(h.name) && nodes.some((n) => n.name === h.name) && !nodes.some((n) => n.name === h.name && inside(n, h))) names[h.id] = `${h.name} Waterfront`;
  return { drop, wet, names, land };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const only = process.argv.slice(2);
  const metros = only.length ? only : JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'metros-index.json'), 'utf8')).sort((a, b) => b.pop - a.pop).map((m) => m.id).filter((id) => !INLAND.test(id));
  let done = 0, failed = 0;
  for (const metro of metros) {
    const out = path.join(OUT, metro + '.json');
    if (!only.length && fs.existsSync(out)) continue;   // (a long run picks up where it stopped)
    try {
      const w = await waterOf(metro);
      if (w) { fs.writeFileSync(out, JSON.stringify(w)); if (only.length) console.log(metro, 'drop', w.drop.length, 'wet', w.wet.length, 'renamed', Object.keys(w.names).length); }
    } catch (e) { failed++; console.log(metro, String(e.message ?? e)); }
    if (++done % 100 === 0) console.log(done, 'of', metros.length, 'failed', failed);
    await sleep(1200);
  }
  console.log('DONE', done, 'failed', failed);
}
