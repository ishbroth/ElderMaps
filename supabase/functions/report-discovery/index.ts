// A place was reached on foot. The server checks that the person really was near it (the phone's own position against the place's), and records the discovery with its points
// (XP). Nothing but this function writes the discoveries table, so nobody can award themselves places; each place counts once per person.
//
// POST { placeId, lat, lng, userLat, userLng, points? }  ->  { added, total } | { error }
//   added: points this place added (0 if it was already on the record); loot: what a place cleared earlier paid now that it was reached
// With { gazetteer: '<metro>:<neighbourhood>' }: a place another traveller pictured, passed in a neighbourhood whose Viviograph the caller owns. The server's own record gives its position; it is worth
// 1 point (10 if the caller pictured it).
// Deploy: supabase functions deploy report-discovery

import { foundCaps } from '../_shared/foundCaps.ts';
import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { callPartner } from '../_shared/partner.ts';
import { inMetroReach } from '../_shared/metroReach.ts';

const REACH_M = 900; // a little more than the phone's own 500 m, for a slow or poor position
const WORTHS = [10, 15, 20, 30, 50, 75];

let metros: { id: string; lat: number; lng: number; radiusKm: number }[] | null = null;
async function metroInfo(id: string) {
  await metroList();
  return (metros ?? []).find((m) => m.id === id) ?? null;
}
async function metroList() {
  if (!metros) { try { metros = (await (await fetch('https://eldermaps.com/data/metros-index.json')).json()) as typeof metros; } catch { metros = []; } }
  return metros ?? [];
}

const km = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const placeId = typeof b.placeId === 'string' ? b.placeId.slice(0, 200) : '';
  const [lat, lng, userLat, userLng] = [b.lat, b.lng, b.userLat, b.userLng].map(Number);
  if (!placeId || ![lat, lng, userLat, userLng].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(userLat) > 90) return reply(req, { error: 'bad_request' }, 400);
  // a big city is reached by going into its area, at least half a mile (0.8 km) in: the server checks the position against the metro, not the city's single point
  const gazetteer = typeof b.gazetteer === 'string' ? b.gazetteer.slice(0, 160) : '';
  let gazetteerPoints = 0;
  if (gazetteer) {
    const dbg = serviceClient();
    const [{ data: owns }, { data: render }] = await Promise.all([
      dbg.from('metro_unlocks').select('metro_id').eq('user_id', user).eq('metro_id', gazetteer).maybeSingle(),
      dbg.from('renders').select('lat,lng,metro_id,discovered_by').eq('place_id', placeId).eq('status', 'ready').maybeSingle(),
    ]);
    if (!owns || !render || render.metro_id !== gazetteer.split(':')[0] || /^[ckw]:/.test(placeId)) return reply(req, { error: 'not_gazetteer' }, 403);
    if (km(Number(render.lat), Number(render.lng), userLat, userLng) * 1000 > REACH_M) return reply(req, { error: 'too_far' }, 403);
    gazetteerPoints = render.discovered_by === user ? 10 : 1;
  }
  const metroId = typeof b.metroId === 'string' && /^[a-z0-9-]{3,80}$/.test(b.metroId) ? b.metroId : '';
  if (gazetteerPoints) { /* checked above, against the server's own record */ } else if (metroId && placeId.startsWith('c:')) {
    const m = await metroInfo(metroId);
    if (!m || !inMetroReach(userLat, userLng, m, await metroList())) return reply(req, { error: 'too_far' }, 403);
  } else if (km(lat, lng, userLat, userLng) * 1000 > REACH_M) return reply(req, { error: 'too_far' }, 403);
  const asked = Number(b.points);
  // Nuuk, the one town of Greenland, pays five times the usual for being reached in person
  const points = gazetteerPoints || (WORTHS.includes(asked) ? asked : 10) * (/^c:Nuuk:/.test(placeId) ? 5 : 1);

  const db = serviceClient();
  const { data: done } = await db.from('discoveries').select('place_id').eq('user_id', user).eq('place_id', placeId).maybeSingle();
  let added = 0;
  if (!done) {
    const { error } = await db.from('discoveries').insert({ user_id: user, place_id: placeId, points });
    if (!error) added = points;
  }
  // a place cleared before it was visited pays what it was holding, now that it has been reached
  const { data: held } = await db.rpc('claim_loot', { p_user: user, p_place: placeId });
  const { data: rows } = await db.from('discoveries').select('points').eq('user_id', user);
  const total = (rows ?? []).reduce((sum, r) => sum + (r.points as number), 0);
  // the loot that was waiting is delivered: now and then a few septims are found with it (the place's points stand for its worth)
  const found = held ? foundCaps(points) : 0;
  if (found > 0) await db.rpc('grant_found_caps', { p_user: user, p_caps: found });
  // a linked account: tell the other game at once (it pulls what it missed); never delays or spoils the answer
  if (added > 0) {
    const tell = (async () => { try { const { data: link } = await db.from('partner_links').select('partner_user_id').eq('user_id', user).maybeSingle(); if (link) await callPartner('partner-notify', { userId: user }); } catch { /* the other game catches up when it opens */ } })();
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime; if (rt?.waitUntil) rt.waitUntil(tell);
  }
  return reply(req, { added, total, loot: held ?? null, ...(found > 0 ? { septims: found } : {}) });
});
