// What is in the hands for a fight, as chosen in the inventory: the right hand holds a one-handed weapon (any tier owned), the left hand holds magic (any spell owned). Kept on the device.

import { weaponAt, type Arsenal, type ItemCls } from './combat/data';

export const SPELL_ORDER: ItemCls[] = ['fire', 'frost', 'shock', 'drain'];
const KEY = 'eldermaps:loadout';
export interface Loadout { spell: ItemCls | ''; tier: number }

export function getLoadout(): Loadout {
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Loadout>; return { spell: (SPELL_ORDER as string[]).includes(o.spell ?? '') ? (o.spell as ItemCls) : '', tier: Number(o.tier) || 0 }; } catch { return { spell: '', tier: 0 }; }
}
export function setLoadout(l: Loadout): void { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* fine */ } }

/** The arsenal as the loadout shapes it (the one-handed weapon is the tier picked, if owned), and the spell in the left hand (the one picked if owned, else the first owned, else none). */
export function applyLoadout(arsenal: Arsenal): { arsenal: Arsenal; spell: ItemCls | null } {
  const l = getLoadout();
  const owned = arsenal.onehand || 1;
  const tier = l.tier >= 1 && l.tier <= owned ? l.tier : owned;
  const spell = l.spell && arsenal[l.spell] ? l.spell : SPELL_ORDER.find((c) => arsenal[c]) ?? null;
  return { arsenal: { ...arsenal, onehand: tier as Arsenal['onehand'] }, spell };
}
export const handName = (cls: ItemCls, tier: number): string => weaponAt(cls, tier as 1 | 2 | 3 | 4).name;
