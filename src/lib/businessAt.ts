// Which business, if any, stands at a street address (Google's places near the spot, matched by the house number). Asked once per address and kept on the device.

const KEY = 'eldermaps:biz';
const HOMES = /^(apartment|condominium|housing)/;

const kept = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>; } catch { return {}; } };

export async function businessAt(address: string, lat: number, lng: number): Promise<string> {
  const number = /^\s*(\d+)/.exec(address)?.[1];
  if (!number) return '';
  const id = `${lat.toFixed(5)},${lng.toFixed(5)}`, had = kept()[id];
  if (had !== undefined) return had;
  try {
    const { Place, SearchNearbyRankPreference } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary;
    const { places } = await Place.searchNearby({ fields: ['displayName', 'types', 'formattedAddress'], locationRestriction: { center: { lat, lng }, radius: 40 }, maxResultCount: 10, rankPreference: SearchNearbyRankPreference.DISTANCE });
    const hit = places.find((p) => new RegExp(`^${number}\\b`).test(p.formattedAddress ?? '') && !(p.types ?? []).some((t) => HOMES.test(t)) && (p.types ?? []).some((t) => t === 'establishment' || t === 'point_of_interest'));
    const name = hit?.displayName ?? '';
    try { localStorage.setItem(KEY, JSON.stringify({ ...kept(), [id]: name })); } catch { /* storage unavailable */ }
    return name;
  } catch { return ''; }   // (not answered: the address stays an address, and is asked about again)
}
