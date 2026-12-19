// A shoreline that OpenStreetMap does not draw as a coast (Seattle: only short pieces round the piers, the sea wall between them is a road) is drawn into the cell's coast file from a named road that runs along it,
// and the road's two ends are carried to the cell's edges, so the sea fill cannot go round them.
//   node _tools/shore-proxy.mjs <dir> <S> <W> <N> <E> "<road name>" <topEdge: N|W|E> <bottomEdge: S|W|E>      (after atlas-shore has made <dir>-guide.png.coast.json; then run atlas-shore again)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const [dir, S, W, N, E, name, topEdge = 'N', bottomEdge = 'S'] = process.argv.slice(2);
const ROOT = path.resolve(import.meta.dirname, '..'), cf = path.join(ROOT, '_data', 'atlas-bake', `${dir}-guide.png.coast.json`), tmp = path.join(ROOT, '_data', 'atlas-bake', `${dir}-shore-road.json`);
const [s, w, n, e] = [S, W, N, E].map(Number), m = 0.004;
fs.rmSync(tmp, { force: true });
spawnSync('node', ['_tools/overpass-ask.mjs', `[out:json][timeout:60];way["name"="${name}"]["highway"](${s - m},${w - m},${n + m},${e + m});out geom;`, tmp], { cwd: ROOT, encoding: 'utf8' });
if (!fs.existsSync(tmp)) { console.log('no road data'); process.exit(1); }
const ways = JSON.parse(fs.readFileSync(tmp, 'utf8')).elements.filter((x) => x.geometry);
const pts = ways.flatMap((x) => x.geometry).filter((p) => p.lat >= s - 0.0005 && p.lat <= n + 0.0005 && p.lon >= w - 0.0005 && p.lon <= e + 0.0005);
if (!pts.length) { console.log('the road is not in the cell'); process.exit(1); }
const top = pts.reduce((a, b) => (b.lat > a.lat ? b : a)), bottom = pts.reduce((a, b) => (b.lat < a.lat ? b : a));
const toEdge = (p, edge) => (edge === 'N' ? { lat: n + 0.002, lon: p.lon } : edge === 'S' ? { lat: s - 0.002, lon: p.lon } : edge === 'W' ? { lat: p.lat, lon: w - 0.002 } : { lat: p.lat, lon: e + 0.002 });
const j = JSON.parse(fs.readFileSync(cf, 'utf8'));
j.elements = j.elements.filter((x) => !x.shoreproxy);
for (const x of ways) j.elements.push({ type: 'way', id: x.id, shoreproxy: true, geometry: x.geometry });
j.elements.push({ type: 'way', id: 'ext-top', shoreproxy: true, geometry: [top, toEdge(top, topEdge)] });
j.elements.push({ type: 'way', id: 'ext-bottom', shoreproxy: true, geometry: [bottom, toEdge(bottom, bottomEdge)] });
fs.writeFileSync(cf, JSON.stringify(j));
console.log('shore proxy:', ways.length, 'road pieces, ends carried to the', topEdge, 'and', bottomEdge, 'edges');
