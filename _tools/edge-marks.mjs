// Writes the buildings cut by this square's edge that take another style than its own (edge-styles.mjs), for the painter.
//   node _tools/edge-marks.mjs <dir> '<hood json>' <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { edgeStyles } from './edge-styles.mjs';
const [dir, hood, out] = process.argv.slice(2), h = JSON.parse(hood), metro = dir.slice(0, -(h.id.length + 1));
const BUCKET = 'https://spzkqfjdbzdbjemolhlx.supabase.co/storage/v1/object/public/gazetteer';
const j = await (await fetch(`${BUCKET}/hoods/${metro}.json?t=${Date.now()}`)).json(), U = 1e5;
const hoods = j.h.map((r) => { const s = (j.o[0] + r[1]) / U, w = (j.o[1] + r[2]) / U; return { id: r[7] || r[0].toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), south: s, west: w, north: s + r[3] / U, east: w + r[4] / U, style: j.st[r[5]], dir: r[6] }; });
const pack = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', '_data', 'world-packs', dir + '.json'), 'utf8'));
const marks = await edgeStyles(pack, h, hoods, metro, BUCKET);
fs.writeFileSync(out, JSON.stringify(marks));
console.log('EDGE buildings in another style', marks.length);
