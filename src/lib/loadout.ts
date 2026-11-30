// What is in the hands for a fight, as chosen in the forge: for each kind of weapon the one shown there (a tier already owned) is the one equipped, and the left hand holds the spell
// of the school last chosen. Kept on the device. The right hand always holds the one-handed weapon and the left always magic.

import type { Arsenal, ItemCls } from './combat/data';

export const SPELL_ORDER: ItemCls[] = ['fire', 'frost', 'shock', 'drain'];
const KEY = 'eldermaps:loadout2';
export interface Loadout { spell: ItemCls | ''; tiers: Partial<Record<ItemCls, number>>; /** What the two hands held when the wheel was last used (kept for the next fight). */ hands?: { left: { cls: ItemCls; tier: number } | null; right: { cls: ItemCls; tier: number } | null } }

export function getLoadout(): Loadout {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Loadout>;
    return { spell: (SPELL_ORDER as string[]).includes(o.spell ?? '') ? (o.spell as ItemCls) : '', tiers: o.tiers ?? {}, hands: o.hands };
  } catch { return { spell: '', tiers: {} }; }
}
export function setLoadout(l: Loadout): void { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* fine */ } }

/** The tier of a kind that is equipped (the one chosen in the forge if it is owned, else the best owned). */
export function equippedTier(arsenal: Record<string, number>, cls: ItemCls, l: Loadout = getLoadout()): number {
  const owned = Number(arsenal[cls]) || (cls === 'onehand' ? 1 : 0);
  const t = l.tiers[cls] ?? 0;
  return t >= 1 && t <= owned ? t : owned;
}
/** The school of magic in the left hand (the one chosen if it is known, else the first known). */
export function equippedSpell(arsenal: Record<string, number>, l: Loadout = getLoadout()): ItemCls | null {
  return l.spell && Number(arsenal[l.spell]) > 0 ? l.spell : SPELL_ORDER.find((c) => Number(arsenal[c]) > 0) ?? null;
}
/** Equips a tier of a kind (for a spell, also makes its school the left hand's). */
export function equip(cls: ItemCls, tier: number): void {
  const l = getLoadout();
  l.tiers[cls] = tier;
  if ((SPELL_ORDER as string[]).includes(cls)) l.spell = cls;
  setLoadout(l);
}

/** The arsenal as the forge shaped it (each kind at its equipped tier), and the spell in the left hand. */
export function applyLoadout(arsenal: Arsenal): { arsenal: Arsenal; spell: ItemCls | null } {
  const l = getLoadout();
  const out = { ...arsenal };
  for (const cls of Object.keys(arsenal) as ItemCls[]) if (arsenal[cls]) out[cls] = equippedTier(arsenal, cls, l) as Arsenal[ItemCls];
  return { arsenal: out, spell: equippedSpell(arsenal, l) };
}
