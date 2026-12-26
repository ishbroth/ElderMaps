// BUILDINGS CUT BY A SQUARE'S EDGE are built in one style on both sides of it. Which style is settled from the map and the district list alone, so both squares come to the same answer whichever is painted first:
//   the style of the square that holds the larger part of the building;
//   but where a neighbour was painted before this rule (no "seam" in its meta.json), that neighbour's style, since it painted its half in its own.
// Returns the buildings of this square that must be painted in another style than its own: [{ s: style, pts: [[x, y] as shares of the picture] }]
const UNIT = 1e5;
const inside = (x, y, r) => { let odd = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
export async function edgeStyles(pack, h, hoods, metro, bucket) {
  const own = h.style ?? 'imperial', UNITS = pack.u ?? UNIT;
  const near = hoods.filter((x) => x.id !== h.id && x.south < h.north + 0.003 && x.north > h.south - 0.003 && x.west < h.east + 0.003 && x.east > h.west - 0.003);
  const old = new Set();   // (painted before this rule)
  for (const x of near) { try { const r = await fetch(`${bucket}/${x.dir ?? `${metro}-${x.id}`}/meta.json?t=${Date.now()}`); if (r.ok && !(await r.json()).seam) old.add(x.id); } catch { /* (taken as not painted) */ } }
  const out = [], top = merc(h.north), span = top - merc(h.south);
  for (const b of pack.bldg) {
    const ring = [];
    for (let i = 2, x = 0, y = 0; i + 1 < b.length; i += 2) { x += b[i]; y += b[i + 1]; ring.push([(x + pack.o[1]) / UNITS, (y + pack.o[0]) / UNITS]); }
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (e <= h.west || w >= h.east || n <= h.south || s >= h.north) continue;   // (not in this square at all)
    if (w >= h.west && e <= h.east && s >= h.south && n <= h.north) continue;   // (wholly in it: not cut)
    const share = new Map();
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const px = w + ((i + 0.5) / 12) * (e - w), py = s + ((j + 0.5) / 12) * (n - s);
      if (!inside(px, py, ring)) continue;
      const at = [h, ...near].find((q) => px >= q.west && px < q.east && py >= q.south && py < q.north);
      if (at) share.set(at, (share.get(at) ?? 0) + 1);
    }
    const by = [...share].sort((a, b2) => b2[1] - a[1]).map(([q]) => q);
    const owner = by.find((q) => old.has(q.id)) ?? by[0];
    const style = owner?.style ?? own;
    if (style !== own) out.push({ s: style, pts: ring.map(([lng, lat]) => [+((lng - h.west) / (h.east - h.west)).toFixed(5), +((top - merc(lat)) / span).toFixed(5)]) });
  }
  return out;
}
