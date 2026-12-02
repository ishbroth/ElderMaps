// Writes the pages that search engines read, into dist/ (run after the build; the deploy does this). The app itself is one page, so without these a search for a city or a
// famous building would never find ElderMaps. Each page is plain HTML with its own title, description, keywords, social card and structured data, and a button that opens the
// same place in the app:
//   /city/<id>/        one for every metro on the map: its realm name beside its real name, the realm it stands in, and its famous places
//   /place/<slug>/     one for every famous building with a story (a city quest): its lore name and story beside its real name
//   /cities/, /places/ and /places/<letter>/   the lists that link to all of the above
//   /sitemap.xml
//   npm run seo        (SEO_OUT=path to write somewhere else)

import fs from 'node:fs';
import path from 'node:path';
import { loreName, PROVINCES, type ProvinceId } from '../src/lib/lore';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = process.env.SEO_OUT ? path.resolve(process.env.SEO_OUT) : path.join(ROOT, 'dist');
const SITE = 'https://eldermaps.com';
const TODAY = new Date().toISOString().slice(0, 10);
const DATA = path.join(ROOT, 'public', 'data');

interface Metro { id: string; name: string; country: string; lat: number; lng: number; pop: number; radiusKm: number; places: number }
interface Quest { id: string; real: string; name: string; kind: string; lat: number; lng: number; lore: string }
const metros = JSON.parse(fs.readFileSync(path.join(DATA, 'metros-index.json'), 'utf8')) as Metro[];
const realms = JSON.parse(fs.readFileSync(path.join(DATA, 'metro-realms.json'), 'utf8')) as Record<string, ProvinceId>;
const cityLore = JSON.parse(fs.readFileSync(path.join(DATA, 'lore.json'), 'utf8')) as Record<string, string[]>;
const countries = new Intl.DisplayNames(['en'], { type: 'region' });
const countryName = (iso: string) => { try { return countries.of(iso) ?? iso; } catch { return iso; } };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugOf = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'place';
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');

const written: string[] = [];
function write(urlPath: string, html: string) {
  const dir = path.join(OUT, urlPath);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  written.push(urlPath.endsWith('/') ? urlPath : `${urlPath}/`);
}

const KEYWORDS = 'ElderMaps, Elder Scrolls map, Skyrim map, Oblivion map, Morrowind map, fantasy map of the real world, fantasy scavenger hunt, real world as a fantasy realm, explore your city as an Elder Scrolls province';
function page(o: { url: string; title: string; description: string; keywords: string; h1: string; body: string; ld?: object; app?: string }): string {
  const canonical = `${SITE}${o.url}`;
  const ld = o.ld ? `<script type="application/ld+json">${JSON.stringify(o.ld).replace(/</g, '\\u003c')}</script>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(cut(o.description, 300))}">
<meta name="keywords" content="${esc(o.keywords)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#0b0d10">
<meta property="og:type" content="website"><meta property="og:site_name" content="ElderMaps"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(cut(o.description, 200))}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${SITE}/icon-512.png">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${esc(o.title)}"><meta name="twitter:description" content="${esc(cut(o.description, 200))}">
${ld}
<style>body{margin:0;background:#0b0d10;color:#e9e4d4;font:17px/1.65 Georgia,'Times New Roman',serif}main{max-width:760px;margin:0 auto;padding:28px 20px 60px}a{color:#e0c47a}h1{font-weight:400;letter-spacing:.04em;line-height:1.25;margin:.2em 0 .1em;font-size:30px}h2{font-weight:400;letter-spacing:.14em;font-size:15px;text-transform:uppercase;color:#bfb89e;margin:30px 0 6px}.real{color:#bfb89e;font-style:italic;margin:0 0 18px}.brand{letter-spacing:.34em;font-size:13px;text-transform:uppercase;color:#bfb89e;text-decoration:none}.go{display:inline-block;margin:18px 0 8px;padding:12px 22px;background:#f2f2ee;color:#0c1014;text-decoration:none;letter-spacing:.18em;text-transform:uppercase;font:600 14px sans-serif}ul{padding-left:20px}li{margin:6px 0}small{color:#9a937c}</style>
</head><body><main>
<a class="brand" href="/">ElderMaps</a>
<h1>${esc(o.h1)}</h1>
${o.body}
<p><a class="go" href="${o.app ?? '/'}">Open it in ElderMaps</a></p>
<p><small>ElderMaps draws the real world as the Realm of Earthriel: every city, keep, ruin and landmark becomes a place in a fantasy map in the spirit of Skyrim, Oblivion and Morrowind, with its own name and story. Explore on foot, glimpse places as they might stand in the realm, and clear them of the creatures that hold them. <a href="/cities/">All cities</a> · <a href="/places/">All places</a> · An unofficial fan project, not affiliated with any game publisher or developer.</small></p>
</main></body></html>`;
}

const realmOf = (m: Metro): ProvinceId => realms[m.id] ?? 'cyrodiil';
const loreOfMetro = (m: Metro) => loreName(m.name, realmOf(m), { lat: m.lat, lng: m.lng });
const questFiles = new Map<string, Quest[]>();
for (const m of metros) {
  const f = path.join(DATA, 'cityquests', `${m.id}.json`);
  if (fs.existsSync(f)) { try { questFiles.set(m.id, (JSON.parse(fs.readFileSync(f, 'utf8')) as { quests: Quest[] }).quests.filter((q) => q.name && q.real && q.lore)); } catch { /* skip */ } }
}
const metroById = new Map(metros.map((m) => [m.id, m]));
const placeSlugs = new Map<string, string>();
const used = new Set<string>();
for (const [mid, quests] of questFiles) for (const q of quests) {
  let s = `${slugOf(q.real)}-${slugOf(metroById.get(mid)?.name ?? mid).slice(0, 24)}`, i = 1;
  while (used.has(s)) s = `${slugOf(q.real)}-${slugOf(metroById.get(mid)?.name ?? mid).slice(0, 24)}-${++i}`;
  used.add(s); placeSlugs.set(q.id, s);
}

// ---- the cities ----
for (const m of metros) {
  const prov = PROVINCES[realmOf(m)];
  const lore = loreOfMetro(m);
  const country = countryName(m.country);
  const quests = questFiles.get(m.id) ?? [];
  const lines = cityLore[`c:${m.name}:${(Math.round(m.lat * 1e4) / 1e4)}`];
  const story = lines?.length ? lines[hash(m.id) % lines.length].split('{n}').join(lore) : `${lore} is how the Realm of Earthriel remembers ${m.name}, ${country}: a settlement of ${prov.name}, ${prov.blurb.charAt(0).toLowerCase()}${prov.blurb.slice(1)}`;
  const list = quests.slice(0, 60).map((q) => `<li><a href="/place/${placeSlugs.get(q.id)}/">${esc(q.name)}</a> <small>(${esc(q.real)})</small></li>`).join('');
  write(`/city/${m.id}/`, page({
    url: `/city/${m.id}/`,
    title: `${lore} (${m.name}, ${country}): the ${prov.name} of Earthriel | ElderMaps`,
    description: `${lore} is ${m.name}, ${country}, drawn as a place in an Elder Scrolls style fantasy realm on ElderMaps. ${story}`,
    keywords: `${lore}, ${m.name}, ${m.name} fantasy map, ${m.name} Elder Scrolls, ${m.name} Skyrim, ${country}, ${prov.name}, ${KEYWORDS}`,
    h1: `${lore}`,
    body: `<p class="real">The realm's name for ${esc(m.name)}, ${esc(country)}</p><p>${esc(story)}</p>
<h2>The lands of ${esc(prov.name)}</h2><p>${esc(prov.name)} is ${esc(prov.real)} in the Realm of Earthriel. ${esc(prov.blurb)}</p>
${quests.length ? `<h2>Famous places of ${esc(lore)}</h2><ul>${list}</ul>${quests.length > 60 ? `<p><small>and ${quests.length - 60} more in the app</small></p>` : ''}` : ''}
<h2>Find it</h2><p>${esc(m.name)} lies at ${m.lat.toFixed(2)}°, ${m.lng.toFixed(2)}°. Walk its streets with auto-discover on, glimpse its places as they might stand in the realm, buy its Town Atlas to see every address dressed in the buildings of its land, and clear its dragons and foes for loot.</p>`,
    ld: { '@context': 'https://schema.org', '@type': 'Place', name: lore, alternateName: m.name, geo: { '@type': 'GeoCoordinates', latitude: m.lat, longitude: m.lng }, description: story, url: `${SITE}/city/${m.id}/` },
    app: `/?at=${m.lat.toFixed(4)},${m.lng.toFixed(4)},12`,
  }));
}

// ---- the famous places ----
const byLetter = new Map<string, { name: string; real: string; url: string; city: string }[]>();
for (const [mid, quests] of questFiles) {
  const m = metroById.get(mid); if (!m) continue;
  const prov = PROVINCES[realmOf(m)];
  const city = loreOfMetro(m);
  const country = countryName(m.country);
  for (const q of quests) {
    const slug = placeSlugs.get(q.id) as string;
    const url = `/place/${slug}/`;
    write(url, page({
      url,
      title: `${q.name} (${q.real}, ${m.name}) | ElderMaps`,
      description: `${q.name} is ${q.real} in ${m.name}, ${country}, as the Realm of Earthriel knows it. ${q.lore}`,
      keywords: `${q.name}, ${q.real}, ${m.name}, ${q.real} fantasy, ${q.real} Elder Scrolls, ${m.name} Skyrim, ${country}, ${KEYWORDS}`,
      h1: q.name,
      body: `<p class="real">In the real world: ${esc(q.real)}, ${esc(m.name)}, ${esc(country)}</p><p>${esc(q.lore)}</p>
<h2>Where it stands</h2><p>In ${esc(city)}, a settlement of ${esc(prov.name)}: <a href="/city/${m.id}/">more of ${esc(city)}</a>.</p>
<h2>In the game</h2><p>Visit it on foot to discover it, glimpse it as it might stand in the realm, and clear it of the creatures that hold it for the loot it keeps.</p>`,
      ld: { '@context': 'https://schema.org', '@type': 'Place', name: q.name, alternateName: q.real, geo: { '@type': 'GeoCoordinates', latitude: q.lat, longitude: q.lng }, description: q.lore, url: `${SITE}${url}`, containedInPlace: { '@type': 'Place', name: city, alternateName: m.name } },
      app: `/?at=${q.lat.toFixed(4)},${q.lng.toFixed(4)},17`,
    }));
    const L = (q.name.charAt(0).toLowerCase().match(/[a-z]/) ? q.name.charAt(0).toLowerCase() : '0');
    if (!byLetter.has(L)) byLetter.set(L, []);
    byLetter.get(L)!.push({ name: q.name, real: q.real, url, city });
  }
}

// ---- the lists ----
const byCountry = new Map<string, Metro[]>();
for (const m of metros) { const c = countryName(m.country); if (!byCountry.has(c)) byCountry.set(c, []); byCountry.get(c)!.push(m); }
write('/cities/', page({
  url: '/cities/', title: 'Every city of the Realm of Earthriel, by its real name | ElderMaps',
  description: `${metros.length} cities of the real world, each with its Elder Scrolls style realm name: find yours and see what it is called in Earthriel.`,
  keywords: `cities, real world cities fantasy names, ${KEYWORDS}`, h1: 'Every city of Earthriel',
  body: [...byCountry.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([c, list]) => `<h2>${esc(c)}</h2><ul>${list.sort((a, b) => b.pop - a.pop).map((m) => `<li><a href="/city/${m.id}/">${esc(loreOfMetro(m))}</a> <small>(${esc(m.name)})</small></li>`).join('')}</ul>`).join(''),
}));
const letters = [...byLetter.keys()].sort();
write('/places/', page({
  url: '/places/', title: 'Famous places of the Realm of Earthriel, by their real names | ElderMaps',
  description: 'The famous buildings and places of the real world as the Realm of Earthriel names and tells them: cathedrals, courts, towers, temples and taverns with their own stories.',
  keywords: `famous places, landmarks, ${KEYWORDS}`, h1: 'Famous places of Earthriel',
  body: `<p>Choose a letter:</p><p>${letters.map((l) => `<a href="/places/${l === '0' ? 'other' : l}/">${l === '0' ? 'other' : l.toUpperCase()}</a>`).join(' · ')}</p>`,
}));
for (const l of letters) {
  const list = byLetter.get(l)!.sort((a, b) => a.name.localeCompare(b.name));
  const slug = l === '0' ? 'other' : l;
  write(`/places/${slug}/`, page({
    url: `/places/${slug}/`, title: `Famous places of Earthriel: ${slug === 'other' ? 'other' : slug.toUpperCase()} | ElderMaps`,
    description: `Places of the Realm of Earthriel beginning with ${slug.toUpperCase()}, each beside its real-world name.`,
    keywords: `famous places, ${KEYWORDS}`, h1: `Places beginning with ${slug === 'other' ? 'other letters' : slug.toUpperCase()}`,
    body: `<ul>${list.map((p) => `<li><a href="${p.url}">${esc(p.name)}</a> <small>(${esc(p.real)}, ${esc(p.city)})</small></li>`).join('')}</ul>`,
  }));
}

// ---- the sitemap ----
const urls = ['/', ...written];
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log(`${written.length} pages written to ${OUT}`);
