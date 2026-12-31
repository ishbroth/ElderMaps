// Tales for the nondescript places: a house, an address, a door on a map. Each land has five openings and five whispers, mixed by the place's own hash (25 pairings a land).
// None of them names the place: a street address is never repeated in its lore. The sayings about a land's roads and laws are kept for its cities and towns (scenes.ts).

import type { ProvinceId } from './lore';

interface Tales { open: string[]; whisper: string[] }

export const TALES: Record<ProvinceId, Tales> = {
  skyrim: {
    open: [
      'Travellers tell of a winter when the only light for a league came from this window.', 'They say a shield-maiden hung up her axe at this door and never took it down again.',
      'A hunter raised this house, they say, with timber dragged home through the snow one log at a time.', 'Those who pass at night speak of singing by the hearth here, deep and slow.',
      'It is told that a stranger was taken in here during a blizzard, and was not the sort of stranger anyone expected.',
    ],
    whisper: [
      'A wolf pelt still hangs inside, and the family will not say who took it.', 'There is mead under the floor, laid down for a son who has not come home.',
      'On the coldest night someone sets a second bowl at the table.', 'The old sword over the fire is said to hum before a storm.', 'Neighbours swear the snow never lies on the doorstep.',
    ],
  },
  highrock: {
    open: [
      'Travellers tell of a letter sealed with green wax that was delivered here and never opened.', 'They say a knight without lands took a room here and stayed for twenty years.',
      'A scholar of small magics kept house here, and the candles burned till morning.', 'It is told that two families quarrelled over this doorstep for three generations.',
      'Those who know the lane speak of a marriage made here that ended a war nobody remembers.',
    ],
    whisper: [
      'A coat of arms is painted on the inside of a cupboard, where no guest would look.', 'The cellar door has two locks and only one key.',
      'Someone practises the harp after midnight, rather badly.', 'A ring lies somewhere between the floorboards, and more than one heir has looked for it.', 'The cat answers to a title.',
    ],
  },
  hammerfell: {
    open: [
      'Travellers tell of a sword-master who taught in this courtyard and took payment only in dates.', 'They say a caravan guard came home here after nine years in the deep sands.',
      'It is told that the coolest water in the quarter was once drawn behind this wall.', 'A navigator built this house to remind themselves of a ship they lost.',
      'Those who pass at dusk speak of the smell of cardamom and the ring of a whetstone.',
    ],
    whisper: [
      'A curved blade rests in the rafters, wrapped in blue cloth and never oiled by any hand that will admit to it.', 'There is a map scratched under one of the floor tiles.',
      'No guest is ever asked their business before the third cup.', 'The palm by the door was planted on the day of a duel.', 'At noon the shadows here fall a finger short, and nobody argues about why.',
    ],
  },
  orsinium: {
    open: [
      'Travellers tell of a smith who worked this yard until the anvil split.', 'They say a chief slept here the night before a challenge, and slept soundly.',
      'It is told that every stone of this house was carried by the one who lives in it.', 'A wise-woman once set broken bones at this hearth and charged in firewood.',
      'Those who walk by at dawn speak of hammering, steady as a heartbeat.',
    ],
    whisper: [
      'A tusk-carved token hangs over the lintel to turn away bad bargains.', 'The best axe in the district is kept here, and it is used only for kindling.',
      'A debt of blood was forgiven at this table, which is rarer than gold.', 'The stew pot has not been empty in a generation.', 'Knock once. Twice is taken for an insult.',
    ],
  },
  elsweyr: {
    open: [
      'Travellers tell of a trader who kept the back room here for goods best not listed.', 'They say a moon-singer was born under this roof, on a night when both moons were full.',
      'It is told that a game of bones played here went on for four days.', 'A retired caravan cook lives behind this door, or did, or will again.',
      'Those who pass speak of a warm smell of sugar and a shutter that closes a moment too quickly.',
    ],
    whisper: [
      'There is a loose brick by the step, and what is behind it changes owners often.', 'The best cushion is always left for the guest who did not say they were coming.',
      'A tail of silver bells hangs inside. It rings for coin.', 'Nothing was ever stolen from this house, which its neighbours find suspicious.', 'This one has heard that the roof is the true front door.',
    ],
  },
  valenwood: {
    open: [
      'Travellers tell of a story-singer who kept a fire here and fed whoever listened to the end.', 'They say this house was built around a bough, because nobody would cut it.',
      'It is told that an archer strung a bow on this step and struck a hare in the next valley.', 'A family of rope-weavers lived here, and half the bridges nearby are theirs.',
      'Those who pass at night speak of laughter from high up, where no window is.',
    ],
    whisper: [
      'Nothing green has ever been broken off the vine by the door.', 'An antler over the hearth is turned each spring, and nobody remembers to which side.',
      'The floor creaks a different note for a friend.', 'There is a jar of something fermented that is offered to guests only once.', 'Squirrels carry messages from this sill, or the children say they do.',
    ],
  },
  morrowind: {
    open: [
      'Travellers tell of a family that swept the ash from this step every morning through the worst of the red years.', 'They say a pilgrim stopped here for water and left a blessing that still holds.',
      'It is told that an old grudge was born at this door over the price of a guar.', 'A keeper of ancestors lived here and spoke with them at supper.',
      'Those who pass in an ashfall speak of one lamp that never gutters.',
    ],
    whisper: [
      'Behind a curtain there is a small shrine, kept dusted and never shown.', 'The saltrice jar is always full, and the woman of the house will not be asked how.',
      'A mask of bone watches the entry.', 'The family recites seven names before eating, and lately there is an eighth.', 'Cliff birds will not roost on this roof.',
    ],
  },
  telvanni: {
    open: [
      'Travellers tell of an apprentice who was sent here to fetch a jar and stayed forty years.', 'They say this dwelling was coaxed from a single spore by someone with a great deal of patience.',
      'It is told that a minor wizard conducted one experiment here, and only one.', 'A seller of bottled weather once kept rooms behind this door.',
      'Those who pass speak of lights that drift upward and do not come down.',
    ],
    whisper: [
      'The stairs have been known to add a step.', 'There is a door in the upper room that opens onto the same room, slightly earlier.',
      'The walls are warm to the touch and faintly breathing.', 'Whoever lives here does not receive visitors, and the knocker agrees.', 'A soul gem is used as a doorstop, which is either wealth or carelessness.',
    ],
  },
  redoran: {
    open: [
      'Travellers tell of a guard who came off the night watch to this door every dawn for thirty winters.', 'They say an oath was sworn on this threshold and kept past the death of the one who heard it.',
      'It is told that a widow here sheltered a deserter and then marched them back to their post herself.', 'A shell-carver raised this house and shaped the roof like a resting beast.',
      'Those who pass speak of armour being polished long after the lamps are out.',
    ],
    whisper: [
      'A dented helm hangs by the door and is greeted on the way out.', 'The household owes a favour to a great family, and waits to be asked.',
      'No one here sits with their back to the entrance.', 'A letter of commendation is kept in a chitin box and never mentioned.', 'The last portion at supper is left for whoever stands watch.',
    ],
  },
  hlaalu: {
    open: [
      'Travellers tell of a fortune made at this kitchen table from one very clever contract.', 'They say a money-lender lived here and was, against all custom, well liked.',
      'It is told that this house changed hands three times in a single evening of dice.', 'A dealer in pearls and doubtful pearls kept shop in the front room.',
      'Those who pass speak of the scratch of a quill and the clink of counted coin.',
    ],
    whisper: [
      'One floorboard is worth more than the rest of the house.', 'Every gift received here has been written down, with its value.',
      'The back door sees more callers than the front.', 'A ledger from the old days is said to name half the district.', 'The welcome is warm, and somewhere there is a fee.',
    ],
  },
  velothi: {
    open: [
      'Travellers tell of a mason who built this house in the manner of a chapel and was never scolded for it.', 'They say a pilgrim fell ill here, was nursed for a season, and never resumed the road.',
      'It is told that a bell was heard from this house on a day when it owned no bell.', 'A keeper of candles lived here and supplied half the shrines in walking distance.',
      'Those who pass at evening speak of low chanting and the smell of resin.',
    ],
    whisper: [
      'Ash from a sacred fire is kept in a stone cup by the door.', 'The dead of the family are consulted on all purchases.',
      'A stair goes down farther than the house has any need for.', 'Voices drop of their own accord on the threshold.', 'One window faces the holy mountain and is never shuttered.',
    ],
  },
  summerset: {
    open: [
      'Travellers tell of a composer who spent sixty years here on a single song.', 'They say a glass-wright lived in these rooms and left every window slightly better than perfect.',
      'It is told that a disagreement about tea was conducted here with exquisite manners for a decade.', 'An astronomer of modest rank watched one particular star from this roof.',
      'Those who pass speak of chimes, and of a garden seen only through the gate.',
    ],
    whisper: [
      'The family tree is painted on a wall and continues into the next room.', 'A book here is overdue to the great library by some centuries.',
      'Guests are complimented on their punctuality, however late they are.', 'The dust has been asked not to settle.', 'There is a cousin nobody discusses, who by all accounts is very happy.',
    ],
  },
  shivering: {
    open: [
      'Travellers tell of a resident who is out, has been out, and left a note saying they are in.', 'They say this house was a different colour yesterday and intends to deny it.',
      'It is told that a collector of left boots found true contentment here.', 'A gardener behind this wall grows spoons, with mixed success.',
      'Those who pass speak of applause from an empty room.',
    ],
    whisper: [
      'The third chair is not to be sat in on days with a vowel.', 'Somebody here remembers you fondly. You have not met.',
      'The clock is right once a day, which it considers generous.', 'There is cheese. There is always cheese.', 'The front door has opinions about hats.',
    ],
  },
  cyrodiil: {
    open: [
      'Travellers tell of a retired legionary who grew beans here and would not speak of the war.', 'They say a minor clerk of the realm lived here and once lost an entire province in the paperwork.',
      'It is told that a courier stopped at this door with news, and stayed for supper, and married into the family.', 'A baker rose before the bells in this house for half a lifetime.',
      'Those who pass speak of a lamp in the upper window and somebody reading aloud.',
    ],
    whisper: [
      'A sealed commission lies in a drawer, never taken up.', 'The household keeps a coin from the reign of an emperor nobody liked.',
      'There is a dispute with the neighbour about a wall, now in its ninth year.', 'A grey hood was once seen drying on the line.', 'The fireplace has a second back to it.',
    ],
  },
  blackmarsh: {
    open: [
      'Travellers tell of an egg-tender who sang through the nights of one long wet season here.', 'They say a ferryman tied up at this step and simply never pushed off again.',
      'It is told that this house sank a hand and rose two in the same year.', 'A brewer of root-tonics kept jars along these sills, not all of them labelled.',
      'Those who pass in the mist speak of soft voices just under the floor.',
    ],
    whisper: [
      'A sliver of Hist bark is kept here and spoken to kindly.', 'Guests are offered something that wriggles, and it is polite to accept.',
      'The water under the house keeps what is dropped, and returns it when it is ready.', 'No door here is locked. Very few uninvited people leave.', 'Frogs fall silent when the owner is thinking.',
    ],
  },
  solstheim: {
    open: [
      'Travellers tell of a fisher who rebuilt this house twice, once after ash and once after ice.', 'They say a miner came home here with a pocket of black glass and a long silence.',
      'It is told that two peoples shared this roof through a hard winter and parted as kin.', 'A net-mender kept the fire here for every boat that was late.',
      'Those who pass speak of a lantern hung out toward the sea.',
    ],
    whisper: [
      'A carved stone by the door is turned to face the island’s heart.', 'There is a chest that was washed ashore and has never been forced.',
      'On some nights the sleepers here all dream of the same tall shape.', 'The woodpile is kept higher than any winter needs.', 'Somebody left a second pair of boots, and they are kept oiled.',
    ],
  },
  atmora: {
    open: [
      'Travellers tell of the last family to keep a fire on this spot when all the others had gone.', 'They say an elder here remembered songs older than the ice.',
      'It is told that a ship was broken up to make these walls.', 'A tracker slept here between journeys into the white.', 'Those who pass speak of smoke rising where the air is too still for it.',
    ],
    whisper: [
      'A horn hangs inside that no one has dared to sound.', 'The hearthstone is warm even when the fire is dead.',
      'Names are cut into the roof beam, and there is room for one more.', 'Nothing spoken here is forgotten by the cold.', 'A seed is kept in a clay pot against a spring that may yet come.',
    ],
  },
};

/** How the tale of a shop, a hall or an inn begins: it has a made-up name of its own, so it is named. */
export const TRADE_OPEN: string[] = [
  '{n} does a steady trade, and its keeper knows more gossip than any town crier.', 'Travellers speak of {n}, where the prices are fair on the second asking.',
  'Ask anyone nearby the way to {n} and they will tell you what they last bought there.', 'The door of {n} has been worn smooth by a great many hands in a great hurry.',
  'Some come to {n} for its wares, and some only for the talk by the counter.',
];
