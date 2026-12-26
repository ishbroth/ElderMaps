// THE DISTRICT RULE, held on the neighbourhood squares of every city:
//   - at least 60% of the squares are the city's home style (the style of the land it stands in: public/data/districts.json), the downtown with them;
//   - every other people (the Dwarven with them) gets an even share of the rest, in small patches scattered about the city: never more than 3 squares of one people touching each other (corners count);
//   - one Dwarven square always stands by downtown;
//   - patches of different peoples may touch, but not into great swaths (at most 9 squares that are not the home style in one piece);
//   - a square already painted or bought is never changed.
//   node _tools/balance-hoods.mjs            a dry run: what would change (nothing is written)
//   node _tools/balance-hoods.mjs --write    writes the bucket's gazetteer/hoods/<metro>.json, keeping the old file in _data/hoods-backup-2/
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), HOME = 0.6;
const dist = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'districts.json'), 'utf8'));
export const homeOf = (metro) => (dist.m[metro] ? dist.styles[dist.m[metro][0] - 1] : null);

const PEOPLES = ['nordic', 'breton', 'imperial', 'argonian', 'redguard', 'khajiit', 'hlaalu', 'telvanni', 'redoran', 'velothi', 'bosmer', 'altmer', 'oblivion', 'orcish', 'dwarven'];
const PATCH = 3, SWATH = 9;
/** Chance that stays the same for a city from one run to the next. */
const dice = (seed) => { let a = 2166136261; for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Which squares touch each square (sides or corners). */
export function neighbours(hoods) {
  return hoods.map((h, i) => hoods.flatMap((o, k) => (k !== i && Math.abs(o.lat - h.lat) * 111.32 < ((h.h + o.h) / 2) * 1.2 && Math.abs(o.lng - h.lng) * 111.32 * Math.cos((h.lat * Math.PI) / 180) < ((h.w + o.w) / 2) * 1.2 ? [k] : [])));
}
/** The squares joined to these through squares that pass the test. */
function joined(adj, from, ok) {
  const seen = new Set(from), todo = [...from];
  while (todo.length) for (const k of adj[todo.pop()]) if (!seen.has(k) && ok(k)) { seen.add(k); todo.push(k); }
  return seen;
}

/** hoods: [{ id, style, lat, lng, h, w (km), painted }]; returns [[index, newStyle]] */
export function balance(hoods, home, seed = '') {
  if (!home) return [];
  const n = hoods.length, adj = neighbours(hoods), roll = dice(seed || hoods.map((h) => h.id).join()), luck = hoods.map(() => roll());
  const style = hoods.map((h) => (h.painted ? h.style : home));
  const down = hoods.find((h) => h.id === 'downtown' || h.id.endsWith('-downtown')) ?? hoods[0];
  const free = new Set(hoods.flatMap((h, i) => (!h.painted && h !== down ? [i] : [])));
  const km = (a, b) => Math.hypot((hoods[a].lat - hoods[b].lat) * 111.32, (hoods[a].lng - hoods[b].lng) * 111.32 * Math.cos((hoods[a].lat * Math.PI) / 180));
  let left = Math.floor(0.4 * n + 1e-9) - style.filter((s) => s !== home).length;
  const put = (i, s) => { style[i] = s; free.delete(i); left--; };
  const fits = (k, s, patch) => free.has(k) && !adj[k].some((q) => style[q] === s && !patch.includes(q)) && joined(adj, [k], (q) => style[q] !== home).size <= SWATH;
  /** Lays one patch of a people, as far as can be from their other patches (and somewhat from everyone's). */
  const lay = (s, size) => {
    const mine = style.flatMap((x, i) => (x === s ? [i] : [])), others = style.flatMap((x, i) => (x !== home ? [i] : []));
    const score = (i) => Math.min(12, ...mine.map((k) => km(i, k))) + 0.35 * Math.min(6, ...others.map((k) => km(i, k))) + luck[i] * 4;
    const first = [...free].filter((k) => fits(k, s, [])).map((k) => [score(k), k]).sort((a, b) => b[0] - a[0])[0];
    if (!first) return 0;
    const patch = [first[1]]; put(first[1], s);
    while (patch.length < size && left > 0) {
      const next = [...new Set(patch.flatMap((k) => adj[k]))].filter((k) => fits(k, s, patch)).sort((a, b) => luck[a] - luck[b])[0];
      if (next === undefined) break;
      patch.push(next); put(next, s);
    }
    return patch.length;
  };
  // one Dwarven square always stands by downtown (the free square nearest it); the rest of the Dwarven share is scattered like any people's
  if (left > 0) { const d = hoods.indexOf(down), by = [...free].filter((k) => !adj[k].some((q) => style[q] === 'dwarven')).sort((a, b) => Number(!adj[d].includes(a)) - Number(!adj[d].includes(b)) || km(a, d) - km(b, d))[0]; if (by !== undefined && !adj[d].some((q) => style[q] === 'dwarven')) put(by, 'dwarven'); }
  // every other people in turn, the one with the fewest squares first (which goes first among equals differs from city to city)
  const order = PEOPLES.filter((p) => p !== home).map((p) => [roll(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const share = Math.max(1, Math.ceil(left / order.length)), done = new Set();
  while (left > 0 && done.size < order.length) {
    const count = (p) => style.filter((x) => x === p).length;
    const p = order.filter((x) => !done.has(x)).sort((a, b) => count(a) - count(b))[0];
    const r = roll(), size = Math.min(left, share < 2 ? 1 : r < 0.5 ? 3 : r < 0.8 ? 2 : 1);
    if (!lay(p, size)) done.add(p);
  }
  return hoods.flatMap((h, i) => (style[i] !== h.style ? [[i, style[i]]] : []));
}

/** The packed form (src/lib/hoodsPack.ts) or the plain list, rebalanced in place; returns how many squares changed. */
export function balanceFile(j, metro, fixed = new Set()) {
  const slug = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
  const U = 1e5, packed = j.v === 2;
  const list = packed
    ? j.h.map((r) => ({ id: r[7] || slug(r[0]), style: j.st[r[5]], lat: (j.o[0] + r[1] + r[3] / 2) / U, lng: (j.o[1] + r[2] + r[4] / 2) / U, h: (r[3] / U) * 111.32, w: (r[4] / U) * 111.32 * Math.cos(((j.o[0] + r[1]) / U * Math.PI) / 180), painted: !!r[6] || fixed.has(r[7] || slug(r[0])) }))
    : (j.hoods ?? []).map((h) => ({ id: h.id, style: h.style, lat: (h.south + h.north) / 2, lng: (h.west + h.east) / 2, h: (h.north - h.south) * 111.32, w: (h.east - h.west) * 111.32 * Math.cos((h.south * Math.PI) / 180), painted: !!h.dir || fixed.has(h.id) }));
  const changes = balance(list, homeOf(metro), metro);
  for (const [i, s] of changes) {
    if (!packed) { j.hoods[i].style = s; continue; }
    if (!j.st.includes(s)) j.st.push(s);
    j.h[i][5] = j.st.indexOf(s);
  }
  return { list, changes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
  const URL_ = env.VITE_SUPABASE_URL.replace(/\/$/, ''), KEY = env.SUPABASE_SERVICE_KEY, auth = { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) };
  const write = process.argv.includes('--write'), keep = path.join(ROOT, '_data', 'hoods-backup-2'); fs.mkdirSync(keep, { recursive: true });
  const listAll = async (prefix) => { const out = []; for (let offset = 0; ; offset += 1000) { const r = await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }) }); if (!r.ok) throw new Error('list ' + r.status); const page = await r.json(); out.push(...page.map((f) => f.name)); if (page.length < 1000) return out; } };
  const folders = [...await listAll(''), ...(await listAll('status')).map((x) => x.replace(/\.json$/, ''))];
  const bought = await fetch(`${URL_}/rest/v1/metro_unlocks?select=metro_id&limit=10000`, { headers: auth }); if (!bought.ok) throw new Error('purchases ' + bought.status);
  const owned = (await bought.json()).map((x) => x.metro_id);
  const fixedOf = (metro) => new Set([...folders.filter((f) => f.startsWith(metro + '-')).map((f) => f.slice(metro.length + 1)), ...owned.filter((o) => o.startsWith(metro + ':')).map((o) => o.slice(metro.length + 1))]);
  console.log('pictures and status files', folders.length, '| purchases', owned.length);
  const names = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: 'hoods', limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }) })).json();
    names.push(...page.map((f) => f.name).filter((n) => n.endsWith('.json'))); if (page.length < 1000) break;
  }
  let cities = 0, squares = 0, failed = 0; const short = [];
  const one = async (name) => {
    try {
      const metro = name.slice(0, -5), r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/hoods/${name}?t=${Date.now()}`); if (!r.ok) throw new Error('read ' + r.status);
      const was = await r.text(), j = JSON.parse(was), { list, changes } = balanceFile(j, metro, fixedOf(metro)), home = homeOf(metro);
      const now = list.map((h, i) => changes.find(([k]) => k === i)?.[1] ?? h.style), share = now.filter((x) => x === home).length / (list.length || 1);
      if (home && share < HOME - 1e-9) short.push(`${metro} ${Math.round(share * 100)}%`);
      if (metro === 'us-ca-san-diego') { const d0 = list.findIndex((h) => h.id === 'downtown'); console.log('dwarven nearest downtown (km):', Math.min(...list.flatMap((h, i) => ((changes.find(([k]) => k === i)?.[1] ?? h.style) === 'dwarven' ? [Math.hypot((h.lat - list[d0].lat) * 111.32, (h.lng - list[d0].lng) * 93)] : []))).toFixed(1)); } if (metro === 'us-ca-san-diego') { const after = {}, st = list.map((h, i) => changes.find(([k]) => k === i)?.[1] ?? h.style); st.forEach((x) => { after[x] = (after[x] ?? 0) + 1; }); const adj = neighbours(list); let worst = 0, swath = 0; list.forEach((h, i) => { if (st[i] === home) return; worst = Math.max(worst, joined(adj, [i], (k) => st[k] === st[i]).size); swath = Math.max(swath, joined(adj, [i], (k) => st[k] !== home).size); }); console.log('SAN DIEGO', JSON.stringify(after), '| fixed', list.filter((h) => h.painted).map((h) => h.id).join(','), '| biggest one-race patch', worst, '| biggest non-home piece', swath); }
      if (['us-il-chicago', 'us-oh-columbus', 'us-ny-new-york-city'].includes(metro)) console.log(metro, home, 'squares', list.length, 'change', changes.length, 'home after', Math.round(share * 100) + '%');
      if (!changes.length) return;
      cities++; squares += changes.length;
      if (!write) return;
      if (!fs.existsSync(path.join(keep, name))) fs.writeFileSync(path.join(keep, name), was);
      const up = await fetch(`${URL_}/storage/v1/object/gazetteer/hoods/${name}`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json', 'x-upsert': 'true' }, body: JSON.stringify(j) }); if (!up.ok) throw new Error('write ' + up.status);
    } catch (e) { failed++; if (failed < 6) console.log(name, String(e.message ?? e).slice(0, 80)); }
  };
  for (let i = 0; i < names.length; i += 12) await Promise.all(names.slice(i, i + 12).map(one));
  console.log(write ? 'WRITTEN' : 'DRY RUN', '| cities', names.length, '| cities changed', cities, '| squares changed', squares, '| failed', failed, '| still under 60%', short.length, short.slice(0, 8).join(', '));
}
