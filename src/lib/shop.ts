// The forge and the alchemist, from the page's side: the catalogue (with prices) comes from the server, and so does every purchase.

import { db } from './account';
import { showXp } from './xp';

export interface ShopItem { id: string; name: string; kind: 'weapon' | 'potion' | 'shout' | 'dual' | 'pair'; cls?: string; tier?: number; cost: Record<string, number>; herbs: number; owned: boolean; locked: boolean; canBuy: boolean }
export interface ShopState { items: ShopItem[]; loot: Record<string, number>; pack: { potions: number; shouts: number; dual: boolean; pair?: boolean }; arsenal: Record<string, number>; /** The enchantment picked for each Enchanted weapon. */ enchants?: Record<string, string | null>; /** When the asks of the potion, the shout and Dual Agony change (milliseconds since 1970). */ windowEnds?: number }

export async function loadShop(): Promise<ShopState | null> {
  const { data, error } = await db().functions.invoke('shop', { body: { action: 'catalog' } });
  return error || !data ? null : (data as ShopState);
}

export async function buyItem(id: string, payShort = false): Promise<'ok' | 'cannot_pay' | 'owned' | 'need_previous' | 'need_magic' | 'failed'> {
  const { data, error } = await db().functions.invoke('shop', { body: { action: 'buy', id, ...(payShort ? { payShort: true } : {}) } });
  if (!error) { const xp = (data as { xp?: number } | null)?.xp; if (xp) showXp(xp); return 'ok'; }
  let reason = 'failed';
  const response = (error as { context?: Response }).context;
  if (response) { try { reason = ((await response.json()) as { error?: string }).error ?? 'failed'; } catch { /* no body */ } }
  return reason as 'failed';
}

/** Picks the enchantment of an Enchanted weapon (once, when it is made). */
export async function chooseEnchant(cls: string, enchant: 'fire' | 'frost' | 'shock'): Promise<boolean> {
  const { error } = await db().functions.invoke('shop', { body: { action: 'enchant', cls, enchant } });
  return !error;
}
