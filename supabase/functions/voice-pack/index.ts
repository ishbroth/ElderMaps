// The voice pack of the road's guide: one purchase gives the voices of every race, at the price of a Town Legend (44 credits = 4,400 septims).
//
// POST { action: 'status' }                 ->  { owned: boolean, cost }
// POST { action: 'unlock' }                 ->  { ok, charged } | { error: 'no_credits' }
// Deploy: supabase functions deploy voice-pack

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';

const COST = 44;
const PACK = 'all'; // the one pack holds every voice

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const { action } = (await req.json().catch(() => ({}))) as { action?: string };
  const db = serviceClient();
  if (action === 'status') {
    const { data } = await db.from('voice_unlocks').select('voice_id').eq('user_id', user).eq('voice_id', PACK).maybeSingle();
    return reply(req, { owned: !!data, cost: COST });
  }
  if (action === 'unlock') {
    const { data: spent, error } = await db.rpc('unlock_voice', { p_user: user, p_voice: PACK, p_cost: COST });
    if (error) return reply(req, { error: 'server' }, 500);
    if (spent === 'no_credits') return reply(req, { error: 'no_credits', cost: COST }, 402);
    return reply(req, { ok: true, charged: spent === 'spent' });
  }
  return reply(req, { error: 'bad_action' }, 400);
});
