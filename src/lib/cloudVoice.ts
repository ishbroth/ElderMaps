// The cloud voices of the road: the lines the guide says in the accent of the nord, the redguard, the altmer, the khajiit, the argonian and the orc. A line is asked for once (the server keeps it for
// everyone) and kept on this device, so a line heard before is said at once and is free; the lines a road will need are fetched a little ahead of the rider.

import { db } from './account';

/** The races whose voices come from the cloud (the others use the phone's own voices). */
export const CLOUD_RACES = ['nord', 'redguard', 'altmer', 'khajiit', 'argonian', 'orsimer'];
export const cloudRace = (race: string): boolean => CLOUD_RACES.includes(race);

const memory = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();
let coolUntil = 0;
const keyOf = (race: string, text: string) => `${race}|${text}`;

const open = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const r = indexedDB.open('road-voices', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('lines', { keyPath: 'id' }); };
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
async function read(id: string): Promise<Blob | null> {
  try {
    const d = await open();
    return await new Promise<Blob | null>((resolve) => { const q = d.transaction('lines').objectStore('lines').get(id); q.onsuccess = () => resolve((q.result as { blob: Blob } | undefined)?.blob ?? null); q.onerror = () => resolve(null); });
  } catch { return null; }
}
async function write(id: string, blob: Blob): Promise<void> {
  try {
    const d = await open();
    await new Promise<void>((resolve) => { const tx = d.transaction('lines', 'readwrite'); tx.objectStore('lines').put({ id, blob, at: Date.now() }); tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); });
  } catch { /* not kept: it will be asked for again */ }
}

/** The spoken line as a link that can be played: from memory, from this device, or asked of the server (and kept). Null when it cannot be had now. */
export function cloudLine(race: string, text: string): Promise<string | null> {
  const id = keyOf(race, text);
  const have = memory.get(id);
  if (have) return Promise.resolve(have);
  const wait = pending.get(id);
  if (wait) return wait;
  const job = (async (): Promise<string | null> => {
    const kept = await read(id);
    if (kept) { const url = URL.createObjectURL(kept); memory.set(id, url); return url; }
    if (Date.now() < coolUntil) return null;
    try {
      const { data, error } = await db().functions.invoke('voice-say', { body: { race, text } });
      const link = (data as { url?: string } | null)?.url;
      if (error || !link) { coolUntil = Date.now() + 60_000; return null; }
      const res = await fetch(link);
      if (!res.ok) return null;
      const blob = await res.blob();
      await write(id, blob);
      const url = URL.createObjectURL(blob); memory.set(id, url); return url;
    } catch { coolUntil = Date.now() + 30_000; return null; }
  })().finally(() => pending.delete(id));
  pending.set(id, job);
  return job;
}

/** Fetches lines a little ahead (two at a time), so they are ready when the road needs them. */
let queue: [string, string][] = [];
let running = 0;
export function prefetchLines(race: string, texts: string[]): void {
  for (const t of texts) if (t && !memory.has(keyOf(race, t)) && !pending.has(keyOf(race, t)) && !queue.some(([r, x]) => r === race && x === t)) queue.push([race, t]);
  const pump = () => {
    while (running < 2 && queue.length) {
      const [r, t] = queue.shift() as [string, string];
      running += 1;
      void cloudLine(r, t).finally(() => { running -= 1; pump(); });
    }
  };
  pump();
}
/** Forgets the lines still waiting to be fetched (the road they were for is over). */
export const dropPrefetch = (): void => { queue = []; };
