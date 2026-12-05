// The forge and the alchemist: weapons, spells, health potions, shouts and the use of both hands, bought with loot. The prices are here and nowhere else: the page asks
// for the catalogue and shows it.
//
// POST { action: 'catalog' }          ->  { items: [{ id, name, kind, cls?, tier?, cost, herbs, owned, canBuy }], loot, pack: { potions, shouts, dual }, arsenal }
// POST { action: 'buy', id }          ->  { ok: true } | { error: 'cannot_pay' | 'owned' | 'need_previous' | 'bad_item' }
// Deploy: supabase functions deploy shop

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';

const HERBS = ['herb_a', 'herb_b', 'herb_c'];
/** The asks of the potion, the shout and Dual Agony change with the board, every four hours (as in WastelandMaps); the weapons' asks stay as they are for each traveller. */
const WINDOW_MS = 4 * 3_600_000;

interface Recipe { id: string; name: string; kind: 'weapon' | 'potion' | 'shout' | 'dual' | 'pair'; cls?: string; tier?: number; cost: Record<string, number>; herbs: number; /** How many pieces are materials and how many herbs (the asks of potions, shouts and Dual Agony are random mixes of these). */ mats?: number; herbPieces?: number }
const W = (cls: string, tier: number, name: string, cost: Record<string, number>): Recipe => ({ id: `${cls}${tier}`, name, kind: 'weapon', cls, tier, cost, herbs: 0 });
const RECIPES: Recipe[] = [
  // the one-handed weapon is where everyone begins (tier 1 is free)
  W('onehand', 2, 'Steel Shortsword', { iron: 6, leather: 2 }), W('onehand', 3, 'Dwarven War Axe', { gold: 5, iron: 4 }), W('onehand', 4, 'Ebony Mace', { ebony: 5, gold: 3 }),
  W('twohand', 1, 'Iron Halberd', { iron: 8, wood: 4, leather: 2 }), W('twohand', 2, 'Steel Greatsword', { iron: 10, dwarven: 2, leather: 3 }), W('twohand', 3, 'Dwarven Battleaxe', { gold: 8, iron: 6 }), W('twohand', 4, 'Ebony Warhammer', { ebony: 7, gold: 4 }),
  // the Enchanted fifth tier (the same weapon as the top one, with an enchantment to pick): more pieces than the top weapon asks
  W('onehand', 5, 'Enchanted Ebony Mace', { ebony: 8, gold: 4, dwarven: 2 }), W('twohand', 5, 'Enchanted Ebony Warhammer', { ebony: 10, gold: 5, dwarven: 3 }), W('bow', 5, 'Enchanted Ebony Bow', { ebony: 9, wood: 4, gold: 3 }),
  W('bow', 1, 'Hunting Bow', { wood: 6, leather: 3 }), W('bow', 2, 'Longbow', { wood: 8, iron: 3, leather: 2 }), W('bow', 3, 'Dwarven Bow', { gold: 4, wood: 6 }), W('bow', 4, 'Ebony Bow', { ebony: 4, wood: 6 }),
  W('shock', 1, 'Sparks', { stone: 4, gold: 1 }), W('shock', 2, 'Lightning', { stone: 6, gold: 2 }), W('shock', 3, 'Chain Lightning', { stone: 8, gold: 4, dwarven: 1 }), W('shock', 4, 'Thunderstorm', { stone: 10, gold: 6, ebony: 2 }),
  W('frost', 1, 'Ice Spike', { stone: 4, gold: 1 }), W('frost', 2, 'Ice Lance', { stone: 6, gold: 2 }), W('frost', 3, 'Glacier Spear', { stone: 8, gold: 4, dwarven: 1 }), W('frost', 4, "Winter's Fang", { stone: 10, gold: 6, ebony: 2 }),
  W('fire', 1, 'Firebolt', { stone: 4, gold: 1 }), W('fire', 2, 'Fireball', { stone: 6, gold: 2 }), W('fire', 3, 'Inferno', { stone: 8, gold: 4, dwarven: 1 }), W('fire', 4, "Sun's Wrath", { stone: 10, gold: 6, ebony: 2 }),
  W('drain', 1, 'Life Drain', { stone: 5, gold: 2 }), W('drain', 2, 'Soul Siphon', { stone: 7, gold: 3 }), W('drain', 3, 'Vampiric Grasp', { stone: 9, gold: 5, dwarven: 1 }), W('drain', 4, 'Heart Tide', { stone: 12, gold: 7, ebony: 2 }),
  // what can be drunk or shouted, and the use of both hands
  { id: 'potion', name: 'Health Potion', kind: 'potion', cost: {}, herbs: 0, mats: 0, herbPieces: 3 },
  { id: 'shout', name: 'Shout', kind: 'shout', cost: {}, herbs: 0, mats: 0, herbPieces: 3 },
  { id: 'dual', name: 'Dual Agony', kind: 'dual', cost: {}, herbs: 0, mats: 3, herbPieces: 3 },
  { id: 'pair', name: 'Balanced Force', kind: 'pair', cost: {}, herbs: 0, mats: 8, herbPieces: 0 },
];

const KINDS = ['wood', 'stone', 'leather', 'iron', 'dwarven', 'gold', 'ebony'];
/** What a recipe asks for, as a random mix: as many pieces as the list above adds up to, each piece any of the seven kinds with the same chance, the same mix every time for the same traveller. */
function mixCost(user: string, r: Recipe, windowNo: number): Record<string, number> {
  const rotating = r.kind !== 'weapon';
  const pieces = rotating ? (r.mats ?? 0) : Object.values(r.cost).reduce((n, v) => n + v, 0);
  let h = 2166136261;
  for (const ch of `${user}:${r.id}:${rotating ? windowNo : 0}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out: Record<string, number> = {};
  for (let i = 0; i < pieces; i++) { const k = KINDS[Math.floor(next() * KINDS.length)]; out[k] = (out[k] ?? 0) + 1; }
  for (let i = 0; i < (r.herbPieces ?? 0); i++) { const k = HERBS[Math.floor(next() * HERBS.length)]; out[k] = (out[k] ?? 0) + 1; }
  return out;
}

/** The three ways to pay for a health potion or a shout on the board: the same three pieces each (herbs and the stuff of the forge in different mixes), a new set every four hours. */
const MIXES: { herbs: number; mats: number }[] = [{ herbs: 3, mats: 0 }, { herbs: 1, mats: 2 }, { herbs: 0, mats: 3 }];
function offersFor(user: string, item: 'potion' | 'shout', windowNo: number): { id: string; cost: Record<string, number> }[] {
  return MIXES.map((m, i) => {
    const r: Recipe = { id: `${item}${i}`, name: item, kind: item, cost: {}, herbs: 0, mats: m.mats, herbPieces: m.herbs };
    return { id: `${item}${i}`, cost: mixCost(user, r, windowNo) };
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const db = serviceClient();

  const state = async () => {
    const [{ data: bag }, { data: arsenalRows }, { data: pack }] = await Promise.all([
      db.from('loot_bag').select('loot_id,qty').eq('user_id', user),
      db.from('arsenal').select('cls,tier,enchant').eq('user_id', user),
      db.from('pack').select('potions,shouts,dual,pair').eq('user_id', user).maybeSingle(),
    ]);
    const loot: Record<string, number> = {};
    for (const r of bag ?? []) loot[r.loot_id as string] = r.qty as number;
    const arsenal: Record<string, number> = { onehand: 1 };
    const enchants: Record<string, string | null> = {};
    for (const r of arsenalRows ?? []) { arsenal[r.cls as string] = Math.max(arsenal[r.cls as string] ?? 0, r.tier as number); if (r.enchant) enchants[r.cls as string] = r.enchant as string; }
    return { loot, arsenal, enchants, pack: { potions: pack?.potions ?? 0, shouts: pack?.shouts ?? 0, dual: pack?.dual ?? false, pair: pack?.pair ?? false } };
  };
  const windowNo = Math.floor(Date.now() / WINDOW_MS);
  const windowEnds = (windowNo + 1) * WINDOW_MS;
  const canPay = (r: Recipe, loot: Record<string, number>) => Object.entries(r.cost).every(([k, v]) => (loot[k] ?? 0) >= v);
  const hasMagic = (arsenal: Record<string, number>) => ['shock', 'frost', 'fire', 'drain'].some((c) => (arsenal[c] ?? 0) > 0);

  if (b.action === 'catalog') {
    const s = await state();
    const items = RECIPES.map((r0) => {
      const r: Recipe = { ...r0, cost: mixCost(user, r0, windowNo) };
      const owned = r.kind === 'weapon' ? (s.arsenal[r.cls as string] ?? 0) >= (r.tier as number) : r.kind === 'dual' ? s.pack.dual : r.kind === 'pair' ? s.pack.pair : false;
      const previous = r.kind === 'pair' ? s.pack.dual && (s.arsenal.onehand ?? 1) >= 2 : r.kind === 'dual' ? hasMagic(s.arsenal) : r.kind !== 'weapon' || (r.tier as number) <= 1 || (s.arsenal[r.cls as string] ?? 0) >= (r.tier as number) - 1;
      return { id: r.id, name: r.name, kind: r.kind, cls: r.cls, tier: r.tier, cost: r.cost, herbs: r.herbs, owned, locked: !previous, canBuy: !owned && previous && canPay(r, s.loot) };
    });
    // the board: three ways to pay for each potion and shout, and which of them have been bought in this window
    const { data: bought } = await db.from('trade_purchases').select('item,trade_id').eq('user_id', user).eq('window_no', windowNo);
    const done = new Set((bought ?? []).map((r) => `${r.item}:${r.trade_id}`));
    const trades = Object.fromEntries((['potion', 'shout'] as const).map((it) => [it, offersFor(user, it, windowNo).map((t) => ({ ...t, bought: done.has(`${it}:${t.id}`) }))]));
    return reply(req, { items, ...s, trades, windowEnds });
  }

  // one of the three on the board, once: it is marked as bought first, and the mark is taken back if the loot is not there
  if (b.action === 'trade') {
    const item = b.item === 'shout' ? 'shout' : b.item === 'potion' ? 'potion' : null;
    const offer = item ? offersFor(user, item, windowNo).find((t) => t.id === b.trade) : null;
    if (!item || !offer) return reply(req, { error: 'bad_item' }, 400);
    const mark = await db.from('trade_purchases').insert({ user_id: user, item, trade_id: offer.id, window_no: windowNo });
    if (mark.error) return mark.error.code === '23505' ? reply(req, { error: 'bought' }, 409) : reply(req, { error: 'server' }, 500);
    const { data: paid } = await db.rpc('spend_loot', { p_user: user, p_cost: offer.cost, p_herbs: 0, p_herb_ids: HERBS, p_pay_short: b.payShort === true });
    if (!paid) { await db.from('trade_purchases').delete().eq('user_id', user).eq('item', item).eq('trade_id', offer.id).eq('window_no', windowNo); return reply(req, { error: 'cannot_pay' }, 402); }
    const now = (await state()).pack;
    await db.from('pack').upsert({ user_id: user, potions: now.potions + (item === 'potion' ? 1 : 0), shouts: now.shouts + (item === 'shout' ? 1 : 0), dual: now.dual, pair: now.pair ?? false });
    return reply(req, { ok: true });
  }

  if (b.action === 'buy') {
    const r0 = RECIPES.find((x) => x.id === b.id);
    if (!r0) return reply(req, { error: 'bad_item' }, 400);
    const r: Recipe = { ...r0, cost: mixCost(user, r0, windowNo) };
    const s = await state();
    if (r.kind === 'weapon') {
      if ((s.arsenal[r.cls as string] ?? 0) >= (r.tier as number)) return reply(req, { error: 'owned' }, 409);
      if ((r.tier as number) > 1 && (s.arsenal[r.cls as string] ?? 0) < (r.tier as number) - 1) return reply(req, { error: 'need_previous' }, 409);
    }
    if (r.kind === 'dual' && s.pack.dual) return reply(req, { error: 'owned' }, 409);
    if (r.kind === 'dual' && !hasMagic(s.arsenal)) return reply(req, { error: 'need_magic' }, 409);
    if (r.kind === 'pair' && s.pack.pair) return reply(req, { error: 'owned' }, 409);
    if (r.kind === 'pair' && !(s.pack.dual && (s.arsenal.onehand ?? 1) >= 2)) return reply(req, { error: 'need_previous' }, 409);
    const { data: paid } = await db.rpc('spend_loot', { p_user: user, p_cost: r.cost, p_herbs: 0, p_herb_ids: HERBS, p_pay_short: b.payShort === true });
    if (!paid) return reply(req, { error: 'cannot_pay' }, 402);
    let xp = 0;
    if (r.kind === 'weapon') {
      await db.from('arsenal').upsert({ user_id: user, cls: r.cls, tier: r.tier }, { onConflict: 'user_id,cls' });
      // making a weapon pays a little experience, once for each tier of each kind: 2, 4, 5, 8 and 10 points
      const { data: gained } = await db.rpc('award_xp', { p_user: user, p_key: `weapon:${r.cls}:${r.tier}`, p_tenths: ([2, 4, 5, 8, 10][(r.tier as number) - 1] ?? 2) * 10 });
      xp = Number(gained ?? 0) / 10;
    } else {
      const now = s.pack;
      await db.from('pack').upsert({ user_id: user, potions: now.potions + (r.kind === 'potion' ? 1 : 0), shouts: now.shouts + (r.kind === 'shout' ? 1 : 0), dual: now.dual || r.kind === 'dual', pair: ((now as { pair?: boolean }).pair ?? false) || r.kind === 'pair' }, { onConflict: 'user_id' });
    }
    return reply(req, { ok: true, ...(xp ? { xp } : {}) });
  }

  // the enchantment of an Enchanted weapon, picked once (when it is made)
  if (b.action === 'enchant') {
    const cls = String(b.cls), pick = String(b.enchant);
    if (!['onehand', 'twohand', 'bow'].includes(cls) || !['fire', 'frost', 'shock'].includes(pick)) return reply(req, { error: 'bad_item' }, 400);
    const { data: row } = await db.from('arsenal').select('tier,enchant').eq('user_id', user).eq('cls', cls).maybeSingle();
    if (!row || (row.tier as number) < 5) return reply(req, { error: 'need_previous' }, 409);
    if (row.enchant) return reply(req, { error: 'owned' }, 409);
    await db.from('arsenal').update({ enchant: pick }).eq('user_id', user).eq('cls', cls);
    return reply(req, { ok: true });
  }
  return reply(req, { error: 'bad_action' }, 400);
});
