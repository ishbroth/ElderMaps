// The everyday lore for the buildings of a city that are not famous: a few lines for each kind, with the name of the place ({name}), its god ({deity}) and its city ({city}) put in. Written once, by hand, so
// the ordinary taverns, shops and halls cost nothing and are never made up by a machine. gen-cityquests.mjs picks one line by the place's name, so the same place always gets the same line.
export const GENERIC = {
  townhall: [
    'The clerks of {name} keep the {city} ledgers here, and swear no sum has ever been lost, only moved to where it was needed.',
    'Every grievance in {city} ends up on a desk in {name}, and most of them stay there until the petitioner dies of old age or is forgotten.',
    'The bell of {name} has rung the hours of {city} longer than anyone can say, and it is a bad sign when it rings at the wrong one.',
  ],
  courthouse: [
    'In {name} a man may be judged by three magistrates, and the one in the middle, they say, is only ever decorative.',
    'Cases are heard in {name} from dawn, and the old law holds that no verdict binds if the lamps have gone out before it is read.',
    'The stair of {name} is worn hollow by the feet of those who came in proud and went out quiet.',
  ],
  tavern: [
    '{name} keeps the strongest mead in {city} and the weakest excuses; both are served freely.',
    'Every table at {name} has a story carved into its edge, and the landlord will tell you which one is true for the price of a round.',
    'The fire in {name} has not gone out in living memory, and the regulars take it as a personal insult when someone suggests it should.',
    'A bard is said to have drunk {name} dry once, and the debt is still written on the wall above the hearth.',
  ],
  temple: [
    '{name} is a house of {deity}, and the faithful of {city} come to it for quiet, for blessing, and for the cool of the stones.',
    'The priests of {name} tend the flame of {deity} through every night, and say that no prayer is ever wholly unanswered, only slow.',
    'Pilgrims leave small offerings at {name} for {deity}; the sweeper takes the coins at dawn, and swears {deity} approves of the arrangement.',
  ],
  daedric: [
    'Few in {city} admit to knowing the way into {name}, and fewer to having left it unchanged: it is a shrine of {deity}.',
    'The door of {name} is never locked, for {deity} is said to prefer that visitors come freely, and to remember it.',
    'Whispers in {city} say {name} answers prayers to {deity}, though never in the form the asker expected.',
  ],
  cemetery: [
    'The dead of {city} lie in {name} under the watch of {deity}, and the gravediggers keep to the daylight and to themselves.',
    'No lamp is kept lit in {name} after dusk, for the old folk hold that the sleepers are shy of the light.',
    'The oldest barrow in {name} has no name on it at all, and the keepers say that was the wish of the one inside.',
  ],
  funeral: [
    '{name} prepares the dead of {city} for their last road, and its keepers speak softly and ask no questions.',
    'The keepers of {name} say that every body they tend leaves one small secret behind, and that they keep it.',
  ],
  bank: [
    '{name} holds the coin of half of {city}, and its vault doors are said to be older than the walls around them.',
    'The clerks of {name} count gold twice and trust nobody once; a loan from them is paid back, one way or another.',
    'Behind the counters of {name} is a door that no clerk has been seen to open, and a guard who has never been seen to sleep.',
  ],
  casino: [
    '{name} is where the coin of {city} goes to be lost cheerfully, and the dice are said to be honest, which is the cruellest thing about them.',
    'Every table in {name} is watched by someone who is not a player, and the Guild is said to like it that way.',
    'The wheel at {name} has stopped on the same number three nights running, and the house is still deciding whether to be pleased.',
  ],
  inn: [
    '{name} offers a bed, a bowl, and a lock for the door, and in {city} the lock is considered the dearest of the three.',
    'Travellers to {city} are told to ask for the corner room at {name}, though nobody will say why.',
    'The innkeeper of {name} remembers every guest and forgets every secret, which is why the rooms are always full.',
  ],
  mage: [
    '{name} sells charms, curios and bottled wonders, and the keeper warns that nothing in the shop can be returned once it has been opened.',
    'The shelves of {name} hum faintly after dark, and the keeper blames the draught.',
    'Scholars of {city} swear {name} holds one book that reads differently every time it is opened.',
  ],
  herbs: [
    '{name} stocks every root and leaf that {city} has a name for, and a few that it would rather not.',
    'The apothecary of {name} can cure a fever by morning, or so the sign says, and the sign has never been taken down.',
  ],
  weapons: [
    'The smith of {name} will sell you a blade, and tell you, free of charge, which of your habits it will not forgive.',
    'Racks of old steel line the walls of {name}, and the keeper says each one has already killed someone, and was kept for being honest about it.',
    '{name} trades in iron, leather and second-hand quarrels, and in {city} no one asks where the stock came from.',
  ],
  guild: [
    'The fighters of {city} train in {name} from dawn, and any stranger who can last a round on the floor is offered a drink and a bruise.',
    'Scars are the only credentials asked at {name}; the rest is settled in the ring.',
    'The masters of {name} say a fighter who has never lost has never learned anything, and keep a long list of pupils to prove it.',
  ],
};

// three more of each kind, mixed in with the first ones
const MORE = {
  townhall: [
    'It is said the first stone of {name} was laid by a mayor who promised {city} a hall that would outlast every quarrel, and so far it has outlasted most of the mayors.',
    'Petitioners queue at {name} from before sunrise, and the doorkeeper has a saying for every hour of the wait.',
    'The seal of {city} is kept in a locked box in {name}, and the box, they say, is guarded by something less polite than a clerk.',
  ],
  courthouse: [
    '{name} has never acquitted a man on a feast day, and the judges insist this is coincidence.',
    'The witness stand in {name} is said to creak whenever a lie is told, and a carpenter is kept on retainer for the repairs.',
    'Under the dome of {name} hangs the scale of {city}, and it is rumoured that one pan has always weighed a little heavier.',
  ],
  tavern: [
    'The cellar of {name} is said to run farther under {city} than any map shows, and the landlord keeps a rope tied to the bottom stair.',
    'Visitors to {name} are advised not to sit in the chair by the window, which belongs to someone who has not yet arrived.',
    'A fiddler plays at {name} every night, and a quiet bet in {city} says nobody has ever seen him come in.',
  ],
  temple: [
    'The bells of {name} are rung for {deity} at dawn, and the people of {city} set their working day by them rather than by the sun.',
    'Candles burn in {name} for the travellers of {city} who have not yet come home, and the keeper never lets one gutter out.',
    'A cracked flagstone before the altar of {name} is said to have been split by the first honest oath sworn to {deity}.',
  ],
  daedric: [
    'Offerings left at {name} are always gone by morning, and the people of {city} have stopped asking who takes them for {deity}.',
    'It is bad luck in {city} to say the name of {name} aloud after sunset, and worse luck to be heard saying it before.',
    'The walls of {name} are said to whisper to the unwary, and {deity} is reputed to be fond of listeners.',
  ],
  cemetery: [
    'The paths of {name} are laid out in the shape of a great eye, so the dead of {city} may watch the living and not be forgotten.',
    'Every first frost, a stranger leaves a single flower at the same grave in {name}, and the keepers have long since stopped following him.',
    'The gate of {name} locks itself at dusk, and {deity} is thanked for it, though no one remembers who first built the lock.',
  ],
  funeral: [
    'The keepers of {name} wash and dress the dead of {city} in silence, and say that the silence is part of the fee.',
    '{name} keeps a ledger of every farewell it has ever arranged, and no one has been allowed to read it, not even the heirs.',
  ],
  bank: [
    'The vault of {name} is said to hold more than gold, and the staff of {city} are very careful never to say what.',
    'Every coin that passes through {name} is bitten, weighed and blessed, in that order, and the order is never changed.',
    'The founder of {name} left a rule carved above the door: a debt is a promise made of iron, and iron does not forget.',
  ],
  casino: [
    'At {name} the lamps burn all night and the clocks have been taken down, so that no gambler of {city} need know what hour it is.',
    'A cheat caught at {name} is said to be given a choice: leave their winnings behind, or leave their hands.',
    'The croupiers of {name} wear gloves and smile at the same moment, and nobody in {city} has ever seen them blink.',
  ],
  inn: [
    'The sign over {name} has been repainted four times and still creaks the same way, and guests swear it only creaks for the ones who will stay too long.',
    'There is a room at {name} that is never let, and the maids of {city} sweep it every morning all the same.',
    'Caravans bound for {city} pay a night\'s fee at {name} for the luck of it, and have done for longer than the road has had a name.',
  ],
  mage: [
    'The window of {name} displays a different curio each morning, and the keeper claims not to know who changes it.',
    'A bell over the door of {name} rings when a customer enters, and again, softly, when one leaves who did not come in.',
    'Apprentices in {city} dare each other to buy something from {name}, and the shopkeeper keeps a drawer full of the returns.',
  ],
  herbs: [
    'Bundles of drying leaf hang from every beam of {name}, and the whole street of {city} smells of it from spring to the first snow.',
    'The apothecary of {name} writes each remedy in a book older than the shop, and will not sell a cure he cannot find in it.',
    'It is said in {city} that anything that ails you can be soothed at {name}, except a grudge, which costs extra.',
  ],
  weapons: [
    'Hung over the door of {name} is a single blade that is not for sale, and the keeper has refused offers from kings.',
    'The forge at the back of {name} glows through the night, and the people of {city} say it has never once been seen to cool.',
    'Customers of {name} are asked three questions before they are shown the good steel, and no one agrees on what the third one is.',
  ],
  guild: [
    'The sand of the ring at {name} is carted from the far coast, and the masters will tell you it is lucky to bleed on it.',
    'Veterans of {city} drink to the empty bench at {name} every season, kept for a pupil who has not yet returned.',
    'Every banner in {name} was won in a fight, and every empty hook on the wall, the masters say, was won by someone harder.',
  ],
};
for (const k of Object.keys(MORE)) GENERIC[k].push(...MORE[k]);

export const pickLine = (cat, key, vars) => {
  const list = GENERIC[cat] ?? GENERIC.tavern;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  return list[h % list.length].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
};
