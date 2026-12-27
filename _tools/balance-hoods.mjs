// THE DISTRICT RULE, held on the neighbourhood squares of every city:
//   - the heart of the city and most of its outskirts are the home style (the style of the land it stands in: public/data/districts.json); other peoples hold at most 40% of the squares;
//   - each other people keeps its number of squares, all TOGETHER in one patch of any shape (jagged, a line, a blob), in the ring between the heart and the outskirts; a patch starts from that people's painted squares;
//   - the Dwarven alone stay scattered, with one by downtown;
//   - a square that is mostly water counts as the home style, unless it joins two squares of one people across the water;
//   - open ocean and Great Lake squares are dropped, and squares are named for what is really in them (water-hoods.mjs, _data/water/<metro>.json);
//   - a square already painted or bought is never changed.
//   node _tools/balance-hoods.mjs            a dry run: what would change (nothing is written)
//   node _tools/balance-hoods.mjs --write    writes the bucket's gazetteer/hoods/<metro>.json, keeping the old file in _data/hoods-backup-3/
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), HOME = 0.6;
const dist = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'districts.json'), 'utf8'));
export const homeOf = (metro) => (dist.m[metro] ? dist.styles[dist.m[metro][0] - 1] : null);

const PEOPLES = ['nordic', 'breton', 'imperial', 'argonian', 'redguard', 'khajiit', 'hlaalu', 'telvanni', 'redoran', 'velothi', 'bosmer', 'altmer', 'oblivion', 'orcish', 'dwarven'];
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

/** hoods: [{ id, style, lat, lng, h, w (km), painted }]; want: how many squares each other people has now; wet: ids of the mostly-water squares. Returns the style of every square. */
export function balance(hoods, home, seed = '', want = {}, wet = new Set()) {
  if (!home) return hoods.map((h) => h.style);
  const n = hoods.length, adj = neighbours(hoods), roll = dice(seed || hoods.map((h) => h.id).join());
  const style = hoods.map((h) => (h.painted && !wet.has(h.id) ? h.style : home));
  const km = (a, b) => Math.hypot((hoods[a].lat - hoods[b].lat) * 111.32, (hoods[a].lng - hoods[b].lng) * 111.32 * Math.cos((hoods[a].lat * Math.PI) / 180));
  const down = Math.max(0, hoods.findIndex((h) => h.id === 'downtown' || h.id.endsWith('-downtown')));
  const free = (i) => !hoods[i].painted && i !== down && !wet.has(hoods[i].id) && style[i] === home;
  let left = Math.floor(0.4 * n) - style.filter((s) => s !== home).length;
  // the Dwarven stay where they are scattered; one stands by downtown
  if (home !== 'dwarven') {
    hoods.forEach((h, i) => { if (h.style === 'dwarven' && free(i) && left > 0) { style[i] = 'dwarven'; left--; } });
    if (left > 0 && !style.some((s, i) => s === 'dwarven' && km(i, down) < 5)) {
      const d = hoods.map((_, i) => i).filter(free).sort((a, b) => km(a, down) - km(b, down))[0];
      if (d !== undefined) { style[d] = 'dwarven'; left--; }
    }
  }
  // the ring the other peoples live in: not the heart, not the far outskirts
  const rank = hoods.map((_, i) => i).sort((a, b) => km(a, down) - km(b, down)), place = []; rank.forEach((i, k) => { place[i] = k / n; });
  const ring = (i) => place[i] >= 0.06 && place[i] <= 0.68;
  const have = (p) => style.filter((s) => s === p).length;
  const others = PEOPLES.filter((p) => p !== home && p !== 'dwarven');
  let asked = others.reduce((t, p) => t + (want[p] ?? 0), 0);
  // (a city freshly divided has no counts yet: an even share of the 40%)
  if (asked < 0.25 * n) { const each = Math.floor((0.4 * n - have('dwarven')) / others.length); want = Object.fromEntries(others.map((p) => [p, Math.max(each, have(p))])); asked = others.reduce((t, p) => t + want[p], 0); }
  const need = Object.fromEntries(others.map((p) => [p, Math.max(0, (want[p] ?? 0) - have(p))]));
  const total = others.reduce((t, p) => t + need[p], 0);
  if (total > left) for (const p of others) need[p] = Math.floor((need[p] * Math.max(0, left)) / total);
  const luck = others.map((p) => [roll(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  // those with painted squares first (their patches are settled), then the largest
  for (const p of luck.sort((a, b) => Number(have(b) > 0) - Number(have(a) > 0) || need[b] - need[a])) {
    let todo = need[p]; if (!todo) continue;
    const patch = style.flatMap((s, i) => (s === p ? [i] : []));
    const taken = style.flatMap((s, i) => (s !== home && s !== 'dwarven' && s !== p ? [i] : []));
    const start = () => {
      const open = hoods.map((_, i) => i).filter((i) => free(i) && ring(i));
      const pool = open.length ? open : hoods.map((_, i) => i).filter(free);
      const room = new Map();
      for (const i of pool) if (!room.has(i)) { const c = joined(adj, [i], (k) => free(k) && ring(k)); for (const k of c) room.set(k, c.size); }
      const score = (i) => Math.min(todo, room.get(i) ?? 1) * 100 + Math.min(9, ...taken.map((k) => km(i, k))) + roll() * 3;
      return pool.map((i) => [score(i), i]).sort((a, b) => b[0] - a[0])[0]?.[1];
    };
    while (todo > 0) {
      const edge = [...new Set(patch.flatMap((k) => adj[k]))].filter(free);
      let next;
      if (edge.length) next = edge.map((i) => [(ring(i) ? 4 : 0) + 0.6 * adj[i].filter((k) => patch.includes(k)).length + roll() * 2.5, i]).sort((a, b) => b[0] - a[0])[0][1];
      else next = start();   // (no patch yet, or it is walled in)
      if (next === undefined) break;
      style[next] = p; patch.push(next); todo--;
    }
  }
  // water that joins two squares of one people, north to south or east to west, is theirs
  hoods.forEach((h, i) => {
    if (!wet.has(h.id) || (h.painted && h.style === home)) return;
    const side = (dLat, dLng) => adj[i].find((k) => Math.sign(Math.round((hoods[k].lat - h.lat) * 111.32)) === dLat && Math.abs(hoods[k].lng - h.lng) * 90 < h.w * 0.5 && dLat !== 0 || (dLat === 0 && Math.sign(Math.round((hoods[k].lng - h.lng) * 90)) === dLng && Math.abs(hoods[k].lat - h.lat) * 111.32 < h.h * 0.5));
    for (const [a, b] of [[side(1, 0), side(-1, 0)], [side(0, 1), side(0, -1)]])
      if (a !== undefined && b !== undefined && style[a] === style[b] && style[a] !== home && style[a] !== 'dwarven') style[i] = style[a];
  });
  return style;
}

/** The packed form (src/lib/hoodsPack.ts) or the plain list, rebuilt in place by the rules; returns the squares that are left and which of them changed style. */
export function balanceFile(j, metro, fixed = new Set()) {
  const slug = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';
  const U = 1e5, packed = j.v === 2;
  const read = () => (packed
    ? j.h.map((r) => ({ id: r[7] || slug(r[0]), style: j.st[r[5]], lat: (j.o[0] + r[1] + r[3] / 2) / U, lng: (j.o[1] + r[2] + r[4] / 2) / U, h: (r[3] / U) * 111.32, w: (r[4] / U) * 111.32 * Math.cos(((j.o[0] + r[1]) / U * Math.PI) / 180), painted: !!r[6] || fixed.has(r[7] || slug(r[0])) }))
    : (j.hoods ?? []).map((h) => ({ id: h.id, style: h.style, lat: (h.south + h.north) / 2, lng: (h.west + h.east) / 2, h: (h.north - h.south) * 111.32, w: (h.east - h.west) * 111.32 * Math.cos((h.south * Math.PI) / 180), painted: !!h.dir || fixed.has(h.id) })));
  const before = read(), want = {};
  for (const h of before) if (h.style !== homeOf(metro)) want[h.style] = (want[h.style] ?? 0) + 1;
  const f = path.join(ROOT, '_data', 'water', metro + '.json'), water = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { drop: [], wet: [], names: {} };
  const gone = new Set(water.drop.filter((id) => !fixed.has(id)));
  let dropped = 0, renamed = 0;
  // (names change, ids never do: what is painted or bought is kept by id)
  if (packed) {
    const n0 = j.h.length; j.h = j.h.filter((r) => !gone.has(r[7] || slug(r[0]))); dropped = n0 - j.h.length;
    for (const r of j.h) { const id = r[7] || slug(r[0]), name = water.names[id]; if (name && name !== r[0]) { r[6] ??= null; r[7] = id; r[0] = name; renamed++; } }
  } else {
    const n0 = j.hoods.length; j.hoods = j.hoods.filter((h) => !gone.has(h.id)); dropped = n0 - j.hoods.length;
    for (const h of j.hoods) if (water.names[h.id] && water.names[h.id] !== h.name) { h.name = water.names[h.id]; renamed++; }
  }
  const list = read(), style = balance(list, homeOf(metro), metro, want, new Set(water.wet));
  const changes = list.flatMap((h, i) => (style[i] !== h.style ? [[i, style[i]]] : []));
  for (const [i, s] of changes) {
    if (!packed) { j.hoods[i].style = s; continue; }
    if (!j.st.includes(s)) j.st.push(s);
    j.h[i][5] = j.st.indexOf(s);
  }
  return { list, changes, dropped, renamed, style };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/"/g, '')]));
  const URL_ = env.VITE_SUPABASE_URL.replace(/\/$/, ''), KEY = env.SUPABASE_SERVICE_KEY, auth = { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }) };
  const write = process.argv.includes('--write'), keep = path.join(ROOT, '_data', 'hoods-backup-3'); fs.mkdirSync(keep, { recursive: true });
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
      const was = await r.text(), j = JSON.parse(was), { list, changes, dropped, renamed } = balanceFile(j, metro, fixedOf(metro)), home = homeOf(metro);
      const now = list.map((h, i) => changes.find(([k]) => k === i)?.[1] ?? h.style), share = now.filter((x) => x === home).length / (list.length || 1);
      if (home && share < HOME - 1e-9) short.push(`${metro} ${Math.round(share * 100)}%`);
      if (metro === 'us-ca-san-diego') { const adj = neighbours(list), tally = {}; now.forEach((x2) => { tally[x2] = (tally[x2] ?? 0) + 1; }); const patches = Object.fromEntries(Object.keys(tally).filter((k) => k !== home).map((k) => { const left = new Set(now.flatMap((x2, i) => (x2 === k ? [i] : []))), sizes = []; while (left.size) { const c = joined(adj, [left.values().next().value], (q2) => now[q2] === k); c.forEach((q2) => left.delete(q2)); sizes.push(c.size); } return [k, sizes.sort((u, v) => v - u).join('+')]; })); console.log('SAN DIEGO squares', list.length, 'dropped', dropped, 'renamed', renamed, JSON.stringify(tally), JSON.stringify(patches)); }
      if (['us-il-chicago', 'us-oh-columbus', 'us-ny-new-york-city'].includes(metro)) console.log(metro, home, 'squares', list.length, 'change', changes.length, 'home after', Math.round(share * 100) + '%');
      if (!changes.length && !dropped && !renamed) return;
      cities++; squares += changes.length;
      if (!write) return;
      if (!fs.existsSync(path.join(keep, name))) fs.writeFileSync(path.join(keep, name), was);
      const up = await fetch(`${URL_}/storage/v1/object/gazetteer/hoods/${name}`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json', 'x-upsert': 'true' }, body: JSON.stringify(j) }); if (!up.ok) throw new Error('write ' + up.status);
    } catch (e) { failed++; if (failed < 6) console.log(name, String(e.message ?? e).slice(0, 80)); }
  };
  for (let i = 0; i < names.length; i += 12) await Promise.all(names.slice(i, i + 12).map(one));
  console.log(write ? 'WRITTEN' : 'DRY RUN', '| cities', names.length, '| cities changed', cities, '| squares changed', squares, '| failed', failed, '| still under 60%', short.length, short.slice(0, 8).join(', '));
}
