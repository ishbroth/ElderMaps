// The places a person has actually travelled to (arrived at), newest first, kept on this device: offered under the search field after the hearthstile and the vacation hearths.
const KEY = (userId: string): string => `eldermaps:recent-trips:${userId}`;
const MAX = 5;

export function loadRecentTrips(userId: string): string[] {
  try { const list = JSON.parse(localStorage.getItem(KEY(userId)) ?? '[]') as unknown; return Array.isArray(list) ? list.filter((t): t is string => typeof t === 'string' && t.length > 0).slice(0, MAX) : []; } catch { return []; }
}

/** Puts a place at the front (once: arriving again moves it up), and returns the list. */
export function pushRecentTrip(userId: string, text: string): string[] {
  const list = [text, ...loadRecentTrips(userId).filter((t) => t !== text)].slice(0, MAX);
  try { localStorage.setItem(KEY(userId), JSON.stringify(list)); } catch { /* storage unavailable */ }
  return list;
}
