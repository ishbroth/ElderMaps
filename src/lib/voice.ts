// The road's voice: low, slow and English, as close to a Nord as a browser's own speech gets. (No browser ships a Nordic voice; a British male voice, pitched
// down and slowed, is the nearest. A cloud voice can replace this one later without changing the callers.)

import { hissEnd, voiceLayer } from './voiceFx';
import { unitsNow } from './navigation';
import { registerPlugin } from '@capacitor/core';
import { platform } from './native';

/** How the iPhone makes a race's voice: which of its own voices to start from and how fast; how far the pitch drops (semitones); how rough the throat (growl, shaking growlHz times a second);
 * bass and echo (room); breath in the voice, a cat's purr, how much sharper the hissing sounds are (hiss, dB) and how much longer they are held (drawS). */
interface CharacterVoice { names: string; lang: string; rate: number; semitones: number; growl: number; bass: number; room: number; growlHz?: number; breath?: number; purr?: number; hiss?: number; drawS?: number; loud?: number; whisper?: number }
/** The phone's help for being heard: the music is turned down under a spoken direction and let back up after it (iPhone app only). */
const navAudio = platform() === 'ios' ? registerPlugin<{ duck(o: { on: boolean }): Promise<void>; say(o: CharacterVoice & { text: string }): Promise<void>; hush(): Promise<void> }>('NavAudio') : null;
/** The races whose voice the iPhone itself filters (ios NavAudio.say). */
/** Common words of the road spelt as a German voice will say them with a heavy accent (other words, street names among them, are left as they are). */
const ACCENT: Record<string, string> = { the: 'se', this: 'sis', that: 'sat', there: 'sehr', then: 'sen', turn: 'törn', left: 'läft', right: 'reit', onto: 'ontu', road: 'rohd', street: 'ßtriet', way: 'wäi', you: 'ju', your: 'jor', have: 'häff', has: 'häss', arrived: 'ärreift', arrive: 'ärreif', continue: 'konntinju', keep: 'kiep', straight: 'ßträit', on: 'on', take: 'täik', to: 'tu', of: 'off', and: 'änd', now: 'nau', feet: 'fiet', miles: 'meils', mile: 'meil', half: 'haaf', quarter: 'kworter', wrong: 'rong', finding: 'feinding', one: 'wan', again: 'ägän', traveller: 'träweller', journey: 'tschörni', quest: 'kwäst', abandoned: 'äbändond', great: 'gräit', stone: 'ßtohn', circle: 'ßörkel', high: 'hei', in: 'inn', at: 'ätt', highway: 'heiwäi', north: 'norss', south: 'sauss', east: 'iest', west: 'wäst' };
const germanAccent = (text: string): string => text.replace(/[A-Za-z]+/g, (w) => ACCENT[w.toLowerCase()] ?? w);
/** Common words of the road written in Arabic letters, so that an Arabic voice says them with its own accent (street names are left as they are). */
const ARABIC: Record<string, string> = { the: 'زا', this: 'زيس', one: 'وان', says: 'سيز', turn: 'تيرن', left: 'ليفت', right: 'رايت', onto: 'أونتو', on: 'أون', in: 'إن', to: 'تو', of: 'أوف', and: 'آند', you: 'يو', your: 'يور', have: 'هاف', arrived: 'أرايفد', arrive: 'أرايف', friend: 'ماي فريند', walk: 'ووك', along: 'ألونغ', stay: 'ستاي', keep: 'كيب', continue: 'كونتينيو', road: 'رود', street: 'ستريت', way: 'واي', may: 'ماي', lead: 'ليد', warm: 'وارم', sands: 'ساندز', shifts: 'شيفتس', finds: 'فايندز', another: 'أنازر', caravan: 'كارافان', moves: 'موفز', half: 'هاف', a: 'أ', mile: 'مايل', miles: 'مايلز', feet: 'فيت', then: 'زين', take: 'تيك', traveller: 'ترافيلر', quest: 'كويست', abandoned: 'أباندند', destination: 'ديستينيشن', at: 'أت', around: 'أراوند', when: 'وين', can: 'كان', toward: 'توورد', north: 'نورث', south: 'ساوث', east: 'إيست', west: 'ويست' };
const arabicAccent = (text: string): string => text.replace(/[A-Za-z]+/g, (w) => ARABIC[w.toLowerCase()] ?? w);
const CHARACTER: Record<string, CharacterVoice> = {
  // big, deep, full-chested, a little gravel, the air of a large hall
  // ON TRIAL: a big strongman warrior with a thick Germanic accent (an original voice, nobody's imitation): the phone's German man reads the English, respelt for him by germanAccent().
  // THE NORD VOICE BEFORE IT, kept to be put back:
  // nord: { names: 'arthur,daniel,oliver,gordon', lang: 'en-GB', rate: 0.92, semitones: -3, growl: 0.18, growlHz: 60, bass: 5, room: 16 },
  nord: { names: 'martin,markus,yannick,viktor,rocko,reed,eddy', lang: 'de-DE', rate: 0.92, semitones: -4, growl: 0.2, growlHz: 55, bass: 6, room: 10, loud: 7 },
  // smooth and close, a husk of breath, a purr that swells and fades
  // ON TRIAL: a sly thief with an Arabian accent: the phone's Arabic man, given the common words in his own letters by arabicAccent(); quiet and close, with a little purr.
  // THE KHAJIIT VOICE BEFORE IT: khajiit: { names: 'aaron,evan,nathan,tom,daniel', lang: 'en-US', rate: 0.88, semitones: -2, growl: 0.12, growlHz: 90, bass: 3, room: 4, breath: 0.25, purr: 0.42 },
  khajiit: { names: 'majed,maged,tarik', lang: 'ar-001', rate: 0.9, semitones: -1, growl: 0.08, growlHz: 80, bass: 3, room: 4, breath: 0.22, purr: 0.18, loud: 4 },
  // dry, hoarse and croaking, slow, every "s" sharp and held
  // ON TRIAL: a serpent: mostly whisper (the voice's pitch taken out of it), every "s" held long.
  // THE ARGONIAN VOICE BEFORE IT: argonian: { names: 'aaron,evan,nathan,tom,daniel', lang: 'en-US', rate: 0.82, semitones: -3, growl: 0.3, growlHz: 38, bass: 2, room: 6, breath: 0.45, hiss: 8, drawS: 1.4 },
  argonian: { names: 'daniel,arthur,aaron,evan,tom', lang: 'en-GB', rate: 0.78, semitones: -1, growl: 0.06, growlHz: 30, bass: 1, room: 10, breath: 0.3, hiss: 10, drawS: 2.4, whisper: 0.78, loud: 6 },
  orsimer: { names: 'aaron,evan,nathan,reed,tom,daniel', lang: 'en-US', rate: 1.05, semitones: -5, growl: 0.55, bass: 7, room: 8, loud: 9 },
};
let filtered = false;   // (a character voice is speaking)
let ducked = false;
const duck = (on: boolean): void => { if (!navAudio || ducked === on) return; ducked = on; void navAudio.duck({ on }).catch(() => undefined); };

const KEY = 'eldermaps:voice';

export const voiceAvailable = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function voiceEnabled(): boolean {
  if (!voiceAvailable()) return false;
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

export function setVoiceEnabled(on: boolean): void {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* fine */ }
  if (!on) stopSpeaking();
}

/** The voices of the road: the Imperial guide comes free; one voice pack (the price of a Town Atlas) gives all the other races. A browser has no Elder Scrolls voices, so each race is the
 * nearest the device offers: an accent (lang), a man's or a woman's voice, and its own pitch and pace. */
export interface RoadVoice {
  id: string; name: string; pitch: number; rate: number; free: boolean; lang: RegExp; gender: 'm' | 'f'; blurb: string;
  /** Languages of voices the phone may have that give the English its accent (tried first: a Swedish voice reading English has a Swedish accent). */
  accent?: RegExp;
  /** Names of voices on a phone that suit this race best (tried before anything else). */
  prefer?: RegExp;
  /** What is played under the voice. */
  layer?: 'purr' | 'growl' | 'shimmer' | 'hiss';
}
export const ROAD_VOICES: RoadVoice[] = [
  { id: 'imperial', name: 'IMPERIAL', pitch: 0.98, rate: 1.1, free: true, lang: /en-GB/i, gender: 'm', blurb: 'a brisk, cheerful Cyrodiilic guide' },
  { id: 'nord', name: 'NORD', pitch: 0.8, rate: 0.9, free: false, lang: /en-(GB|IE|AU)/i, gender: 'm', prefer: /\b(arthur|oliver|gordon|lee|daniel)\b/i, blurb: 'a big, gruff, unhurried northern voice, with a European sound' },
  { id: 'breton', name: 'BRETON', pitch: 1.0, rate: 0.95, free: false, lang: /en-(IE|GB)/i, gender: 'f', blurb: 'a lilting, courtly voice' },
  { id: 'redguard', name: 'REDGUARD', pitch: 0.7, rate: 1.0, free: false, lang: /en-US/i, gender: 'm', prefer: /\b(reed|eddy|aaron|evan|nathan)\b/i, blurb: 'a warm, swift, rhythmic voice' },
  { id: 'orsimer', name: 'ORSIMER', pitch: 0.58, rate: 0.95, free: false, lang: /en-US/i, gender: 'm', layer: 'growl', prefer: /\b(aaron|evan|nathan|reed|eddy|tom)\b/i, blurb: 'a deep, slow, growling voice' },
  { id: 'argonian', name: 'ARGONIAN', pitch: 0.28, rate: 0.7, free: false, lang: /en-US|en-ZA/i, gender: 'm', layer: 'hiss', blurb: 'a low, slow voice that hisses at the end of its words' },
  { id: 'khajiit', name: 'KHAJIIT', pitch: 0.55, rate: 0.84, free: false, lang: /en-US|en-ZA/i, gender: 'm', layer: 'purr', blurb: 'a smooth voice with a low purr now and then' },
  { id: 'bosmer', name: 'BOSMER', pitch: 1.1, rate: 1.1, free: false, lang: /en-(AU|NZ)/i, gender: 'f', blurb: 'a quick, playful forest voice' },
  { id: 'altmer', name: 'ALTMER', pitch: 1.4, rate: 0.76, free: false, lang: /en-GB/i, gender: 'f', layer: 'shimmer', blurb: 'a high, dreamy, angelic golden voice' },
  { id: 'dunmer', name: 'DUNMER', pitch: 0.62, rate: 0.8, free: false, lang: /en-(ZA|IE)/i, gender: 'm', blurb: 'a dry, grim ash-land rasp' },
];
/** The price of a voice pack, the same as a Town Atlas: 44 credits, 4,400 septims. */
export const VOICE_COST_SEPTIMS = 4400;
const VOICE_KEY = 'eldermaps:voice-id';
/** The voice packs this device owns (the free Imperial guide always). */
export const ownedVoices = (): string[] => {
  try { return localStorage.getItem('eldermaps:voices-owned') === '1' ? ROAD_VOICES.map((v) => v.id) : ['imperial']; } catch { return ['imperial']; }
};
/** Remembers which packs the server says this person owns. */
export const rememberOwnedVoices = (pack: boolean): void => { try { localStorage.setItem('eldermaps:voices-owned', pack ? '1' : '0'); } catch { /* fine */ } };
export function roadVoice(): RoadVoice {
  let id = 'imperial';
  try { id = localStorage.getItem(VOICE_KEY) ?? 'imperial'; } catch { /* fine */ }
  const v = ROAD_VOICES.find((x) => x.id === id);
  return v && ownedVoices().includes(v.id) ? v : ROAD_VOICES[0];
}
export function setRoadVoice(id: string): void { try { localStorage.setItem(VOICE_KEY, id); } catch { /* fine */ } }

const FEMALE = /female|zira|hazel|susan|samantha|karen|moira|tessa|fiona|catherine|linda|heera|libby|sonia|natasha|victoria|serena|kate|jenny|aria|clara|emma/i;
function pickVoice(rv: RoadVoice): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const isF = (v: SpeechSynthesisVoice) => FEMALE.test(v.name);
  const sex = (v: SpeechSynthesisVoice) => (rv.gender === 'f' ? isF(v) : !isF(v));
  const deep = (v: SpeechSynthesisVoice) => /daniel|ryan|george|arthur|oliver|thomas|google uk english male|male/i.test(v.name);
  // a voice the race is best known by, where the phone has it
  if (rv.prefer) { const named = window.speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang) && rv.prefer?.test(v.name)); if (named) return named; }
  // a voice of the accent's own language, if the phone has one (it reads the English with that accent)
  if (rv.accent) { const all = window.speechSynthesis.getVoices(); const acc = all.find((v) => rv.accent?.test(v.lang.replace('_', '-')) && !isF(v)) ?? all.find((v) => rv.accent?.test(v.lang.replace('_', '-'))); if (acc) return acc; }
  return voices.find((v) => rv.lang.test(v.lang.replace('_', '-')) && sex(v) && (rv.gender === 'f' || deep(v)))
    ?? voices.find((v) => rv.lang.test(v.lang.replace('_', '-')) && sex(v))
    ?? voices.find((v) => sex(v) && (rv.gender === 'f' || deep(v)))
    ?? voices.find(sex) ?? voices[0];
}

export function stopSpeaking(): void {
  speakGen++;
  duck(false);
  if (voiceAvailable()) window.speechSynthesis.cancel();
  if (filtered) { filtered = false; void navAudio?.hush().catch(() => undefined); }
}

/** The Argonian hisses on every "s" and the Khajiit purrs on every "r": the letters are drawn out in what is said (never on the screen), so "Turn left onto Main Street" is said "Turrrn..." by one and "Sssstreet" by the other. */
function drawnOut(text: string, id: string): string {
  if (id === 'argonian') return text.replace(/s/g, 'sss').replace(/S/g, 'Sss');
  if (id === 'khajiit') return text.replace(/r/g, 'rrr').replace(/R/g, 'Rrr');
  return text;
}

let lastSaid = { text: '', at: 0 };
/** Which line is the current one: a late fallback for an earlier line must not speak over (or after) a newer one. */
let speakGen = 0;
/** Says a line in the chosen land's voice; `onEnd` is called when it has been said (or could not be). */
export function speak(raw: string, onEnd?: () => void): void {
  const text = inRoadUnits(raw);
  if (!voiceEnabled() || !text) { onEnd?.(); return; }
  const synth = window.speechSynthesis;
  // the same words are not started over while they are being said (or just were): a line that is asked for again and again would otherwise be cut off at its first words each time
  const now = Date.now();
  if (text === lastSaid.text && (filtered || synth.speaking || synth.pending || now - lastSaid.at < 6000)) { onEnd?.(); return; }
  lastSaid = { text, at: now };
  const rv = roadVoice();
  const mine = ++speakGen;
  synth.cancel();
  // a race with a filtered voice is spoken by the phone itself; an app built before that, or a voice that gives no sound, speaks the old way instead
  const character = navAudio ? CHARACTER[rv.id] : undefined;
  if (filtered) { filtered = false; void navAudio?.hush().catch(() => undefined); }
  if (character && navAudio) {
    filtered = true; duck(true);
    navAudio.say({ text: rv.id === 'nord' ? germanAccent(text) : rv.id === 'khajiit' ? arabicAccent(text) : text, ...character }).then(
      () => { if (mine === speakGen) { filtered = false; duck(false); } onEnd?.(); },
      () => { if (mine !== speakGen) { onEnd?.(); return; } filtered = false; plainSpeak(); });
    return;
  }
  plainSpeak();
  function plainSpeak(): void {
  const u = new SpeechSynthesisUtterance(drawnOut(text, rv.id));
  u.pitch = rv.pitch; u.volume = 1;
  u.rate = rv.rate;
  const voice = pickVoice(rv);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-GB';
  // a voice the phone lists but has not downloaded says nothing: if it has not begun in a moment, the phone's own voice says it instead (with this race's pitch and pace)
  let started = false, ended = false;
  const done = () => { if (!ended) { ended = true; if (mine === speakGen) duck(false); if (rv.layer === 'hiss') hissEnd(); onEnd?.(); } };
  u.onstart = () => { started = true; if (rv.layer && rv.layer !== 'hiss') voiceLayer(rv.layer, (text.length * 0.075) / Math.max(0.4, rv.rate), text); };
  u.onend = done; u.onerror = done;
  duck(true);
  synth.speak(u);
  window.setTimeout(() => {
    if (mine !== speakGen || ended || started || synth.speaking || synth.pending) return;
    synth.cancel();
    const plain = new SpeechSynthesisUtterance(drawnOut(text, rv.id));
    plain.pitch = rv.pitch; plain.volume = 1; plain.rate = rv.rate; plain.lang = 'en-US';
    plain.onstart = () => { if (rv.layer && rv.layer !== 'hiss') voiceLayer(rv.layer, (text.length * 0.075) / Math.max(0.4, rv.rate), text); };
    plain.onend = done; plain.onerror = done;
    synth.speak(plain);
  }, 1400);
  }
}

const ONES = ['oh', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const pairSaid = (n: number, lead = false): string => (n < 20 ? (n < 10 && !lead ? 'oh ' + ONES[n] : ONES[n === 0 && lead ? 0 : n]) : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''));
/** A number the way a road is numbered aloud: in pairs, never as hundreds (125 is "one twenty five", 101 "one oh one", 66 "sixty six", 5 "five"). */
export function digitsSpoken(d: string): string {
  const n = Number(d);
  if (d.length === 1) return n === 0 ? 'zero' : ONES[n];
  if (d.length === 2) return d[0] === '0' ? 'oh ' + ONES[n] : pairSaid(n, true);
  if (d.length === 3) return (d[0] === '0' ? 'oh' : ONES[Number(d[0])]) + ' ' + (d.slice(1) === '00' ? 'hundred' : d[1] === '0' ? 'oh ' + ONES[Number(d[2])] : pairSaid(Number(d.slice(1)), true));
  if (d.length === 4) return pairSaid(Number(d.slice(0, 2)), true) + ' ' + (d.slice(2) === '00' ? 'hundred' : d[2] === '0' ? 'oh ' + ONES[Number(d[3])] : pairSaid(Number(d.slice(2)), true));
  return d.split('').map((c) => (c === '0' ? 'zero' : ONES[Number(c)])).join(' ');
}
const ROAD_WORDS: Record<string, string> = { Dr: 'Drive', St: 'Street', Rd: 'Road', Ln: 'Lane', Blvd: 'Boulevard', Ave: 'Avenue', Av: 'Avenue', Ct: 'Court', Pl: 'Place', Hwy: 'Highway', Pkwy: 'Parkway', Cir: 'Circle', Ter: 'Terrace', Fwy: 'Freeway', Trl: 'Trail', Sq: 'Square', Expy: 'Expressway', Aly: 'Alley' };
const COMPASS: Record<string, string> = { N: 'north', S: 'south', E: 'east', W: 'west', NE: 'northeast', NW: 'northwest', SE: 'southeast', SW: 'southwest' };
/** What a land calls its numbered highways. */
const HIGHWAY: Record<string, string> = { imperial: 'the Imperial Highway', nord: 'the High Road', breton: "the King's Road", redguard: "the Sultan's Way", dunmer: 'the Ash Road', altmer: 'the Golden Way', bosmer: 'the Green Road', orsimer: 'the War Road', khajiit: 'the Caravan Road', argonian: 'the Marsh Causeway' };

/** A road's name made ready to be said: abbreviations of road kinds spelt out (and others dropped, not spelt letter by letter), numbered routes as the land's highway, numbers in pairs. */
export function roadSpoken(name: string, race = roadVoice().id): string {
  let t = name.replace(/&amp;/g, 'and').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  // a name given two ways ("Pacific Coast Hwy/CA-1"): the first is enough, unless it is only a code
  const parts = t.split('/').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) t = parts.find((p) => !/^(?:[A-Z]{1,3}[ -]?\d+)/.test(p)) ?? parts[0];
  // numbered routes: I-5, US-101, CA-1, SR 99, State Route 9, Highway 125, Route 66
  t = t.replace(/\b(?:(?:I|US|SR|CA|NY|TX|FL|[A-Z]{2})[ -]|(?:State Route|State Highway|Highway|Hwy|Route|Rte|Interstate|County Road|CR)\.?\s?)(\d{1,4})([A-Z]?)\b(?:\s+([NSEW]{1,2})\b)?/g, (_m, d: string, _l: string, dir?: string) => (HIGHWAY[race] ?? HIGHWAY.imperial) + ' ' + digitsSpoken(d) + (dir && COMPASS[dir] ? ' ' + COMPASS[dir] : ''));
  t = t.replace(/\bft\.?(?=\s|$)/gi, 'feet').replace(/\bmi\.?(?=\s|$)/gi, 'miles');
  // St and Dr before a name are Saint and Doctor; after it they are the kind of road
  t = t.replace(/\b(St|Dr)\.?(?=\s+[A-Z][a-z])/g, (_m, w: string, off: number) => (off === 0 || /(?:onto|on|to|toward|towards|at)\s$/i.test(t.slice(Math.max(0, off - 8), off)) ? (w === 'St' ? 'Saint' : 'Doctor') : ROAD_WORDS[w]));
  t = t.replace(/\b(Dr|St|Rd|Ln|Blvd|Ave|Av|Ct|Pl|Hwy|Pkwy|Cir|Ter|Fwy|Trl|Sq|Expy|Aly)\.?(?=\s|$|,)/g, (_m, w: string) => ROAD_WORDS[w]);
  t = t.replace(/\b(NE|NW|SE|SW|N|S|E|W)\b\.?/g, (m, w: string) => COMPASS[w] ?? m);
  // any other run of capitals (a state code, MLK) is dropped rather than spelt out
  t = t.replace(/\b[A-Z]{2,4}\b/g, (m) => (/^(?:USA|NASA)$/.test(m) ? m : ''));
  const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
  t = t.replace(/\b(\d{1,4})(?:st|nd|rd|th)\b/gi, (_m, d: string) => (Number(d) >= 1 && Number(d) <= 12 ? ORD[Number(d)] : digitsSpoken(d)));
  t = t.replace(/\b\d{1,6}\b/g, (d) => digitsSpoken(d));
  return t.replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim();
}

/** Short lines each land's guide says on the road: {road} is the road's name. One is picked by the step, so it varies but stays the same for a step. */
const LINES: Record<string, { left: string[]; right: string[]; straight: string[]; arrive: string[]; recalc: string[]; start: string[] }> = {
  imperial: { left: ['Turn left onto {road}, if you please', 'Left onto {road}, and mind the traffic'], right: ['Turn right onto {road}, if you please', "Right onto {road}, that's a good traveler"], straight: ['Continue along {road}', 'Keep on {road}'], arrive: ['Splendid, you have arrived'], recalc: ['Recalculating the road'], start: ['Off we go'] },
  nord: { left: ['Turn left onto {road}, wanderer', 'Left, onto {road}, and keep your axe near'], right: ['Turn right onto {road}, traveller', 'Right, onto {road}, by Ysmir'], straight: ['Keep to {road}', 'Stay on {road}, the cold will pass'], arrive: ['You have arrived. Your journey ends here, traveller'], recalc: ['The road has changed. Finding another'], start: ['Take to the road'] },
  breton: { left: ['If it pleases you, left onto {road}', 'Bear left upon {road}'], right: ['If it pleases you, right onto {road}', 'Bear right upon {road}'], straight: ['Continue upon {road}', 'Hold to {road}'], arrive: ['You have arrived, with grace'], recalc: ['A new road is sought'], start: ['Set forth, then'] },
  redguard: { left: ['Left onto {road}, friend', 'Turn left onto {road}, swift and sure'], right: ['Right onto {road}, friend', 'Turn right onto {road}, swift and sure'], straight: ['Ride on along {road}', 'Straight on {road}'], arrive: ['You have arrived, friend. Well ridden'], recalc: ['A different road, then'], start: ['Ride out'] },
  dunmer: { left: ['Turn left onto {road}, if you must', 'Left, onto {road}. Mind the ash'], right: ['Turn right onto {road}, if you must', 'Right, onto {road}. Mind the ash'], straight: ['Go on along {road}', 'Still {road}. Do not wander'], arrive: ['You have arrived. Try not to stay long'], recalc: ['You have strayed. Finding the way again'], start: ['Out you go'] },
  altmer: { left: ['Turn left onto {road}, as is proper', 'Left onto {road}, gracefully now'], right: ['Turn right onto {road}, as is proper', 'Right onto {road}, gracefully now'], straight: ['Continue along {road}', 'Remain upon {road}'], arrive: ['You have arrived, and not a moment late'], recalc: ['Recalculating, though the first road was clearly better'], start: ['Begin, then'] },
  bosmer: { left: ['Left onto {road}, quick now', 'Turn left on {road}, follow the leaves'], right: ['Right onto {road}, quick now', 'Turn right on {road}, follow the leaves'], straight: ['Keep going on {road}', 'Straight along {road}'], arrive: ['You are here. Good hunting'], recalc: ['New path, new plan'], start: ['Into the green we go'] },
  orsimer: { left: ['Turn left onto {road}', 'Left. {road}. Go'], right: ['Turn right onto {road}', 'Right. {road}. Go'], straight: ['Keep on {road}', 'Straight. {road}'], arrive: ['You have arrived. Good'], recalc: ['Wrong road. Finding the right one'], start: ['March'] },
  khajiit: { left: ['This one says turn left onto {road}', 'Left onto {road}, friend'], right: ['This one says turn right onto {road}', 'Right onto {road}, friend'], straight: ['Walk on along {road}, friend', 'Stay on {road}'], arrive: ['You have arrived, friend. May your road lead you to warm sands'], recalc: ['The road shifts. This one finds another'], start: ['The caravan moves'] },
  argonian: { left: ['Turn left onto {road}', 'Left, onto {road}, quietly'], right: ['Turn right onto {road}', 'Right, onto {road}, quietly'], straight: ['Stay upon {road}', 'Follow {road}'], arrive: ['You have arrived. The hist is pleased'], recalc: ['The water has moved. Finding the way again'], start: ['Follow the road'] },
};
const pick = <T,>(list: T[], key: string): T => { let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; return list[h % list.length]; };

/** The road's instruction, said the way the chosen land's guide would say it: the road's name made sayable, a short line for the turn. */
export function nordify(text: string): string {
  const race = roadVoice().id;
  const L = LINES[race] ?? LINES.imperial;
  const t = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^arrive at your destination|destination will be|you have arrived|^arrive\b/i.test(t)) return pick(L.arrive, t);
  if (/^head\b/i.test(t)) {
    const toward = /\btoward\s+(.+)$/i.exec(t);
    return pick(L.start, t) + (toward ? ', toward ' + roadSpoken(toward[1], race) : '');
  }
  if (/u-turn/i.test(t)) return race === 'imperial' ? 'Do turn around, traveller' : race === 'nord' ? 'Turn about, you have lost the path' : 'Turn around when you can';
  const turn = /\bturn\s+(?:slight\s+|sharp\s+)?(left|right)(?:\s+(?:onto|on|toward)\s+(.+))?$/i.exec(t) ?? /\b(?:keep|bear|slight|sharp)\s+(left|right)(?:\s+(?:onto|on|toward)\s+(.+))?$/i.exec(t);
  if (turn) {
    const side = turn[1].toLowerCase() === 'left' ? L.left : L.right;
    const line = pick(side, t);
    return turn[2] ? line.split('{road}').join(roadSpoken(turn[2], race)) : line.split(' onto {road}').join('').split(' on {road}').join('').split(' upon {road}').join('').replace(/\s*,?\s*\{road\}\.?/g, '');
  }
  const cont = /\b(?:continue|stay|merge|take)\b.*?\b(?:onto|on)\s+(.+)$/i.exec(t);
  if (cont && !/exit/i.test(t)) return pick(L.straight, t).split('{road}').join(roadSpoken(cont[1], race));
  return roadSpoken(t.replace(/roundabout/i, race === 'nord' ? 'great stone circle' : 'roundabout'), race);
}
/** What is said when the road is found again after the rider left it. */
export const recalcLine = (): string => { const race = roadVoice().id; return (LINES[race] ?? LINES.imperial).recalc[0]; };


/** A distance as the voice says it. */
export const distanceSaid = (meters: number): string => spokenDistance(meters);

export function spokenDistance(meters: number): string {
  if (unitsNow() === 'metric') {
    if (meters < 950) return `${Math.max(50, Math.round(meters / 50) * 50)} meters`;
    const km = meters / 1000, n = km < 10 ? Math.round(km * 10) / 10 : Math.round(km);
    return `${n} ${n === 1 ? 'kilometer' : 'kilometers'}`;
  }
  if (meters < 250) return `${Math.max(50, Math.round((meters * 3.281) / 50) * 50)} feet`;
  const mi = meters / 1609.34;
  if (mi < 0.2) return '1000 feet';
  const n = mi < 10 ? Math.round(mi * 10) / 10 : Math.round(mi);
  return `${n} ${n === 1 ? 'mile' : 'miles'}`;
}

/** Anything the road's own words say in metres, said in the units of the road instead (and feet never become metres). */
export function inRoadUnits(text: string): string {
  if (unitsNow() === 'metric') return text;
  return text
    .replace(/(\d+(?:\.\d+)?)\s*(?:km|kilomet(?:er|re)s?)\b/gi, (_m, n: string) => spokenDistance(Number(n) * 1000))
    .replace(/(\d+(?:\.\d+)?)\s*(?:m|met(?:er|re)s?)\b(?![a-z])/gi, (_m, n: string) => spokenDistance(Number(n)));
}

/** The destination coming, said before it is reached (the arrival itself is said only when it is). */
export const aheadLine = (meters: number): string => `Your destination is ahead, in ${spokenDistance(meters)}`;
