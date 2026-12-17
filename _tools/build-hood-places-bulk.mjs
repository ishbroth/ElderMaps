// Fills the neighbourhoods of a city that have fewer than 2 plotted places (shops, taverns, halls ... with Elder Scrolls names, 2 to 6 of them), a whole city at a time:
//   node _tools/build-hood-places-bulk.mjs [--shard=i/n] [--since=<ms>] [metro id ...]        -> adds to public/data/hoodplaces/<metro>.json
// The same choice as build-hood-places.mjs (same kinds, brands left out, names in the voice of the neighbourhood's own style, places spread out, no more than two of a kind), but:
//   - the real places are read from OpenStreetMap in squares of about 3 km over the whole city (one request for many neighbourhoods) instead of one request for each neighbourhood;
//   - a picture is the place's own wikimedia_commons tag or its Wikidata picture (read 50 at a time); the slow search of Commons for a photograph taken nearby is left out;
//   - a neighbourhood with fewer than 2 gets its best places even without a picture (the rule of the single-neighbourhood script, kept).
import fs from 'node:fs';
import path from 'node:path';
import { loreNameFor } from './hood-names.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--'));
const shard = (args.find((a) => a.startsWith('--shard=')) ?? '--shard=0/1').slice(8).split('/').map(Number);
const since = Number((args.find((a) => a.startsWith('--since=')) ?? '--since=0').slice(8));
const UA = 'eldermaps-gazetteer/1.0 (map game; places with free pictures)';
const MIRRORS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
// the kinds, the tag rules and the brand list are the single-neighbourhood script's own (read from it so there is one copy)
const src = fs.readFileSync(path.join(ROOT, '_tools', 'build-hood-places.mjs'), 'utf8');
const a = src.indexOf('const CATS = {'), b = src.indexOf('// the famous places of a neighbourhood from Wikidata');
const qa = src.indexOf('const q = `[out:json]'), qb = src.indexOf('`;', qa);
const { CATS, catOf, GAMEY, BRAND } = new Function('hash', src.slice(a, b) + '\nreturn { CATS, catOf, GAMEY, BRAND };')(hash);
const QUERY = src.slice(qa + 'const q = `'.length, qb);
const fileUrl = (t) => 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_')).replace(/%3A/g, ':');
const thumbUrl = (t, w = 480) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(t.replace(/^File:/, '').replace(/ /g, '_')) + '?width=' + w;

async function overpass(q) {
  for (let t = 0; t < 4; t++) {
    for (const url of MIRRORS) {
      try { const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA } }); if (r.ok) return await r.json(); } catch { /* next */ }
      await sleep(1500);
    }
    await sleep(6000 * (t + 1));
  }
  return null;
}
/** The Wikidata pictures (P18) of many items, 50 a request. */
async function wikidataPictures(ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    try {
      const r = await fetch('https://www.wikidata.org/w/api.php?format=json&action=wbgetentities&props=claims&ids=' + ids.slice(i, i + 50).join('|'), { headers: { 'User-Agent': UA } });
      if (!r.ok) { await sleep(3000); continue; }
      const j = await r.json();
      for (const [id, e] of Object.entries(j.entities ?? {})) { const v = e.claims?.P18?.[0]?.mainsnak?.datavalue?.value; if (v) out.set(id, 'File:' + v); }
    } catch { /* none */ }
    await sleep(400);
  }
  return out;
}

const metros = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'metros-index.json'), 'utf8')).sort((x, y) => y.pop - x.pop);
let mi = -1, total = 0;
for (const m of metros) {
  mi++;
  if (mi % shard[1] !== shard[0] || (only.length && !only.includes(m.id))) continue;
  const hf = path.join(ROOT, '_data', 'hoods2', m.id + '.json'), pf = path.join(ROOT, 'public', 'data', 'hoodplaces', m.id + '.json');
  if (!fs.existsSync(hf)) continue;
  if (since && fs.existsSync(pf) && fs.statSync(pf).mtimeMs > since) continue;
  const hoods = JSON.parse(fs.readFileSync(hf, 'utf8')).hoods;
  const doc = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : { metro: m.id, places: [] };
  const count = new Map(); for (const p of doc.places) count.set(p.hood, (count.get(p.hood) ?? 0) + 1);
  const need = hoods.filter((h) => (count.get(h.id) ?? 0) < 2);
  if (!need.length) continue;
  // the squares of about 3 km that hold the neighbourhoods that need places
  const T = 0.03, tiles = new Map();
  for (const h of need) { const ty = Math.floor(((h.south + h.north) / 2) / T), tx = Math.floor(((h.west + h.east) / 2) / T); tiles.set(ty + ':' + tx, [ty, tx]); }
  const cands = [];
  for (const [ty, tx] of tiles.values()) {
    const bb = `${(ty * T - 0.002).toFixed(4)},${(tx * T - 0.002).toFixed(4)},${((ty + 1) * T + 0.002).toFixed(4)},${((tx + 1) * T + 0.002).toFixed(4)}`;
    const j = await overpass(QUERY.split('${bb}').join(bb).replace('out center tags 4000', 'out center tags 8000'));
    await sleep(500);
    if (!j) continue;
    for (const el of j.elements) {
      const t = el.tags ?? {}, name = t.name; if (!name) continue;
      const cat = catOf(t); if (!cat) continue;
      const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon; if (lat == null) continue;
      const notable = (t.wikidata ? 3 : 0) + (t.wikipedia ? 3 : 0) + (t.wikimedia_commons ? 2 : 0) + (t.heritage ? 2 : 0) + (BRAND.test(name) ? -6 : 0) + (t.brand ? -2 : 0) + (GAMEY.test(name) ? 1 : 0) + hash(el.type + el.id) * 0.5;
      cands.push({ el, t, name, cat, lat, lon, notable });
    }
  }
  const seenEl = new Set(), uniq = cands.filter((c) => { const k = c.el.type + c.el.id; if (seenEl.has(k)) return false; seenEl.add(k); return true; });
  // each neighbourhood's candidates, best first
  const byHood = new Map(need.map((h) => [h.id, []]));
  for (const c of uniq) { const h = need.find((x) => c.lat >= x.south && c.lat <= x.north && c.lon >= x.west && c.lon <= x.east); if (h && !BRAND.test(c.name)) byHood.get(h.id).push(c); }
  for (const l of byHood.values()) l.sort((x, y) => y.notable - x.notable);
  // pictures: the place's own tag, else its Wikidata picture (for the best of each neighbourhood)
  const wantWd = new Set();
  for (const l of byHood.values()) for (const c of l.slice(0, 14)) if (!c.t.wikimedia_commons?.startsWith('File:') && /^Q\d+$/.test(c.t.wikidata ?? '')) wantWd.add(c.t.wikidata);
  const wd = await wikidataPictures([...wantWd]);
  const photoOf = (c) => (c.t.wikimedia_commons?.startsWith('File:') ? c.t.wikimedia_commons : wd.get(c.t.wikidata) ?? null);
  const ORDER = ['tavern', 'market', 'goods', 'smith', 'herbs', 'inn', 'meadery', 'keep', 'food', 'barracks', 'guild', 'healing', 'pawn', 'bank', 'courier', 'academy', 'curios', 'books'];
  let added = 0;
  for (const h of need) {
    const l = byHood.get(h.id) ?? [], have = count.get(h.id) ?? 0, picked = [], perCat = {};
    const queue = [];
    for (let round = 0; round < 2; round++) for (const k of ORDER) { const c = l.filter((x) => x.cat === k)[round]; if (c) queue.push(c); }
    for (const c of l) if (!queue.includes(c)) queue.push(c);
    const ok = (c) => (perCat[c.cat] ?? 0) < 2 && !picked.some((p) => p.name === c.name) && !picked.some((p) => Math.hypot((p.lat - c.lat) * 111320, (p.lon - c.lon) * 92000) < 120);
    // first the ones with a picture, then (to reach 2) the best without
    for (const c of queue) { if (have + picked.length >= 6) break; if (!ok(c) || !photoOf(c)) continue; picked.push(c); perCat[c.cat] = (perCat[c.cat] ?? 0) + 1; }
    for (const c of queue) { if (have + picked.length >= 2) break; if (!ok(c)) continue; picked.push(c); perCat[c.cat] = (perCat[c.cat] ?? 0) + 1; }
    const used = new Set();
    for (const p of picked) {
      const C = CATS[p.cat], pick = loreNameFor(h.style, p.cat, p.name + h.id, used);
      const keepReal = GAMEY.test(p.name) && !BRAND.test(p.name) && p.name.length <= 28, name = keepReal ? p.name : pick; used.add(name);
      const ph = photoOf(p);
      doc.places.push({ id: `p:${m.id}:${h.id}:${p.el.type[0]}${p.el.id}`, hood: h.id, real: p.name, name, cat: p.cat, kind: C.kind, pic: C.pic, lat: p.lat, lng: p.lon, lore: C.lore[Math.floor(hash(p.name + 'l') * C.lore.length)], photo: ph ? { title: ph, page: fileUrl(ph), thumb: thumbUrl(ph) } : null, qid: p.t.wikidata ?? null });
      added++;
    }
  }
  fs.writeFileSync(pf, JSON.stringify(doc));
  total += added;
  console.log(m.id, 'neighbourhoods needing', need.length, 'places added', added);
}
console.log('places added in all', total);
