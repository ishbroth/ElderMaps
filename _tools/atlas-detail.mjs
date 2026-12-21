// What the Gazetteer painting is asked to show beyond the shapes of the guide (added to the prompt by atlas-ai-whole.mjs).
// DETAIL / PIERS_SHIPS: the extra lines that made the 2 km San Diego picture right (crisp detail on every building, green parks and trees, all the piers, whole ships).
// ROOFS: the small life on the roofs of each style, so the roofs are not blank: about a third of the flat and terrace roofs carry some of these.

export const DETAIL = 'DETAIL: this picture is large, so give EVERY building, even the small ones, its own crisp fine architectural detail: doors, rows of arched windows, shutters, balconies, lamps, awnings, roof tiles and ridge lines, chimneys and rooftop clutter; never leave a roof or wall plain or blank, and keep the cobblestone and plaza paving texture visible in the streets. The parks, lawns and every single tree the guide shows stay GREEN and leafy, painted as individual trees.';

export const PIERS_SHIPS = 'PIERS AND SHIPS: every pier and dock in the guide is drawn in 3D, a raised plank deck with side walls standing out of the water: paint each one as a solid three-dimensional timber pier (planks, thick posts under it, mooring bollards, a little shadow on the water), exactly where the guide puts it, and keep all of them (none may be left out). A pier with no ship drawn at it gets NO ship, ever: only the 3D pier; a WIDE plank slab on the water with a low shed or terminal building standing on it is a wide quay pier with a terminal (planks, bollards, a roofed shed), never a ship or a hull. The large grey ship-shaped hull moored along a pier is a famous great warship: paint it as a magnificent OLD-STYLE fantasy warship (a vast armoured war-galleon with a long flat battle deck, a tall castle-like tower on one side, masts, banners, rows of cannon ports and lanterns), moored at its pier; the small dark brown hulls are old tall sailing ships tied up at the museum piers, painted as old wooden sailing ships with masts and rigging. EVERY SHIP IS PAINTED AS ONE COMPLETE, WHOLE SHIP, hull and tower and masts and rigging and flags and bowsprit all together, and it is SCALED to fit entirely inside the space allotted to it and its pier (a little smaller than the drawn hull if that is what it takes), seen from the same slight angle as the buildings, standing up in 3D out of the water; nothing of any ship is cut off or cropped by a straight edge, and its hull has a natural ship shape (a pointed bow, a rounded stern), never a rectangle.';

export const ROOFS = {
  imperial: 'potted lemon trees and cypresses in terracotta pots, striped awnings over rooftop terraces, laundry lines strung between chimneys, cushioned lounge benches and little tables, vine-covered wooden pergolas, dovecotes with pigeons, stacks of amphorae, clay chimney pots, small banners',
  nordic: 'smoke curling from smoke-holes, drying racks of fish and furs, stacked firewood, barrels, carved wooden benches with fur throws, bundles of hanging herbs, round shields on railings, antlers and whalebone ornaments, small beehives',
  breton: 'potted flowers and herb boxes, laundry lines, weather vanes, chimneys with clay pots, little rooftop herb gardens, ladders against slate roofs, pigeon coops, striped parasols over small tables, flower-draped balconies',
  redguard: 'cushioned divans under cloth canopies, rugs hung to air, potted date palms, water jars, strings of drying peppers and dates, laundry lines of bright cloth, hanging lanterns, little tent canopies, pigeon towers',
  orcish: 'animal hides stretched on frames, racks of bones and tusks, smoking-racks of meat, weapon racks, barrels, small cooking fires with cauldrons, banners of hide, skulls on poles, stacked logs',
  argonian: 'fish and reeds drying on racks, woven baskets, hanging nets, potted swamp ferns and lilies, rope hammocks, clusters of mud pots, bone wind-chimes, lanterns of glowing moss',
  khajiit: 'colourful cushions and low tables under cloth canopies, hanging lanterns, moon banners, potted succulents and cacti, rugs hung to dry, laundry lines of bright cloth, incense braziers, cats lounging in the sun, bunches of drying herbs',
  bosmer: 'planter boxes of ferns and moss, hanging gourds, rope hammocks, little rooftop herb gardens, woven drying racks, bird perches and feeders, firefly-jar lanterns, stacked baskets',
  altmer: 'golden-trimmed garden terraces with potted topiary, marble lounge chairs, small fountains, white awnings, hanging glass lanterns, telescopes and armillary spheres, silk banners, laundry lines of pale linen',
  telvanni: 'clusters of glowing mushrooms and giant fungus growing on the roofs, spore lanterns, hanging vines, potted glowing plants, bundles of drying herbs, little alchemy tables with kettles, chitin wind-chimes',
  velothi: 'ash-brick rooftop braziers, hanging prayer cloths, potted ash-ferns, cloth drying on lines, bone wind-chimes, tiny shrines with incense, water pots',
  hlaalu: 'stacked crates and bales, rooftop cafes with striped umbrellas, potted plants, laundry lines, lounge chairs, rain barrels, merchant-house pennants, small pulley cranes',
  redoran: 'weapon racks, banner poles with house banners, small herb pots, bone-and-chitin chimneys with smoke, laundry lines, stacked firewood, barrels',
  oblivion: 'braziers with flames, spiked iron planters with thorny plants, hanging chains, glowing lava vents, iron grills, house banners, piles of ash, small cauldrons',
  dwarven: 'steam pipes and valves, brass chimneys with puffs of steam, pressure gauges, copper water tanks, gear-driven weather vanes, coal piles, laundry lines with leather aprons, workshop skylights',
};

// MARKETS: the little everyday life of the streets, added to the end of the prompt (nothing above it is changed). Tiny market stalls, carts, wells and washing places, in the style's own look, only on open ground.
export const MARKETS = {
  imperial: 'small canvas-roofed market stalls with crates of fruit and bolts of cloth, handcarts, amphora stacks, a stone well, washing-tubs with laundry on lines',
  nordic: 'small timber-and-hide market stalls with furs, fish racks and barrels, hand sledges, a well with a bucket, wash-tubs with laundry on poles',
  breton: 'small striped-awning market stalls with flowers, bread and cheese, wooden handcarts, a village well, wash-tubs with laundry on lines',
  redguard: 'small cloth-canopied bazaar stalls with spices, rugs and pottery, camel-less handcarts, water jars, a tiled well, wash-basins with bright laundry on lines',
  orcish: 'small hide-roofed stalls with meat, hides and weapons, rough sleds, a fire pit with a cauldron, wash-troughs with laundry on poles',
  argonian: 'small reed-roofed stalls with fish, baskets and clay pots, little punt-carts, a water pool, wash-troughs with laundry on reed lines',
  khajiit: 'small cloth-canopied caravan stalls with moon-sugar, silks and trinkets, painted handcarts, cushions, a tiled well, wash-basins with laundry on lines',
  bosmer: 'small leaf-roofed stalls with fruit, herbs and woven goods, woven handcarts, a spring pool, wash-baskets with laundry on vines',
  altmer: 'small white-awninged stalls with glassware, silks and books, gilded handcarts, a little fountain, wash-basins with pale linen on lines',
  telvanni: 'small mushroom-cap-roofed stalls with potions, spores and herbs, fungus-wood carts, a glowing pool, wash-troughs with laundry on vines',
  velothi: 'small ash-brick stalls with ash-yams, cloth and pots, low handcarts, a stone cistern, wash-troughs with prayer cloths on lines',
  hlaalu: 'small striped-umbrella market stalls with crates, bales and spices, dock handcarts, a well, wash-tubs with laundry on lines',
  redoran: 'small chitin-roofed stalls with weapons, pots and banners, handcarts, a stone well, wash-tubs with laundry on lines',
  oblivion: 'small spiked-iron stalls with oddities and ash goods, iron carts, a brazier pit, wash-troughs with dark laundry on chains',
  dwarven: 'small brass-roofed stalls with gears, tools and lamps, steam-powered handcarts, a pump, wash-troughs with leather aprons on lines',
};

// SHIP SCALE: in every painting. Real moored ships (from the guide) keep their size; every other boat is small.
export const SHIP_SCALE = ' SHIP SCALE (very important): any boat or ship you add on a river or in a harbour that is NOT one of the ships drawn in the guide is a modest sailing vessel, at most about 60 metres long (about three city blocks), always far smaller than the towers of the bridges and than the large buildings beside the water; never one huge ship, never a ship beside, under or across a bridge; two or three small boats are better than one big ship.';
