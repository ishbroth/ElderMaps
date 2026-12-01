// The cities with a free glimpse (see src/lib/starter.ts, which keeps the same list).
export const STARTER_NAMES = ['New York City', 'Los Angeles', 'Seattle', 'Minneapolis', 'Chicago', 'Toronto', 'St. Louis', 'Mexico City', 'Rio de Janeiro', 'Honolulu'];
export const isStarter = (placeId: string): boolean => STARTER_NAMES.some((n) => placeId.startsWith('c:' + n + ':'));
