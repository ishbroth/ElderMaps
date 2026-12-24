// Venture (the journey to a place) is real now: with AUTO-DISCOVER on, the map turns into a driving navigation map from where you stand to the place you picked
// (Google's directions), and an overseas place opens a flight search instead.

import { getFix, distanceMeters, type LatLng } from './geo';

export interface NavStep {
  /** "Turn left onto Main St", plain text. */
  text: string;
  meters: number;
  start: LatLng;
  end: LatLng;
  path: LatLng[];
}

export interface NavRoute {
  path: LatLng[];
  steps: NavStep[];
  meters: number;
  seconds: number;
}

export type RouteAnswer = { kind: 'route'; route: NavRoute } | { kind: 'no_route' } | { kind: 'unavailable' };

/** Farther than this and nobody drives it: flights. */
export const FLIGHT_METERS = 4_000_000;

export const isOverseas = (from: LatLng, to: LatLng): boolean => distanceMeters(from, to) > FLIGHT_METERS;

/** What a step says without the places named along the way ("Pass by the 7-Eleven (on the right in 300 ft)", "Entering Chula Vista", "turn left after the bridge"): only the turn and the road are kept. */
export function withoutLandmarks(t: string): string {
  return t
    .replace(/(^|[^a-z])(?:your\s+)?destination(?:\s+will\s+be|\s+is)\b[^.\n]*\.?/gi, (m: string, p: string, at: number) => (at === 0 && !p ? m : p))
    .replace(/\s*\((?:[^)]*\b(?:on the|in|at)\b[^)]*)\)/gi, '')
    .replace(/\b(?:pass(?:ing)?\s+by|go\s+past|continue\s+past|drive\s+past)\b[^.]*\.?/gi, ' ')
    .replace(/\b(?:entering|restricted usage road|toll road|this road has tolls)\b[^.]*\.?/gi, ' ')
    .replace(/\s+(?:at|after|before|by|near|past|opposite)\s+the\s+[^.,]+$/i, '')
    .replace(/\s+/g, ' ').replace(/\s+\./g, '.').trim();
}
const plain = (html: string): string => withoutLandmarks(html.replace(/<div[^>]*>.*?<\/div>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim());

const toPoint = (p: { lat: number | (() => number); lng: number | (() => number) }): LatLng => ({
  lat: typeof p.lat === 'function' ? p.lat() : p.lat,
  lng: typeof p.lng === 'function' ? p.lng() : p.lng,
});

/** Google's Routes service. Null if it cannot be asked (the service is not switched on for this key, or there is no connection); 'none' if there is no road. */
async function viaGoogle(from: LatLng, to: LatLng, walking = false): Promise<NavRoute | 'none' | null> {
  try {
    await google.maps.importLibrary('routes');
    const { routes } = await google.maps.routes.Route.computeRoutes({
      origin: from, destination: to, travelMode: (walking ? 'WALKING' : 'DRIVING') as google.maps.TravelModeString, fields: ['path', 'legs', 'distanceMeters', 'durationMillis'],
    });
    const route = routes?.[0];
    const leg = route?.legs?.[0];
    if (!route || !leg) return 'none';
    const steps: NavStep[] = foldLandmarks(leg.steps.map((st) => ({
      text: plain(st.instructions ?? ''),
      meters: st.distanceMeters ?? 0,
      start: st.startLocation ? toPoint(st.startLocation) : from,
      end: st.endLocation ? toPoint(st.endLocation) : to,
      path: (st.path ?? []).map(toPoint),
    })));
    return { path: (route.path ?? []).map(toPoint), steps, meters: route.distanceMeters ?? leg.distanceMeters ?? 0, seconds: Math.round((route.durationMillis ?? leg.durationMillis ?? 0) / 1000) };
  } catch (e) {
    return /ZERO_RESULTS|NOT_FOUND/.test(String((e as { message?: string }).message ?? e)) ? 'none' : null;
  }
}

/** "Pass by the Wendy's" and the like name a place, not a turn: such a step is folded into the one before it (its distance and its road), so nothing says them and no turn is counted for them. */
const isLandmark = (t: string): boolean => /^(pass|passing|go past|continue past|drive past)\b/i.test(t.trim());
export function foldLandmarks(steps: NavStep[]): NavStep[] {
  const out: NavStep[] = [];
  for (const st of steps) {
    const prev = out[out.length - 1];
    if (prev && isLandmark(st.text)) { out[out.length - 1] = { ...prev, meters: prev.meters + st.meters, end: st.end, path: [...prev.path, ...st.path] }; continue; }
    out.push(st);
  }
  if (out.length > 0 && isLandmark(out[0].text) && out.length > 1) { const [a, b] = out; out.splice(0, 2, { ...b, meters: a.meters + b.meters, start: a.start, path: [...a.path, ...b.path] }); }
  return out;
}

const SIDE: Record<string, string> = { left: 'left', right: 'right', 'slight left': 'slight left', 'slight right': 'slight right', 'sharp left': 'sharp left', 'sharp right': 'sharp right', straight: 'straight' };

/** The words for one maneuver of the open road-routing service (OSRM). */
function maneuverText(type: string, modifier: string | undefined, name: string, exit?: number): string {
  const onto = name ? ` onto ${name}` : '';
  const side = modifier ? SIDE[modifier] ?? modifier : '';
  switch (type) {
    case 'depart': return name ? `Head out on ${name}` : 'Head out';
    case 'arrive': return 'Arrive at your destination';
    case 'turn':
    case 'end of road': return modifier === 'uturn' ? 'Make a U-turn' : `Turn ${side}${onto}`.replace(/\s+/g, ' ');
    case 'new name': return name ? `Continue onto ${name}` : 'Continue straight';
    case 'continue': return modifier && modifier !== 'straight' ? `Continue ${side}${onto}` : name ? `Continue on ${name}` : 'Continue straight';
    case 'merge': return `Merge${onto}`;
    case 'on ramp': return `Take the ramp${onto}`;
    case 'off ramp': return `Take the exit${side ? ` on the ${side}` : ''}${onto}`;
    case 'fork': return `Keep ${side || 'straight'} at the fork${onto}`;
    case 'roundabout':
    case 'rotary': return `Enter the roundabout and take exit ${exit ?? 1}${onto}`;
    case 'roundabout turn': return `At the roundabout turn ${side}${onto}`;
    default: return name ? `Continue on ${name}` : 'Continue';
  }
}

interface OsrmStep { distance: number; name: string; geometry: { coordinates: [number, number][] }; maneuver: { type: string; modifier?: string; exit?: number } }

/**
 * The open road-routing service (OSRM, built on OpenStreetMap) as the second choice: it needs no key, so the navigation still works on this map when Google's
 * routing is not switched on. Null if it cannot be reached; 'none' if there is no road.
 */
async function viaOsrm(from: LatLng, to: LatLng, walking = false): Promise<NavRoute | 'none' | null> {
  try {
    const url = `${walking ? 'https://routing.openstreetmap.de/routed-foot/route/v1/foot' : 'https://router.project-osrm.org/route/v1/driving'}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as { code: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { steps: OsrmStep[] }[] }[] };
    if (json.code === 'NoRoute') return 'none';
    const route = json.routes?.[0];
    if (json.code !== 'Ok' || !route) return null;
    const point = ([lng, lat]: [number, number]): LatLng => ({ lat, lng });
    const steps: NavStep[] = route.legs.flatMap((leg) => leg.steps).map((st) => {
      const path = st.geometry.coordinates.map(point);
      return { text: maneuverText(st.maneuver.type, st.maneuver.modifier, st.name, st.maneuver.exit), meters: st.distance, start: path[0] ?? to, end: path[path.length - 1] ?? to, path };
    });
    return { path: route.geometry.coordinates.map(point), steps: foldLandmarks(steps), meters: route.distance, seconds: Math.round(route.duration) };
  } catch {
    return null;
  }
}

/** A driving route from here to there: Google's routing if it is switched on, otherwise the open one. 'no_route': not reachable by road; 'unavailable': neither could be asked. */
/** A soft daily limit on Google route requests for this device (each is billed): past it the free open router is used instead. Clearing the browser's storage gets round it. */
const DAILY_ROUTES = 50;
function overDailyRoutes(): boolean {
  try {
    const day = new Date().toLocaleDateString('en-CA');
    const [d, n] = (localStorage.getItem('em-route-asks') ?? '').split(':');
    const count = d === day ? Number(n) || 0 : 0;
    if (count >= DAILY_ROUTES) return true;
    localStorage.setItem('em-route-asks', day + ':' + (count + 1));
  } catch { /* storage blocked: no limit */ }
  return false;
}

export async function requestRoute(from: LatLng, to: LatLng, walking = false): Promise<RouteAnswer> {
  const first = overDailyRoutes() ? null : await viaGoogle(from, to, walking);
  if (first === 'none') return { kind: 'no_route' };
  if (first) return { kind: 'route', route: first };
  const second = await viaOsrm(from, to, walking);
  if (second === 'none') return { kind: 'no_route' };
  if (second) return { kind: 'route', route: second };
  return { kind: 'unavailable' };
}

export interface Progress {
  /** The step you are on. */
  step: number;
  /** Meters to the next turn (the end of this step). */
  toTurn: number;
  /** Meters left to the destination. */
  remaining: number;
  /** How far you are from the route. */
  off: number;
}

/** Where along the route a position is: the step it is on, how far to the next turn and to the end, and how far off the route it is. */
export function progressAlong(route: NavRoute, pos: LatLng): Progress {
  // the position is dropped onto every stretch of the road (not just its corner points, which can be far apart on a straight): the nearest foot of a perpendicular says where on the road it is
  let best = { step: 0, seg: 0, t: 0, d: Infinity };
  const kx = Math.cos((pos.lat * Math.PI) / 180);
  route.steps.forEach((st, i) => {
    const pts = st.path.length > 0 ? st.path : [st.start, st.end];
    for (let j = 0; j < pts.length - 1; j++) {
      const ax = (pts[j].lng - pos.lng) * kx, ay = pts[j].lat - pos.lat, bx = (pts[j + 1].lng - pos.lng) * kx, by = pts[j + 1].lat - pos.lat;
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      const px = ax + dx * t, py = ay + dy * t;
      const d = Math.hypot(px, py) * 111_320;
      if (d < best.d) best = { step: i, seg: j, t, d };
    }
  });
  const st = route.steps[best.step];
  const pts = st ? (st.path.length > 0 ? st.path : [st.start, st.end]) : [];
  let toTurn = 0;
  if (pts.length > 1) {
    toTurn = distanceMeters(pts[best.seg], pts[best.seg + 1]) * (1 - best.t);
    for (let j = best.seg + 1; j < pts.length - 1; j++) toTurn += distanceMeters(pts[j], pts[j + 1]);
  }
  let remaining = toTurn;
  for (let i = best.step + 1; i < route.steps.length; i++) remaining += route.steps[i].meters;
  return { step: best.step, toTurn, remaining, off: best.d };
}

/** Where on the road a position really is: the foot of the perpendicular on the nearest stretch of the route, and how far off it the position was. The marker is drawn there while the position is within a lane or two of the road (a phone's reading is a few metres to one side or the other), and the position itself is used when it is farther (the person has left the road). */
export function snapToRoute(route: NavRoute, pos: LatLng, within = 28): { point: LatLng; off: number } | null {
  const ky = 110_540, kx = 111_320 * Math.cos((pos.lat * Math.PI) / 180);
  let best: { point: LatLng; d: number } | null = null;
  for (const st of route.steps) {
    const pts = st.path.length > 0 ? st.path : [st.start, st.end];
    for (let j = 0; j + 1 < pts.length; j++) {
      const ax = (pts[j].lng - pos.lng) * kx, ay = (pts[j].lat - pos.lat) * ky, bx = (pts[j + 1].lng - pos.lng) * kx, by = (pts[j + 1].lat - pos.lat) * ky;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
      const d = Math.hypot(ax + dx * t, ay + dy * t);
      if (!best || d < best.d) best = { d, point: { lat: pts[j].lat + (pts[j + 1].lat - pts[j].lat) * t, lng: pts[j].lng + (pts[j + 1].lng - pts[j].lng) * t } };
    }
  }
  return best && best.d <= within ? { point: best.point, off: best.d } : null;
}

/** The Google Maps address for driving directions: the fallback when Google's directions service cannot be used from here. */
/** The bearing from one point to another. */
function bearingBetween(a: LatLng, b: LatLng): number {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}

/** The way the route runs at the point of it nearest to a position (the bearing of that stretch), or null when there is no route. */
export function routeBearingAt(route: NavRoute, pos: LatLng): number | null {
  const line = route.path;
  const ky = 110_540, kx = 111_320 * Math.cos((pos.lat * Math.PI) / 180);
  let best = Infinity, at = -1;
  for (let j = 0; j + 1 < line.length; j++) {
    const ax = (line[j].lng - pos.lng) * kx, ay = (line[j].lat - pos.lat) * ky, bx = (line[j + 1].lng - pos.lng) * kx, by = (line[j + 1].lat - pos.lat) * ky;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
    const d = Math.hypot(ax + dx * t, ay + dy * t);
    if (d < best && l2 > 1) { best = d; at = j; }
  }
  return at < 0 ? null : bearingBetween(line[at], line[at + 1]);
}

export const googleMapsUrl = (to: LatLng): string => `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}&travelmode=driving`;

/** The famous places on islands, by name: always a ferry, whatever the road map says. */
const FERRY_NAMES = /statue of liberty|liberty island|ellis island|alcatraz|fort sumter|governors island|angel island|catalina island|avalon, california|block island|mackinac island|fire island|martha'?s vineyard|nantucket|santa cruz island|channel islands|fort jefferson|dry tortugas|isle royale|mont[- ]saint[- ]michel/i;
export const isFerryByName = (name: string): boolean => FERRY_NAMES.test(name);
/** The search for ferries to a place with no road to it. */
export const ferryUrl = (placeName: string): string => `https://www.google.com/search?q=${encodeURIComponent(`ferry to ${placeName}`)}`;

/** The flight search for an overseas place. */
export const flightsUrl = (placeName: string): string => `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${placeName}`)}`;

/** The device's position now, or null if it will not say. */
export async function currentFix(timeoutMs = 12_000): Promise<LatLng | null> {
  try {
    const fix = await getFix({ timeout: timeoutMs, maximumAge: 30_000 });
    return { lat: fix.lat, lng: fix.lng };
  } catch {
    return null;
  }
}

// Distances are in feet and miles where the road is measured that way (the United States, Britain, Liberia, Myanmar), and in metres and kilometres where it is not: the writing and the voice always agree.
export type Units = 'imperial' | 'metric';
let units: Units = 'imperial';
export const setUnits = (u: Units): void => { units = u; };
export const unitsNow = (): Units => units;
const IMPERIAL_LANDS = new Set(['US', 'GB', 'LR', 'MM', 'PR', 'GU', 'VI']);
export const unitsForCountry = (iso2: string | undefined): Units => (!iso2 || IMPERIAL_LANDS.has(iso2.toUpperCase()) ? 'imperial' : 'metric');
const feet = (m: number) => Math.round(m * 3.281 / 50) * 50;
const metres = (m: number) => (m < 1000 ? Math.max(10, Math.round(m / 10) * 10) : 0);
/** "400 ft", "0.8 mi", "12 mi" (or "300 m", "2.4 km"). */
export function formatDistance(m: number): string {
  if (units === 'metric') return m < 1000 ? `${Math.max(10, metres(m))} m` : `${(m / 1000) < 10 ? (m / 1000).toFixed(1) : Math.round(m / 1000)} km`;
  if (m < 160) return `${Math.max(50, feet(m))} ft`;
  const mi = m / 1609.34;
  return mi < 10 ? `${mi.toFixed(1)} mi` : `${Math.round(mi)} mi`;
}
/** The same in words, as the banner shows it: "0.2 miles", "500 feet" (or "300 meters", "2.4 kilometers"). */
export function formatDistanceLong(m: number): string {
  if (units === 'metric') { const km = m / 1000; return m < 1000 ? `${Math.max(10, metres(m))} meters` : `${km < 10 ? km.toFixed(1) : Math.round(km)} kilometers`; }
  if (m < 250) return `${Math.max(50, feet(m))} feet`;
  const mi = Math.round((m / 1609.34) * 10) / 10;
  return mi < 0.2 ? '1000 feet' : mi < 10 ? `${mi.toFixed(1)} ${mi === 1 ? 'mile' : 'miles'}` : `${Math.round(mi)} miles`;
}
/** The number and the unit apart, for the trip bubble: ["13", "miles"]. */
export function distanceParts(m: number): [string, string] {
  if (units === 'metric') return m < 1000 ? [String(Math.max(10, metres(m))), 'meters'] : [String(m / 1000 < 10 ? (m / 1000).toFixed(1) : Math.round(m / 1000)), 'km'];
  const mi = m / 1609.34;
  return mi < 0.2 ? [String(Math.max(50, feet(m))), 'feet'] : [mi < 10 ? mi.toFixed(1) : String(Math.round(mi)), mi < 1.05 && mi >= 0.95 ? 'mile' : 'miles'];
}

/** About how long it takes to get a straight-line distance (metres): on foot when it is near, by road otherwise (slower in a town, faster on the long roads). */
export function estimateSeconds(m: number): number {
  if (m < 1200) return m / 1.35;
  return (m * 1.3) / (m < 15000 ? 11 : 20);
}

/** "12 min", "1 h 5 min". */
export function formatMinutes(seconds: number): string {
  const min = Math.max(1, Math.round(seconds / 60));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** What the next maneuver looks like, read from the words of the instruction. */
export function turnShape(text: string): { kind: 'turn' | 'slight' | 'sharp' | 'uturn' | 'round' | 'arrive' | 'straight'; dir: 'l' | 'r' } {
  const t = text.toLowerCase();
  const dir: 'l' | 'r' = /\bleft\b/.test(t) ? 'l' : 'r';
  const side = /\b(left|right)\b/.test(t);
  if (/u-turn|make a u/.test(t)) return { kind: 'uturn', dir };
  if (/roundabout|rotary|traffic circle/.test(t)) return { kind: 'round', dir };
  if (/destination|arrive/.test(t)) return { kind: 'arrive', dir };
  if (/sharp/.test(t) && side) return { kind: 'sharp', dir };
  if (/slight|keep|bear|fork|merge|ramp|exit|take the/.test(t) && side) return { kind: 'slight', dir };
  if (side && /turn|left|right/.test(t)) return { kind: 'turn', dir };
  return { kind: 'straight', dir };
}

/** The road an instruction leads onto ("Turn left onto Main St" is "Main St"); the destination's name when it is the end. */
export function streetOf(text: string, destination: string): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (/destination|^arrive/i.test(t)) return destination;
  const m = /\b(?:onto|on to|toward|towards|stay on|to stay on|continue on|on)\s+(.+?)(?:\s*\(|\s+(?:for|in|at)\s+\d|[,.;]|$)/i.exec(t);
  let name = m ? m[1] : '';
  name = name.replace(/\s*\/.*$/, '').trim();
  return name || (/\b(?:merge|ramp|exit)\b/i.test(t) ? 'the ramp' : 'Continue');
}

/** The old arrow glyph, kept for anything still asking for one. */
export function turnArrow(text: string): string {
  const { kind, dir } = turnShape(text);
  return kind === 'uturn' ? '⮌' : kind === 'round' ? '⟳' : kind === 'arrive' ? '⚑' : kind === 'straight' ? '⬆' : dir === 'l' ? '⬅' : '➡';
}
