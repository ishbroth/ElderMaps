// Names for a hearthstile, made up in the manner of the Elder Scrolls' houses (Breezehome, the Grey Home, the House of Regret), drawn from the folk of the land the house stands in.
// Only the traveller sees it, so nothing here is checked for rude words (the names that show on the leaderboard are, in lib/clean.ts).

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

interface Kit { a: string[]; b: string[]; home: string[]; of: string[]; own?: string[] }

const KITS: Record<string, Kit> = {
  nordic: { a: ['Breeze', 'Snow', 'Frost', 'Wolf', 'Bear', 'Raven', 'Iron', 'Oak', 'Storm', 'Hearth', 'Ice', 'Mead', 'Honor', 'Stone'], b: ['home', 'hold', 'hall', 'stead', 'stad', 'fast', 'rest', 'keep'], home: ['Longhouse', 'Hall', 'Hold', 'Home'], of: ['Winter', 'the Wolf', 'Ysgramor', 'the North Wind', 'Sovngarde', 'Old Hroldan'], own: ['Hjerim', 'Windstad', 'Honorhall', 'Vlindrel'] },
  imperial: { a: ['Marble', 'Eagle', 'Laurel', 'Gold', 'Crown', 'Garnet', 'Sun', 'Olive'], b: ['house', 'villa', 'court', 'gate', 'hall'], home: ['Villa', 'Manor', 'House', 'Residence'], of: ['the Empire', 'Tiber Septim', 'the Dragon Throne', 'Cyrod', 'the Nine'], own: ['Cheydinhal Manor', 'the White Gold Villa'] },
  breton: { a: ['Rose', 'Moon', 'Silver', 'Thorn', 'Lily', 'Wren', 'Gray', 'Glen'], b: ['hold', 'moor', 'garden', 'keep', 'bower'], home: ['Manor', 'Court', 'Keep', 'Lodge'], of: ['Camlorn', 'the Wayrest Rose', 'High Rock', 'the Old Magic', 'Evermoor'], own: ['Moonwatch Hall'] },
  hlaalu: { a: ['Silt', 'Ash', 'Coin', 'Salt', 'Spice', 'Pearl', 'Reed', 'Mud'], b: ['house', 'port', 'stead', 'hall'], home: ['Trading House', 'Manor', 'Home'], of: ['Hlaalu', 'the Merchant Council', 'Many Coins', 'Balmora'], own: ['Hlaalu Tradehouse'] },
  redoran: { a: ['Ash', 'Shell', 'Ember', 'Bone', 'Fire', 'Chitin', 'Stone', 'Cinder'], b: ['hold', 'guard', 'watch', 'keep'], home: ['Stronghold', 'Hall', 'Watchhouse'], of: ['Honor', 'Redoran', 'the Warrior', 'Duty', 'Vvardenfell'], own: ['Ald-ruhn Hall'] },
  telvanni: { a: ['Mushroom', 'Spore', 'Tower', 'Star', 'Grey', 'Sky', 'Glass', 'Wizard'], b: ['spire', 'tower', 'stalk', 'cap'], home: ['Tower', 'Spire', 'Mushroom Tower'], of: ['Telvanni', 'the Wizard-Lords', 'Strange Fungus', 'Sadrith Mora'], own: ['Tel Naga'] },
  velothi: { a: ['Dust', 'Temple', 'Obsidian', 'Ghost', 'Ash', 'Basalt', 'Vivec', 'Silent'], b: ['shrine', 'rest', 'hold', 'vault'], home: ['Shrine', 'Sanctuary', 'Tomb-House'], of: ['the Tribunal', 'Ancestors', 'Almsivi', 'the Ghostfence', 'Resdayn'], own: ['Velothi Sanctuary'] },
  argonian: { a: ['Reed', 'Marsh', 'Black', 'Hist', 'Fen', 'Mire', 'Eel', 'Sap'], b: ['nest', 'hut', 'root', 'pool', 'hollow'], home: ['Hollow', 'Nest', 'Hut', 'Rootlodge'], of: ['the Hist', 'Black Marsh', 'Many Waters', 'Argonia', 'the Long Mire'], own: ['Lilmoth Hollow'] },
  redguard: { a: ['Sand', 'Sun', 'Scimitar', 'Palm', 'Oasis', 'Dune', 'Salt', 'Copper'], b: ['house', 'court', 'rest', 'gate', 'well'], home: ['Palace', 'Court', 'House', 'Haven'], of: ['Sentinel', 'the Crown', 'Yokuda', 'the Forgotten Sea', 'Hammerfell'], own: ['Hegathe Villa'] },
  altmer: { a: ['Crystal', 'Golden', 'Gleam', 'Lantern', 'Aldmeri', 'Sun', 'Light', 'Silver'], b: ['spire', 'light', 'glass', 'hall'], home: ['Tower', 'Sanctum', 'Spire'], of: ['Summerset', 'the Thalmor', 'Auri-El', 'the Crystal Tower', 'Alinor'], own: ['Alinor Spire'] },
  bosmer: { a: ['Green', 'Moss', 'Bough', 'Leaf', 'Bark', 'Vine', 'Hunt', 'Wild'], b: ['bough', 'hollow', 'tree', 'glade', 'rest'], home: ['Treehouse', 'Hollow', 'Lodge'], of: ['the Green Pact', 'Valenwood', 'Y’ffre', 'the Hunt', 'Falinesti'], own: ['Silvenar’s Rest'] },
  orcish: { a: ['Iron', 'Blood', 'Tusk', 'Bone', 'Ore', 'Forge', 'Skull'], b: ['hold', 'fang', 'stronghold', 'gash'], home: ['Stronghold', 'Longhouse', 'Hall'], of: ['Malacath', 'the Orsimer', 'Honor and Blood', 'Orsinium', 'the Forge'], own: ['Largashbur Hold'] },
  khajiit: { a: ['Moon', 'Sugar', 'Warm', 'Sand', 'Silk', 'Dream', 'Purr', 'Amber'], b: ['rest', 'den', 'sands', 'caravan'], home: ['Den', 'Caravan', 'Bazaar House'], of: ['Elsweyr', 'Two Moons', 'Jone and Jode', 'the Sweet Roads', 'the Moon-Sugar Trade'], own: ['Rawl’kha Den'] },
  dwarven: { a: ['Brass', 'Gear', 'Steam', 'Deep', 'Cog', 'Bronze'], b: ['works', 'hall', 'vault'], home: ['Foundry', 'Hall'], of: ['the Dwemer', 'Lost Learning', 'Red Mountain', 'the Brass God'] },
  oblivion: { a: ['Mad', 'Dream', 'Gloom', 'Whim', 'Mania', 'Thin'], b: ['house', 'hall', 'gate'], home: ['Folly', 'Palace', 'Asylum'], of: ['Sheogorath', 'Regret', 'the Gate', 'Dementia', 'Madness'], own: ['the House of Mania'] },
};
const ADJ = ['Grey', 'Old', 'Quiet', 'Hollow', 'Last', 'Silent', 'Broken', 'Hidden', 'Painted', 'Weary', 'Lonely', 'Rusted', 'Gilded', 'Crooked', 'Misty', 'Faded'];
const ABSTRACT = ['Regret', 'Hope', 'Sorrow', 'Patience', 'Solitude', 'Plenty', 'Memory', 'Rest', 'Whispers', 'Second Chances', 'Dusk', 'Wanderers'];

/** A name for a house in one of the given styles (the style of the district and of the land round it: one of them is picked at random, so both turn up). */
export function concoctHouseName(styles: string[]): string {
  const known = styles.filter((s) => KITS[s]);
  const kit = KITS[pick(known.length ? known : ['imperial'])];
  const kind = Math.floor(Math.random() * 6);
  if (kind === 0) return pick(kit.a) + pick(kit.b);                                           // Breezehome
  if (kind === 1) return `The ${pick(ADJ)} ${pick(kit.home)}`;                                // The Grey Home
  if (kind === 2) return `House of ${pick(Math.random() < 0.5 ? ABSTRACT : kit.of)}`;         // House of Regret
  if (kind === 3) return `${pick(kit.a)} ${pick(kit.home)}`;                                  // Frost Longhouse
  if (kind === 4) return kit.own && Math.random() < 0.6 ? pick(kit.own) : `${pick(kit.home)} of ${pick(kit.of)}`;
  return `The ${pick(kit.home)} of ${pick(kit.of)}`;
}
