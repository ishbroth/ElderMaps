// The home vault: rooms, furniture, settlers and happiness. The browser asks for an action; the server checks the home is the person's own, bought and
// cleared, works out the result with the shared rules, and saves it with the loot spent in one step (house_commit in the home_house migration).
//
// POST { action: 'visit' }                                 -> { ok, vault, version }   (also records that the vault is being looked at)
// POST { action: 'build', type, level, col, row }          -> { ok, vault, version } or { ok: false, reason }
// POST { action: 'furnish', room, item }                   -> same
// POST { action: 'settler', kind, race, name }                   -> same (the settler's name: 1 to 10 letters or numbers)
// POST { action: 'rename', id, name }                      -> same
// POST { action: 'instrument', room, choice }                -> same (the study's instrument: guitar, piano, harp or drums)
// POST { action: 'demolish', room }                        -> same, and { refund } (half of the loot the room cost, picked at random)
// Every request first works out what neglect has done since the vault was last seen (see neglectAt): crowded settlers who have waited a day at the lowest happiness leave, and
// unhappy settlers who have enough rooms take one random piece of loot per day. The reply says so ({ left: [{ kind, name }], stolen: ['steel', ...] }).
// What a step costs is a fixed mix of loot ("2 wood, 1 plastic"), worked out here from the vault's seed: the player does not choose it, and it is taken from their loot.
// Deploy: supabase functions deploy house

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { HOUSE_STYLES, STYLE_COST, styleNear, styleStatus } from '../_shared/houseStyles.ts';
import { applyBuild, applyDemolish, applyFurnish, applyInstrument, applyPlace, applyRename, applyEntryStyle, applySettler, checkIn, neglectAt, newVault, normalize, type LootBag, type VaultHome } from '../_shared/houseRules.ts';

const newSeed = (): number => Math.floor(Math.random() * 2147483646) + 1;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);

  const b = (await req.json().catch(() => ({}))) as { payShort?: boolean; style?: string; vault?: string; action?: string; type?: string; level?: number; col?: number; row?: number; room?: number; item?: string; kind?: string; at?: unknown; dir?: string; shape?: string; side?: string };
  const db = serviceClient();

  // only their own home, once it is set (it has to be cleared first once personal addresses are in: that comes with them)
  // the home house, or the house of one of their vacation hearths (its key is the place's id)
  const key = typeof b.vault === 'string' && b.vault && b.vault !== 'home' ? b.vault : 'home';
  const { data: home } = await db.from('user_home').select('place_id').eq('user_id', user).maybeSingle();
  if (!home) return reply(req, { ok: false, reason: 'no_home' });
  let vacation: { lat: number; lng: number } | null = null;
  if (key !== 'home') {
    const { data: vh } = await db.from('vacation_hearths').select('lat,lng').eq('user_id', user).eq('place_id', key).maybeSingle();
    if (!vh) return reply(req, { ok: false, reason: 'no_hearth' });
    vacation = { lat: Number(vh.lat), lng: Number(vh.lng) };
  }

  // the styles a house may be built in: which are open to this traveller, buying one, and the one free choice
  // (a vacation hearth is first made in the style of its own district, and that style is open for that hearth's house alone, whether or not it is owned)
  const vacStyle = vacation ? await styleNear(vacation.lat, vacation.lng, 40) : null;
  const opened = async () => { const st = await styleStatus(db, user); return { st, owned: vacStyle && !st.owned.includes(vacStyle) ? [...st.owned, vacStyle] : st.owned }; };
  if (b.action === 'styles') { const o = await opened(); return reply(req, { ok: true, ...o.st, owned: o.owned, ...(vacStyle ? { home: vacStyle } : {}) }); }
  if (b.action === 'style_buy' || b.action === 'style_choose') {
    const id = String(b.style ?? '');
    if (!HOUSE_STYLES.includes(id)) return reply(req, { ok: false, reason: 'bad_style' });
    const st = await styleStatus(db, user);
    if (st.owned.includes(id)) return reply(req, { ok: true, ...st });
    if (b.action === 'style_choose' && !st.needsChoice) return reply(req, { ok: false, reason: 'no_free_choice' });
    const { data: spent, error: e2 } = await db.rpc('unlock_style', { p_user: user, p_style: id, p_cost: b.action === 'style_choose' ? 0 : STYLE_COST });
    if (e2) return reply(req, { ok: false, reason: 'server' });
    if (spent === 'no_credits') return reply(req, { ok: false, reason: 'no_credits' });
    return reply(req, { ok: true, ...(await styleStatus(db, user)) });
  }

  const now = Date.now();
  const { data: row } = await db.from('home_house').select('state,version').eq('user_id', user).eq('house_key', key).maybeSingle();
  const version = (row?.version as number | undefined) ?? 0;
  const vault = normalize((row?.state as VaultHome | undefined) ?? newVault(now, newSeed())); // a vault in the old side-view layout is converted to the floorplan here
  if (vault.seed === undefined || vault.seed === 0) vault.seed = newSeed(); // a vault made before recipes existed gets its seed now (saved with the next change)

  // what neglect has done: settlers leaving, and pieces of loot picked at random (every piece they own is as likely as any other) to go missing
  const neglect = neglectAt(vault, now);
  const stolen: string[] = [];
  if (neglect.thefts > 0) {
    const { data: held } = await db.from('loot_bag').select('loot_id,qty').eq('user_id', user).gt('qty', 0);
    const pool = (held ?? []).map((h) => ({ loot: String(h.loot_id), qty: Number(h.qty) }));
    for (let i = 0; i < neglect.thefts; i++) {
      const total = pool.reduce((n, h) => n + h.qty, 0);
      if (total < 1) break;
      let pick = Math.floor(Math.random() * total);
      const hit = pool.find((h) => (pick -= h.qty) < 0) ?? pool[0];
      hit.qty -= 1;
      stolen.push(hit.loot);
    }
  }
  const taken: LootBag = {};
  for (const k of stolen) taken[k] = (taken[k] ?? 0) + 1;
  const base = neglect.vault;
  let next: VaultHome;
  let spend: LootBag = {};
  let refund: LootBag | null = null;
  /** The experience this action pays: every time a room or a piece is built (it spends loot each time, and a demolition gives back only half), so the key carries the save's version and is never the same twice. */
  let award: { key: string; points: number } | null = null;
  const piecesOf = (bag: LootBag) => Object.values(bag).reduce((n, v) => n + (Number(v) || 0), 0);
  switch (b.action) {
    case 'visit': next = checkIn(base, now); break;
    case 'build': {
      const r = applyBuild(checkIn(base, now), String(b.type) as never, Number(b.level ?? 0), Number(b.col), Number(b.row), now, b.dir === 'up' ? 'up' : 'down', b.shape === 'u' ? 'u' : 'straight', b.side === 'l' || b.side === 'r' || b.side === 'b' || b.side === 'f' ? b.side : undefined, b.vertical === true);
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      // the style of the new room: one this traveller may use (it is the style of the district for the entryway, imperial, or one bought)
      const o = await opened(), st = o.st;
      const want = typeof b.style === 'string' && HOUSE_STYLES.includes(b.style) ? b.style : (vacStyle ?? st.home);
      if (!o.owned.includes(want)) return reply(req, { ok: false, reason: 'style_locked' });
      next = r.vault; spend = r.recipe;
      for (const nr of next.rooms.slice(base.rooms.length)) (nr as { style?: string }).style = want;
      { const made = next.rooms[next.rooms.length - 1] as { type: string } | undefined; if (made) award = { key: `room:${made.type}`, points: Math.max(2, Math.ceil(0.5 * piecesOf(r.recipe))) }; }
      break;
    }
    case 'furnish': {
      const r = applyFurnish(checkIn(base, now), Number(b.room), String(b.item), now, b.at);
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      next = r.vault; spend = r.recipe;
      { const roomType = (next.rooms[Number(b.room)] as { type: string } | undefined)?.type; if (roomType) award = { key: `furn:${roomType}:${String(b.item)}`, points: Math.max(1, Math.round(0.25 * piecesOf(r.recipe))) }; }
      break;
    }
    case 'place': {
      const r = applyPlace(base, Number(b.room), String(b.item), b.at);
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      next = r.vault; break;
    }
    case 'settler': {
      const r = applySettler(base, String(b.kind), b.name, b.race);
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      next = r.vault; break;
    }
    case 'instrument': {
      const r = applyInstrument(base, Number(b.room), String(b.choice));
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      next = r.vault; break;
    }
    case 'demolish': {
      const r = applyDemolish(checkIn(base, now), Number(b.room), now);
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      next = r.vault; refund = r.refund; break;
    }
    case 'entry_style': {
      const want = typeof b.style === 'string' && HOUSE_STYLES.includes(b.style) ? b.style : '';
      const o = await opened();
      if (!want || !o.owned.includes(want)) return reply(req, { ok: false, reason: 'style_locked' });
      const r = applyEntryStyle(base, want);
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      next = r.vault; spend = r.recipe; break;
    }
    case 'rename': {
      const r = applyRename(base, Number(b.id), b.name);
      if (!r.ok) return reply(req, { ok: false, reason: r.reason });
      next = r.vault; break;
    }
    default: return reply(req, { error: 'bad_action' }, 400);
  }

  // the entryway has the style of the district of the hearth from the start
  {
    const entry = next.rooms.find((r) => r.type === 'entry') as ({ style?: string } & Record<string, unknown>) | undefined;
    if (entry && !entry.style) entry.style = vacation ? await styleNear(vacation.lat, vacation.lng, 40) : (await styleStatus(db, user)).home;
  }

  // what the settlers took is paid in the same step that saves the vault (a demolition's step only pays out, so they let it go that once)
  if (refund) stolen.length = 0;
  else for (const [k, n] of Object.entries(taken)) spend[k] = (spend[k] ?? 0) + n;
  // a demolished room's refund is paid in the same step that saves the vault (the loot is kept to 99 of each)
  const { data, error } = refund
    ? await db.rpc('house_demolish', { p_user: user, p_state: next, p_refund: refund, p_version: version, p_key: key })
    : await db.rpc('house_commit', { p_user: user, p_state: next, p_cost: spend, p_version: version, p_key: key, p_pay: b.payShort === true });
  if (error) return reply(req, { error: 'server' }, 500);
  const res = data as { ok: boolean; version?: number; reason?: string };
  if (!res.ok) return reply(req, { ok: false, reason: res.reason });
  let xp = 0;
  if (award) { const { data: gained } = await db.rpc('award_xp', { p_user: user, p_key: `${award.key}:${key}:${res.version ?? Date.now()}`, p_tenths: award.points * 10 }); xp = Number(gained ?? 0) / 10; }
  return reply(req, { ok: true, ...(xp ? { xp } : {}), vault: next, version: res.version, ...(refund ? { refund } : {}), ...(stolen.length ? { stolen } : {}), ...(neglect.left.length ? { left: neglect.left.map((x) => ({ kind: x.kind, ...(x.name ? { name: x.name } : {}) })) } : {}) });
});
