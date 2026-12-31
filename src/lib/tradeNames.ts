// A business is never shown by its modern name or its street number: it gets a made-up name of the land it stands in (the same one every time, picked by a hash).
// What it sells decides the second half of the name, the land the first.

import { hash, type ProvinceId } from './lore';

const LAND: Record<ProvinceId, string[]> = {
  skyrim: ['Frosted', 'Grey Wolf', 'Snowbound', 'Iron Bear'], highrock: ['Silver Rose', 'Gilded Wren', 'Thornwood', 'Moonlit'], hammerfell: ['Copper Sun', 'Sandswept', 'Curved Blade', 'Oasis'],
  orsinium: ['Iron Tusk', 'Black Anvil', 'Broken Fang', 'Forgefire'], elsweyr: ['Two Moons', 'Sweet Sand', 'Purring', 'Amber Tail'], valenwood: ['Mossy', 'Green Bough', 'Leafshade', 'Laughing Stag'],
  morrowind: ['Ashen', 'Ember', 'Kindly Guar', 'Cinder'], telvanni: ['Spore-Lit', 'Crooked Cap', 'Wizard\'s', 'Glass Stalk'], redoran: ['Shell Guard', 'Steadfast', 'Dented Helm', 'Chitin'],
  hlaalu: ['Counted Coin', 'Silt Pearl', 'Fair Scales', 'Salt Reed'], velothi: ['Quiet Candle', 'Pilgrim\'s', 'Stone Bell', 'Incense'], summerset: ['Crystal', 'Golden Lantern', 'Gleaming', 'White Spire'],
  shivering: ['Sideways', 'Giggling', 'Upside-Down', 'Cheese-Moon'], cyrodiil: ['Laurel', 'Marble Eagle', 'Red Diamond', 'Crowned'], blackmarsh: ['Mudfoot', 'Sleepy Eel', 'Fen-Light', 'Reedwater'],
  solstheim: ['Ashfrost', 'Black Glass', 'Gull\'s', 'Driftwood'], atmora: ['Old Ice', 'Whale-Bone', 'White Horn', 'Last Fire'],
};

const TRADES: Array<[RegExp, string[]]> = [
  [/home depot|lowe'?s|hardware|lumber|ace\b|building supply|menards/i, ['Timber Yard', 'Nail and Beam', 'Carpenter\'s Store', 'Mason\'s Supply']],
  [/pharmacy|drug ?store|cvs|walgreens|rite aid|apothec/i, ['Apothecary', 'Remedy Shelf', 'Herbalist']],
  [/coffee|starbucks|dunkin|cafe|café|tea\b|boba/i, ['Kettle', 'Brewing Pot', 'Steeping House']],
  [/bar\b|pub\b|tavern|brewery|brewing|liquor|wine|saloon|lounge/i, ['Flagon', 'Tankard', 'Cellar', 'Mead Hall']],
  [/restaurant|grill|diner|pizza|burger|taco|taqueria|sushi|kitchen|bakery|bistro|deli|mcdonald|chipotle|wendy|kfc|subway|chicken|noodle|bbq/i, ['Cookpot', 'Trencher', 'Roasting Spit', 'Bread Oven']],
  [/grocery|market|foods|safeway|kroger|albertsons|vons|ralphs|trader joe|aldi|7-eleven|convenience|mart\b|store #/i, ['Larder', 'Provisioner', 'Market Stall', 'Pantry']],
  [/bank|credit union|atm|loan|financ|insurance/i, ['Counting House', 'Vault', 'Moneylender']],
  [/gas|fuel|chevron|shell|arco|exxon|mobil|76\b|auto|tire|tyre|motor|car wash|collision/i, ['Wheelwright', 'Stable Yard', 'Wainhouse']],
  [/hotel|motel|inn\b|suites|resort|lodg|hostel/i, ['Inn', 'Hostelry', 'Traveller\'s Rest']],
  [/gym|fitness|yoga|crossfit|boxing|martial/i, ['Training Yard', 'Sparring Hall']],
  [/salon|barber|spa\b|nail|beauty/i, ['Bathhouse', 'Shears', 'Looking-Glass']],
  [/clothing|apparel|fashion|shoe|boutique|ross\b|marshalls|tj ?maxx|nordstrom|macy/i, ['Clothier', 'Tailor\'s Rack', 'Cobbler']],
  [/clinic|medical|dental|dentist|hospital|urgent care|vet/i, ['Healer\'s House', 'House of Mending']],
  [/school|academy|college|library|university/i, ['Lore-Hall', 'Scriptorium']],
  [/church|temple|mosque|synagogue|chapel|ministr/i, ['Shrine', 'Sanctuary']],
  [/book/i, ['Bookbinder', 'Scroll Shelf']],
  [/electronic|best buy|apple|phone|wireless|computer/i, ['Curiosity Shop', 'Tinkerer\'s Bench']],
];
const ANY_TRADE = ['Trading Post', 'Emporium', 'Guildhouse', 'Merchant\'s Door', 'Exchange'];

const STREET = /\b(st|street|dr|drive|ave|avenue|rd|road|blvd|boulevard|way|lane|ln|ct|court|pl|place|cir|circle|hwy|highway|pkwy|parkway|terrace|trail)\.?$/i;

/** The business named in a looked-up place ("Home Depot, Broadway, Lemon Grove" -> "Home Depot"), or '' for a plain address or street. */
export function businessIn(real: string): string {
  const parts = real.split(',').map((p) => p.trim()), first = parts[0];
  if (!first || /^\d/.test(first) || STREET.test(first)) return '';
  // (a business is offered as "name, street, city, state, country"; a shorter name with no trade in it is a neighbourhood or a park, and keeps its own)
  return parts.length >= 5 || TRADES.some(([re]) => re.test(first)) ? first : '';
}

export function tradeName(business: string, province: ProvinceId): string {
  const h = hash(business.toLowerCase());
  const lands = LAND[province] ?? LAND.cyrodiil;
  const trades = TRADES.find(([re]) => re.test(business))?.[1] ?? ANY_TRADE;
  return `The ${lands[h % lands.length]} ${trades[(h >>> 7) % trades.length]}`;
}
