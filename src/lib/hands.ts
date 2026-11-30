// What may be in each hand in a fight, and what the weapon wheel offers a hand once the other has been chosen.
//
// Without Dual Agony only one hand comes up: a one-handed weapon or a school of magic (whichever is picked, on whichever side). With it both come up, and:
//   - the one-handed weapon on offer is the one equipped in the forge (its best), and each school of magic on offer is at its latest level;
//   - two one-handed weapons: the second hand is offered the next lower one (with the Ebony Pair made, and ebony the one equipped, both hands hold ebony);
//   - two schools of magic: the second hand is offered the schools that are not already in the first;
//   - only what is really available is offered (not everything with the rest dimmed).

import type { Arsenal, ItemCls } from './combat/data';
import { SPELL_ORDER, getLoadout, setLoadout } from './loadout';

export interface HandItem { cls: ItemCls; tier: number }
export const sameItem = (a: HandItem | null | undefined, b: HandItem | null | undefined): boolean => !!a && !!b && a.cls === b.cls && a.tier === b.tier;

/** The schools of magic known, each at its latest level. */
export const spellsKnown = (arsenal: Arsenal): HandItem[] => SPELL_ORDER.filter((c) => arsenal[c] > 0).map((c) => ({ cls: c, tier: arsenal[c] as number }));

/** What a hand may hold, given what is in the other hand (null if nothing is chosen there yet or Dual Agony is not owned). */
export function optionsFor(arsenal: Arsenal, dual: boolean, pair: boolean, other: HandItem | null): HandItem[] {
  const best: HandItem = { cls: 'onehand', tier: arsenal.onehand || 1 };
  const spells = spellsKnown(arsenal);
  if (!dual || !other) return [best, ...spells];
  if (other.cls === 'onehand') {
    const second: HandItem[] = pair && best.tier >= 4 && other.tier >= 4 ? [{ cls: 'onehand', tier: 4 }] : other.tier > 1 ? [{ cls: 'onehand', tier: other.tier - 1 }] : [];
    return [...second, ...spells];
  }
  return [best, ...spells.filter((sp) => sp.cls !== other.cls)];
}

/** The hands a fight begins with: the equipped one-handed weapon in the right, and (with Dual Agony) the LOWEST school of magic in the left (fire, then frost, then shock, then life drain when their levels are the same), or a second one-handed weapon when no magic is known. */
const valid = (it: HandItem | null | undefined, arsenal: Arsenal): boolean => !!it && (it.cls === 'onehand' ? it.tier >= 1 && it.tier <= (arsenal.onehand || 1) : SPELL_ORDER.includes(it.cls) && it.tier >= 1 && it.tier <= arsenal[it.cls]);
/** What the hands held the last time the wheel chose them, if all of it is still so; else null. */
export function savedHands(arsenal: Arsenal, dual: boolean): { left: HandItem | null; right: HandItem | null } | null {
  const h = getLoadout().hands;
  if (!h) return null;
  if (h.right && !valid(h.right, arsenal)) return null;
  if (h.left && (!dual || !valid(h.left, arsenal))) return null;
  return { left: h.left ?? null, right: h.right ?? null };
}
export function saveHands(h: { left: HandItem | null; right: HandItem | null }): void { const l = getLoadout(); l.hands = h; setLoadout(l); }
/** The hands for a fight: the ones last chosen on the wheel, else the defaults. */
export const startHands = (arsenal: Arsenal, dual: boolean, pair: boolean) => savedHands(arsenal, dual) ?? defaultHands(arsenal, dual, pair);

export function defaultHands(arsenal: Arsenal, dual: boolean, pair: boolean): { left: HandItem | null; right: HandItem | null } {
  const right: HandItem = { cls: 'onehand', tier: arsenal.onehand || 1 };
  if (!dual) return { left: null, right };
  const spells = spellsKnown(arsenal).sort((a, b) => a.tier - b.tier || SPELL_ORDER.indexOf(a.cls) - SPELL_ORDER.indexOf(b.cls));
  if (spells.length) return { left: spells[0], right };
  const left = optionsFor(arsenal, true, pair, right)[0] ?? null;
  return { left, right };
}
