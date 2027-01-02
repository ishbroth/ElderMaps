// Paints the art for the combat game with the image model: a 4-pose sprite sheet per enemy and a first-person view per weapon, each on flat magenta so process-combat-art.mjs can cut them out.
//   node _tools/gen-combat-art.mjs [name ...]     names: enemy ids (wight), boss ids (dragon) or weapon ids (iron1h); none = everything missing
//   REDO=1 makes new ones.   Output: _data/combat/<name>.png     Needs GEMINI_API_KEY in .env.local
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '_data', 'combat');
fs.mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
if (!KEY) { console.log('no GEMINI_API_KEY in .env.local'); process.exit(1); }
const model = process.env.GEMINI_MODEL || 'gemini-3-pro-image';

const STYLE = 'Realistic high-fantasy video game render in the visual style of a modern open-world fantasy RPG: rich detailed textures, natural soft light from the upper left, painterly realism, no outline, no cartoon look, an original design.';
const SHEET = (what, poses) => `${STYLE} A game sprite sheet of ${what}. Four frames in a 2x2 grid, each frame in its own equal quadrant of a square image, on a perfectly flat solid magenta (#FF00FF) background with no floor, no shadow, no text, no border and no overlap between frames, the creature the same size in every frame, standing on the bottom of its quadrant. ${poses}`;
const WALK = 'Top-left: walking straight toward the camera, left foot forward. Top-right: walking straight toward the camera, right foot forward. Bottom-left: attacking, lunging forward at the camera with its weapon, claws or jaws swinging. Bottom-right: dead, collapsed on the ground.';
const FLY = 'Top-left: hovering and flying toward the camera, wings up. Top-right: hovering and flying toward the camera, wings down. Bottom-left: attacking, diving at the camera with its jaws open. Bottom-right: dead, fallen on the ground with its wings spread.';
const SHOOT = 'Top-left: advancing toward the camera, left foot forward, weapon held ready. Top-right: advancing toward the camera, right foot forward, weapon held ready. Bottom-left: attacking, drawing back and striking toward the camera. Bottom-right: dead, collapsed on the ground.';
const CAST = 'Top-left: advancing toward the camera, left foot forward, hands glowing. Top-right: advancing toward the camera, right foot forward, hands glowing. Bottom-left: attacking, casting a spell at the camera with both hands thrust forward. Bottom-right: dead, collapsed on the ground.';
const ROLL = 'Top-left: rolling and advancing toward the camera, one side forward. Top-right: rolling and advancing toward the camera, the other side forward. Bottom-left: attacking, lunging at the camera with its blades out. Bottom-right: destroyed, broken apart on the ground.';

const ENEMIES = {
  skeleton: SHEET('an animated skeleton warrior: bleached yellowed bones, a rusted iron helmet, a notched sword and a battered wooden shield, empty eye sockets with a faint blue glow', SHOOT),
  wight: SHEET('an undead barrow warrior of the north: a desiccated, grey-skinned corpse in ancient horned bone-and-iron armour with a rotted cloak, glowing pale blue eyes, an old axe', SHOOT),
  bandit: SHEET('a human bandit raider: a scruffy outlaw in patched leather and fur armour with a hood, a scarred face and a notched steel sword', SHOOT),
  banditmaned: SHEET('a feline humanoid cat-person bandit with tiger-striped fur and a mane, in ragged leather armour, with a curved dagger, snarling', SHOOT),
  banditscale: SHEET('a reptilian lizard-person bandit of the marshes with green scales and a crest, in reed-and-leather armour, with a bone-hafted spear, hissing', SHOOT),
  brassspider: SHEET('an ancient automaton spider made of tarnished brass and bronze: segmented metal legs, glowing amber core, gears showing, the size of a large dog', WALK),
  brasssphere: SHEET('an ancient automaton sphere made of tarnished brass: a rolling metal ball that unfolds into a bladed construct with spinning blades, glowing amber core', ROLL),
  marshcrab: SHEET('a giant marsh crab the size of a dog: a mottled brown-green shell, two big snapping claws, stalk eyes, wet muck on it', WALK),
  rathide: SHEET('(the background must be perfectly flat pure magenta #FF00FF everywhere, with no ground, no gradient and no shadow) a rathide: a huge dirty rat the size of a hound, matted grey-brown fur, a long scaly tail, big yellow chisel teeth, red beady eyes and pink clawed hands, hunched and snarling', WALK),
  troll: SHEET('a hulking cave troll: a hunched, long-armed brute with pale grey-white shaggy fur, a bony face with four tusks, heavy knuckles, a spiked club', WALK),
  sabretiger: SHEET('a huge sabre-toothed tiger: a massive striped cat with long curved fangs, powerful shoulders, snarling, the size of a horse', WALK),
  mammoth: SHEET('a woolly mammoth of the north: an enormous shaggy brown elephant with long curved tusks and a thick coat, with a giant club-wielding herder not shown, just the mammoth charging', WALK),
  giant: SHEET('a colossal giant of the tundra: a towering muscular humanoid with weathered tan skin, a fur loincloth, a huge tree-trunk club, tangled hair, mountain-sized', WALK),
  vampire: SHEET('a vampire noble: a gaunt pale figure with red eyes and fangs, long dark hair, an elegant dark red high-collared robe, claws, a faint red glow in the hands', CAST),
  sorcerer: SHEET('a hostile sorcerer: a robed mage in layered dark blue and black robes with a hood, a gnarled staff topped with a glowing crystal, crackling arcane energy in one hand', CAST),
  dremora: SHEET('an Emberkin, a demon warrior from a realm of fire (an original design): a tall, lean and powerful humanoid with ashen black skin, bold jagged blood-red war paint across its face, a gaunt fierce face with burning amber eyes, a crown of short swept-back black horns, FULLY armoured from neck to feet (closed breastplate, no bare chest or stomach) in heavy spiked black volcanic-iron plate with deep crimson glowing seams, a tattered dark red waist cloth and cloak, gripping ONE long jagged black greatsword with a dull red glow along its edge in both hands, the whole blade inside its quadrant', WALK),
  frostspider: SHEET('a rime spider of the frozen north (an original design): a giant spider the size of a large dog with eight long jointed bristly legs, a heavy abdomen, pale grey-blue and white frost-crusted body with darker markings, small icicle-like spines on its back, a cluster of glossy black eyes and two large curved fangs, clearly a living animal and not a machine', WALK),
  gjenganger: SHEET('a Gjenganger, the lord of an ancient barrow: a towering undead warrior-king in black horned iron armour with a tattered fur cloak, a skeletal grey face with burning blue eyes and a great two-handed war axe, much larger and grander than an ordinary barrow warrior', SHOOT),
  vampirelord: SHEET('a Vampire Lord: a towering ancient vampire noble with a gaunt, pale, fanged face and burning red eyes, long clawed hands, wearing ornate black-and-crimson armoured robes with a tall bladed collar and a long dark cloak, tattered bat-like wings folded behind, wreathed in a faint red mist, far more imposing than an ordinary vampire', CAST),
  stormgolem: SHEET('a Storm Golem, a storm atronach: a towering humanoid construct of floating dark grey and slate stones held together by crackling blue-white lightning, a hunched stone torso and head with glowing blue eyes, huge stone fists wreathed in sparks, arcs of lightning leaping between its floating rocks, a faint storm-cloud swirl round its shoulders, far larger and grander than an ordinary monster, an original design', CAST),
  colossus: SHEET('an ancient brass colossus: a giant bronze-and-brass automaton warrior, heavily armoured, with a glowing amber core in its chest, steam vents, one arm a huge hammer and the other a bladed spinning weapon, three storeys tall', WALK),
  dragon: SHEET('a great dragon: a huge winged reptile with horned head, scaled dark grey-bronze body, spined back, massive leathery wings and a jaw full of teeth, seen from the front, ancient and terrifying, drawn SMALLER in each frame so that the whole dragon including both wing tips and the tail sits fully inside its own quadrant with a wide empty magenta margin on every side (nothing touches or crosses the edge of a quadrant)', FLY),
};

// the dragon's other poses (made with the first dragon sheet as the reference, so it is the same dragon): the body, and the head close up
const SAME = 'It is the same dragon as in the reference picture (the same overall design) but made far DARKER, SHARPER and more menacing: charcoal-black armoured scales with a faint dark-red sheen, long sharp swept-back horns, an angular predatory skull with ember-red glowing eyes, long needle-like fangs, spiked jaw and neck frills, a scarred battle-worn hide; wings of torn, dark leathery membrane stretched over long bony fingers that end in sharp hooked claws, with spiked wing-arms. Gritty, realistic, grim and frightening, in dark moody lighting: NOT cartoonish, NOT cute, NOT bright, NOT smooth.';
const DRAGON_BODY = SHEET('a great dragon (' + SAME + ') in four poses. Each pose is drawn SMALLER so that the whole dragon including both wing tips and the tail sits fully inside its own quadrant with a wide empty magenta margin on every side', 'Top-left: GLIDING toward the camera, seen from the front and slightly below, both wings spread FULLY OUT, STRAIGHT AND LEVEL to each side like a soaring eagle, perfectly symmetrical, head forward with the mouth closed, legs tucked, tail trailing behind. Top-right: EXACTLY the same pose and wings as top-left (wings spread fully out, straight and level, perfectly symmetrical) but the neck bent so the head points DOWN and forward with the jaws wide open, roaring, about to breathe fire downward. Bottom-left: the dragon turned about 70 degrees to the left, seen from the side and slightly in front, wings half raised, the long tail drawn far back to one side and curled, coiled ready to whip, head turned toward the camera. Bottom-right: the same sideways pose, the body twisted, the long tail whipping hard ACROSS and TOWARD the camera in a wide arc, tail tip large and near, wings swept back.');
const DRAGON_HEAD = SHEET('the HEAD and upper neck of a great dragon, close up (' + SAME + '), each head drawn at about 70% of its quadrant with a clear empty magenta margin on every side, the horns and the whole head fully inside the quadrant, with the neck going down and ending in a soft fade-out (not a hard straight cut) before the bottom edge', 'Top-left: the head seen straight from the front, looking at the camera, mouth CLOSED, menacing. Top-right: the head tilted about 25 degrees to one side, the mouth OPEN WIDE with every fang and the tongue showing, snarling, about to bite. Bottom-left: the head seen straight from the front with NO tilt, lowered a little, the mouth OPEN WIDE straight at the camera, a glowing throat, about to breathe fire. Bottom-right: the head tilted about 25 degrees to the OTHER side, the jaws snapping SHUT with the teeth interlocked, in the instant of the bite.');
const ONE = (what) => `${STYLE} A single game sprite of a great dragon, on a perfectly flat solid magenta (#FF00FF) background with no floor, no shadow, no text and no border. ${SAME} The whole dragon, including both wing tips, sits fully inside the picture with a wide empty magenta margin on every side. ${what}`;
const DRAGON_C = {
  dragonc0: ONE('Seen from the FRONT: the dragon reared back and rising, hovering with its wings spread wide and high, its neck arched back and coiled like a cobra about to strike, the head raised and looking down at the camera with the mouth closed. The whole body is visible and connected.'),
  dragonc1: ONE('Seen from the FRONT: the dragon LUNGING straight AT the camera. The neck is thrown far forward, the head is huge and very close to the viewer, in the lower middle of the picture, the jaws opened as wide as they go so that you look into the gaping mouth with its long fangs, the tongue and the dark throat, the head tilted a little to one side. Behind the head the neck, the chest and the shoulders are visible, with the wings thrown back and up to each side. The head is firmly joined to the body by a thick neck.'),
  dragonc2: ONE('Seen STRAIGHT from the FRONT, exactly as in the previous lunging pose and from the same camera position: the dragon lunging at the camera, its face turned straight toward the viewer (NOT a side view, NOT a profile), the head huge and close in the lower middle of the picture and tilted about 20 degrees, but now the jaws are SHUT tight in the instant of the bite: the mouth closed with the long fangs overlapping the lips, the nostrils flared, the eyes blazing. The thick neck joins the head to the chest and shoulders behind it, and the wings are thrown back and up to each side.'),
  dragonc3: ONE('Seen from the FRONT: the dragon still reared back with its wings spread, but the head lowered a little toward the camera, the jaws opened wide, and a bright orange fire building deep in the throat as it is about to breathe. The head is connected to the neck and body below it. The whole body is visible.'),
};
const HANDS = (what) => `${STYLE} A first-person video game view of the player's gloved hands holding ${what}, seen from behind and slightly above, the weapon pointing away from the camera and up, centred, cropped at the forearms, on a perfectly flat solid magenta (#FF00FF) background with no floor and no shadow, no text.`;
const HAND1 = (what) => `${STYLE} A first-person video game view of the player's SINGLE right gloved hand and forearm holding ${what}, seen from behind and slightly above, the weapon pointing away from the camera and up, the arm coming up from the bottom right, only ONE hand and ONE arm in the picture, centred, cropped at the forearm, on a perfectly flat solid magenta (#FF00FF) background with no floor and no shadow, no text.`;
const WEAPONS = {
  iron1h: HAND1('a plain iron one-handed sword with a leather-wrapped grip'),
  steel1h: HAND1('a fine steel one-handed sword with a curved guard'),
  gilded1h: HAND1('a Dwemer (dwarven) one-handed WAR AXE: a single heavy bronze-and-brass axe head with a broad curved cutting edge and a short back spike, riveted, with engraved gear and cog patterns and verdigris in the grooves, on a short dark haft wrapped in leather with a brass cap'),
  night1h: HAND1('(ONE hand only, the left side of the picture empty) an EBONY MACE: a heavy flanged mace with a black glass-like volcanic head of angular faceted ridges and flanges, gold-trimmed, a faint green-black sheen, on a short dark ribbed haft with a gold-banded grip'),
  iron2h: HANDS('an iron halberd: a long wooden pole with an iron axe blade on one side, a back spike on the other and a spear point at the top, iron fittings and a leather-wrapped grip, held in both hands with the pole rising up and away'),
  steel2h: HANDS('a steel two-handed greatsword with a long broad polished blade, a straight cross guard and a leather-wrapped grip'),
  gilded2h: HANDS('a Dwarven (Dwemer) two-handed battleaxe gripped FIRMLY with BOTH hands: the right hand low on the haft and the left hand higher up on the same haft, both gloved hands with all fingers closed tightly around the haft and both forearms coming up from the bottom of the picture on either side, of aged bronze and brass: a broad axe head with angular geometric Dwemer motifs and gear-like engravings, a heavy bronze haft with riveted bands, tarnished metal with green verdigris in the recesses'),
  night2h: HANDS('an ebony two-handed warhammer: a heavy black glass-like volcanic head with angular faceted striking faces and a spiked back, gold-trimmed edges, a dark ornate haft wrapped in black cord, a faint green-black sheen'),
  hunterbow: HANDS('a simple wooden hunting bow with an arrow nocked, drawn back slightly'),
  longbow: HANDS('a long steel-reinforced longbow with an arrow nocked and drawn back'),
  gildedbow: HANDS('a gilded golden elven recurve bow with an arrow nocked and drawn back'),
  nightbow: HANDS('a black glass-like recurve bow with a green-black arrow nocked and drawn back'),
  shock: HANDS('an open hand crackling with blue-white lightning, fingers spread'),
  frost: HANDS('an open hand holding a swirl of pale blue ice shards and frost, fingers spread'),
  fire: HANDS('an open hand holding a ball of roaring orange flame, fingers spread'),
  drain: HANDS('an open hand with a stream of dark red-and-violet swirling energy, fingers spread'),
};

// frames between the close-up poses, so the bite and the breath have no jump: each is made from the two poses on either side of it
const BETWEEN = 'Seen from the FRONT, the SAME dragon from the SAME camera position and at the SAME size as in the two reference pictures, in the pose exactly HALF WAY between them (same wings, same neck, same scale), changing only what the pose between them needs. ';
const DRAGON_MID = {
  dragonc4: ONE(BETWEEN + 'The first reference is the dragon reared back with its mouth closed; the second is the dragon lunging at the camera with its jaws wide open. Draw the moment between: the neck already thrown part of the way forward, the head larger than in the first and smaller than in the second, the jaws just beginning to open.'),
  dragonc5: ONE(BETWEEN + 'The first reference is the dragon lunging at the camera with the jaws wide open; the second is the same lunge with the jaws snapped SHUT. Draw the moment between: the jaws about half closed, the head at the same place.'),
  dragonc6: ONE(BETWEEN + 'The first reference is the dragon with its jaws shut after the bite; the second is the dragon reared back with its mouth closed. Draw the moment between: the head drawing back, partway to the reared position, the mouth shut.'),
  dragonc7: ONE(BETWEEN + 'The first reference is the dragon reared back with its mouth closed; the second is the dragon reared back with its head lowered and the jaws wide open and fire in its throat. Draw the moment between: the head lowering a little and the jaws just parted.'),
};
const DRAGON_GLIDE = {
  dragong: ONE('The dragon GLIDING and SWOOPING DOWNWARD, seen from BEHIND and slightly ABOVE and to one side, flying away from the camera and down: the body long and nearly horizontal, foreshortened, the head stretched forward and lower than the shoulders, the tail trailing behind and curving down. BOTH WINGS are spread WIDE out to each side and swept DOWN and back, with the wing arms angled below the shoulders and the wing tips curving down, the membranes stretched taut in long arcs, exactly like a great bird gliding down. Use ONLY the pose, the angle of the wings and the camera angle of the SECOND reference picture; the dragon itself (scales, horns, colour, style) must be the dragon of the FIRST reference picture.'),
};
// the poses between the others (the dragon's moves through the air: launching, stooping, flaring, banking, turning, the top and the bottom of a wingbeat), each made from reference pictures of the same dragon
const DRAGON_T = {
  dragont0: ONE('Seen from the FRONT: the dragon at the moment it pushes off the ground and launches upward: BOTH wings raised high and cupped over its back in a narrow V with the tips nearly touching above the head, the body low and coiled, the hind legs pushing, the neck stretched forward, the head looking up and ahead, the mouth closed.'),
  dragont1: ONE('Seen from the FRONT and slightly ABOVE: the dragon in a steep stoop, diving straight toward the camera: both wings pulled tight and swept back along its sides, almost folded, the body streamlined and foreshortened, the head thrust forward and down, the jaws shut, the tail trailing behind and above.'),
  dragont2: ONE('Seen from the FRONT: the dragon pulling out of a dive and flaring to brake: both wings snapped open wide and thrown forward and cupped against the air, the body upright with the chest toward the camera, the hind claws thrust forward, the neck arched, the head up and looking at the camera, the mouth closed.'),
  dragont3: ONE('Seen from the FRONT and slightly BELOW: the dragon banking hard in a turn: the whole body tilted about forty degrees, one wing pointing steeply down and the other steeply up, the head turned into the turn, the tail swinging out behind, the wings fully spread.'),
  dragont4: ONE('The dragon gliding with its wings fully spread, seen from the FRONT-LEFT THREE-QUARTER angle: the body angled so that it flies toward the left of the picture and toward the viewer, the head turned to the left, the neck stretched, the tail trailing to the right.'),
  dragont5: ONE('A pure SIDE VIEW (profile) of the dragon gliding to the LEFT of the picture: the wings spread and held level (seen edge-on from the side, one wing nearer the viewer), the long body, the neck stretched forward and the jaws shut, the tail trailing out behind to the right.'),
  dragont6: ONE('Seen from the FRONT: the dragon at the top of a wingbeat: both wings raised fully straight up above the back in a wide V, the membranes taut, the body hanging below them, the head level, the legs tucked, the mouth closed.'),
  dragont7: ONE('Seen from the FRONT: the dragon at the bottom of a wingbeat: both wings swept fully down and forward below the body, the membranes spread like cupped hands, the body lifted high above them, the head level, the legs tucked, the mouth closed.'),
};
const REFS = { dragonb: 'dragon', dragonh: 'dragon', dragonc0: 'dragon', dragonc1: 'dragon', dragonc2: 'dragon', dragonc3: 'dragon', dragonc4: ['dragonc0', 'dragonc1'], dragonc5: ['dragonc1', 'dragonc2'], dragonc6: ['dragonc2', 'dragonc0'], dragonc7: ['dragonc0', 'dragonc3'], night2h: ['night2h.old', '@C:/Users/appli/Downloads/OIP (13).webp'], dragong: ['dragon', '@C:/Users/appli/Downloads/OIP (14).webp'] };
Object.assign(REFS, { dragont0: ['dragonc0', 'dragon'], dragont1: ['dragong', 'dragonc1'], dragont2: ['dragonc1', 'dragonc0'], dragont3: ['dragong', 'dragon'], dragont4: ['dragong', 'dragon'], dragont5: ['dragong', 'dragon'], dragont6: ['dragonc0', 'dragon'], dragont7: ['dragonc0', 'dragon'] });

// the weapons by themselves (no hands), for the weapon wheel and the forge: each made from the picture with hands, keeping the very same weapon
const SOLO = (what) => `${STYLE} A single video game item picture: ONLY the weapon from the reference picture, ${what}, with NO hands, NO gloves and NO arms, drawn alone, upright and slightly angled, filling the picture with a small margin, centred, exactly the same weapon design as in the reference picture, on a perfectly flat solid magenta (#FF00FF) background with no floor, no shadow and no text.`;
const SOLOS = { iron1h: 'a plain iron one-handed sword', steel1h: 'a fine steel one-handed sword', gilded1h: 'a Dwemer bronze war axe', night1h: 'an ebony mace', iron2h: 'an iron halberd', steel2h: 'a steel two-handed greatsword', gilded2h: 'a Dwarven bronze battleaxe', night2h: 'an ebony warhammer', hunterbow: 'a wooden hunting bow with an arrow nocked', longbow: 'a steel-reinforced longbow with an arrow nocked (remove the wrist guard, the forearm and the glove completely; show the bow alone)', gildedbow: 'a gilded golden elven recurve bow with an arrow nocked', nightbow: 'a black glass-like recurve bow with an arrow nocked' };
delete REFS.night2h; // (the ebony weapon is a warhammer now: no old reference)
for (const [k, v] of Object.entries(SOLOS)) { WEAPONS[k + '-solo'] = SOLO(v); REFS[k + '-solo'] = k; }
// the dragon in flight, one picture for each moment of circling a city and swooping in: a glide, the beats of the wings, a banking turn seen from behind, and the three steps of the swoop
const FLYPIC = (what) => `${STYLE} A single full-body picture of the SAME dragon as in the reference picture (black scaled body, dark red wing membranes, red eyes, the same horns and build), the whole dragon visible and large in the frame, with nothing cut off, on a perfectly flat solid magenta (#FF00FF) background with no ground, no sky, no shadow and no text. ${what}`;
const FLYQ = {
  q0: 'Seen from the SIDE, facing LEFT, soaring: the wings spread fully wide and held almost level, a shallow V, the neck stretched straight forward and the tail trailing straight behind, the legs tucked under, gliding like an eagle.',
  q1: 'Seen from the SIDE, facing LEFT, gliding downward: the wings swept down and back, the body angled slightly nose-down, neck forward, tail streaming behind.',
  q2: 'Seen from BEHIND and a little above, banking hard in a turn to the left: the left wing tipped far down, the right wing raised high, the head turned to look over its shoulder to the left, the tail curving round.',
  q3: 'Seen from the SIDE, facing LEFT, FLYING IN MID-AIR (NOT standing, no ground, the legs tucked up under the belly), at the very top of a wing beat: both wings raised high above its back, membranes stretched, neck extended forward, the body level, the tail trailing straight behind.',
  q4: 'Seen from the SIDE, facing LEFT, at the bottom of a wing beat: both wings swept down and a little forward below its body, neck extended forward, the tail trailing.',
  q5: 'Diving straight at the viewer, seen from the front and a little above: the wings swept back tight along its body in a narrow V, the head thrust forward and down, the neck stretched, the claws tucked, the jaws shut, strongly foreshortened.',
  q6: 'Swooping in close at the viewer, seen head-on from a little below: the wings spread wide, the mouth opening in a snarl, the claws reaching forward, big and menacing.',
  q7: 'Braking in mid-air to hover, seen from the front: the wings flared wide and swept upward, the belly and talons thrust forward, the head raised, the tail low.',
};
for (const [k, v] of Object.entries(FLYQ)) { WEAPONS['dragonq' + k.slice(1)] = FLYPIC(v); REFS['dragonq' + k.slice(1)] = ['dragong', 'dragonc0']; }
// the side pictures of the circling flight, made so each shows ONE state of the wings (both wings, the near one and the far one, held the same way: no wing up while the other hangs), for the beat as a flip-book of three
const SIDE = 'Seen exactly from the SIDE, facing LEFT, FLYING IN MID-AIR (no ground, the legs tucked up under the belly), the neck stretched forward and the tail trailing straight behind. BOTH wings, the near one and the far one behind it, are in exactly the SAME position as each other: ';
const FLYS = {
  q8: SIDE + 'both wings raised high above its back at the top of a wing beat, membranes stretched, the wing tips pointing up and back.',
  q9: SIDE + 'both wings spread wide and held level, out to the sides and slightly back, gliding like an eagle.',
  q10: SIDE + 'both wings swept down and a little forward below its body at the bottom of a wing beat, membranes cupped.',
};
for (const [k, v] of Object.entries(FLYS)) { WEAPONS['dragon' + k] = FLYPIC(v); REFS['dragon' + k] = ['dragong', 'dragonc0']; }
// the level side picture again, said more strictly (the first one drew one wing up and the other down): candidates q11 to q13
const LEVEL = SIDE + 'both wings held in a shallow V, each angled UP and slightly back at about thirty degrees above level, the near wing and the far wing pointing the same way and nearly parallel to each other, like an eagle soaring, with NO wing hanging down and NO wing held higher than the other.';
for (const k of ['q11', 'q12', 'q13']) { WEAPONS['dragon' + k] = FLYPIC(LEVEL); REFS['dragon' + k] = ['dragong', 'dragonc0']; }
// the headings between the side picture and the front and rear pictures: every one has three wing positions. The side picture facing left is dragonq0/3/4; these are the rest (the right-facing ones are the same turned about).
//   1: front-left three-quarter (flying toward the viewer and to the viewer's left)   2: straight toward the viewer   6: straight away (from behind)   7: rear-left three-quarter (flying away to the viewer's left)
const HEAD = {
  1: 'Seen from the FRONT-LEFT, a three-quarter view from a little below: the dragon is flying toward the viewer and across to the viewer\'s LEFT, its head turned toward the viewer and to the left, its body angled, its tail trailing behind to the right and away.',
  2: 'Seen from DIRECTLY IN FRONT, flying straight TOWARD the viewer, the face looking at us from a little below, the neck forward, the body foreshortened, the tail hidden behind.',
  6: 'Seen from DIRECTLY BEHIND and a little above, flying straight AWAY from the viewer: we see the back of its head and neck, its back and the wings from behind, and the tail trailing toward us. NOT facing us.',
  7: 'Seen from BEHIND and to the LEFT, a three-quarter view from a little above: the dragon is flying away from the viewer and across to the viewer\'s LEFT, we see its back, the back of its head turned away to the left, and its tail trailing toward us and to the right. NOT facing us.',
};
const WING = ['The wings are raised high at the top of a wing beat, membranes stretched.', 'The wings are spread wide and held level in a shallow V, gliding.', 'The wings are swept down at the bottom of a wing beat.'];
for (const [h, v] of Object.entries(HEAD)) for (let p = 0; p < 3; p++) { WEAPONS['dragonu' + h + p] = FLYPIC(v + ' ' + WING[p] + ' The legs are tucked under the body.'); REFS['dragonu' + h + p] = ['dragong', 'dragonc0']; }
// the three-quarter headings again, with both wings said to be in the same state (the first set had one wing up and one down in some): front-left (1) and back-left (7), each in three wing positions, dragonv
const STRICT = ' IMPORTANT: BOTH wings, the near one and the far one, are in EXACTLY the same state as each other, mirrored and symmetrical about the body (both raised high, or both level, or both swept down): NEVER one wing up and the other down, and the body is level, not tilted or banking.';
for (const h of [1, 7, 2, 6]) for (let p = 0; p < 3; p++) { WEAPONS['dragonv' + h + p] = FLYPIC(HEAD[h] + ' ' + WING[p] + STRICT + ' The legs are tucked under the body.'); REFS['dragonv' + h + p] = ['dragong', 'dragonq9']; }
// the dragon circling a city seen going AWAY from the viewer (from behind) and coming TOWARD the viewer (from the front), each in three steps of a wing beat
const FLYR = {
  r0: 'Seen from DIRECTLY BEHIND and a little above, flying AWAY from the viewer: we see the back of the head and neck, the back, the spread wings from behind and the tail trailing toward us. The wings are raised high at the top of a wing beat, membranes stretched. The legs are tucked under the body. NOT facing us.',
  r1: 'Seen from DIRECTLY BEHIND and a little above, flying AWAY from the viewer, gliding: we see the back of the head and neck, the back, the wings spread wide and held level in a shallow V, and the tail trailing toward us. The legs are tucked under the body. NOT facing us.',
  r2: 'Seen from DIRECTLY BEHIND and a little above, flying AWAY from the viewer: we see the back of the head and neck, the back, the wings swept down at the bottom of a wing beat, and the tail trailing toward us. The legs are tucked under the body. NOT facing us.',
};
const FLYF = {
  f0: 'Seen from DIRECTLY IN FRONT, flying straight TOWARD the viewer, the face looking at us from a little below: the wings raised high at the top of a wing beat, membranes stretched, the neck forward, the jaws closed, the legs tucked under the belly, foreshortened.',
  f1: 'Seen from DIRECTLY IN FRONT, flying straight TOWARD the viewer, gliding, the face looking at us from a little below: the wings spread wide and held level in a shallow V, the neck forward, the jaws closed, the legs tucked under the belly.',
  f2: 'Seen from DIRECTLY IN FRONT, flying straight TOWARD the viewer, the face looking at us from a little below: the wings swept down at the bottom of a wing beat, the neck forward, the jaws closed, the legs tucked under the belly.',
};
for (const [k, v] of Object.entries(FLYR)) { WEAPONS['dragonr' + k.slice(1)] = FLYPIC(v); REFS['dragonr' + k.slice(1)] = ['dragong', 'dragonc0']; }
for (const [k, v] of Object.entries(FLYF)) { WEAPONS['dragonf' + k.slice(1)] = FLYPIC(v); REFS['dragonf' + k.slice(1)] = ['dragong', 'dragonc0']; }
// the two-handed weapons in the middle of a heavy blow: heaved up over the head (the arms bent back, the weapon tipped back and turning), and coming straight down away from the player (seen from behind: the back and edge of the weapon, not its side)
const TWOH = { iron2h: 'the iron halberd', steel2h: 'the steel two-handed greatsword', gilded2h: 'the Dwarven bronze battleaxe', night2h: 'the ebony two-handed warhammer' };
const LIFT = (w) => `${STYLE} A first-person video game view of the SAME player hands, gloves, bracers and ${w} as in the reference picture (exactly the same weapon design), but now the player has heaved it UP OVER THEIR HEAD to strike: both elbows bent sharply and out to the sides, both forearms raised and tilted back, the hands gripping the haft close together high up, and ${w} tipped BACK over the shoulders so it points up and away behind the player, foreshortened and turned a quarter so we see its back and its underside at an angle, the head of the weapon cropped by the top edge of the picture or leaning far back. Seen from behind and below, cropped at the elbows, centred, on a perfectly flat solid magenta (#FF00FF) background with no floor and no shadow, no text. VERY IMPORTANT: the picture shows EXACTLY TWO arms and TWO hands in total (one left, one right), only the RAISED ones: the arms of the reference picture are NOT left behind, there are NO other forearms, NO duplicate arms, nothing lower down; the only arms are the two raised ones, coming from the bottom corners of the picture.`;
const CHOP = (w) => `${STYLE} A first-person video game view of the SAME player hands, gloves, bracers and ${w} as in the reference picture (exactly the same weapon design), at the moment of a heavy overhead chop: the player's arms are stretched out forward and a little down, the hands gripping the lower haft, and ${w} is coming STRAIGHT DOWN away from the camera, pointing forward and down into the distance, foreshortened. We look at it from directly BEHIND: we see the BACK of the weapon's head and its thin edge end-on (the back spike or the back of the head, the narrow side, NOT the broad flat side), the haft running away from us. Cropped at the forearms, centred, on a perfectly flat solid magenta (#FF00FF) background with no floor and no shadow, no text.`;
for (const [k, w] of Object.entries(TWOH)) { WEAPONS[k + '-up'] = LIFT(w); REFS[k + '-up'] = k; if (k === 'iron2h') { WEAPONS['iron2h-up'] += ' The SECOND reference picture shows how it must look: the same two raised arms and the same hands high on the haft, only two arms in all, from the bottom corners; copy that arrangement of arms exactly, but with the iron halberd of the first reference.'; REFS['iron2h-up'] = ['iron2h', 'steel2h-up']; } WEAPONS[k + '-down'] = CHOP(w); REFS[k + '-down'] = k; }

// the blades remade to sit in the hand the way the iron and steel ones do, the Dual Agony picture, and the realistic spellbooks (one per school)
const REMAKE = (what) => `${STYLE} The FIRST reference picture is the player's single right gloved hand and forearm holding a sword, seen from behind and slightly above: keep the same hand, glove, grip, forearm, camera angle, framing and flat magenta background exactly as in it, and change only the sword, to the sword shown in the SECOND reference picture (${what}): the same blade design, colours and guard, held in the same way, pointing away from the camera and up. Only ONE hand and ONE arm.`;
Object.assign(WEAPONS, {
  night1h2: REMAKE('an EBONY MACE: a heavy flanged mace with a black glass-like volcanic head of angular faceted ridges and flanges, gold-trimmed, a faint green-black sheen, on a short dark ribbed haft with a gold-banded grip'),
  gilded1h2: REMAKE('a Dwemer (dwarven) one-handed WAR AXE: a single heavy bronze-and-brass axe head with a broad curved cutting edge and a short back spike, riveted, with engraved gear and cog patterns and verdigris in the grooves, on a short dark haft wrapped in leather with a brass cap'),
  dualagony: `${STYLE} A first-person video game view of both of the player's gloved hands seen from behind and slightly above, cropped at the forearms, on a perfectly flat solid magenta (#FF00FF) background with no floor and no shadow, no text: the LEFT hand (the left of the picture) raised and open, the palm forward, casting a ball of roaring orange flame that floats above it (as in the FIRST reference picture), and the RIGHT hand (the right of the picture) gripping the one-handed sword of the SECOND reference picture, the blade pointing up and away. Same gloves and sleeves as in the references.`,
});
const BOOK = (effect) => `${STYLE} A single game item picture on a perfectly flat solid magenta (#FF00FF) background with no floor, no shadow and no text: an ANCIENT SPELLBOOK lying open, seen from slightly above, with a worn dark leather cover, tarnished metal corners and a clasp, thick yellowed parchment pages covered in faded handwritten runes and diagrams, ${effect} floating just above the open pages and lighting them. Realistic, detailed and weathered. The whole book and the effect inside the picture with a small margin.`;
Object.assign(WEAPONS, {
  'book-fire': BOOK('a realistic roaring ball of orange and yellow flame with licking tongues of fire'),
  'book-frost': BOOK('a realistic cluster of sharp pale blue ice shards and a large intricate snowflake of frost, with cold mist'),
  'book-shock': BOOK('a realistic crackling fork of blue-white lightning arcing and sparking up from the pages (the book is OPEN, its two pages facing up, NOT closed)'),
  'book-drain': BOOK('(the background must be the same bright pure magenta #FF00FF as everywhere, with no red tint) a realistic anatomical human heart, dark red, half of it withering and grey, with a swirl of dark red and violet energy streaming out of it'),
});
// (the main pictures of the new axe and mace are made from the hand of the steel sword and the weapon of the second pose, so each is ONE hand in the very same pose as the others)
WEAPONS.night1h = WEAPONS.night1h2; WEAPONS.gilded1h = WEAPONS.gilded1h2;
Object.assign(REFS, { night1h: ['steel1h', 'night1h2'], gilded1h: ['steel1h', 'gilded1h2'], night1h2: ['steel1h', 'night1h'], gilded1h2: ['steel1h', 'gilded1h'], dualagony: ['fire', 'iron1h'] });

// the empty open hand for magic (the flame, the frost and the lightning are drawn live over it): one right hand, palm up and flat, as if holding a dish
Object.assign(WEAPONS, { palm: `${STYLE} The FIRST reference picture is the player's single right gloved hand and forearm seen from behind and slightly above: keep the same glove, sleeve, forearm, camera angle, framing and flat magenta background, but the hand is held out FLAT in front with the palm facing UP and the fingers a little curled and spread, as if holding a dish, with NOTHING in the hand and nothing above it, the fingertips pointing away from the camera and a little up. Only ONE hand and ONE arm, the arm coming up from the bottom right.` });
Object.assign(REFS, { palm: ['steel1h'] });
// the magic hand at rest (turned on its side, cupping where the flame sits) and casting (turned over, the back of the hand showing, the fingers out and pointing)
const HANDREF = 'The FIRST reference picture is the player single right gloved hand and forearm: keep exactly the same glove, sleeve, forearm, lighting, camera angle, framing and flat magenta background. Only ONE hand and ONE arm, the arm coming up from the bottom right, cropped at the forearm. NOTHING in the hand and nothing above it.';
Object.assign(WEAPONS, {
  palmrest: `${STYLE} ${HANDREF} The hand is turned on its SIDE (the thumb edge up, the little finger edge down, seen from the side and slightly above), raised, with the fingers curled up and a little together into a loose CUP, as if cradling a ball the size of an apple just above the cupped palm.`,
  palmcast: `${STYLE} ${HANDREF} The hand is turned OVER so the BACK of the hand faces the camera (seen from above, the knuckles and the back of the glove visible), the arm stretched out and the fingers spread and outstretched, pointing away from the camera and up, as if casting a spell.`,
});
Object.assign(REFS, { palmrest: ['palm'], palmcast: ['palm'] });
const PROMPTS = { ...DRAGON_T, ...ENEMIES, ...WEAPONS, dragonb: DRAGON_BODY, dragonh: DRAGON_HEAD, ...DRAGON_C, ...DRAGON_MID, ...DRAGON_GLIDE };
const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(PROMPTS);
for (const name of names) {
  const prompt = PROMPTS[name];
  if (!prompt) { console.log('unknown', name); continue; }
  const file = path.join(OUT, `${name}.png`);
  if (fs.existsSync(file) && !process.env.REDO) { console.log(name, 'done already'); continue; }
  const started = Date.now();
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [...[].concat(REFS[name] ?? []).flatMap((r, i) => { const p = r.startsWith('@') ? r.slice(1) : path.join(OUT, r + '.png'); const mt = /\.webp$/i.test(p) ? 'image/webp' : 'image/png'; return [{ inlineData: { mimeType: mt, data: fs.readFileSync(p).toString('base64') } }, { text: `(reference picture ${i + 1})` }]; }), { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '1:1' } } }),
    });
    if (!res.ok) { console.log(name, 'failed', res.status, (await res.text()).slice(0, 160)); continue; }
    const body = await res.json();
    const part = (body.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data || p.inline_data?.data);
    const b64 = part?.inlineData?.data ?? part?.inline_data?.data;
    if (!b64) { console.log(name, 'no image'); continue; }
    fs.writeFileSync(file, Buffer.from(b64, 'base64'));
    console.log(name, 'made in', Math.round((Date.now() - started) / 1000), 's');
  } catch (e) { console.log(name, 'error', e.message); }
  await new Promise((r) => setTimeout(r, 2000));
}
