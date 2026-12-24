// THE DISTRICT RULE, held on the neighbourhood squares: at least 60% of a city's squares are its home style (the style of the land it stands in: public/data/districts.json), the downtown with them.
// The other peoples give up squares, largest district first, each from its outer edge, and each keeps at least one. A square already painted is never changed.
//   node _tools/balance-hoods.mjs            a dry run: what would change (nothing is written)
//   node _tools/balance-hoods.mjs --write    writes the bucket's gazetteer/hoods/<metro>.json, keeping the old file in _data/hoods-backup/
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), HOME = 0.6;
const dist = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'districts.json'), 'utf8'));
export const homeOf = (metro) => (dist.m[metro] ? dist.styles[dist.m[metro][0] - 1] : null);

/** hoods: [{ id, style, lat, lng, painted }]; returns [[index, newStyle]] */
export function balance(hoods, home) {
  if (!home) return [];
  const style = hoods.map((h) => h.style), changes = new Map(), set = (i) => { style[i] = home; changes.set(i, home); };
  hoods.forEach((h, i) => { if (h.id === 'downtown' && !h.painted && style[i] !== home) set(i); });
  const want = Math.ceil(HOME * hoods.length - 1e-9);
  while (style.filter((s) => s === home).length < want) {
    const by = new Map(); style.forEach((s, i) => { if (s !== home) by.set(s, [...(by.get(s) ?? []), i]); });
    const from = [...by.entries()].filter(([, at]) => at.length > 1 && at.some((i) => !hoods[i].painted)).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0];
    if (!from) break;
    const at = from[1], lat = at.reduce((a, i) => a + hoods[i].lat, 0) / at.length, lng = at.reduce((a, i) => a + hoods[i].lng, 0) / at.length, cs = Math.cos((lat * Math.PI) / 180);
    const far = (i) => Math.hypot(hoods[i].lat - lat, (hoods[i].lng - lng) * cs);
    set(at.filter((i) => !hoods[i].painted).sort((a, b) => far(b) - far(a) || a - b)[0]);
  }
  return [...changes];
}

/** The packed form (src/lib/hoodsPack.ts) or the plain list, rebalanced in place; returns how many squares changed. */
export function balanceFile(j, metro) {
  const U = 1e5, packed = j.v === 2;
  const list = packed
    ? j.h.map((r) => ({ id: r[7] || (r[0].toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood'), style: j.st[r[5]], lat: (j.o[0] + r[1] + r[3] / 2) / U, lng: (j.o[1] + r[2] + r[4] / 2) / U, painted: !!r[6] }))
    : (j.hoods ?? []).map((h) => ({ id: h.id, style: h.style, lat: (h.south + h.north) / 2, lng: (h.west + h.east) / 2, painted: !!h.dir }));
  const changes = balance(list, homeOf(metro));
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
  const write = process.argv.includes('--write'), keep = path.join(ROOT, '_data', 'hoods-backup'); fs.mkdirSync(keep, { recursive: true });
  const names = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await (await fetch(`${URL_}/storage/v1/object/list/gazetteer`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: 'hoods', limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }) })).json();
    names.push(...page.map((f) => f.name).filter((n) => n.endsWith('.json'))); if (page.length < 1000) break;
  }
  let cities = 0, squares = 0, failed = 0; const short = [];
  const one = async (name) => {
    try {
      const metro = name.slice(0, -5), r = await fetch(`${URL_}/storage/v1/object/public/gazetteer/hoods/${name}?t=${Date.now()}`); if (!r.ok) throw new Error('read ' + r.status);
      const was = await r.text(), j = JSON.parse(was), { list, changes } = balanceFile(j, metro), home = homeOf(metro);
      const share = list.filter((h, i) => (changes.some(([k]) => k === i) ? home : h.style) === home).length / (list.length || 1);
      if (home && share < HOME - 1e-9) short.push(`${metro} ${Math.round(share * 100)}%`);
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
