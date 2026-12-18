// The "oddballs" of each style: a few other kinds of building that BELONG to the style but differ from the bulk of its buildings, so a neighbourhood painted in one style is not a single repeated roof.
// atlas-ai-whole.mjs adds this to the prompt: about 15% of the buildings take one of these forms (the guide still fixes every footprint, height and place: only the architecture of those buildings changes).
export const VARIETY = {
  imperial: 'tall round or square STONE TOWERS with crenellated tops, IVORY plastered buildings with white or pale-green DOMES and cupolas, a few STONE-AND-HALF-TIMBER houses (cream plaster and dark beams, not as many as a Breton town), flat-roofed marble civic buildings with colonnades, and an occasional green copper roof',
  nordic: 'long TURF-ROOFED longhouses with grass growing on them, stone-and-timber halls with tall carved dragon-head gables, slender wooden STAVE TOWERS with layered shingle roofs, round stone WATCHTOWERS, buildings framed with WHALEBONE or great antlers, and low smokehouses with smoke rising',
  breton: 'tall stone TURRETED MANORS with conical slate roofs, round stone towers with pennants, small CHAPELS with rose windows, thatched COTTAGES with half-timbered upper floors, and a few stone arched gatehouses or bridges',
  redguard: 'sandstone buildings with ONION-DOME minarets, flat-roofed courtyard houses with arched arcades, striped canvas PAVILIONS and awnings, tall square watchtowers with banners, and a few big domed halls with tiled mosaics',
  orcish: 'round hide-and-bone YURTS and tents, tall spiked palisade towers, forges with huge chimneys and glowing furnaces, smaller stone houses with animal-skull and tusk gates, and a few great halls with horned gables',
  argonian: 'STILTED THATCH huts, buildings grown into or carved from the trunks of huge HIST TREES, woven-reed longhouses on platforms, domed mud huts with bone totems, and round tree-top platform dwellings joined by walkways',
  khajiit: 'tall domed TEMPLES topped with a crescent moon, round desert TENTS in bright cloth, stepped ziggurat-like shrines, narrow lattice-screened pavilions, and slender towers with colourful hangings',
  bosmer: 'dwellings GROWN from living trees, platform huts between branches linked by rope bridges, root-grown archways, hollow-trunk TOWERS, woven-leaf pavilions, and small moss-covered stone shrines',
  altmer: 'slender white-and-gold SPIRES with golden finials, CRYSTAL-domed pavilions, curved colonnaded halls, domed garden houses with fountains, and a few glassy sweeping towers',
  telvanni: 'TREE-BARKED PODS, huge twisting VINES and roots that climb up to an ORCHID-LIKE wooden pod or bloom (as in Sadrith Mora), tall slender wizard TOWERS grown from fungus and chitin, hollowed great SHELLS used as homes, glowing spore-lanterns, and only some of the buildings the classic giant mushroom',
  velothi: 'tall smooth-domed TEMPLES, ancestral tombs with stepped roofs and braziers, tent-like pilgrim lodgings, ash-brick houses, obelisks and shrines, and buildings with a great curving shell-like dome',
  hlaalu: 'carved stone ARCADES and counting-houses with little domes, merchant TOWERS with cupolas, stilted plank warehouses over the water, striped-awning market halls, and bridges between buildings',
  redoran: 'dark carapace-ribbed TOWERS, bone-framed barracks, stone fortress walls, mudbrick houses with horned gables, and a few great domed halls of shell',
  oblivion: 'obsidian SPIRES with glowing seams, forge towers fed by lava, spiked bone-and-iron fortresses, bubbling cauldron pits, twisted iron arches, and brazier obelisks',
  dwarven: 'steam-venting brass TOWERS, copper-domed halls, tall gear-and-cog turrets, stone-brick foundries with chimneys, and a few great engine-halls',
};
