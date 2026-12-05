// Writes src/lib/houseFloors.ts from _data/house/floors/table.json (run floor-all.mjs first), with the pictures that cannot be measured set by hand below.   node _tools/floor-write.mjs
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const t = JSON.parse(fs.readFileSync(path.join(ROOT, '_data', 'house', 'floors', 'table.json'), 'utf8'));
const HAND = JSON.parse(fs.readFileSync(path.join(ROOT, '_tools', 'floor-fixes.json'), 'utf8'));
Object.assign(t, HAND);
let o = "// Where the floor really is in every painted room picture: [left corner x, right corner x, the side corners' y, the back corner's y] in picture pixels. Found by _tools/floor-all.mjs (the bottom outline of the picture gives the\n// side corners; the back corner is where the colour changes most along the two floor-to-wall lines), checked by eye on the sheets it draws, a few set by hand (_tools/floor-fixes.json). The pictures themselves are not touched.\nexport const HOUSE_FLOORS: Record<string, [number, number, number, number]> = {\n";
for (const k of Object.keys(t).sort()) o += '  ' + JSON.stringify(k) + ': ' + JSON.stringify(t[k]) + ',\n';
o += '};\n';
fs.writeFileSync(path.join(ROOT, 'src', 'lib', 'houseFloors.ts'), o);
console.log(Object.keys(t).length);
