// Vacation hearths: a place the traveller has discovered in person, glimpsed and purged, far from home, becomes a second (third, fourth) hearth with a house of its own. The rules are those of the
// vacation vaults of WastelandMaps: the home house has twelve rooms or more; the place is at least 80 km from home and is in no metro that already holds the home or another vacation hearth;
// up to four; and it costs a random mix of loot.
//
// POST { action: 'check' }               ->  { vacations: [{ placeId, name, lat, lng }], rooms }
// POST { action: 'unlock', placeId }     ->  { ok, recipe } | { error }
// Deploy: supabase functions deploy vacation-hearth

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { normalize, vacationRecipe, ROOMS_FOR_VACATION, MAX_VACATIONS, roomCount, type VaultHome } from '../_shared/houseRules.ts';

const FAR_KM = 80;
const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
  const r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(x));
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const b = (await req.json().catch(() => ({}))) as { action?: string; placeId?: string };
  const db = serviceClient();

  const { data: home } = await db.from('user_home').select('place_id,lat,lng,home_metro').eq('user_id', user).maybeSingle();
  const { data: hv } = await db.from('home_house').select('state').eq('user_id', user).eq('house_key', 'home').maybeSingle();
  const homeVault = hv?.state ? normalize(hv.state as VaultHome) : null;
  const rooms = homeVault ? roomCount(homeVault) : 0;
  const { data: mine } = await db.from('vacation_hearths').select('place_id,name,lat,lng,metro_id').eq('user_id', user);
  const vacations = ((mine ?? []) as { place_id: string; name: string; lat: number; lng: number; metro_id: string | null }[]);

  if (b.action === 'check') return reply(req, { vacations: vacations.map((v) => ({ placeId: v.place_id, name: v.name, lat: v.lat, lng: v.lng })), rooms });
  if (b.action !== 'unlock') return reply(req, { error: 'bad_action' }, 400);

  const placeId = String(b.placeId ?? '');
  if (!placeId || placeId.length > 200) return reply(req, { error: 'bad_place' }, 400);
  if (!home?.place_id || !homeVault) return reply(req, { error: 'no_home' }, 400);
  if (rooms < ROOMS_FOR_VACATION) return reply(req, { error: 'too_few_rooms' }, 403);
  if (vacations.some((v) => v.place_id === placeId)) return reply(req, { error: 'have' }, 409);
  if (vacations.length >= MAX_VACATIONS) return reply(req, { error: 'full' }, 409);

  // discovered in person (the server's own record), and cleared
  const { data: found } = await db.from('found_places').select('name,lat,lng,metro_id').eq('user_id', user).eq('place_id', placeId).maybeSingle();
  const { data: seen } = await db.from('discoveries').select('place_id').eq('user_id', user).eq('place_id', placeId).maybeSingle();
  if (!found || !seen) return reply(req, { error: 'not_found_by_you' }, 403);
  const { data: won } = await db.from('raid_runs').select('id').eq('user_id', user).eq('place_id', placeId).eq('won', true).limit(1);
  if (!won || won.length === 0) return reply(req, { error: 'not_cleared' }, 403);
  if (home.lat != null && home.lng != null && km({ lat: home.lat, lng: home.lng }, { lat: found.lat, lng: found.lng }) < FAR_KM) return reply(req, { error: 'too_close' }, 403);
  const metro = (found.metro_id as string | null) ?? null;
  if (metro && (home.home_metro === metro || vacations.some((v) => v.metro_id === metro))) return reply(req, { error: 'metro_taken' }, 403);
  for (const v of vacations) if (km(v, found) < 60) return reply(req, { error: 'metro_taken' }, 403);

  const recipe = vacationRecipe(homeVault, placeId);
  const { data: paid } = await db.rpc('spend_loot', { p_user: user, p_cost: recipe, p_herbs: 0, p_herb_ids: [] });
  if (!paid) return reply(req, { error: 'loot' }, 402);
  const { error } = await db.from('vacation_hearths').insert({ user_id: user, place_id: placeId, name: String(found.name).slice(0, 80), lat: found.lat, lng: found.lng, metro_id: metro });
  if (error) return reply(req, { error: 'server' }, 500);
  return reply(req, { ok: true, recipe });
});
