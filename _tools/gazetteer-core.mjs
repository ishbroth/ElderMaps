// Where the core of a city really is. A city's given point (a census centre) can lie kilometres from its downtown, so the downtown cell would be put in the wrong place.
// Order: a place set by hand in _tools/gazetteer-core.json; else a named downtown in OpenStreetMap (place=quarter, suburb ... called Downtown, City Centre, Centro, Altstadt, The Loop ...);
// else its city hall; else the point it was given. Kept in _data/cores/<metro>.json.
import fs from 'node:fs';
import path from 'node:path';

const DOWNTOWN = '^(Downtown|Central Business District|CBD|City Cent(re|er)|Town Cent(re|er)|Cent(ro|re|er)|Centre-ville|Centre Ville|Altstadt|Innenstadt|Zentrum|Centrum|Binnenstad|Stadtmitte|Centro Hist[oó]rico|Old Town|The Loop|Loop|Midtown|Downtown .*|.* Downtown|.* City Cent(re|er))$';
const STRONG = /^(Downtown|Central Business District|CBD|City Cent|Town Cent|Centro$|Centre$|Center$|Centre-ville|Altstadt|Innenstadt|Zentrum|Centrum|Binnenstad|Stadtmitte|The Loop|Loop$)/i;
const HALL = /city hall|town hall|rathaus|mairie|h[oô]tel de ville|ayuntamiento|municipio|prefeitura|palacio municipal|ratusz|stadhuis|civic cent|city council|capitol/i;

export function makeCoreOf(root, overpass, km, sleep) {
  const dir = path.join(root, '_data', 'cores'); fs.mkdirSync(dir, { recursive: true });
  const handFile = path.join(root, '_tools', 'gazetteer-core.json');
  const hand = fs.existsSync(handFile) ? JSON.parse(fs.readFileSync(handFile, 'utf8')) : {};
  return async function coreOf(m0) {
    if (hand[m0.id]) return { lat: hand[m0.id].lat, lng: hand[m0.id].lng, by: 'hand' };
    if ((m0.pop ?? 0) < 3e5) return { lat: m0.lat, lng: m0.lng, by: 'given' };   // (the smaller cities: their given point is near enough their centre)
    const f = path.join(dir, m0.id + '.json');
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
    const q = '[out:json][timeout:60];(nwr["place"~"^(suburb|neighbourhood|quarter|borough|city_block|town|village)$"]["name"~"' + DOWNTOWN + '",i](around:7000,' + m0.lat + ',' + m0.lng + ');nwr["amenity"="townhall"](around:6000,' + m0.lat + ',' + m0.lng + '););out center 300;';
    const j = await overpass(q);
    if (!j) return null;
    const pts = j.elements.map((e) => ({ la: e.lat ?? e.center?.lat, ln: e.lon ?? e.center?.lon, name: e.tags?.name ?? '', place: !!e.tags?.place })).filter((p) => p.la !== undefined);
    const d0 = (p) => km(m0.lat, m0.lng, p.la, p.ln);
    const near = (a) => a.sort((x, y) => d0(x) - d0(y))[0];
    const strong = near(pts.filter((p) => p.place && STRONG.test(p.name)));
    const weak = near(pts.filter((p) => p.place));
    const hall = near(pts.filter((p) => !p.place && HALL.test(p.name)));
    const pick = strong ? [strong, 'downtown'] : hall ? [hall, 'city hall'] : weak ? [weak, 'quarter'] : null;
    const out = pick && d0(pick[0]) > 0.45 ? { lat: +pick[0].la.toFixed(5), lng: +pick[0].ln.toFixed(5), by: pick[1], name: pick[0].name, moved: +d0(pick[0]).toFixed(2) } : { lat: m0.lat, lng: m0.lng, by: 'given' };
    fs.writeFileSync(f, JSON.stringify(out));
    await sleep(800);
    return out;
  };
}
