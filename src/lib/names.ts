// A random name for a new character: a first name from the old north, the sunlit south, the marble cities or the elf-lands, then a surname that sounds like a deed or a place. Made up here; none of it is anyone's trademark.

const FIRST = [
  'Hrolf', 'Brynja', 'Eirik', 'Sigrun', 'Torvald', 'Aslaug', 'Ragnar', 'Helga', 'Ulfric', 'Freydis', 'Bjorn', 'Ingrid',
  'Ahmir', 'Zahra', 'Rashid', 'Safiya', 'Tariq', 'Layla', 'Jaffar', 'Nadira',
  'Marcus', 'Livia', 'Cassian', 'Octavia', 'Lucan', 'Valeria', 'Aurelio', 'Sabina',
  'Aelindra', 'Thalion', 'Mirelle', 'Faelar', 'Isilme', 'Caladrel', 'Elowen', 'Soren',
  'Grosh', 'Durza', 'Mogra', 'Thokk', 'Ushnar', 'Borka',
  'Vexa', 'Sethis', 'Ishka', 'Zarra', 'Khalo', 'Rasha',
];
const SURNAME = [
  'Stonefist', 'Ashwalker', 'Greycloak', 'Ironbrow', 'Wolfsbane', 'Dawnbringer', 'Marshwarden', 'Frostmantle', 'Emberhand', 'Oakenshield',
  'of the Pale Road', 'Hollowmere', 'Thornwick', 'Redwater', 'Stormcaller', 'Candlewick', 'Highcrag', 'Dunmoor', 'Silverbrook', 'the Wanderer',
  'Blackbriar', 'Longstride', 'Skyreach', 'Ravenmoor', 'Goldleaf', 'Bonecarver',
];
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/** A new name of at most twenty letters (the most the account allows). */
export function randomCharacterName(): string {
  for (let i = 0; i < 20; i++) {
    const n = `${pick(FIRST)} ${pick(SURNAME)}`;
    if (n.length <= 20) return n;
  }
  return pick(FIRST);
}

/** A name for a ward (ten letters at most, as the house allows). */
export function randomWardName(): string {
  const short = FIRST.filter((x) => x.length <= 10);
  return pick(short);
}

// ---- the names of wards: each people has its own, a first name and a family name (or, for the cat-folk and the lizard-folk, the kind of name they give themselves)
type Folk = { male: string[]; female: string[]; last: string[] };
const FOLK: Record<string, Folk> = {
  frostkin: { male: ['Hrolf', 'Torvald', 'Eirik', 'Ragnar', 'Bjorn', 'Ulfgar', 'Gunnar', 'Sven', 'Haldor', 'Orvar', 'Leif', 'Thrain', 'Ivar', 'Knut', 'Skjor', 'Vigdar'], female: ['Brynja', 'Sigrun', 'Aslaug', 'Helga', 'Freydis', 'Ingrid', 'Gudrun', 'Solveig', 'Astrid', 'Ylva', 'Runa', 'Thyra', 'Hild', 'Eira', 'Dagny', 'Svala'], last: ['Stonefist', 'Frostmantle', 'Ironbrow', 'Wolfsbane', 'Stormborn', 'Oakenshield', 'Snowhelm', 'Bearbane', 'Highcrag', 'Greybeard', 'Ravenmoor', 'Icewind', 'Hammerhand', 'Longaxe', 'Skyreach', 'Coldforge'] },
  highmarcher: { male: ['Aldric', 'Gaston', 'Lucien', 'Bertrand', 'Etienne', 'Raoul', 'Thibault', 'Armand', 'Corbin', 'Evrard', 'Godric', 'Jorin', 'Maurin', 'Percival', 'Rennick', 'Alaric'], female: ['Isolde', 'Mireille', 'Genevieve', 'Odette', 'Rosalind', 'Blanche', 'Elodie', 'Yvaine', 'Cecile', 'Marguerite', 'Aveline', 'Eleonor', 'Sibyl', 'Linette', 'Amelie', 'Corisande'], last: ['de Beaumont', 'Vauclair', 'Montrose', 'Ashgrove', 'Thornfield', 'Dunmere', 'Fairwind', 'Greywater', 'Lacroix', 'Marchand', 'Silverlance', 'Wellspring', 'Hawksworth', 'Rosecourt', 'Falconer', 'du Lac'] },
  sunblade: { male: ['Ahmir', 'Rashid', 'Tariq', 'Jaffar', 'Zayed', 'Karim', 'Idris', 'Hakim', 'Nasir', 'Farid', 'Malik', 'Omar', 'Yusuf', 'Samir', 'Qasim', 'Bashir'], female: ['Zahra', 'Safiya', 'Layla', 'Nadira', 'Amira', 'Soraya', 'Dalia', 'Farah', 'Jamila', 'Yasmin', 'Rania', 'Samira', 'Leyla', 'Anise', 'Nawal', 'Hanan'], last: ['al-Sahir', 'ibn Rashid', 'Sandstrider', 'Dunewalker', 'Sunblade', 'Scimitar', 'Swiftsand', 'Khadir', 'Mahrez', 'Redcrest', 'Suncaller', 'Dawnrider', 'Saltwind', 'al-Qadir', 'Oasis-born', 'Hadid'] },
  emberkin: { male: ['Dravil', 'Tevos', 'Neloth', 'Varis', 'Galdyn', 'Rathal', 'Sorin', 'Brevas', 'Hlaren', 'Orvas', 'Dathus', 'Farvyn', 'Ulvyn', 'Kalvos', 'Mavyn', 'Rilvos'], female: ['Talvera', 'Nelaris', 'Mirala', 'Sevra', 'Ilvana', 'Dranaa', 'Revyna', 'Maylis', 'Fenira', 'Orala', 'Vevina', 'Athyn', 'Selvyra', 'Tilsa', 'Nirya', 'Galsa'], last: ['Ashveil', 'Saltreed', 'Mournhollow', 'Embervane', 'Cinderfen', 'Dusktide', 'Greyhollow', 'Bonestrand', 'Rustmarsh', 'Pale-Ash', 'Ashmere', 'Blackwater', 'Ironbark', 'Veloth', 'Dunstrand', 'Gloomreach'] },
  gilded: { male: ['Aelindor', 'Thalion', 'Faelar', 'Caladrel', 'Aranwe', 'Elenwe', 'Lindorin', 'Galadhon', 'Eruvan', 'Vaeril', 'Maeron', 'Tirion', 'Anardil', 'Celedor', 'Ilmarion', 'Saeldor'], female: ['Aelindra', 'Mirelle', 'Isilme', 'Elowen', 'Galathil', 'Lirael', 'Nimriel', 'Calenwen', 'Eluned', 'Sariel', 'Vanyana', 'Idrila', 'Amaril', 'Elenril', 'Silivren', 'Alquawen'], last: ['Goldleaf', 'Sunspire', 'Dawnweaver', 'Starlight', 'Silverbough', 'Crystalbrook', 'Lightmantle', 'Gildedhand', 'Highsong', 'Brightwater', 'Aurelwood', 'Moonwhisper', 'Radiance', 'Sunwarden', 'Glimmerwing', 'Dayspring'] },
  greenkin: { male: ['Arvel', 'Taron', 'Hawke', 'Lorren', 'Quillon', 'Rowan', 'Wren', 'Alder', 'Bracken', 'Flint', 'Ivor', 'Linden', 'Perrin', 'Fenn', 'Tamsin', 'Burdock'], female: ['Lirien', 'Willow', 'Hazel', 'Sorrel', 'Briar', 'Elmira', 'Fern', 'Maple', 'Rue', 'Sedge', 'Tansy', 'Yarrow', 'Linnet', 'Heather', 'Thistle', 'Clover'], last: ['Greenleaf', 'Oakbough', 'Deerstalker', 'Quickarrow', 'Mossfoot', 'Thornbow', 'Fernhollow', 'Hollowtree', 'Barkskin', 'Swiftbranch', 'Treewalker', 'Birchwood', 'Rootwise', 'Leafwhisper', 'Antler', 'Brambleby'] },
  tuskborn: { male: ['Urog', 'Grosh', 'Thokk', 'Durza', 'Ushnar', 'Borgak', 'Mauloch', 'Gharol', 'Shagrol', 'Lugdush', 'Bumph', 'Rogbut', 'Dushnamub', 'Gorlak', 'Mazgak', 'Orbul'], female: ['Mogra', 'Borka', 'Ghorza', 'Shadbak', 'Yazgash', 'Largash', 'Murbul', 'Atub', 'Ulgra', 'Gashnag', 'Dular', 'Yashnag', 'Lagdush', 'Shuzug', 'Bagrush', 'Nargol'], last: ['Bolmar', 'gro-Mash', 'gro-Shul', 'gro-Dush', 'Blackmaw', 'Skullcrusher', 'Ironjaw', 'Bonecruncher', 'Grakh', 'Fangbreaker', 'Stonegut', 'Rageborn', 'gro-Borz', 'Warhowl', 'Tuskfist', 'Gorefang'] },
  aurelian: { male: ['Marcus', 'Cassian', 'Lucan', 'Aurelio', 'Tiberius', 'Decimus', 'Gaius', 'Octavian', 'Severus', 'Cato', 'Flavian', 'Quintus', 'Varro', 'Lucius', 'Aelius', 'Titus'], female: ['Livia', 'Octavia', 'Valeria', 'Sabina', 'Julia', 'Claudia', 'Cornelia', 'Aurelia', 'Faustina', 'Lucilla', 'Marcella', 'Portia', 'Tullia', 'Vibia', 'Flavia', 'Helena'], last: ['Corvus', 'Aquila', 'Valerian', 'Severin', 'Antonius', 'Cassius', 'Flaminius', 'Lucretius', 'Pontius', 'Rufus', 'Tarquin', 'Varus', 'Fabricius', 'Marcellus', 'Sertorius', 'Vitalis'] },
};
/** What the cat-folk call themselves: a name, and a name for what they are known for. */
const CAT_FIRST = ['Ra\'Zirr', 'Sen', 'Kharjo', 'Dro\'Mahl', 'Zhasir', 'Ri\'Vasha', 'Mojhad', 'Ja\'Kir', 'S\'Raka', 'Rahjin', 'Azir', 'Tamrin', 'Kesh', 'Dar\'Jee', 'Qa\'Dura', 'Mirri', 'Shaja', 'Ja\'Tanu', 'Rasha', 'Nirra', 'Zeneth', 'Lakhi', 'Vaasha', 'Ahkari', 'Tavi', 'Moh\'Sar', 'Dhasra', 'Kirrim'];
const CAT_KNOWN = ['the Three-Toed', 'Soft-Paws', 'Quick-Claw', 'Moon-Eyed', 'Sand-Whisker', 'Long-Tail', 'Torn-Ear', 'the Sly', 'Night-Prowl', 'Fur-Smooth', 'the Purring', 'Dust-Walker', 'Two-Tails', 'Silk-Step', 'the Patient', 'Sun-Basker'];
/** What the lizard-folk call themselves: a few words of what they are (Hides-In-Reeds), or a name of two hissing halves. */
const LIZ_PHRASE = ['Hides-In-Reeds', 'Swims-Fast', 'Sleeps-In-Sun', 'Bites-Quick', 'Sings-To-Rain', 'Silent-Fang', 'Deep-Water', 'Eats-Slowly', 'Mud-Walker', 'Moss-Back', 'Bright-Eyes', 'Counts-Eggs', 'Watches-Hist', 'Tall-Reed', 'Gleams-Green', 'Wades-Deep', 'Sees-Far', 'Warm-Stone', 'Cold-Scale', 'Runs-Through-Fen', 'Tastes-Rain', 'Waits-Long'];
const LIZ_A = ['Teeba', 'Neesh', 'Keth', 'Vol', 'Shaka', 'Ta', 'Jee', 'Sess', 'Wah', 'Ixa', 'Zhee', 'Suth', 'Ka', 'Moo', 'Ish'];
const LIZ_B = ['Eika', 'Sara', 'Teh', 'Lar', 'Mera', 'Zeel', 'Kosh', 'Nur', 'Ssa', 'Rith', 'Tha', 'Wen', 'Lis', 'Zul', 'Hee'];

/** A name for a new ward of a people: their own kind of name, at most `max` letters, and not one of the `taken` (the wards already there). */
export function wardNameFor(race: string, sex: 'male' | 'female', taken: (string | undefined)[] = [], max = 20): string {
  const used = new Set(taken.filter(Boolean).map((n) => String(n).toLowerCase()));
  const make = (): string => {
    if (race === 'maned') return `${pick(CAT_FIRST)} ${pick(CAT_KNOWN)}`;
    if (race === 'scalekin') return Math.random() < 0.6 ? pick(LIZ_PHRASE) : `${pick(LIZ_A)}-${pick(LIZ_B)}`;
    const f = FOLK[race] ?? FOLK.aurelian;
    return `${pick(sex === 'male' ? f.male : f.female)} ${pick(f.last)}`;
  };
  for (let i = 0; i < 80; i++) { const n = make(); if (n.length <= max && !used.has(n.toLowerCase())) return n; }
  // every try was taken or too long: a first name alone, then a number after it
  const base = race === 'maned' ? pick(CAT_FIRST) : race === 'scalekin' ? pick(LIZ_PHRASE) : pick((FOLK[race] ?? FOLK.aurelian)[sex]);
  for (let k = 2; k < 100; k++) { const n = `${base} ${k}`.slice(0, max); if (!used.has(n.toLowerCase())) return n; }
  return base;
}
