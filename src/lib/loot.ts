// The things a survivor picks up. The ids are working names; the `name` is what people read, and it is our own: nothing here may use a name from the games on screen.
// Seven materials and ingots (found everywhere, every kind equally likely) and three kinds of herb. The herbs are three SLOTS, the same three everywhere: the bag holds a number of
// each slot, and only the NAME of a slot changes with the region the traveller is in (the quantities never do), so nothing earned in one land is stuck there.

import type { ProvinceId } from './lore';

export type LootKind = 'material' | 'ingot' | 'herb';

export interface Loot {
  id: string;
  /** What it is called on screen (for a herb, the name in the home region of the herbs). */
  name: string;
  kind: LootKind;
  /** What it is, in a line. */
  blurb: string;
}

export const LOOT: Loot[] = [
  { id: 'wood', name: 'Timber', kind: 'material', blurb: 'Split logs and beams.' },
  { id: 'stone', name: 'Quarry Stone', kind: 'material', blurb: 'Dressed blocks from old walls.' },
  { id: 'leather', name: 'Tanned Hide', kind: 'material', blurb: 'Strips of cured leather.' },
  { id: 'iron', name: 'Iron Ingot', kind: 'ingot', blurb: 'A bar of plain, workable iron.' },
  { id: 'dwarven', name: 'Dwarven Ingot', kind: 'ingot', blurb: 'A bronze-gold bar from the old underground forges.' },
  { id: 'gold', name: 'Gold Ingot', kind: 'ingot', blurb: 'A heavy bar of gold.' },
  { id: 'ebony', name: 'Ebony Ingot', kind: 'ingot', blurb: 'A bar of black glass-metal, cold to the touch.' },
  { id: 'herb_a', name: 'Chimeroot', kind: 'herb', blurb: 'A herb of the land.' },
  { id: 'herb_b', name: 'Houndroot', kind: 'herb', blurb: 'A herb of the land.' },
  { id: 'herb_c', name: 'Fieldmint', kind: 'herb', blurb: 'A herb of the land.' },
];

/** The three herb slots, and the materials. */
export const HERB_SLOTS = ['herb_a', 'herb_b', 'herb_c'] as const;
export const MATERIAL_IDS = ['wood', 'stone', 'leather', 'iron', 'dwarven', 'gold', 'ebony'] as const;
export const isHerb = (id: string): boolean => (HERB_SLOTS as readonly string[]).includes(id);

/** What the three herbs are called in each region: the same three slots everywhere, with the names of the land. */
const HERB_NAMES: Record<string, [string, string, string]> = {
  skyrim: ['Frostdown', 'Rimeberry', 'Houndroot'], solstheim: ['Frostdown', 'Rimeberry', 'Houndroot'], atmora: ['Frostdown', 'Rimeberry', 'Houndroot'],
  cyrodiil: ['Chimeroot', 'Houndroot', 'Fieldmint'], highrock: ['Chimeroot', 'Houndroot', 'Heathbell'], summerset: ['Chimeroot', 'Sunpetal', 'Houndroot'],
  morrowind: ['Cinder Yam', 'Marshberry', 'Glowcap'], telvanni: ['Cinder Yam', 'Marshberry', 'Glowcap'], redoran: ['Cinder Yam', 'Marshberry', 'Glowcap'], hlaalu: ['Cinder Yam', 'Marshberry', 'Glowcap'], velothi: ['Cinder Yam', 'Marshberry', 'Glowcap'],
  blackmarsh: ['Marshberry', 'Heartwood Sap', 'Blisterbloom'], valenwood: ['Heartwood Sap', 'Glowcap', 'Blisterbloom'],
  elsweyr: ['Moonsugar', 'Dune Lily', 'Sandpepper'], hammerfell: ['Moonsugar', 'Dune Lily', 'Sandpepper'],
  orsinium: ['Tuskthistle', 'Houndroot', 'Ironmoss'], shivering: ['Glowcap', 'Fevernettle', 'Twistvine'],
};

/** What a kind of loot is called in a region (only a herb's name depends on the region). */
export function lootNameIn(id: string, province: ProvinceId | string | null | undefined): string {
  const slot = (HERB_SLOTS as readonly string[]).indexOf(id);
  if (slot >= 0) return (HERB_NAMES[province ?? ''] ?? HERB_NAMES.cyrodiil)[slot];
  return LOOT.find((l) => l.id === id)?.name ?? id;
}
