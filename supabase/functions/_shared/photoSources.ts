// Where the photo of a place comes from, shared by the browser (is there a snapshot to unlock?) and the unlock-render function (the photo the render is made
// from), so both always find the same one. Only freely licensed pictures that may be adapted and used commercially are accepted (CC BY, CC BY-SA, CC0, public
// domain); the photographer is credited. In order of trust:
//   1. the image Wikidata lists for the place (property P18: the picture Wikipedia uses),
//   2. the lead picture of the place's English Wikipedia article,
//   3. the place's category on Wikimedia Commons (every photo in it is of the place),
//   4. a Commons photo taken at the spot whose title or description names the place,
//   5. Openverse (openverse.org), a search over openly licensed pictures from Flickr, Wikimedia and others, for names it can match.
// No Google imagery is ever used. This file uses only fetch, so it runs in the browser and in Deno.

export interface PhotoHit {
  imageUrl: string;
  title: string;
  author: string;
  license: string;
  pageUrl: string;
  source: 'wikidata' | 'wikipedia' | 'commons-category' | 'commons-near' | 'openverse' | 'commons-search' | 'mapillary';
}

export interface PhotoQuery {
  /** The Wikidata id (Q123) when the place has one. */
  entityId?: string;
  name: string;
  lat?: number;
  lng?: number;
  /** A city or town: the picture wanted is its skyline or a wide view, not a street corner. */
  city?: boolean;
  /** Throw (instead of answering null) when no photo was found AND a search was refused or failed, so the caller does not remember "no photo" for a hiccup. */
  throwOnFailure?: boolean;
}

const ALLOWED = /^(CC BY(?!-NC)(?!-ND)|CC BY-SA(?!-NC)|CC0|Public domain|PD)/i;
const FILLER = new Set(['the', 'and', 'of', 'at', 'in', 'on', 'a', 'an', 'inc', 'llc', 'ltd', 'co', 'company', 'corp', 'file', 'jpg', 'jpeg', 'png']);

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** The words of a name that tell places apart, lowercased: "Hyatt Regency Boston" becomes hyatt, regency, boston. */
function words(text: string): string[] {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !FILLER.has(w));
}

/** Does this photo's title (or description) say it is of this place? Most of the place's name has to appear in it. */
export function photoIsOf(placeName: string, photoText: string): boolean {
  const wanted = words(placeName);
  if (wanted.length === 0) return false;
  const have = new Set(words(photoText));
  const hits = wanted.filter((w) => have.has(w)).length;
  const hasLongHit = wanted.some((w) => w.length >= 5 && have.has(w));
  return hits / wanted.length >= 0.75 && hasLongHit;
}

type Headers = Record<string, string>;
interface CommonsPage {
  title?: string;
  imageinfo?: { thumburl?: string; descriptionurl?: string; mime?: string; thumbwidth?: number; thumbheight?: number; extmetadata?: Record<string, { value?: string }> }[];
}

const json = async (url: string, headers: Headers) => {
  let res = await fetch(url, { headers, signal: AbortSignal.timeout(9000) });
  // busy (rate limited): wait a little longer each time and ask again, up to three more times
  for (let wait = 1500; (res.status === 429 || res.status === 503) && wait <= 6000; wait *= 2) { await new Promise((r) => setTimeout(r, wait)); res = await fetch(url, { headers, signal: AbortSignal.timeout(9000) }); }
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
};

/** A Commons file page as a photo, if it is freely licensed and a JPEG or PNG (WebP is not offered by the thumbnails we ask for). */
function hitFromPage(page: CommonsPage, source: PhotoHit['source'], minWidth = 0): PhotoHit | null {
  const info = page.imageinfo?.[0];
  if (!info?.thumburl || !/^image\/(jpeg|png)$/.test(info.mime ?? '')) return null;
  if ((info.thumbwidth ?? 0) < minWidth) return null;
  const meta = info.extmetadata ?? {};
  const license = stripHtml(meta.LicenseShortName?.value ?? '');
  if (!ALLOWED.test(license)) return null;
  return {
    imageUrl: info.thumburl,
    title: stripHtml((page.title ?? 'Photo').replace(/^File:/, '').replace(/\.[a-z]+$/i, '')),
    author: stripHtml(meta.Artist?.value ?? 'Unknown photographer') || 'Unknown photographer',
    license,
    pageUrl: info.descriptionurl ?? 'https://commons.wikimedia.org',
    source,
  };
}

const COMMONS = 'https://commons.wikimedia.org/w/api.php?';
const imageinfo = { prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '1200' };
interface BigInfo { width?: number; height?: number }

async function commonsFile(file: string, source: PhotoHit['source'], headers: Headers): Promise<PhotoHit | null> {
  const data = await json(COMMONS + new URLSearchParams({ action: 'query', format: 'json', origin: '*', titles: `File:${file.replace(/^File:/, '')}`, ...imageinfo }), headers);
  const page = Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>)[0];
  return page ? hitFromPage(page, source) : null;
}

/** What Wikidata knows about a place: its Wikipedia article, its Commons category and where it is. */
async function entityFacts(entityId: string, headers: Headers): Promise<{ p18?: string; wiki?: string; wikis?: Record<string, string>; category?: string; lat?: number; lng?: number }> {
  const data = await json('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', ids: entityId, props: 'claims|sitelinks', format: 'json', origin: '*' }), headers);
  const entity = data.entities?.[entityId];
  const claim = (p: string) => entity?.claims?.[p]?.[0]?.mainsnak?.datavalue?.value;
  const coord = claim('P625') as { latitude?: number; longitude?: number } | undefined;
  const wikis: Record<string, string> = {};
  for (const [k, v] of Object.entries((entity?.sitelinks ?? {}) as Record<string, { title: string }>)) if (/^[a-z]{2,3}wiki$/.test(k) && k !== 'enwiki') wikis[k.replace(/wiki$/, '')] = v.title;
  return { p18: claim('P18') as string | undefined, wikis, wiki: entity?.sitelinks?.enwiki?.title as string | undefined, category: claim('P373') as string | undefined, lat: coord?.latitude, lng: coord?.longitude };
}

/** The lead picture of the English Wikipedia article, if it lives on Commons (so it is freely licensed). */
async function wikipediaLead(title: string, headers: Headers): Promise<PhotoHit | null> {
  const summary = await json('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')), headers);
  const source = (summary.originalimage?.source ?? '') as string;
  if (!/upload\.wikimedia\.org\/wikipedia\/commons\//.test(source)) return null; // images on the English Wikipedia itself are often non-free
  const file = decodeURIComponent(source.split('/').pop() ?? '');
  return file ? commonsFile(file, 'wikipedia', headers) : null;
}

/** The photos in the place's Commons category: the first freely licensed landscape-ish one of decent size. */
async function commonsCategory(category: string, headers: Headers): Promise<PhotoHit | null> {
  const data = await json(COMMONS + new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'categorymembers', gcmtitle: `Category:${category.replace(/^Category:/, '')}`, gcmtype: 'file', gcmlimit: '40', ...imageinfo,
  }), headers);
  for (const page of Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>)) {
    const info = page.imageinfo?.[0];
    if ((info?.thumbwidth ?? 0) < 800 || (info?.thumbheight ?? 0) < 500) continue;
    const hit = hitFromPage(page, 'commons-category', 800);
    if (hit) return hit;
  }
  return null;
}

async function commonsNear(lat: number, lng: number, name: string, headers: Headers): Promise<PhotoHit | null> {
  const data = await json(COMMONS + new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: '300', ggslimit: '30', ggsnamespace: '6', ...imageinfo,
  }), headers);
  for (const page of Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>)) {
    const meta = page.imageinfo?.[0]?.extmetadata ?? {};
    const text = `${page.title ?? ''} ${stripHtml(meta.ImageDescription?.value ?? '')} ${stripHtml(meta.ObjectName?.value ?? '')}`;
    if (!photoIsOf(name, text) || NOT_OUTSIDE.test(page.title ?? "") || /(view (from|of|toward|towards|across)|seen from|from (the )?(top|atop|inside|window|observation)|looking (at|from|toward))/i.test(page.title ?? "")) continue; // not a picture taken from it
    const hit = hitFromPage(page, 'commons-near', 600);
    if (hit) return hit;
  }
  return null;
}

/** Openverse: openly licensed pictures from many sources. Only licenses that allow adapting and commercial use are asked for. */
async function openverse(name: string, headers: Headers): Promise<PhotoHit | null> {
  const data = await json('https://api.openverse.org/v1/images/?' + new URLSearchParams({ q: name, license_type: 'commercial,modification', page_size: '15', mature: 'false' }), headers);
  for (const r of (data.results ?? []) as { title?: string; url?: string; creator?: string; license?: string; license_version?: string; foreign_landing_url?: string; width?: number; height?: number; tags?: { name: string }[] }[]) {
    if (!r.url || (r.width ?? 0) < 800 || (r.height ?? 0) < 500) continue;
    const text = `${r.title ?? ''} ${(r.tags ?? []).map((t) => t.name).join(' ')}`;
    if (!photoIsOf(name, r.title ?? text)) continue;
    const kind = (r.license ?? '').toLowerCase();
    const license = kind === 'cc0' ? 'CC0' : kind === 'pdm' ? 'Public domain' : kind === 'by' || kind === 'by-sa' ? `CC ${kind.toUpperCase()} ${r.license_version ?? ''}`.trim() : '';
    if (!license || !ALLOWED.test(license)) continue;
    return { imageUrl: r.url, title: r.title ?? name, author: r.creator ?? 'Unknown photographer', license, pageUrl: r.foreign_landing_url ?? r.url, source: 'openverse' };
  }
  return null;
}

// ---- cities: a skyline, found where Commons keeps skylines ----

/** The Wikidata item for a place by name and position (the nearest of the items that carry that name), with what it knows of its pictures. */
async function entityByName(name: string, lat: number | undefined, lng: number | undefined, headers: Headers, maxKm = 40): Promise<{ id: string; p18?: string; category?: string; wikis: Record<string, string> } | null> {
  const found = await json('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbsearchentities', search: name, language: 'en', type: 'item', limit: '10', format: 'json', origin: '*' }), headers);
  const ids = ((found.search ?? []) as { id: string }[]).map((x) => x.id);
  if (ids.length === 0) return null;
  const data = await json('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', ids: ids.join('|'), props: 'claims|sitelinks', format: 'json', origin: '*' }), headers);
  let best: { id: string; p18?: string; category?: string; wikis: Record<string, string>; d: number } | null = null;
  for (const id of ids) {
    const e = data.entities?.[id];
    const c = e?.claims?.P625?.[0]?.mainsnak?.datavalue?.value as { latitude?: number; longitude?: number } | undefined;
    if (!e || !c || c.latitude === undefined || c.longitude === undefined) continue;
    const d = lat === undefined || lng === undefined ? 0 : Math.hypot((c.latitude - lat) * 111, (c.longitude - lng) * 111 * Math.cos((lat * Math.PI) / 180));
    if (d > maxKm) continue;
    // a city, not a street or a school that happens to share the name: it has a Wikipedia article and a population
    const hasWiki = !!e.sitelinks?.enwiki;
    const score = d - (hasWiki ? 100 : 0) - (e.claims?.P1082 ? 50 : 0);
    if (!best || score < best.d) {
      const wikis: Record<string, string> = {};
      for (const [k, v] of Object.entries((e.sitelinks ?? {}) as Record<string, { title: string }>)) if (/^[a-z]{2,3}wiki$/.test(k)) wikis[k.replace(/wiki$/, '')] = v.title;
      best = { id, p18: e.claims?.P18?.[0]?.mainsnak?.datavalue?.value as string | undefined, category: e.claims?.P373?.[0]?.mainsnak?.datavalue?.value as string | undefined, wikis, d: score };
    }
  }
  return best;
}

/** How good a Commons file is as the picture of a city: wide, large, a skyline or panorama by name, a quality or featured picture, and not a map, a flag or a collage. */
function skylineScore(page: CommonsPage & { imageinfo?: (NonNullable<CommonsPage['imageinfo']>[number] & BigInfo)[] }): number {
  const info = page.imageinfo?.[0];
  if (!info || !/^image\/(jpeg|png)$/.test(info.mime ?? '')) return -1e9;
  const w = info.width ?? 0, h = info.height ?? 1, aspect = w / h;
  if (w < 1800 || aspect < 1.25 || aspect > 3.4) return -1e9;
  const title = (page.title ?? '').replace(/^File:/, '');
  if (/\b(map|flag|coat of arms|logo|diagram|plan|collage|montage|poster|stamp|seal|banner|icon|locator|location|aerial map)\b/i.test(title)) return -1e9;
  const cats = stripHtml(info.extmetadata?.Categories?.value ?? '');
  let score = 0;
  if (/skyline|cityscape|skyscrapers/i.test(title)) score += 4;
  else if (/panorama/i.test(title)) score += 2;
  else if (/\b(view|downtown|from|overlooking|city)\b/i.test(title)) score += 1.5;
  if (!/skyline|cityscape|skyscrapers/i.test(title) && /(garden|gardens|park|museum|church|cathedral|bridge|station|street|road|square|market|temple|mosque|palace|castle|hotel|school|university|stadium|harbou?r|beach|lake)/i.test(title)) score -= 3;
  if (/featured pictures/i.test(cats)) score += 3;
  if (/quality images/i.test(cats)) score += 2;
  if (/\b(night|nightfall|dusk|twilight)\b/i.test(title)) score -= 0.5;
  if (/\b(from space|satellite|iss)\b/i.test(title)) score -= 6;
  score -= Math.abs(aspect - 1.8) * 1.2;
  score += Math.log10(w) * 1.2;
  return score;
}

/** Titles that are never a picture of a city as a whole: maps, people, animals, objects, signs, interiors, single buildings. */
const NOT_A_CITY = /(locator|location|prefecture|administrative|division|district|province|map|harita|flag|logo|lambang|wallpaper|montage|collage|statue|mural|portrait|man|men|woman|women|boy|girl|people|police|president|secretary|zoo|monkeys?|cat|bird|heron|fish|plaque|market|store|shop|restaurant|airport|aeroport|aéroport|museum|mosque|temple|church|castle|slott|arch|bridge|bus|stops?|taxi|car|show|photoshoot|trails|code|screen|formation|tours|pakora|mansion|guard|jalan|road|highway|station|railway|hotel|school|college|stadium|courthouse|capitol|palace|assembly)|.svg|^File:/i;

/** The best skyline or wide view of a city: from its skyline, panorama and cityscape categories on Commons, else its Wikidata picture, else the lead of its articles. */
async function cityPhoto(name: string, lat: number | undefined, lng: number | undefined, headers: Headers): Promise<PhotoHit | null> {
  const ent = await entityByName(name, lat, lng, headers);
  const cats = new Set<string>([`Skyline of ${name}`, `${name} skyline`, `Skylines of ${name}`, `Panoramas of ${name}`, `Panorama of ${name}`, `Cityscapes of ${name}`, `Views of ${name}`]);
  if (ent?.category) {
    cats.add(ent.category);
    // the subcategories of its own category that hold skylines and panoramas
    try {
      const sub = await json(COMMONS + new URLSearchParams({ action: 'query', format: 'json', origin: '*', list: 'categorymembers', cmtitle: `Category:${ent.category}`, cmtype: 'subcat', cmlimit: '200' }), headers);
      for (const m of (sub.query?.categorymembers ?? []) as { title: string }[]) if (/skyline|panorama|cityscape|views? of|view from/i.test(m.title)) cats.add(m.title.replace(/^Category:/, ''));
    } catch { /* the guessed names still stand */ }
  }
  let best: { page: CommonsPage; score: number } | null = null as { page: CommonsPage; score: number } | null;
  const cands: { page: CommonsPage; score: number }[] = [];
  const consider = (page: CommonsPage, bonus: number) => {
    if (!hitFromPage(page, 'commons-category', 800)) return; // freely licensed, a JPEG or PNG
    if ((NOT_A_CITY.test((page.title ?? '').replace(/^File:/, '')) && !/skyline|cityscape|skyscraper|panorama/i.test(page.title ?? '')) || NOT_OUTSIDE.test(page.title ?? '') || /(nissan|gt-r|toyota|honda|bmw|airlines?|heron|bird|donation|rathaus|museum|station|division|prefecture|atlas|hand-?colou?red)/i.test(page.title ?? '')) return;
    const sc = skylineScore(page as never) + bonus;
    cands.push({ page, score: sc });
    if (!best || sc > best.score) best = { page, score: sc };
  };
  const bestScore = () => (best ? (best as { score: number }).score : -1e9);
  // 1. Commons' own search for "<city> skyline", "<city> panorama" and "<city> cityscape": the best-known pictures come first
  for (const word of ['skyline', 'panorama', 'cityscape', 'skyscrapers', 'downtown', 'aerial']) {
    if (bestScore() >= 5) break; // a clear skyline is found: no more asking

    try {
      const data = await json(COMMONS + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: '"' + name + '" ' + word + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: '30', ...imageinfo }), headers);
      const first = name.split(/[ ,-]/).sort((x, y) => y.length - x.length)[0].toLowerCase();
      for (const page of Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>)) {
        const t = (page.title ?? '').replace(/^File:/, '').toLowerCase();
        if (!t.includes(first)) continue; // its name must name the city
        consider(page, 1);
      }
    } catch { /* the categories follow */ }
  }
  // 1b. nothing yet: the plainer words a city's pictures are named with
  if (bestScore() < 1.2) for (const word of ['city', 'centre', 'view', 'town']) {
    if (bestScore() >= 1.2) break;
    try {
      const data = await json(COMMONS + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: '"' + name + '" ' + word + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: '30', ...imageinfo }), headers);
      const first = name.split(/[ ,-]/).sort((x, y) => y.length - x.length)[0].toLowerCase();
      for (const page of Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>)) { if (!(page.title ?? '').toLowerCase().includes(first)) continue; consider(page, 0); }
    } catch { /* the categories follow */ }
  }
  // 2. the skyline and panorama categories
  if (bestScore() < 5) {
    for (const cat of [...cats].slice(0, 6)) {
      let data;
      try { data = await json(COMMONS + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'categorymembers', gcmtitle: 'Category:' + cat, gcmtype: 'file', gcmlimit: '200', ...imageinfo }), headers); } catch { continue; }
      for (const page of Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>)) consider(page, /skyline|panorama|cityscape/i.test(cat) ? 1.5 : 0);
      if (bestScore() > 6) break;
    }
  }
  // the best few are LOOKED AT (not just read by their names): the one that really shows the city's skyline, towers or an aerial or panoramic view of it is taken
  const seen = await visionPick(name, cands, headers);
  if (seen) return seen;
  // only a picture that is a skyline or panorama by name (or a featured one) is taken at once; otherwise the city's own article pictures are tried first
  if (bestScore() >= 1.2) return hitFromPage((best as { page: CommonsPage }).page, 'commons-category', 800);
  if (ent?.p18) { const hit = await commonsFile(ent.p18, 'wikidata', headers).catch(() => null); if (hit && !NOT_A_CITY.test(hit.title) && (await looksLikeCity(hit.imageUrl, name, headers)) !== false) return hit; }
  for (const [lang, title] of Object.entries(ent?.wikis ?? {}).sort((a, b) => (a[0] === 'en' ? -1 : b[0] === 'en' ? 1 : 0)).slice(0, 8)) {
    const hit = await wikiLeadIn(lang, title, headers).catch(() => null);
    if (hit && !NOT_A_CITY.test(hit.title) && (await looksLikeCity(hit.imageUrl, name, headers)) !== false) return hit;
  }
  return bestScore() > 0 ? hitFromPage((best as { page: CommonsPage }).page, 'commons-category', 800) : null;
}

/** A picture's bytes as base64 (a small thumbnail), for the model to look at. */
async function pictureData(url: string, headers: Headers): Promise<string | null> {
  try {
    const r = await fetch(url, { headers });
    if (!r.ok) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 3_000_000) return null;
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(bin);
  } catch { return null; }
}
async function askVision(parts: unknown[]): Promise<string | null> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return null;
  const model = Deno.env.get('GEMINI_VISION_MODEL') ?? 'gemini-2.5-flash';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0, maxOutputTokens: 20 } }) });
    if (!r.ok) return null;
    const j = await r.json();
    return ((j.candidates?.[0]?.content?.parts?.[0]?.text ?? '') as string).trim();
  } catch { return null; }
}
/** Does this picture show the city itself (its skyline or towers, or an aerial or panoramic view of it)? null when it could not be asked. */
async function looksLikeCity(url: string, name: string, headers: Headers): Promise<boolean | null> {
  const data = await pictureData(url, headers);
  if (!data) return null;
  const a = await askVision([{ inlineData: { mimeType: 'image/jpeg', data } }, { text: `Is this a photograph of the city of ${name} as a whole: its skyline, its tall buildings or downtown, or a wide aerial or panoramic view of the city (NOT a person, a close-up, an object, an interior, a street scene of one building, a landscape or an animal)? Answer only YES or NO.` }]);
  if (!a) return null;
  return /^yes/i.test(a);
}
/** Of the best-scored candidates, the one the model says shows the city best (a skyline, towers, or a wide view of it); null when none is good enough or it could not be asked. */
async function visionPick(name: string, cands: { page: CommonsPage; score: number }[], headers: Headers): Promise<PhotoHit | null> {
  const seen = new Set<string>();
  const list = [...cands].sort((a, b) => b.score - a.score).filter((c) => { const t = c.page.title ?? ''; if (seen.has(t)) return false; seen.add(t); return !!hitFromPage(c.page, 'commons-category', 800); }).slice(0, 6);
  if (list.length === 0) return null;
  const parts: unknown[] = [];
  let n = 0;
  const used: { page: CommonsPage; n: number }[] = [];
  for (const c of list) {
    const hit = hitFromPage(c.page, 'commons-category', 800);
    const data = hit ? await pictureData(hit.imageUrl, headers) : null;
    if (!data) continue;
    n++; used.push({ page: c.page, n });
    parts.push({ text: `Picture ${n}:` }, { inlineData: { mimeType: 'image/jpeg', data } });
  }
  if (used.length === 0) return null;
  parts.push({ text: `These are photographs that may show the city of ${name}. Which ONE is the best picture of the city as a whole: its skyline, its tall buildings or downtown, or a wide aerial or panoramic view of it, clear and well lit, in daylight or at a handsome dusk (not a person, a close-up, a single building seen from the street, an interior, a landscape, an animal or a map)? Answer only with its number, or 0 if none of them show the city.` });
  const a = await askVision(parts);
  if (!a) return null;
  const pick = Number((a.match(/\d+/) ?? ['0'])[0]);
  const chosen = used.find((u) => u.n === pick);
  return chosen ? hitFromPage(chosen.page, 'commons-category', 800) : null;
}

/** The lead picture of an article in any language's Wikipedia, if it lives on Commons. */
async function wikiLeadIn(lang: string, title: string, headers: Headers): Promise<PhotoHit | null> {
  const summary = await json(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/` + encodeURIComponent(title.replace(/ /g, '_')), headers);
  const source = (summary.originalimage?.source ?? '') as string;
  if (!/upload\.wikimedia\.org\/wikipedia\/commons\//.test(source)) return null;
  const file = decodeURIComponent(source.split('/').pop() ?? '');
  return file ? commonsFile(file, 'wikipedia', headers) : null;
}

/** Titles that are not a picture of the place's outside: rooms, notices, vehicles, events. */
const NOT_OUTSIDE = new RegExp('\\b(inside|interior|interieur|room|lobby|corridor|notice|board|tank|exhibit|exhibition|meeting|awareness|award|conference|ceremony|ticket|menu|plane|airbus|boeing|aircraft|airliner|flight|bus|train|locomotive|truck|taxi|car|cars|portrait|selfie|group|map|plan|logo|flag|poster|sign|signage)\\b', 'i');

/** Commons' own text search: a file whose name carries the place's name. */
async function commonsSearch(name: string, headers: Headers): Promise<PhotoHit | null> {
  const data = await json(COMMONS + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: `${name} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '20', ...imageinfo }), headers);
  const pages = Object.values((data.query?.pages ?? {}) as Record<string, CommonsPage>);
  let best: { page: CommonsPage; score: number } | null = null;
  for (const page of pages) {
    const meta = page.imageinfo?.[0]?.extmetadata ?? {};
    if (!photoIsOf(name, `${page.title ?? ''} ${stripHtml(meta.ObjectName?.value ?? '')}`)) continue;
    if (NOT_OUTSIDE.test(page.title ?? "")) continue;
    if (!hitFromPage(page, 'commons-search', 800)) continue;
    const sc = skylineScore(page as never) + 8;
    if (!best || sc > best.score) best = { page, score: sc };
  }
  return best ? hitFromPage(best.page, 'commons-search', 800) : null;
}

/** Mapillary: street-level photographs shared under CC BY-SA, taken all over the world (used only when a token is set, as a last resort before Street View). */
async function mapillary(lat: number, lng: number, headers: Headers): Promise<PhotoHit | null> {
  const token = (globalThis as { Deno?: { env: { get: (k: string) => string | undefined } } }).Deno?.env.get('MAPILLARY_TOKEN');
  if (!token) return null;
  const d = 0.0006;
  const data = await json('https://graph.mapillary.com/images?' + new URLSearchParams({ access_token: token, fields: 'id,thumb_2048_url,captured_at,creator,is_pano', bbox: `${lng - d},${lat - d},${lng + d},${lat + d}`, limit: '20' }), headers);
  const imgs = ((data.data ?? []) as { id: string; thumb_2048_url?: string; creator?: { username?: string }; is_pano?: boolean; captured_at?: number }[]).filter((i) => i.thumb_2048_url && !i.is_pano).sort((a, b) => (b.captured_at ?? 0) - (a.captured_at ?? 0));
  const pick = imgs[0];
  return pick ? { imageUrl: pick.thumb_2048_url as string, title: 'Street-level photograph', author: pick.creator?.username ?? 'A Mapillary contributor', license: 'CC BY-SA 4.0', pageUrl: `https://www.mapillary.com/app/?pKey=${pick.id}`, source: 'mapillary' } : null;
}

/** The best freely licensed photo of a place, or null. Each source that fails or has nothing hands over to the next. */
/** Cities whose automatic picture was not a good one: the photograph to use instead (a Commons file; all of them freely licensed). */
const PHOTO_PICKS: Record<string, [string, number, number]> = {
  'san jose': ['SJPan.jpg', 37.34, -121.89],
  paris: ['Front de Seine - Paris 15.jpg', 48.86, 2.35],
  'buenos aires': ['9 de julio (Buenos Aires).JPG', -34.6, -58.4],
  montevideo: ['The City (198895997) (cropped).jpg', -34.9, -56.19],
  lima: ['Ciudad De Lima.jpg', -12.05, -77.04],
  johannesburg: ['Johannesburg Skyline.jpg', -26.2, 28.04],
  'cape town': ['Cape Town City DSC 3621 (cropped).jpg', -33.93, 18.42],
  santiago: ['Santiago de Chile, Desde Cerro San Cristóbal (cropped panorama).jpg', -33.45, -70.67],
  nuuk: ['Nuuk Panorama image.jpg', 64.18, -51.73],
  miami: ['Miami Sunset (45863661094).jpg', 25.77, -80.19],
  chicago: ['Chicago Skyline in April 2024 b.jpg', 41.9, -87.6],
  'los angeles': ['Los Angeles with Mount Baldy.jpg', 34.05, -118.24],
  seattle: ['Seattle Downtown Aerial, July 2025 (zoomed and perspective corrected).jpg', 47.6, -122.33],
  portland: ['Portland Oregon Aerial, June 2025.jpg', 45.52, -122.68],
  'san francisco': ['View of San Francisco from Ina Coolbrith Park-01445.jpg', 37.77, -122.42],
  sacramento: ['Sacramento, CA skyline (cropped).jpg', 38.58, -121.49],
  'san jose': ['SJ skyline at night horizontal.jpg', 37.34, -121.89],
  oakland: ['Oakland skyline view from the hills.jpg', 37.8, -122.27],
  fresno: ['Fresno Skyline (2).jpg', 36.74, -119.79],
  bakersfield: ['2008-0621-Bakersfield-pan (cropped).JPG', 35.37, -119.02],
  stockton: ['Aerial view of Stockton, California skyline.jpg', 37.96, -121.29],
  'san diego': ['San Diego skyline 18 (cropped).jpg', 32.72, -117.16],
  tijuana: ['Tijuana skyline.jpg', 32.51, -117.04],
  vancouver: ['Skyline of Vancouver, Canada.jpg', 49.28, -123.12],
  calgary: ['Downtown Calgary 2020-4.jpg', 51.05, -114.07],
  edmonton: ['Edmonton Skyline from 106 Street Lookout 2019.jpg', 53.55, -113.49],
  anchorage: ['Anchorage on an April evening.jpg', 61.22, -149.9],
  'salt lake city': ['SLC Skyline 2024.jpg', 40.76, -111.89],
  phoenix: ['Downtown Phoenix Aerial Looking Northeast.jpg', 33.45, -112.07],
  tucson: ['View of Tucson from Sentinel Peak 2.jpg', 32.22, -110.97],
  denver: ['Denver, Colorado skyline (cropped 3x5).jpg', 39.74, -104.99],
  'colorado springs': ['Colorado Springs, Colorado (cropped).jpg', 38.83, -104.82],
  albuquerque: ['Albuquerque, New Mexico skyline.jpg', 35.08, -106.65],
  houston: ['Buildings-city-houston-skyline-1870617.jpg', 29.76, -95.37],
  'el paso': ['El Paso Cityscape (cropped).jpg', 31.76, -106.49],
  'san antonio': ['Downtown San Antonio view from The Tower of the Americas.jpg', 29.42, -98.49],
  dallas: ['Dallas Texas skyline from Reunion Tower September 2025 (cropped).png', 32.78, -96.8],
  'fort worth': ['Fort Worth Intermodal Transportation Center cropped.jpg', 32.75, -97.33],
  austin: ['Skyline of Austin, Texas (cropped).jpg', 30.27, -97.74],
  amarillo: ['Amarillo Texas Downtown.jpg', 35.22, -101.83],
  lubbock: ['Lubbock Skyline.jpg', 33.58, -101.86],
  tulsa: ['Tulsa skyline aerial, April 2023.jpg', 36.15, -95.99],
  'oklahoma city': ['Oklahoma City downtown skyline May 2024 (cropped).jpg', 35.47, -97.52],
  wichita: ['Wichita, Kansas skyline.jpg', 37.69, -97.34],
  topeka: ['Topeka, Kansas.JPG', 39.05, -95.68],
  'kansas city': ['Downtown - panoramio (15).jpg', 39.1, -94.58],
  omaha: ['Omaha, Nebraska.jpg', 41.26, -95.93],
  lincoln: ['Lincoln, Nebraska skyline.jpg', 40.81, -96.7],
  'sioux falls': ['Downtown and Falls Park 03-16-24.jpg', 43.55, -96.7],
  "fargo": ['Downtown Fargo Aerial - Facing Southeast (51009704407).jpg', 46.88, -96.79],
  "minneapolis": ['Minneapolis Skyline looking south.jpg', 44.98, -93.26],
  "saint paul": ['Saint Paul, Minnesota (cropped) (cropped102).jpg', 44.94, -93.09],
  "st. paul": ['Saint Paul, Minnesota (cropped) (cropped102).jpg', 44.94, -93.09],
  "des moines": ['Morning Skyline - Des Moines, Iowa - Winter on the Des Moines River (24805016620) (cropped).jpg', 41.6, -93.61],
  "rapid city": ['Rapid City Skyline (2022).jpg', 44.08, -103.23],
  "cedar falls": ['Downtown Cedar Falls IA pic1.JPG', 42.53, -92.45],
  "cedar rapids": ['Cedar Rapids Skyline (2022).jpg', 42, -91.64],
  "milwaukee": ['Milwaukee June 2026 (cropped).jpg', 43.04, -87.91],
  "madison": ['Aerial View of Campus, with Helen C. White Hall in foreground (14070186173).jpg', 43.07, -89.4],
  "rockford": ['East State Street in downtown Rockford.jpg', 42.27, -89.09],
  "peoria": ['Peoria Illinois Skyline (cropped) (cropped).jpg', 40.69, -89.59],
  "green bay": ['Downtown Green Bay CityDeck along the Fox River.jpg', 44.52, -88.02],
  "st. louis": ['Gateway Arch - St. Louis - Missouri (17275578342).jpg', 38.63, -90.2],
  "saint louis": ['Gateway Arch - St. Louis - Missouri (17275578342).jpg', 38.63, -90.2],
  "little rock": ['Little Rock, Arkansas skyline.jpg', 34.75, -92.29],
  shreveport: ['Shreveport LA, USA - panoramio (6).jpg', 32.52, -93.75],
  "baton rouge": ['Downtown Baton Rouge, Louisiana from Tiger Stadium (LSU).jpg', 30.45, -91.19],
  "new orleans": ['New Orleans skyline-02 (cropped).jpg', 29.95, -90.07],
  jackson: ['JacksonMS Downtown Panorama.jpg', 32.3, -90.18],
  memphis: ['Memphis, TN skyline along the Mississippi River (cropped).jpg', 35.15, -90.05],
  nashville: ['Nashville from Cumberland River September 2026 005.jpg', 36.16, -86.78],
  knoxville: ['Knoxville, Tennessee (2024).jpg', 35.96, -83.92],
  chattanooga: ['Chattanooga, Tennessee (2023).jpg', 35.05, -85.31],
  birmingham: ['Birmingham, Alabama.jpg', 33.52, -86.8],
  montgomery: ['Aerial view of Montgomery, Alabama LCCN2011646683.jpg', 32.37, -86.3],
  mobile: ['Mobile, Alabama skyline.jpg', 30.69, -88.04],
  tallahassee: ['Downtown Tallahassee 2023.png', 30.44, -84.28],
  huntsville: ['Huntsville, Alabama (2023).jpg', 34.73, -86.59],
  louisville: ['Louisville Skyline.jpg', 38.25, -85.76],
  cincinnati: ['Downtown Cincinnati viewed from Devou Park.jpg', 39.13, -84.51],
  cleveland: ['Cleveland skyline from Lakewood Park, January 2026.jpg', 41.5, -81.69],
  detroit: ['Detroit Skyline from Windsor 2025-09-01.jpg', 42.33, -83.05],
  indianapolis: ['Indianapolis-1872529 1920 (cropped).jpg', 39.77, -86.16],
  lexington: ['LexingtonDowntown.JPG', 38.04, -84.5],
  "grand rapids": ['Grand Rapids, Michigan skyline May 2022.jpg', 42.96, -85.67],
  lansing: ['Lansing Skyline 2022.jpg', 42.73, -84.55],
  toledo: ['Toledo skyline on the Maumee River (53867786760) (cropped).jpg', 41.65, -83.54],
  dayton: ['Dayton Skyline - Sunset September 2022 (cropped).jpg', 39.76, -84.19],
  "fort wayne": ['Downtown Fort Wayne, Indiana Skyline from Old Fort, May 2014.jpg', 41.08, -85.14],
  "south bend": ['Downtown South Bend.jpg', 41.68, -86.25],
  kalamazoo: ['Kalamazoo.jpg', 42.29, -85.59],
  evansville: ['EvansvilleSkyline.jpg', 37.97, -87.57],
  akron: ['Akron Skyline from Green Street Stadium.jpg', 41.08, -81.52],
  pittsburgh: ['Duquesne Incline (50076338942) (cropped).jpg', 40.44, -80],
  philadelphia: ['Philadelphia skyline 20240528 (cropped 2-1).jpg', 39.95, -75.17],
  norfolk: ['Downtown Norfolk during the day 2.jpg', 36.85, -76.29],
  "virginia beach": ['Virginia Beach - panoramio.jpg', 36.85, -75.98],
  richmond: ['A downtown view of Richmond, VA.jpg', 37.54, -77.44],
  charlotte: ['Uptown Charlotte 2018 taking by DJI Phantom 4 pro.jpg', 35.23, -80.84],
  "winston-salem": ['Winston-Salem skyline.jpg', 36.1, -80.24],
  "winston salem": ['Winston-Salem skyline.jpg', 36.1, -80.24],
  raleigh: ['Raleigh Skyline.jpg', 35.78, -78.64],
  durham: ['Skyline Panorama of Durham, North Carolina.jpg', 35.99, -78.9],
  greensboro: ['Greensboro Skyline.jpg', 36.07, -79.79],
  columbia: ['Fall skyline of Columbia SC from Arsenal Hill.jpg', 34, -81.03],
  charleston: ['Rainbow Row Panorama.jpg', 32.78, -79.93],
  savannah: ['Savannah river street.jpg', 32.08, -81.09],
  atlanta: ['A2ATL20250614-0721 (cropped).jpg', 33.75, -84.39],
  augusta: ['Augusta, GA Downtown Skyline 2017.jpg', 33.47, -81.97],
  jacksonville: ['Jacksonville skyline.jpg', 30.33, -81.66],
  orlando: ['Orlando, Florida (cropped).jpg', 28.54, -81.38],
  tampa: ['Downtown Tampa, Florida.jpg', 27.95, -82.46],
  "st petersburg": ['Spb 06-2017 img20 StMichael Castle (cropped).jpg', 59.94, 30.31],
  "st. petersburg": ['Spb 06-2017 img20 StMichael Castle (cropped).jpg', 59.94, 30.31],
  "saint petersburg": ['Spb 06-2017 img20 StMichael Castle (cropped).jpg', 59.94, 30.31],
  "fort lauderdale": ['Skyline of Fort Lauderdale, Nov-15.jpg', 26.12, -80.14],
  washington: ['Washington, D.C. - 2007 aerial view.jpg', 38.9, -77.04],
  baltimore: ['Baltimore, Maryland skyline (cropped).jpg', 39.29, -76.61],
  newark: ['Newark October 2016 panorama.jpg', 40.74, -74.17],
  boston: ['Boston - panoramio (23).jpg', 42.36, -71.06],
  buffalo: ['Buffalo, NY skyline.jpg', 42.89, -78.88],
  allentown: ['Allentown, Pennsylvania (cropped).jpg', 40.6, -75.47],
  rochester: ['Downtown Rochester, NY HDR by patrickashley.jpg', 43.16, -77.61],
  syracuse: ['Syracuse, New York skyline (cropped).jpg', 43.05, -76.15],
  hartford: ['Hartford, CT skyline (cropped).jpg', 41.76, -72.67],
  "new haven": ['New Haven, Connecticut skyline (cropped).jpg', 41.31, -72.92],
  providence: ['Providence RI skyline.jpg', 41.82, -71.41],
  mississauga: ['Skyline of Mississauga (cropped).jpg', 43.59, -79.64],
  hamilton: ['View to Hamilton from the Mountain (6577549603).jpg', 43.26, -79.87],
  regina: ['Regina, Saskatchewan.jpg', 50.45, -104.62],
  saskatoon: ['Saskatoon, Saskatchewan.jpg', 52.13, -106.67],
  winnipeg: ['Winnipeg, Manitoba.jpg', 49.9, -97.14],
  london: ['London Ontario Skyline 2017 (cropped).jpg', 42.98, -81.25],
  kitchener: ['Kitchener, Ontario.jpg', 43.45, -80.49],
  toronto: ['Toronto Skyline from Snake Island, September 11 2026 (01).jpg', 43.65, -79.38],
  "quebec city": ['Quebec City in September 2026.jpg', 46.81, -71.21],
  "québec": ['Quebec City in September 2026.jpg', 46.81, -71.21],
  quebec: ['Quebec City in September 2026.jpg', 46.81, -71.21],
  ottawa: ['Confederation Building, Ottawa.jpg', 45.42, -75.7],
  montreal: ['Montreal, Quebec skyline.jpg', 45.5, -73.57],
  "montréal": ['Montreal, Quebec skyline.jpg', 45.5, -73.57],
  halifax: ['Halifax Harbour Sunset Skyline, Nova Scotia (24237034620).jpg', 44.65, -63.58],
  honolulu: ['2022 Views from Diamond Head 02.jpg', 21.31, -157.86],
  'new york city': ['View of Empire State Building from Rockefeller Center New York City dllu (cropped).jpg', 40.7, -74],
  "tokyo": ['Skyscrapers of Shinjuku 2009 January.jpg', 35.69, 139.69],
  "shanghai": ['Huangpu Park 20124-Shanghai (32208802494).jpg', 31.23, 121.49],
  "osaka": ['Skyline view of Osaka.jpg', 34.7, 135.5],
  "casablanca": ['Casa finance city 6 (cropped).jpg', 33.57, -7.59],
  "moscow": ["Saint Basil's Cathedral and the Red Square.jpg", 55.75, 37.62],
  "mexico city": ['Sobrevuelos CDMX HJ2A4913 (25514321687) (cropped).jpg', 19.4, -99.1],
  "paris": ['Paris skyline from the Centre Georges-Pompidou 2010.jpg', 48.9, 2.3],
  "kyiv": ['Kyiv skyline (15688086793).jpg', 50.5, 30.5],
  "pune": ['Pune West skyline - March 2017.jpg', 18.5, 73.9],
  "seoul": ['Han River Seoul skyline Pixabay 1214950.jpg', 37.6, 127.0],
  "busan": ['Skyline of Busan Including Gwangan Bridge, Marine City and LCT Skyscrapers.jpg', 35.1, 129.0],
  "hamburg": ['AlsterPanorama.jpg', 53.55, 9.99],
  "budapest": ['View from Gellért Hill to the Danube, Hungary - Budapest (28493220635).jpg', 47.5, 19.04],
  "barcelona": ['Evening light over Barcelona.jpg', 41.39, 2.17],
  "berlin": ['Museumsinsel Berlin Juli 2021 1 (cropped) b.jpg', 52.52, 13.4],
  "dubai": ['Dubai skyline (25901817975).jpg', 25.1, 55.3],
  "ankara": ['Ankara Skyline (6225862196).jpg', 39.9, 32.9],
  "tianjin": ['Tianjin Skyline 2009 by Nangua 1.jpg', 39.1, 117.2],
  "surat": ['Surat Skyline 01.jpg', 21.2, 72.8],
  "beijing": ['Skyline of Beijing CBD with B-5906 approaching (20211016171955) (1).jpg', 39.91, 116.46],
  "taipei": ['Taipei Skyline 2022.06.29.jpg', 25.03, 121.56],
  "hong kong": ['Kowloon Panorama by Ryan Cheng 2010.jpg', 22.3, 114.17],
  "kuala lumpur": ['The Twins SE Asia 2019 (49171985716).jpg', 3.16, 101.71],
  "singapore": ['Skyline of Singapore Central Business District 20250903.jpg', 1.28, 103.85],
  "perth": ['Perth CBD skyline from State War Memorial Lookout, 2023, 04 b.jpg', -31.95, 115.86],
  "adelaide": ['Adelaide skyline, December 2022 b.jpg', -34.92, 138.6],
  "new delhi": ['Skyline of Cannaught Place, New Delhi.jpg', 28.63, 77.22],
  "delhi": ['Skyline of Cannaught Place, New Delhi.jpg', 28.63, 77.22],
  "mumbai": ['Coastal Road, Mumbai, November 2025 (cropped).jpg', 19.07, 72.87],
  "bombay": ['Coastal Road, Mumbai, November 2025 (cropped).jpg', 19.07, 72.87],
  "calcutta": ['Kolkata maidan.jpg', 22.57, 88.36],
  "kolkata": ['Kolkata maidan.jpg', 22.57, 88.36],
  "london": ['London Skyline (125508655).jpeg', 51.51, -0.12],
  "munich": ['Frauenkirche and Neues Rathaus Munich March 2013.JPG', 48.14, 11.58],
  "münchen": ['Frauenkirche and Neues Rathaus Munich March 2013.JPG', 48.14, 11.58],
  "cologne": ['Kranhäuser Cologne, April 2018 -01.jpg', 50.94, 6.96],
  "köln": ['Kranhäuser Cologne, April 2018 -01.jpg', 50.94, 6.96],
  "madrid": ['Madrid - Sky Bar 360º (Hotel Riu Plaza España), vistas 19.jpg', 40.42, -3.7],
  "rome": ['Rome skyline panorama.jpg', 41.9, 12.5],
  "roma": ['Rome skyline panorama.jpg', 41.9, 12.5],
  "milan": ['Milan skyline skyscrapers of Porta Nuova business district (cropped).jpg', 45.46, 9.19],
  "milano": ['Milan skyline skyscrapers of Porta Nuova business district (cropped).jpg', 45.46, 9.19],
  "venice": ['Rialto vista dietra-camerlenghi.JPG', 45.44, 12.33],
  "venezia": ['Rialto vista dietra-camerlenghi.JPG', 45.44, 12.33],
  "amsterdam": ['Imagen de los canales concéntricos en Ámsterdam.png', 52.37, 4.9],
  "rotterdam": ['A view of Rotterdam, taken from the roof of the Maassilo, Rotterdam, The Netherlands.jpg', 51.92, 4.48],
  "saint-petersburg": ['Spb 06-2017 img20 StMichael Castle (cropped).jpg', 59.94, 30.31],
  "vienna": ['Palais Schwarzenberg Wien Sept 2020 1.jpg', 48.21, 16.37],
  "wien": ['Palais Schwarzenberg Wien Sept 2020 1.jpg', 48.21, 16.37],
  "warsaw": ['Aleja Niepdleglosci Warsaw 2022 aerial (cropped).jpg', 52.23, 21.01],
  "warszawa": ['Aleja Niepdleglosci Warsaw 2022 aerial (cropped).jpg', 52.23, 21.01],
  "moscow": ['Moscow International Business Center7.jpg', 55.75, 37.6],
  "saint petersburg": ['Spb 06-2017 img20 StMichael Castle (cropped).jpg', 59.94, 30.31],
  "st petersburg": ['Spb 06-2017 img20 StMichael Castle (cropped).jpg', 59.94, 30.31],
  "st. petersburg": ['Spb 06-2017 img20 StMichael Castle (cropped).jpg', 59.94, 30.31],
  "san juan": ['The Capitol of Puerto Rico (5420915649).jpg', 18.46, -66.1],
  "antananarivo": ['Lake Anosy, Central Antananarivo, Capital of Madagascar, Photo by Sascha Grabow.jpg', -18.91, 47.52],
};

/** The best photo; for a city, one that is plainly not a view of a city (a station, a temple, a map, a person) is refused, so the picture falls to Street View instead of showing nonsense. */
export async function findPhotoFor(q: PhotoQuery, headers: Headers = {}): Promise<PhotoHit | null> {
  const hit = await findPhotoInner(q, headers);
  if (hit && q.city && NOT_A_CITY.test(hit.title) && !/skyline|cityscape|skyscraper|panorama/i.test(hit.title)) return null;
  return hit;
}

async function findPhotoInner(q: PhotoQuery, headers: Headers): Promise<PhotoHit | null> {
  const pick = PHOTO_PICKS[q.name.trim().toLowerCase()];
  if (pick && (q.lat === undefined || (Math.abs(q.lat - pick[1]) < 1.2 && Math.abs((q.lng ?? pick[2]) - pick[2]) < 1.5))) { try { const hit = await commonsFile(pick[0], 'wikidata', headers); if (hit) return hit; } catch { /* the ordinary search follows */ } }
  let lat = q.lat;
  let lng = q.lng;
  let failed = false;
  if (q.city) { try { const c = await cityPhoto(q.name, q.lat, q.lng, headers); if (c) return c; } catch { failed = true; } }
  const attempt = async (run: () => Promise<PhotoHit | null>): Promise<PhotoHit | null> => {
    try { return await run(); } catch { failed = true; return null; }
  };
  // a place looked up by name (a business or a landmark from a search, not one already tied to Wikidata): the Wikidata item standing at that very spot is looked for first, so its own picture and its
  // Wikipedia article's lead picture are tried before the looser searches
  if (!q.entityId && !q.city && lat !== undefined && lng !== undefined && q.name.trim().length > 2 && !/^[0-9]/.test(q.name.trim())) {
    try { const ent = await entityByName(q.name, lat, lng, headers, 0.5); if (ent) q = { ...q, entityId: ent.id }; } catch { failed = true; }
  }
  let facts: Awaited<ReturnType<typeof entityFacts>> = {};
  if (q.entityId && /^Q\d+$/.test(q.entityId)) {
    try { facts = await entityFacts(q.entityId, headers); } catch { failed = true; }
    lat ??= facts.lat;
    lng ??= facts.lng;
    if (facts.p18) { const hit = await attempt(() => commonsFile(facts.p18 as string, 'wikidata', headers)); if (hit) return hit; }
    if (facts.wiki) { const hit = await attempt(() => wikipediaLead(facts.wiki as string, headers)); if (hit) return hit; }
    if (facts.category) { const hit = await attempt(() => commonsCategory(facts.category as string, headers)); if (hit) return hit; }
    if (facts.wikis) for (const [lang, title] of Object.entries(facts.wikis).slice(0, 8)) { const hit = await attempt(() => wikiLeadIn(lang, title, headers)); if (hit) return hit; }
  }
  if (lat !== undefined && lng !== undefined) { const hit = await attempt(() => commonsNear(lat as number, lng as number, q.name, headers)); if (hit) return hit; }
  { const hit = await attempt(() => commonsSearch(q.name, headers)); if (hit) return hit; }
  const hit = (await attempt(() => openverse(q.name, headers))) ?? (lat !== undefined && lng !== undefined ? await attempt(() => mapillary(lat as number, lng as number, headers)) : null);
  if (!hit && failed && q.throwOnFailure) throw new Error('the photo search was refused or failed');
  return hit;
}

/** A short name for where a photo page lives ("Wikimedia Commons", "Flickr"), for the credit line. */
export function sourceLabel(pageUrl: string): string {
  try {
    const host = new URL(pageUrl).hostname.replace(/^www\./, '');
    if (/wikimedia\.org|wikipedia\.org/.test(host)) return 'Wikimedia Commons';
    if (/flickr\.com/.test(host)) return 'Flickr';
    return host;
  } catch {
    return 'the original page';
  }
}
