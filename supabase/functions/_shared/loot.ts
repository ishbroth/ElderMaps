// The loot of the realm (the same kinds as src/lib/loot.ts, which is what the page shows; this copy is what the server rolls from). Seven materials and ingots, and three herb SLOTS (the same
// three everywhere: only their names change with the region, in the page). The ids are working names.

export const MATERIALS = ['wood', 'stone', 'leather', 'iron', 'dwarven', 'gold', 'ebony'];
export const HERB_SLOTS = ['herb_a', 'herb_b', 'herb_c'];

/** The least and most pieces a win pays, by worth. */
export function lootRangeFor(worth: number): [number, number] {
  if (worth >= 75) return [7, 10];
  if (worth >= 50) return [5, 8];
  if (worth >= 30) return [4, 5];
  if (worth >= 15) return [3, 4];
  return [2, 3];
}

/** What a win pays: a number of pieces within the place's range, each its own roll: one in five a herb (any of the three slots, equally), the rest any one of the seven materials and ingots, all equally likely. */
export function rollLoot(worth: number, _province: string, random: () => number = Math.random): Record<string, number> {
  const [min, max] = lootRangeFor(worth);
  const pieces = min + Math.floor(random() * (max - min + 1));
  const out: Record<string, number> = {};
  for (let n = 0; n < pieces; n++) {
    const pool = random() < 0.2 ? HERB_SLOTS : MATERIALS;
    const id = pool[Math.floor(random() * pool.length)];
    out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}
