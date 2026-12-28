// The slide of a painting from its map (measured by align-routes.mjs), applied to any point of the map: the walkers' streets and the buildings that hide them are moved by it.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
/** (lat, lng) -> [lat, lng] where the painting shows it. Without a measurement, the point as it is. */
export function shifter(dir) {
  const f = path.join(ROOT, '_data', 'folk', dir + '-shift.json');
  if (!fs.existsSync(f)) return (lat, lng) => [lat, lng];
  const { bounds: b, nx, ny, field } = JSON.parse(fs.readFileSync(f, 'utf8'));
  return (lat, lng) => {
    // between the middles of the measured parts, so that a street never jumps where one part meets the next
    const u = Math.min(nx - 1, Math.max(0, ((lng - b.west) / (b.east - b.west)) * nx - 0.5)), v = Math.min(ny - 1, Math.max(0, ((b.north - lat) / (b.north - b.south)) * ny - 0.5));
    const i = Math.min(Math.max(0, nx - 2), Math.floor(u)), j = Math.min(Math.max(0, ny - 2), Math.floor(v)), a = u - i, c = v - j, at = (x, y, k) => field[Math.min(ny - 1, y) * nx + Math.min(nx - 1, x)][k];
    const mix = (k) => at(i, j, k) * (1 - a) * (1 - c) + at(i + 1, j, k) * a * (1 - c) + at(i, j + 1, k) * (1 - a) * c + at(i + 1, j + 1, k) * a * c;
    return [lat - mix(1) / 111320, lng + mix(0) / (111320 * Math.cos((lat * Math.PI) / 180))];
  };
}
