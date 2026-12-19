// Asks Overpass (several mirrors, many tries) and writes the answer:   node _tools/overpass-ask.mjs "<query>" <out.json>
import fs from 'node:fs';
const [q, out] = process.argv.slice(2);
const MIRRORS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
for (let t = 0; t < 12; t++) {
  const u = MIRRORS[t % MIRRORS.length];
  try {
    const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'elder-atlas/1.0' }, signal: AbortSignal.timeout(90_000) });
    const txt = await r.text();
    if (r.ok && txt.trim().startsWith('{')) { fs.writeFileSync(out, txt); console.log('ok', u, txt.length); process.exit(0); }
    console.log('try', t, u, r.status);
  } catch (e) { console.log('try', t, u, String(e).slice(0, 60)); }
  await new Promise((res) => setTimeout(res, 5000));
}
process.exit(1);
