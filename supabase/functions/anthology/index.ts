// The anthology: the finished pictures a traveller has paid to see (whether they made the picture first or another traveller did), listed with a name and a place for each.
//
// POST {}                       ->  { items: [{ id, name, lat, lng, at }] }   (newest first)
// POST { action: 'url', id }    ->  { url }   (a link, good for an hour, to a picture that is theirs; it only reads, it never makes or charges anything)
// Deploy: supabase functions deploy anthology

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const db = serviceClient();
  const body = (await req.json().catch(() => ({}))) as { action?: string; id?: string };

  if (body.action === 'url') {
    const id = String(body.id ?? '').slice(0, 200);
    const { data: mine } = await db.from('unlocks').select('place_id').eq('user_id', user).eq('place_id', id).maybeSingle();
    if (!mine) return reply(req, { error: 'locked' }, 403);
    const { data: r } = await db.from('renders').select('storage_path,status').eq('place_id', id).maybeSingle();
    if (!r || r.status !== 'ready' || !r.storage_path) return reply(req, { error: 'not_ready' }, 404);
    const s = await db.storage.from('renders').createSignedUrl(r.storage_path as string, 3600);
    return s.error || !s.data ? reply(req, { error: 'server' }, 500) : reply(req, { url: s.data.signedUrl });
  }

  const { data: owned } = await db.from('unlocks').select('place_id,created_at').eq('user_id', user).order('created_at', { ascending: false }).limit(500);
  const ids = ((owned ?? []) as { place_id: string; created_at: string }[]);
  if (!ids.length) return reply(req, { items: [] });
  const { data: rows } = await db.from('renders').select('place_id,place_name,lat,lng,status').in('place_id', ids.map((o) => o.place_id));
  const by = new Map(((rows ?? []) as { place_id: string; place_name: string | null; lat: number | null; lng: number | null; status: string }[]).map((r) => [r.place_id, r]));
  const items = ids.filter((o) => by.get(o.place_id)?.status === 'ready').map((o) => { const r = by.get(o.place_id)!; return { id: o.place_id, name: r.place_name ?? 'A place in the realm', lat: r.lat, lng: r.lng, at: o.created_at }; });
  return reply(req, { items });
});
