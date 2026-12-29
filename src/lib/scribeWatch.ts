// Tells the person when a neighbourhood they bought has been scribed (its picture is in the bucket), wherever they are in the app: a toast and a buzz when the app
// is in front, the phone's own notification when it is not. The list is kept on the phone, so it is picked up again the next time the app is opened. In the
// background it is looked at on a timer and on each position the phone reports (with AUTO-DISCOVER on); an app the phone has put to sleep cannot look.
import { renderedDirs, type Hood } from './atlasTiles';
import { buzz } from './haptics';
import { enableNotifications, pushNotice } from './notify';

export const SCRIBED_EVENT = 'eldermaps:scribed';
const KEY = 'eldermaps:scribing';
interface Waiting { metro: string; hood: Hood; since: number }

const load = (): Waiting[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Waiting[]; } catch { return []; } };
const save = (list: Waiting[]): void => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* fine */ } };
const same = (a: Waiting, metro: string, id: string) => a.metro === metro && a.hood.id === id;

let timer = 0, last = 0, busy = false;

/** Looks at each neighbourhood being waited for (no more than once in twenty seconds). */
export async function checkScribing(): Promise<void> {
  if (busy || Date.now() - last < 20_000) return;
  busy = true; last = Date.now();
  try {
    for (const w of load()) {
      const done = (await renderedDirs(w.metro, [w.hood])).has(w.hood.id);
      if (!done && Date.now() - w.since < 3 * 3600_000) continue;   // (one that never comes was refunded or held: let it go)
      save(load().filter((x) => !same(x, w.metro, w.hood.id)));
      if (!done) continue;
      buzz('success');
      window.dispatchEvent(new CustomEvent(SCRIBED_EVENT, { detail: w.hood.name }));
      void pushNotice('Your Viviograph is scribed', `${w.hood.name} is ready to view.`);
    }
  } finally {
    busy = false;
    window.clearTimeout(timer);
    if (load().length) timer = window.setTimeout(() => void checkScribing(), 30_000);
  }
}

/** Stops waiting for one (it was refunded). */
export function unwatchScribing(metro: string, id: string): void {
  save(load().filter((x) => !same(x, metro, id)));
}

/** Waits for this neighbourhood's picture. */
export function watchScribing(metro: string, hood: Hood): void {
  if (hood.dir || load().some((w) => same(w, metro, hood.id))) return;
  save([...load(), { metro, hood, since: Date.now() }]);
  void enableNotifications();
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void checkScribing(), 30_000);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => void checkScribing());
  void checkScribing();
}
