// What may be in each hand in a fight, and what the weapon wheel offers a hand.
//
// Without Dual Agony only one hand comes up: a one-handed weapon or a school of magic (whichever is picked, on whichever side). With it both come up, and each hand's wheel offers everything: the one-handed weapon
// equipped in the forge and each school of magic at its latest level. Picking for one hand sets the other: a weapon in one hand means magic in the other and a spell means the weapon in the other (a weapon picked for
// the hand the other holds it in moves across, and the hand it left goes to magic). With Balanced Force, both hands may hold the same weapon, or any two spells (the same one twice, or two different).

import type { Arsenal, ItemCls } from './combat/data';
import { SPELL_ORDER, getLoadout, setLoadout } from './loadout';

export interface HandItem { cls: ItemCls; tier: number }
export const sameItem = (a: HandItem | null | undefined, b: HandItem | null | undefined): boolean => !!a && !!b && a.cls === b.cls && a.tier === b.tier;

/** The schools of magic known, each at its latest level. */
export const spellsKnown = (arsenal: Arsenal): HandItem[] => SPELL_ORDER.filter((c) => arsenal[c] > 0).map((c) => ({ cls: c, tier: arsenal[c] as number }));

/** What a hand may hold: with Dual Agony and without it, the equipped one-handed weapon and each school of magic known (what is then done with the other hand is decided where it is picked, see pickPair). */
export function optionsFor(arsenal: Arsenal, _dual: boolean, _pair: boolean, _other: HandItem | null): HandItem[] {
  return [{ cls: 'onehand', tier: arsenal.onehand || 1 }, ...spellsKnown(arsenal)];
}
/** The school of magic a hand goes to when it is not chosen: the lowest known (fire, then frost, then shock, then life drain when their levels are the same). */
export const defaultSpell = (arsenal: Arsenal): HandItem | null => spellsKnown(arsenal).sort((a, b) => a.tier - b.tier || SPELL_ORDER.indexOf(a.cls) - SPELL_ORDER.indexOf(b.cls))[0] ?? null;
/**
 * The two hands after one is picked (Dual Agony owned). Without Balanced Force: a weapon picked for one hand leaves magic in the other (the one it held if that was magic, else the default), and a spell picked
 * leaves the weapon in the other. With it, the other hand keeps what it holds (two weapons, or two spells, may stand together).
 */
export function pickPair(arsenal: Arsenal, pair: boolean, held: { left: HandItem | null; right: HandItem | null }, side: 'left' | 'right', it: HandItem): { left: HandItem | null; right: HandItem | null } {
  const other = side === 'left' ? 'right' : 'left';
  const weapon: HandItem = { cls: 'onehand', tier: arsenal.onehand || 1 };
  const o = held[other];
  let rest: HandItem | null;
  if (pair) rest = o && valid(o, arsenal) ? o : it.cls === 'onehand' ? defaultSpell(arsenal) : weapon;
  else if (it.cls === 'onehand') rest = o && o.cls !== 'onehand' && valid(o, arsenal) ? o : defaultSpell(arsenal);
  else rest = weapon;
  return { [side]: it, [other]: rest } as { left: HandItem | null; right: HandItem | null };
}

/** The hands a fight begins with: the equipped one-handed weapon in the right, and (with Dual Agony) the LOWEST school of magic in the left (fire, then frost, then shock, then life drain when their levels are the same), or a second one-handed weapon when no magic is known. */
const valid = (it: HandItem | null | undefined, arsenal: Arsenal): boolean => !!it && (it.cls === 'onehand' || (SPELL_ORDER.includes(it.cls) && arsenal[it.cls] > 0));
/** What the hands held the last time the wheel chose them, if all of it is still so; else null. */
export function savedHands(arsenal: Arsenal, dual: boolean): { left: HandItem | null; right: HandItem | null } | null {
  const h = getLoadout().hands;
  if (!h) return null;
  if (h.right && !valid(h.right, arsenal)) return null;
  if (h.left && (!dual || !valid(h.left, arsenal))) return null;
  // (the hands keep WHAT was chosen; which weapon or level of a spell that is, is always the one equipped now, so a change made in the inventory is carried into the next fight)
  const now = (it: HandItem | null | undefined): HandItem | null => (it ? { cls: it.cls, tier: it.cls === 'onehand' ? arsenal.onehand || 1 : arsenal[it.cls] } : null);
  return { left: now(h.left), right: now(h.right) };
}
export function saveHands(h: { left: HandItem | null; right: HandItem | null }): void { const l = getLoadout(); l.hands = h; setLoadout(l); }
/** The hands for a fight: the ones last chosen on the wheel, else the defaults. */
export const startHands = (arsenal: Arsenal, dual: boolean, pair: boolean) => savedHands(arsenal, dual) ?? defaultHands(arsenal, dual, pair);

export function defaultHands(arsenal: Arsenal, dual: boolean, pair: boolean): { left: HandItem | null; right: HandItem | null } {
  const right: HandItem = { cls: 'onehand', tier: arsenal.onehand || 1 };
  if (!dual) return { left: null, right };
  const sp = defaultSpell(arsenal);
  return { left: sp ?? (pair ? right : null), right };
}
