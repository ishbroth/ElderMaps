// A real "Downtown" (or City Centre, Centro, Innenstadt ...) is not twisted like a place's own name (no "Downtownicus"): each people has its own name for the middle of a town.

export const TOWN_CENTRE: Record<string, string> = {
  skyrim: 'Hold Square', atmora: 'Moot Square', solstheim: 'Thirsk Square',
  highrock: 'Market Cross', cyrodiil: 'The Imperial Forum', blackmarsh: 'The Hist Heart',
  hammerfell: 'The Grand Souk', elsweyr: 'The Mane’s Plaza', valenwood: 'Great Tree Square', summerset: 'The Auri-El Circle',
  hlaalu: 'Hlaalu Plaza', telvanni: 'The Tel Heart', redoran: 'Council Square', velothi: 'Temple Court', morrowind: 'Temple Plaza',
  shivering: 'Madgod’s Square', orsinium: 'Stronghold Square', dwarven: 'The Brass Concourse',
};

const WHOLE = /^(downtown|centro|centre|city cent(re|er)|town cent(re|er)|center city|centre-ville|innenstadt|central business district|cbd|centro hist[oó]rico|colonia centro|centro urbano)$/i;
const OF = /^(?:(?:historic )?downtown|centro hist[oó]rico de|historic cent(?:re|er) of|centro de) (.+)$/i;
const AFTER = /^(.+?)(?: downtown| cbd|-cent(?:re|er))$/i;
const SIDE = /^(north|south|east|west)$/i;

export const isTownCentre = (real: string): boolean => WHOLE.test(real) || OF.test(real) || AFTER.test(real);

/** The name a people gives a real downtown, or null if the place is not one. `lore` names the town it belongs to, when the real name says which. */
export function townCentre(real: string, people: string, lore: (town: string) => string): string | null {
  if (!isTownCentre(real)) return null;
  const name = TOWN_CENTRE[people] ?? TOWN_CENTRE.cyrodiil;
  const town = WHOLE.test(real) ? '' : (OF.exec(real) ?? AFTER.exec(real))![1];
  if (!town) return name;
  // (South Downtown, Downtown East: the side stays with the centre's name)
  if (SIDE.test(town)) return `${town} ${name.replace(/^The /, '')}`;
  return `${name} of ${lore(town)}`;
}
