// Linking ElderMaps with WastelandMaps (docs/app-link.md): the pieces the partner-* functions share.
// The two servers talk to each other with a shared secret (PARTNER_SECRET, the same value in both projects) and never trust anything the phone says about the other game.
// Secrets this needs (Edge Function secrets): PARTNER_SECRET, PARTNER_URL (the other project's address), PARTNER_ANON_KEY (the other project's public key), PARTNER_SIGNIN_FN (its sign-in function), PARTNER_SITE (its website, for place lists), RESEND_API_KEY and RESEND_FROM (the welcome email; optional).

import { serviceClient } from './common.ts';

export const SELF = 'eldermaps' as const;
const env = (k: string): string => Deno.env.get(k) ?? '';

/** A call to the other project's partner-* function, proved by the shared secret. */
export async function callPartner<T>(fn: string, body: unknown): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const r = await fetch(`${env('PARTNER_URL')}/functions/v1/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: env('PARTNER_ANON_KEY'), Authorization: `Bearer ${env('PARTNER_ANON_KEY')}`, 'x-partner-secret': env('PARTNER_SECRET') }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    return { ok: r.ok, status: r.status, data: (await r.json().catch(() => null)) as T | null };
  } catch { return { ok: false, status: 0, data: null }; }
}

/** The request is from the other server (constant-time comparison of the shared secret). */
export function isPartner(req: Request): boolean {
  const given = req.headers.get('x-partner-secret') ?? '', want = env('PARTNER_SECRET');
  if (!want || given.length !== want.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= given.charCodeAt(i) ^ want.charCodeAt(i);
  return d === 0;
}

export interface FoundRow { place_id: string; name: string; old_name?: string | null; metro_id?: string | null; lat: number; lng: number }

const km = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2));
};
const norm = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const cache = new Map<string, unknown>();
async function site<T>(base: string, path: string): Promise<T | null> {
  const key = base + path; if (cache.has(key)) return cache.get(key) as T;
  try { const r = await fetch(base + path); if (!r.ok) return null; const j = (await r.json()) as T; cache.set(key, j); return j; } catch { return null; }
}

/** What WastelandMaps found, as the places ElderMaps knows: the same Wikidata place (w:), the same landmark of the same city (k:), and a city shield or town mark when the place lies well inside that city
 *  (within the city's radius less 0.8 km, the very rule that reaching a shield on foot uses). Everything else has no counterpart here and is left out. */
export async function toElderMaps(rows: FoundRow[]): Promise<FoundRow[]> {
  const SITE = 'https://eldermaps.com';
  const [wild, keys, metros, cities] = await Promise.all([
    site<[string, string, number, number, string, number][]>(SITE, '/data/wild.json'),
    site<Record<string, [string, number, number, string, string, number][]>>(SITE, '/data/keys.json'),
    site<{ id: string; lat: number; lng: number; radiusKm: number }[]>(SITE, '/data/metros-index.json'),
    site<[string, number, number, number, string][]>(SITE, '/data/cities.json'),
  ]);
  const wildById = new Map((wild ?? []).map((w) => [w[0], w]));
  const out = new Map<string, FoundRow>();
  const add = (r: FoundRow) => { if (!out.has(r.place_id)) out.set(r.place_id, r); };
  for (const r of rows) {
    const q = /^(?:wd|w):(Q\d+)$/.exec(r.place_id)?.[1];
    if (q) { const w = wildById.get(q); if (w) add({ place_id: `w:${q}`, name: w[1], old_name: w[1], lat: w[2], lng: w[3] }); }
    const metro = r.metro_id ?? null;
    if (metro) {
      const real = norm(r.old_name || r.name);
      const k = (keys?.[metro] ?? []).find((x) => norm(x[0]) === real && km(x[1], x[2], r.lat, r.lng) < 0.4);
      if (k) add({ place_id: `k:${metro}:${k[0]}`, name: k[0], old_name: k[0], lat: k[1], lng: k[2], metro_id: metro });
      const m = (metros ?? []).find((x) => x.id === metro);
      if (m && km(m.lat, m.lng, r.lat, r.lng) <= m.radiusKm - 0.8) {
        // the shield or town mark of that city: the nearest crest or town of the cities list to its centre
        let best: [string, number, number, number, string] | null = null, bd = 30;
        for (const c of cities ?? []) { if (c[4] !== 'crest' && c[4] !== 'town') continue; const d = km(m.lat, m.lng, c[1], c[2]); if (d < bd) { bd = d; best = c; } }
        if (best) add({ place_id: `c:${best[0]}:${best[1]}`, name: best[0], old_name: best[0], lat: best[1], lng: best[2], metro_id: metro });
      }
    }
  }
  return [...out.values()];
}

/** Brings the places the other game found into this account (found, discovered, no XP until their first clear). Returns how many were new. */
export async function pullFromPartner(userId: string, partnerUserId: string, since: string | null): Promise<number> {
  const got = await callPartner<{ rows: FoundRow[] }>('partner-export', { userId: partnerUserId, since });
  if (!got.ok || !got.data?.rows) return -1;
  const mine = await toElderMaps(got.data.rows);
  const db = serviceClient();
  let added = 0;
  for (let i = 0; i < mine.length; i += 200) {
    const { data } = await db.rpc('link_found', { p_user: userId, p_rows: mine.slice(i, i + 200).map((m) => ({ place_id: m.place_id, name: m.name, old_name: m.old_name ?? null, lat: m.lat, lng: m.lng })) });
    added += Number(data ?? 0);
  }
  await db.from('partner_links').update({ last_pull_at: new Date().toISOString() }).eq('user_id', userId);
  return added;
}

/** The welcome email (needs RESEND_API_KEY and RESEND_FROM; without them nothing is sent). */
export async function sendWelcome(to: string): Promise<boolean> {
  const key = env('RESEND_API_KEY'), from = env('RESEND_FROM');
  if (!key || !from) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({
      from, to, subject: 'Welcome to ElderMaps: your account is linked',
      text: 'Welcome to ElderMaps.\n\nYour account was made from your WastelandMaps account, with the same email and the same four-digit number. The places you have already found there are marked as discovered here; their experience points are yours the first time you glimpse and clear them.\n\nYou can change your number in either game at any time.\n\nIf you did not do this, write to support@eldermaps.com.\n' }), signal: AbortSignal.timeout(10000) });
    return r.ok;
  } catch { return false; }
}
