// The cities that welcome a new traveller: their glimpse is free and the first fight there is easy (the twin of the free permanent landmarks in WastelandMaps). They are also the places suggested under the search.
// (The same list is kept on the server, in supabase/functions/_shared/starter.ts.)

export const STARTER: { name: string; iso: string; lat: number; lng: number }[] = [
  { name: 'New York City', iso: 'US', lat: 40.7143, lng: -74.006 },
  { name: 'Los Angeles', iso: 'US', lat: 34.0522, lng: -118.2437 },
  { name: 'Seattle', iso: 'US', lat: 47.6062, lng: -122.3321 },
  { name: 'Minneapolis', iso: 'US', lat: 44.98, lng: -93.2638 },
  { name: 'Chicago', iso: 'US', lat: 41.85, lng: -87.65 },
  { name: 'Toronto', iso: 'CA', lat: 43.7064, lng: -79.3986 },
  { name: 'St. Louis', iso: 'US', lat: 38.6273, lng: -90.1979 },
  { name: 'Mexico City', iso: 'MX', lat: 19.4285, lng: -99.1277 },
  { name: 'Rio de Janeiro', iso: 'BR', lat: -22.9064, lng: -43.1822 },
  { name: 'Honolulu', iso: 'US', lat: 21.3069, lng: -157.8583 },
];
/** Is this place one of them (a city's id is c:<name>:<latitude>). */
export const isStarter = (placeId: string): boolean => STARTER.some((c) => placeId.startsWith(`c:${c.name}:`));
