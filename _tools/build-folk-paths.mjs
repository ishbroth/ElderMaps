// The walking paths of the little folk of a Gazetteer neighbourhood: its streets and footways (no motorways), from the shapes the picture was painted from (_data/world-packs/<dir>.json),
// as a small file kept beside the picture in the bucket (gazetteer/<dir>/folk.json). Nothing else of the picture is touched.
//   node _tools/build-folk-paths.mjs [dir ...]      (none = every pack whose dir is a painted cell in _tools/gazetteer-hand.json)
// File: { v: 1, o: [south, west] (1e-5 deg), roads: [[x0, y0, dx, dy, ...]] } with x = longitude, y = latitude, like the pack.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, '_data', 'folk');
fs.mkdirSync(OUT, { recursive: true });
const hand = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'gazetteer-hand.json'), 'utf8'));
const cells = Object.values(hand).flat().filter((c) => c.dir);
const only = process.argv.slice(2);
const dirs = (only.length ? only : cells.map((c) => c.dir)).filter((d) => fs.existsSync(path.join(ROOT, '_data', 'world-packs', d + '.json')));
for (const dir of dirs) {
  const pack = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'world-packs', dir + '.json'), 'utf8'));
  const cell = cells.find((c) => c.dir === dir);
  const roads = [];
  for (const r of pack.roads) {
    const cls = r[0]; if (cls === 1 || cls === 6) continue;   // (no motorways, and none of the service lanes, parking aisles and tracks that run through the blocks)
    if (r.length < 5) continue;
    roads.push(r.slice(1));
  }
  // thin out the points of long roads a little (every point is kept for short ones)
  const o = pack.o;
  const out = { v: 1, o, roads };
  if (cell) out.bounds = [cell.south, cell.west, cell.north, cell.east];
  fs.writeFileSync(path.join(OUT, dir + '.json'), JSON.stringify(out));
  console.log(dir, roads.length, 'roads', (fs.statSync(path.join(OUT, dir + '.json')).size / 1024).toFixed(0), 'KB');
}
