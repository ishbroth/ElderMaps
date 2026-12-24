// The walking routes of the New Orleans French Quarter, traced by hand along the stone paths of its painting (which joins many real blocks into a few great stilt huts, so
// the real streets run over its water and roofs). Points are on the painting shown 1600 across. No building hides anyone here (the paths are drawn clear of the huts).
//   node _tools/trace-new-orleans.mjs            (shows the routes: _data/spots/no-traced.jpg)
//   node _tools/trace-new-orleans.mjs --upload   (puts folk.json and hide.png in the bucket, keeping the old ones in _data/folk-backup)
import fs from 'node:fs';
import sharp from 'sharp';
const dir = 'us-la-new-orleans-french-quarter';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const URL_ = env.VITE_SUPABASE_URL, KEY = env.SUPABASE_SERVICE_KEY, base = `${URL_}/storage/v1/object/public/gazetteer/${dir}/`;
const PATHS = [
  [[400,45],[355,100],[310,140],[270,170],[215,250],[175,310],[130,375],[90,430],[45,480]],
  [[270,170],[190,170],[110,130],[60,100]],
  [[175,310],[230,350],[295,415],[340,500],[390,565],[420,630],[480,685]],
  [[900,175],[840,220],[800,300],[740,370],[700,450],[600,575],[525,650],[480,685],[430,740],[390,785],[360,805],[310,850],[270,915],[235,965],[190,1010],[140,1060],[100,1120],[60,1180],[35,1215]],
  [[800,95],[900,175],[1000,260],[1100,360],[1200,425],[1275,505],[1350,555],[1425,545],[1525,520]],
  [[1395,50],[1405,250],[1410,400],[1420,490],[1425,545]],
  [[1350,555],[1325,625],[1250,665],[1150,725],[1100,775],[1025,850],[975,935],[915,1000],[875,1050],[850,1095],[830,1175],[820,1250],[815,1350],[815,1430],[820,1500],[825,1535]],
  [[850,1095],[790,1055],[720,1005],[650,990],[550,1025],[475,1070],[400,1115],[345,1140],[290,1140],[230,1060],[190,1010]],
  [[290,1140],[360,1150],[420,1195],[450,1265],[525,1310],[600,1375],[690,1435],[760,1480],[820,1500]],
];
const meta = await (await fetch(base + 'meta.json')).json(), b = meta.bounds, merc = (l) => Math.asinh(Math.tan((l * Math.PI) / 180)), top = merc(b.north), bot = merc(b.south);
// (the painting shown 1600 across is exactly the picture put together from its tiles: the same stretch of the tile grid the marked copy was made from)
const z = meta.zoom, [x0, y0, x1, y1] = meta.tiles[z], n = 256 * 2 ** z, W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256;
const ll = ([x, y]) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * (y0 * 256 + (y * H) / 1600)) / n))) * 180) / Math.PI, ((x0 * 256 + (x * W) / 1600) / n) * 360 - 180];
const o = [Math.round(b.south * 1e5), Math.round(b.west * 1e5)];
const roads = PATHS.map((p) => { const out = []; let px = 0, py = 0; p.forEach((q, i) => { const [lat, lng] = ll(q), x = Math.round(lng * 1e5) - o[1], y = Math.round(lat * 1e5) - o[0]; out.push(i ? x - px : x, i ? y - py : y); px = x; py = y; }); return out; });
let metres = 0; for (const r of roads) for (let i = 2; i + 1 < r.length; i += 2) metres += Math.hypot(r[i] * Math.cos((b.south * Math.PI) / 180), r[i + 1]) * 1.1132;
console.log('paths', roads.length, 'metres', Math.round(metres), 'picture', W, H);
const marked = `_data/spots/${dir}-marked.png`;
const shown = await sharp(marked).resize(1600, 1600).toBuffer();
await sharp(shown).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1600">${PATHS.map((p) => `<polyline points="${p.map((q) => q.join(',')).join(' ')}" fill="none" stroke="#00ffff" stroke-width="4"/>`).join('')}</svg>`) }]).modulate({ brightness: 1.3 }).jpeg().toFile('_data/spots/no-traced.jpg');
if (process.argv.includes('--upload')) {
  fs.mkdirSync('_data/folk-backup', { recursive: true });
  for (const f of ['folk.json', 'hide.png']) { const r = await fetch(base + f + '?t=' + Date.now()); if (!r.ok) throw new Error('backup ' + f); const to = `_data/folk-backup/${dir}-${f}`; if (!fs.existsSync(to)) fs.writeFileSync(to, Buffer.from(await r.arrayBuffer())); }
  const put = async (name, body, type) => { const r = await fetch(`${URL_}/storage/v1/object/gazetteer/${dir}/${name}`, { method: 'POST', headers: { apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }), 'Content-Type': type, 'x-upsert': 'true' }, body }); if (!r.ok) throw new Error(`upload ${name}: ${r.status} ${await r.text()}`); };
  await put('folk.json', JSON.stringify({ v: 1, o, roads, bounds: [b.south, b.west, b.north, b.east] }), 'application/json');
  await put('hide.png', await sharp({ create: { width: 64, height: 64, channels: 3, background: '#000' } }).greyscale().png().toBuffer(), 'image/png');
  const back = await (await fetch(base + 'folk.json?t=' + Date.now())).json();
  console.log('uploaded; bucket now has', back.roads.length, 'paths');
}
