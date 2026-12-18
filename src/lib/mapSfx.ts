// The map landing on a place: a dragon passing low, the beat of its wings (a rush of air that rises and falls and two soft low thumps) and a short buzz in the hand. It is heard when the map comes up and
// whenever a tap on an icon, a list or a search brings the view down onto somewhere. It follows the same sound switch as the fights.

import { buzz } from './haptics';
import { sfxOn } from './combat/sfx';

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let last = 0;
function audio(): AudioContext | null {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}
/** Phones keep the sound off until a touch has started it: the first touch or click wakes the audio (and plays one silent sample), so the first icon tapped is already heard. */
function unlockOnTouch(): void {
  const wake = (): void => {
    const c = audio(); if (!c) return;
    try { const b = c.createBuffer(1, 1, 22050), src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.start(0); } catch { /* none */ }
    for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) window.removeEventListener(ev, wake, true);
  };
  for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) window.addEventListener(ev, wake, true);
}
if (typeof window !== 'undefined') unlockOnTouch();
export function landWhoosh(): void {
  const now = performance.now();
  if (now - last < 600) return;
  last = now;
  buzz('tap');
  if (!sfxOn()) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  noiseBuf ??= (() => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  // the rush of air past a great wing: a band of noise that swells, sweeps up and falls away
  const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(1100, t + 0.3); bp.frequency.exponentialRampToValueAtTime(240, t + 0.8);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.26, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
  src.connect(bp); bp.connect(g); g.connect(c.destination); src.start(t); src.stop(t + 0.9);
  // two wingbeats, low and soft
  for (const at of [0.04, 0.4]) {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(95, t + at); o.frequency.exponentialRampToValueAtTime(48, t + at + 0.22);
    const og = c.createGain(); og.gain.setValueAtTime(0.0001, t + at); og.gain.exponentialRampToValueAtTime(0.3, t + at + 0.03); og.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.28);
    o.connect(og); og.connect(c.destination); o.start(t + at); o.stop(t + at + 0.3);
  }
}

/** The kind of sound a mark makes when it is tapped, by what it is (a file named for the group in public/sfx/place/, played if it is there). */
const GROUP: Record<string, string> = {
  crest: 'city', town: 'town', village: 'village', keep: 'fort', fort: 'fort', camp: 'camp', mill: 'mill', waterfall: 'waterfall', spring: 'water', cave: 'cave', ruin: 'ruin', stones: 'ruin', shrine: 'shrine',
  lighthouse: 'sea', grove: 'forest', peak: 'wind', volcano: 'fire', glacier: 'wind', pass: 'wind', tower: 'wind', house: 'hearth',
  // the finer marks (by their picture)
  tavern: 'tavern', inn: 'tavern', goods: 'shop', market: 'shop', casino: 'shop', bank: 'shop', guild: 'shop', weapons: 'shop', herbs: 'forest', pines: 'forest', townhall: 'town', courthouse: 'town', watermill: 'mill', windmill: 'wind', farm: 'village', barn: 'village', granary: 'village',
  cottage: 'hearth', manor: 'hearth', cemetery: 'ruin', chapel: 'shrine', chapelvillage: 'shrine', temple: 'shrine', ruinchapel: 'shrine', ruinarch: 'ruin', ruincastle: 'fort', ruincircle: 'ruin', ruincolumns: 'ruin', ruinhall: 'ruin', ruintower: 'ruin', ruinwall: 'ruin', ruinziggurat: 'ruin',
  landmark: 'town', fortgate: 'fort', fortkeep: 'fort', watchtower: 'wind', beacon: 'fire', cavemouth: 'cave', mine: 'cave', obelisk: 'ruin', statue: 'ruin', arena: 'arena', stadium: 'arena', daedric: 'ruin', mage: 'shrine',
};
const loaded = new Map<string, AudioBuffer | null>();
/** A tap on a mark of the map you are already on: no whoosh, only the little bump in the hand (the same one the rest of the map uses) and, if there is one, the sound of what the place is. */
/** What a place's NAME says it is, for the sound it makes: an airport is the beat of great wings, a bridge a horse trotting over it, and a museum, a school, a library or a college a "shhh" over a low din. */
const BY_NAME: [RegExp, string][] = [
  [/(airport|airfield|aeropuerto|a[ée]roport|flughafen|aerodrome)/i, 'airport'],
  [/(^|[^a-z])(bridge|pont|puente)([^a-z]|$)|br[üu]cke/i, 'village'],
  [/(museum|gallery|library|bibliothe|biblioteca|school|college|universit|academy|institute|observatory|archive)/i, 'museum'],
];
export function pinTap(kind: string, pic?: string, name?: string): void {
  buzz('tap');
  if (!sfxOn()) return;
  const named = name ? BY_NAME.find(([re]) => re.test(name))?.[1] : undefined;
  const group = named ?? ((pic && GROUP[pic]) || GROUP[kind]);
  if (!group) return;
  const c = audio(); if (!c) return;
  const play = (b: AudioBuffer): void => { const src = c.createBufferSource(); src.buffer = b; const g = c.createGain(); g.gain.value = 0.55; src.connect(g); g.connect(c.destination); src.start(); };
  const have = loaded.get(group);
  if (have) { play(have); return; }
  if (have === null) return;
  void fetch(`${import.meta.env.BASE_URL}sfx/place/${group}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('none')))).then((a) => c.decodeAudioData(a)).then((b) => { loaded.set(group, b); play(b); }).catch(() => { /* not remembered as missing: a failed read (a phone's networking, a dropped moment) is tried again the next tap */ });
}
