// What the image model is asked to do with a real photograph. The picture of a place is made FROM its own photograph: the same composition and the same structure, rebuilt in the
// style of the region (and, in a city, of the district). It is never replaced by a generic building. Names from the games may appear here (this text is never shown to anyone).

/** The look of each style kit: what things are built of, their shapes, the mood. Used by province (the countryside) and, later, by district (inside a city). */
export const KITS: Record<string, string> = {
  // Nuuk alone: the look of Seyda Neen, the little Bitter Coast fishing village of Morrowind
  seydaneen: 'the look of Seyda Neen from Morrowind, a tiny grey fishing village on a marshy coast: low rounded cream-and-sand plaster and old timber houses with curved, rust-brown tiled and thatched roofs, a squat Imperial census office of weathered timber and stone, a stout stone lighthouse, rickety wooden boardwalks and piers on stilts over shallow dark water and mud flats, rope, barrels, fishing nets and small rowboats, reeds, mossy rocks and gnarled marsh trees, drifting sea mist under a heavy overcast sky, muted grey-green and ochre colours, damp, lonely and weathered, lit by a pale cold daylight with a few warm lamplit windows.',
  nordic: 'Nordic style: heavy stone footings and weathered dark timber, steep turf and shingle roofs, carved dragon-head gables, iron-bound doors, smoke from roof vents, fur banners, pine forests and snow, cold blue-grey light with warm firelight in windows.',
  imperial: 'Imperial style: pale stone and whitewash with dark timber framing, red clay-tile roofs, round arches and columns, wrought iron lamps, banners, tidy cobbled streets, a warm temperate light.',
  breton: 'Breton high-medieval style: grey stone keeps and towers with steep slate roofs, pointed arches, heraldic banners, mist over green hills.',
  redguard: 'Redguard desert style: sun-bleached white and sandstone domes and arches, flat roofs, striped awnings, palms, a hard bright sun and long shadows.',
  khajiit: 'Khajiit style: worn sandstone ornamented in layers eroded by time, stilted houses with pointed roofs on top of older ruins, moon motifs, silk awnings, savanna, canyon and jungle.',
  hlaalu: 'Morrowind Hlaalu style (like Balmora): low stepped blocks of pale plaster over stone, rounded wooden beam fronts, curved doors, plank walkways, warm creams and browns, lantern light.',
  redoran: 'Morrowind Redoran style (like Ald-ruhn and Gnisis): domed buildings of dark chitin-like shell and mudbrick, round doors, few windows, curved walls like a yurt, banded dark red-brown, built around a vast shell.',
  telvanni: 'Morrowind Telvanni style (like Sadrith Mora): huge living mushroom towers, bulbous and organic, spiral stairs, glowing fungus lights, grown rather than built, a wizard-tower feel.',
  velothi: 'Morrowind Vivec and Molag Mar canton style: colossal smooth curving cylindrical and tiered cantons of pale ochre-grey stone like weathered concrete, enormous blank curved walls with a few tall narrow arched openings, vast buttressed terraces each topped by a domed courtyard lined with manor-houses and shops, wide waterfront plazas with canals and arched stone bridges, bronze braziers and hanging banners, hazy ash sky.',
  ashland: 'Dunmer ash-land style: ash-grey basalt strongholds and hide-and-bone yurts, volcanic rock, ash drifting in the wind, red glow on the horizon.',
  ayleid: 'Ayleid style (the ancient elves of Cyrodiil): gleaming white marble and gold-leaf towers and halls, slender fluted columns, pointed carved arches, gilded spires, glowing blue welkynd stones and green-blue light wells, overgrown with ivy: ancient, ordered, graceful and a little eerie.',
  oblivion: 'Oblivion style, the gloomy side of the Shivering Isles (Dementia and the plains of Oblivion): twisting spired towers of pale bone-grey and dim violet stone leaning at wrong angles, drifting ghost-green and cold violet mist, glowing amber windows, bare gnarled trees and lantern lights, heavy dark clouds, a hushed, ethereal, dreamlike gloom with floating motes of light.',
  oblivionmanic: 'Oblivion style, the manic side of the Shivering Isles (Mania, the realm of Sheogorath): wildly colourful lopsided towers and houses of crimson, gold, magenta and lime, candy-striped leaning spires, spiralling roofs, giant bright flowers and glowing mushrooms, grinning carved ornament, an impossible swirling sky of pink and gold, joyous chaotic energy with floating petals and motes of light.',
  dwemer: 'Dwarven (Dwemer) style: verdigris-green bronze and brass machinery, gears and pipes, rectilinear halls, steam vents, brass-gold highlights.',
  barrow: 'Nordic barrow style: carved stone passages and doorways, dragon-claw motifs, burial alcoves, urns, cobwebs, cold blue light.',
  orcish: 'Orcish stronghold style: heavy stone and iron, tusk and hide longhouses, forges glowing orange, jagged palisades.',
  altmer: 'High-elf (Altmer) style: golden-white spired towers, flowing curved walls, crystal accents, ornate gardens, bright warm light.',
  bosmer: 'Wood-elf (Bosmer) style: buildings grown into living giant trees, rope bridges and platforms, leaf-carved details, dappled green light.',
  argonian: 'Argonian marsh style: stilt huts of reed, mud and wood over dark water, totems of wood and feathers, hanging moss, mist, drizzle, giant swamp trees.',
};

/** Which kit a province's countryside gets (a city's districts are given theirs separately). */
export const KIT_OF_PROVINCE: Record<string, string> = {
  skyrim: 'nordic', atmora: 'nordic', solstheim: 'nordic', highrock: 'breton', cyrodiil: 'imperial', hammerfell: 'redguard', elsweyr: 'khajiit',
  morrowind: 'ashland', summerset: 'altmer', valenwood: 'bosmer', blackmarsh: 'argonian', orsinium: 'orcish', shivering: 'oblivion',
};

/** The kit of an old ruin or a cave in each province's countryside: caves and ruins become ancient ruins of that land (Ayleid, barrow, Dwemer, ...). */
export const RUIN_KIT_OF_PROVINCE: Record<string, string> = {
  skyrim: 'barrow', atmora: 'barrow', solstheim: 'barrow', highrock: 'ayleid', cyrodiil: 'ayleid', summerset: 'ayleid', shivering: 'oblivion',
  morrowind: 'dwemer', hammerfell: 'khajiit', elsweyr: 'khajiit', valenwood: 'bosmer', blackmarsh: 'argonian', orsinium: 'dwemer',
};

/** The kit for a place: caves and ruins get their land's ancient-ruin kit, everything else its land's building kit. */
export const kitFor = (kind: string, province: string): string => (kind === 'cave' || kind === 'ruin' || NATURAL.has(kind) ? RUIN_KIT_OF_PROVINCE[province] : KIT_OF_PROVINCE[province]) ?? 'imperial';

/** The building styles a place can be given by where it lies on the map (the style names are the same as the kit names above). */
export const STYLE_IDS = new Set(['nordic', 'breton', 'imperial', 'argonian', 'redguard', 'khajiit', 'hlaalu', 'telvanni', 'redoran', 'velothi', 'bosmer', 'altmer', 'oblivion', 'orcish']);
/** The ruin style of a caves, ruins and natural places in each style's area. */
const RUIN_KIT_OF_STYLE: Record<string, string> = { nordic: 'barrow', breton: 'ayleid', imperial: 'ayleid', argonian: 'argonian', redguard: 'khajiit', khajiit: 'khajiit', hlaalu: 'dwemer', telvanni: 'dwemer', redoran: 'dwemer', velothi: 'dwemer', bosmer: 'bosmer', altmer: 'ayleid', oblivion: 'oblivion', orcish: 'dwemer' };
/** The kit for a place in a given style's area: caves, ruins and natural places get that area's ancient-ruin kit, everything else the style itself. */
export const kitForStyle = (kind: string, style: string): string => (kind === 'cave' || kind === 'ruin' || NATURAL.has(kind) ? RUIN_KIT_OF_STYLE[style] : style) ?? 'imperial';

/** A sprinkling of two styles worldwide, whatever the region: the brass-machine ruins (the old-engineers' style) among about one ruin in eleven and one cave in twenty, and a few natural places and old sites too (about one in sixteen), with a very few natural places in the ash-land style (about one in thirty, and more of the volcanoes). The same place always gets the same answer. */
export function sprinkleKit(kind: string, kit: string, placeId: string): string {
  const roll = flavorHash(placeId + ':sprinkle') % 1000;
  if (kind === 'cave') return roll < 50 ? 'dwemer' : roll < 100 ? 'ayleid' : kit;                  // about one in twenty brass, one in twenty white-and-gold
  if (kind === 'ruin') return roll < 90 ? 'dwemer' : roll < 180 ? 'ayleid' : kit;                  // about one in eleven of each
  if (kind === 'volcano') return roll < 180 ? 'ashland' : roll < 260 ? 'dwemer' : roll < 340 ? 'ayleid' : kit; // a few ash-land, and as many brass ruins as white-and-gold ones
  if (NATURAL.has(kind)) return roll < 30 ? 'ashland' : roll < 90 ? 'dwemer' : roll < 150 ? 'ayleid' : kit; // very few ash-land; brass and Ayleid ruins alike (six in a hundred each)
  if (kind === 'fort' || kind === 'shrine' || kind === 'tower' || kind === 'stones') return roll < 80 ? 'dwemer' : roll < 160 ? 'ayleid' : kit; // the odd old site: eight in a hundred each
  return kit;
}

/** The Shivering Isles look has two moods: the manic (Mania, the colour and the whimsy) and the gloomy (Dementia, the hush). In the realm itself the north (the Indonesian side) is mostly manic and the south (the Australian side) mostly gloomy, with either turning up now and then on either side; everywhere else the style appears (the outposts) either at random. A place is always given the same one. */
export function oblivionMood(placeId: string, lat: number, inRealm: boolean): 'oblivion' | 'oblivionmanic' {
  const roll = (flavorHash(placeId + ':mood') % 1000) / 1000;
  const manic = inRealm ? (lat > -10 ? 0.82 : lat < -17 ? 0.18 : 0.5) : 0.5;
  return roll < manic ? 'oblivionmanic' : 'oblivion';
}

/** Natural places: the landform stays the star. */
const NATURAL = new Set(['waterfall', 'peak', 'volcano', 'glacier', 'grove', 'spring', 'pass']);

/** What a natural place may be given besides its own nature: one touch of the ancient, chosen by the name (so a place is always dressed the same) and sized to the feature. */
const NATURAL_FLAVORS: Record<string, string[]> = {
  waterfall: ['an ancient carved altar on a rock ledge beside the falls, with a few worn steps leading to it', 'the remains of a ruined stone bridge or aqueduct arch spanning the gorge above the falls', 'a half-hidden doorway of carved stone behind the curtain of water, the entrance to something old', 'a small ruined shrine with a glowing lantern on the cliff'],
  peak: ['a ruined watchtower or ancient shrine on a ridge or the summit, tiny against the mountain', 'a line of worn ancient steps and a broken gate climbing the slope', 'the lost walls of a mountain city half swallowed by the rock and snow, small against the mountain', 'a stone-ringed altar on a high shoulder with a faint glow'],
  volcano: ['an altar of sacrifice on a rim ledge, with a thin line of stairs', 'the ruins of a temple half buried in ash on the slope', 'a stone gate and bridge of an old forge-city at the foot'],
  glacier: ['a stone-guarded entrance to an ancient fortress, with carved pillars standing out of the ice', 'frozen ruins and broken statues emerging from the ice', 'an ancient cairn and standing stones on the ice shelf'],
  grove: ['a ring of standing stones and an overgrown altar in a clearing', 'the ivy-covered ruins of a lost city among the trees, small against the forest', 'a witch\'s lair: a crooked hut of bones and branches with hanging charms and a faint green glow', 'a stone-guarded entrance to an ancient underground fortress between the roots of a great tree'],
  spring: ['ancient ruined baths and a carved basin around the water', 'a stone altar with offerings beside the pool'],
  pass: ['a ruined gatehouse and wall of an old fortress across the pass', 'weathered watchtower ruins on the heights above the road', 'a stone-guarded gate to an old underground fortress at the side of the pass'],
};
const flavorHash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Extra guidance by the kind of place. */
const KIND_HINT: Record<string, string> = {
  ruin: 'It is an old ruin: keep its exact layout and the shape of what is left standing, rebuilt as a weathered, broken and overgrown ancient ruin in the style of this land. If it is an earthwork, a monument or a ring of stones, keep exactly that shape so it still reads as the same monument, and only age and enchant it.',
  cave: 'It is a cave: keep the exact shape of the rock, the water and the mouth of the cave, and reimagine it as an ancient ruin of this land built into and out of the cave (carved doorways, stairs, pillars, glowing lights), the way a fantasy game would dress a famous cave.',
  waterfall: 'It is a waterfall: keep the shape of the falls and the rock around them, in a vivid fantasy-game landscape.',
  peak: 'It is a mountain: keep its exact silhouette and its ridges, in the dramatic painted style of a fantasy-game landscape.',
  volcano: 'It is a volcano: keep its exact shape, with a faint glow and drifting ash.',
  glacier: 'It is a glacier: keep its shape, with blue-white ice in a fantasy-game landscape.',
  grove: 'It is a wild park or forest: keep the lie of the land and the trees, rendered as an enchanted fantasy-game wilderness.',
  fort: 'It is a fort or castle: keep its exact outline, towers and walls, rebuilt in this style (weathered, with banners).',
  keep: 'It is a grand house or palace: keep its exact outline and proportions, rebuilt in this style.',
  tower: 'It is a tower: keep its exact height and outline, rebuilt in this style.',
  mill: 'It is a mill: keep its form, with sails or a water wheel, rebuilt in this style.',
  shrine: 'It is a place of worship: keep its form, rebuilt as an old shrine or temple in this style.',
  lighthouse: 'It is a lighthouse: keep its form, rebuilt as an old coastal beacon tower in this style.',
  stones: 'It is a circle or group of standing stones: keep their arrangement, with a faint magical glow.',
  spring: 'It is a spring or pool: keep its shape, with steam or clear water, in a fantasy-game landscape.',
  pass: 'It is a mountain pass: keep the lie of the land and the road, in a fantasy-game landscape.',
  crest: 'It is a large city. TRACE THE PHOTOGRAPH: redraw this same skyline tower for tower, with every tall building in the same place, the same height against its neighbours, the same width and the same silhouette, on the same horizon line, from the same camera angle and with the same crop and framing. Do not move towers, add new ones or change the viewpoint. Restyle each building (its walls, crown, roof, spire, banners and ornament) in the style above, and the sky and the water or land at its foot. It is not a different city: an inhabitant must still know it at a glance. Original note:  recreate the general shape of its skyline or its main street from the photograph, with every building completely reimagined in this style (rooftops, towers, walls, bridges), keeping the layout and the sense of scale.',
  town: 'It is a large town. TRACE THE PHOTOGRAPH: keep every main building where it is, at the same size, from the same camera angle and framing; only restyle them in the style above. Original note:  recreate the general shape of its skyline or its main street from the photograph, with every building completely reimagined in this style, keeping the layout and the sense of scale.',
  village: 'It is a small town: keep the layout and the main buildings, rebuilt in this style.',
  landmark: 'It is a landmark building: keep its exact outline and proportions, rebuilt in this style.',
};

/** What makes each style unmistakably of the realm, in details that change no shape or position: used so a place that already resembles its style (Britain as Breton, Tunisia as Redguard) still comes out fantastical, not like a plain photo. */
const SIGNATURE: Record<string, string> = {
  nordic: 'carved dragon-head gable ends and rune-carved beams, fur and hide banners, smoking braziers, glowing firelit windows, frost on the roofs, an aurora or two pale moons in the sky',
  breton: 'pennants on every spire, heraldic shields and banners, pointed turret caps of dark slate, glowing leaded windows, a faint magical blue shimmer on the stonework, drifting mist, two pale moons in the sky',
  imperial: 'red-and-gold Imperial banners and dragon standards, gilded finials, glowing wrought-iron lanterns, pale Ayleid-style carved ornament, an ornate warm golden-hour sky with two moons',
  redguard: 'onion domes and gilded crescents, striped silk awnings and pennants, hanging brass lanterns, horseshoe arches with painted tilework, shimmering heat haze, two moons low over the sand',
  khajiit: 'layered carved sandstone with moon motifs, silk canopies and lanterns, pointed roofs on older ruins, a great pair of moons, warm glow in every window',
  hlaalu: 'curved wooden beam fronts, plank walkways and glowing lanterns, striped awnings, drifting ash and a faint red glow on the horizon',
  telvanni: 'giant glowing fungus growing from the buildings, spore clouds, bioluminescent windows, an ash-coloured sky',
  redoran: 'dark chitin-shell domes and ribs, round doors, banners of red and brown, drifting ash and a red glow on the horizon',
  velothi: 'smooth curved ochre-grey stone, bronze braziers, hanging banners, canals, ash haze in the air',
  ashland: 'drifting ash, a red glow on the horizon, bone and shell ornament, fungal growth',
  ayleid: 'glowing blue welkynd stone lights in the carved white marble, gold leaf catching the light, ivy, floating motes of light',
  oblivion: 'cold violet mist, glowing amber windows, pale bone-grey stone, floating motes of light, a hushed dreamlike gloom',
  oblivionmanic: 'swirling pink and gold sky, giant glowing mushrooms and flowers, candy-bright colour, drifting petals and motes of light',
  dwemer: 'verdigris brass pipes and gears, steam vents, glowing amber lamps',
  barrow: 'carved dragon-claw motifs, cold blue light, moss and cobweb',
  orcish: 'tusk and iron spikes, glowing forges, black smoke, hide banners',
  altmer: 'gilded crystal crowns on every spire, flowing golden filigree, a warm radiant glow, shimmering light',
  bosmer: 'leaf-carved wooden detail, rope bridges and hanging lanterns, glowing green motes, dappled light',
  argonian: 'hanging moss and totems, glowing swamp lights, mist and drizzle, reed and woven bridges',
};

/** The buildings of each land that may stand in for a few real ones in a city's skyline (a few are picked for each city, by its name, so every city has its own mix). */
const CITY_SWAPS: Record<string, string[]> = {
  nordic: ['a tall timber windmill with great turning sails like the one at Solitude', 'a long carved-timber great hall with dragon-head gables and a steep shingled roof like Dragonsreach', 'a round stone watchtower with a conical turf roof and a banner', 'a stave-church style tower of stacked, steeply pitched timber roofs', 'a ruined Nordic stone tower half swallowed by ivy and snow'],
  breton: ['a many-turreted grey stone castle with steep slate roofs and pennants', 'a Gothic spired cathedral with flying buttresses', 'a ruined keep with a broken tower and ivy', 'a slender round stone tower with a conical slate cap and a banner'],
  imperial: ['a slender white-gold tower like a smaller White-Gold Tower, with a tiered spire', 'a domed Imperial temple with columns and red tile roofs', 'a pale, fluted Ayleid ruin tower with a faint blue glow, overgrown with ivy', 'a stone Imperial watchtower with a red-tiled cap and a banner', 'a round Roman-style amphitheatre or arena wall in weathered stone'],
  redguard: ['a sandstone palace with a great onion dome and slender minarets like the ones in Sentinel', 'a tall sun-bleached minaret with a gilded crown', 'a layered white dome with a spire and striped awnings'],
  khajiit: ['an eroded, stepped sandstone ziggurat temple with moon motifs', 'an ancient layered ruin with a newer pointed-roof house built on top of it', 'a tall slender tower with a crescent-moon finial and silk awnings'],
  hlaalu: ['a rounded, many-storeyed building of pale plaster over stone with curved wooden beam fronts and a stepped roofline, like the great trading houses of Balmora', 'a broad low trade hall of cream plaster with plank walkways, lanterns and a curved door', 'a stepped plaster tower of balconies, awnings and rounded wooden beams'],
  telvanni: ['a huge living mushroom tower like the Telvanni towers of Sadrith Mora: a bulbous organic stalk and cap with spiral stairs and glowing fungus lights', 'a tall organic spire grown from a giant fungus with glowing windows and hanging spores', 'a leaning, bulbous wizard tower with a cap like a toadstool'],
  redoran: ['a great domed building of dark chitin-like shell and mudbrick, curved and banded, like the halls of Ald-ruhn', 'a round fortified hall with a shell-like dome, few windows and a round door', 'a ring of curved shell-walled towers around a central dome'],
  velothi: ['a colossal curving canton of Vivec: a vast smooth cylindrical tiered building of pale ochre-grey stone with a few tall narrow arched openings, canals and arched bridges at its foot', 'a Molag Mar style fortress-temple: huge stepped conical towers of dull brown-grey stone round a sea-facing plaza, with bridges and bronze braziers', 'a great smooth-walled arched gate-hall of ochre stone with water channels and ash haze'],
  ashland: ['a huge living mushroom tower like the Telvanni towers of Sadrith Mora: a bulbous, organic stalk and cap with spiral stairs and glowing fungus lights', 'a great domed Redoran-style building of dark chitin-like shell, curved and banded', 'a massive stepped Velothi temple of dark carved stone with a domed courtyard on top', 'a giant hollow shell or bone arch, with a red glow in its mouth'],
  altmer: ['a golden-white spired tower with flowing curved walls and crystal crowns', 'a tall crystalline spire with a golden lattice crown', 'a graceful domed pavilion on slender columns'],
  bosmer: ['a living tree as tall as the real building it replaces, with homes, platforms and rope bridges grown into its trunk and crown', 'a great tree-trunk tower wound with a spiral stair and lanterns', 'a leaf-roofed tower grown from woven branches'],
  argonian: ['a tall hist-tree with a hollowed trunk and woven reed platforms', 'a moss-draped stepped stone ziggurat, old and half sunk', 'a stilted tower of reed, mud and dark wood with hanging totems and lanterns'],
  orcish: ['a heavy iron-bound stone stronghold tower with jagged tusk-like spikes and a glowing forge', 'a tall palisade watchtower of black timber and iron'],
  ayleid: ['a tall white-marble and gold Ayleid tower with fluted columns and glowing blue welkynd lights', 'a slender white-and-gold spire ringed by pointed arches, with a green-blue light well at its foot', 'a ruined white-marble Ayleid arch and spire overgrown with vines'],
  oblivion: ['a tall bone-grey tower of Oblivion that twists and leans, with amber windows glowing in the mist', 'a spired violet-stone hall with crooked arches and drifting ghost-green mist', 'a hunched gloomy keep of pale stone ringed by bare gnarled trees'],
  oblivionmanic: ['a lopsided crimson-and-gold tower of a mad god, candy-striped and leaning, with a spiralling roof', 'a magenta spire wound round with giant flowers and glowing mushrooms', 'a grinning crooked hall of lime and gold with swirling pink clouds above it'],
};

/** For a city's skyline: a few ornate, ancient and ruined touches, and up to one building in five swapped for a building of the realm of the same height and size, blended in. */
function citySeasoning(name: string, kit: string): string {
  const list = CITY_SWAPS[kit] ?? CITY_SWAPS.imperial;
  const h = flavorHash(name);
  const picks = [list[h % list.length], list[(h >>> 4) % list.length], list[(h >>> 8) % list.length]].filter((x, i, a) => a.indexOf(x) === i).slice(0, 2);
  // in about two cities of five, a view from the air or from a height may also have the city walled (the walls are drawn only where the camera looks down on the city; Washington always gets them, to make it unmistakably of the realm)
  const walls = flavorHash(name + ':walls') % 100 < 40 || /^washington$/i.test(name.trim()) ? ' ALSO: if this photograph was taken from the air or from a high viewpoint looking down over the city, you may enclose the city (or its central districts) in a great fortified wall with towers, gatehouses and a moat or river-side rampart, built round the real streets and buildings without hiding or moving any of them; if the photograph is taken from the ground or from a low viewpoint, add no wall.' : '';
  return `FANTASY TOUCHES, kept in proportion: the real skyline is still the main thing and most buildings are simply restyled as above. But, so that it reads as a place in the realm and not only a re-skinned city, you MAY replace a few of the real buildings (never more than one in five, and only one or two in a small skyline; a swap takes the place of a real building and never adds one, so the count of buildings does not change) with buildings of this land standing exactly where the real building stood and at about the SAME HEIGHT, width and footprint, so they sit in the skyline as if they had always been there, matching its light, scale and perspective. Choose from: ${picks.join('; or ')}. Never replace the most famous, tallest landmark of the skyline: it stays recognisable. No swapped building may be taller, wider or more prominent than the real one it replaces. If the photograph shows no buildings at all, keep the landscape as it is and add at most a few small buildings in proportion to the scene. Also add a few ornate, ancient or ruined touches in the style of this land (weathered statues and carved crowns on rooftops, broken arches, ivy-grown ruined towers, banners, braziers, old stone ornament) without crowding the picture, and without changing the camera angle, the horizon or the overall silhouette.${walls}`;
}

/** The one thing of the ancient world added to a street picture with nothing in it (no insertion of buildings: an object that belongs in the landscape), by style. */
const EMPTY_VIEW_OBJECT: Record<string, string> = {
  nordic: 'a ruined stone watchtower, a ring of standing stones, a carved rune-stone altar or the mouth of a barrow',
  breton: 'a ruined keep tower overgrown with ivy, a weathered stone cross, a half-fallen arch or a hollow in the rock like a cave entrance',
  imperial: 'a half-ruined Ayleid pillar and arch with a faint blue glow, a roadside stone shrine, or a weathered stone watchtower',
  redguard: 'a sun-bleached ruined minaret, a sandstone altar or a half-buried arch',
  khajiit: 'an eroded stepped sandstone shrine with a moon carving, or an ancient broken arch',
  hlaalu: 'a weathered stone shrine or a ruined gate of pale plaster and stone',
  telvanni: 'a single great glowing mushroom with a doorway, or a bone and chitin ruin',
  redoran: 'a ruined dome of dark shell and mudbrick, or a lone shell-like watchtower',
  velothi: 'a ruined tall narrow arch of weathered ochre-grey stone, or a bronze brazier on a broken stone plinth',
  argonian: 'a moss-covered ancient totem, sunken ziggurat steps or the mouth of a flooded ruin',
  bosmer: 'a great hollow tree with a carved door and a rope bridge, or a ring of carved wooden totems',
  altmer: 'a slender golden crystal pillar shrine, or a ruined white arch with gold inlay',
  ayleid: 'a half-ruined white-marble Ayleid arch with a faint blue glow, or a broken gold-capped column',
  oblivion: 'a twisted ruined spire or a leaning glowing arch in the mist',
  oblivionmanic: 'a lopsided candy-striped spire or a giant bright glowing mushroom',
  orcish: 'a ruined iron-bound stone gate, a tusk-topped stone altar or a cave mouth with a forge glow',
};

/** The photograph is kept; only its look is changed. */
const FIDELITY = 'THE PHOTOGRAPH COMES FIRST: this is a re-skin of the exact photograph, not a new picture of the place. Redraw the WHOLE photograph, to all four edges, with the SAME crop, field of view and zoom (never zoom in on a part of it, never show only a portion of the skyline or scene, never crop it tighter or wider), the SAME camera position, angle, perspective, lens and horizon height, and the SAME natural landscape: the same hills, mountains, coast, shoreline, river, sky line and cloud layout, in the same places in the frame and at the same size. Every building stays where it is, at the same height, width and footprint, and the number of buildings stays the same: do not add a large building or tower where the photograph has none, do not make any building taller, larger or more central than it is, do not remove buildings, do not merge or rearrange them. The only changes to the buildings are their style and materials, and (below) the occasional replacement of one by a building of the same size.';

export function glimpsePrompt(name: string, kind: string, kit: string, water?: string, streetLevel?: boolean): string {
  const style = KITS[kit] ?? KITS.imperial;
  const hint = KIND_HINT[kind] ?? KIND_HINT.landmark;
  return [
    `Re-skin this real photograph as a scene from a high-fantasy realm of The Elder Scrolls, in ${style}`,
    FIDELITY,
    `This is "${name}". ${hint}`,
    kind === 'crest' || kind === 'town' ? citySeasoning(name, kit) : '',
    NATURAL.has(kind) ? `This is a natural place, and the landform itself stays the star: keep its exact shape and most of the frame natural. Give it just ONE touch of the ancient, in the style above and sized to the feature (small against a mountain, larger beside a stream): ${NATURAL_FLAVORS[kind][flavorHash(name) % NATURAL_FLAVORS[kind].length]}. Never hide or replace the natural feature; do not add a town or modern buildings.` : '',
    'IMPORTANT: keep the exact composition, camera angle and framing of the photograph, and keep the overall shape, size, proportions and layout of the main building or landscape, so anyone who knows the place would still recognise it; only its materials, roofs, details and surroundings are rebuilt in the fantasy style. Do NOT replace it with a generic building.',
    NATURAL.has(kind) ? '' : `MAKE IT DISTINCTLY FANTASTICAL WITHOUT MOVING ANYTHING: even where the real place already looks like this style (a Breton England, a Redguard Tunisia, an Imperial Italy), the result must not look like a plain photograph or a realistic version of the real place: it must read at a glance as a place in Tamriel. Do this with the details and the light, which change no shape or position: ${SIGNATURE[kit] ?? SIGNATURE.imperial}. Restyle the materials, roofs and ornament of EVERY building boldly, and give the sky and light an otherworldly Elder Scrolls cast.`,
    streetLevel && !NATURAL.has(kind) ? `If this street-level photograph shows no good, clearly visible building (only a road, trees, grass, a fence, a parking lot or an empty view), then do NOT invent or insert buildings: keep the real landscape and its composition exactly, and add just ONE touch of the ancient world that belongs in that environment and fits its scale and perspective, such as ${EMPTY_VIEW_OBJECT[kit] ?? 'a ruined tower, an old altar or the mouth of a cave'}. If there IS a clear building in the photograph, rebuild that building as described instead and add nothing extra.` : '',
    water ? `${water} Keep it in the same style as the rest, and keep it modest so it sits naturally with the building.` : '',
    'Where the photograph allows it, keep open ground in the lower part of the picture (a street, path, courtyard, quay or clearing that is not filled solid with objects) and keep doorways, gateways and gaps between buildings visible, so that small figures could step out of them: this is where the enemies of a fighting game will come from.',
    'Remove anything modern: cars, wires, road signs, glass-and-steel, modern clothing, text and logos. No people in the foreground.',
    'Painterly, realistic fantasy-game art with rich textures and soft atmospheric light, and a few faint floating motes of light in the air. The image must fill the whole frame to its edges: no glowing border, no vignette, no frame, no edge effect. No text, no letters, no watermark.',
  ].filter(Boolean).join(' ');
}
