// Writes src/lib/houseFloors.ts from _data/house/floors2/table4.json (run _tools/floor4.mjs first; hand fixes are in _tools/floor4-fixes.json).   node _tools/floor4-write.mjs
import fs from 'node:fs';
const t = JSON.parse(fs.readFileSync(new URL('../_data/house/floors2/table4.json', import.meta.url), 'utf8'));
let o = "// Where the floor really is in every painted room picture: the painted floor's FOUR corners, [left x, left y, back x, back y, right x, right y, front x, front y] in picture pixels, each found on its own (so a floor that is not 2:1,\n// or whose side corners sit at different heights, is carried exactly). Found by _tools/floor4.mjs (the picture's outline, then the colour change along the four floor edges), checked by eye on the sheets it draws, a few set by\n// hand (_tools/floor4-fixes.json); written by _tools/floor4-write.mjs. The pictures themselves are not touched. The old two-number-per-side table is kept in _data/house/floors2/houseFloors.old.ts.\nexport const HOUSE_FLOORS: Record<string, [number, number, number, number, number, number, number, number]> = {\n";
for (const k of Object.keys(t).sort()) o += '  ' + JSON.stringify(k) + ': ' + JSON.stringify(t[k]) + ',\n';
o += '};\n';
fs.writeFileSync(new URL('../src/lib/houseFloors.ts', import.meta.url), o);
console.log(Object.keys(t).length);
