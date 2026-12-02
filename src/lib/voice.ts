// The road's voice: low, slow and English, as close to a Nord as a browser's own speech gets. (No browser ships a Nordic voice; a British male voice, pitched
// down and slowed, is the nearest. A cloud voice can replace this one later without changing the callers.)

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

/** The voices of the road: the Imperial guide comes free; one voice pack (the price of a Town Legend) gives all the other races. A browser has no Elder Scrolls voices, so each race is the
 * nearest the device offers: an accent (lang), a man's or a woman's voice, and its own pitch and pace. */
export interface RoadVoice { id: string; name: string; pitch: number; rate: number; free: boolean; lang: RegExp; gender: 'm' | 'f'; blurb: string }
export const ROAD_VOICES: RoadVoice[] = [
  { id: 'imperial', name: 'IMPERIAL', pitch: 0.98, rate: 1.1, free: true, lang: /en-GB/i, gender: 'm', blurb: 'a brisk, cheerful Cyrodiilic guide' },
  { id: 'nord', name: 'NORD', pitch: 0.5, rate: 0.85, free: false, lang: /en-US/i, gender: 'm', blurb: 'a booming northern voice' },
  { id: 'breton', name: 'BRETON', pitch: 1.0, rate: 0.95, free: false, lang: /en-(IE|GB)/i, gender: 'f', blurb: 'a lilting, courtly voice' },
  { id: 'redguard', name: 'REDGUARD', pitch: 0.75, rate: 1.0, free: false, lang: /en-(ZA|AU|IN)/i, gender: 'm', blurb: 'a warm, swift desert voice' },
  { id: 'dunmer', name: 'DUNMER', pitch: 0.62, rate: 0.8, free: false, lang: /en-(ZA|IE)/i, gender: 'm', blurb: 'a dry, grim ash-land rasp' },
  { id: 'altmer', name: 'ALTMER', pitch: 1.15, rate: 0.9, free: false, lang: /en-GB/i, gender: 'f', blurb: 'a high, haughty golden voice' },
  { id: 'bosmer', name: 'BOSMER', pitch: 1.1, rate: 1.1, free: false, lang: /en-(AU|NZ)/i, gender: 'f', blurb: 'a quick, playful forest voice' },
  { id: 'orsimer', name: 'ORSIMER', pitch: 0.45, rate: 0.42, free: false, lang: /en-US|en-ZA/i, gender: 'm', blurb: 'the marsh voice, drawn out low and slow' },
  { id: 'khajiit', name: 'KHAJIIT', pitch: 0.45, rate: 0.86, free: false, lang: /en-US|en-ZA/i, gender: 'm', blurb: 'the marsh voice, a little quicker' },
  { id: 'argonian', name: 'ARGONIAN', pitch: 0.45, rate: 0.7, free: false, lang: /en-US|en-ZA/i, gender: 'm', blurb: 'a slow, hissing marsh voice' },
];
/** The price of a voice pack, the same as a Town Legend: 44 credits, 4,400 septims. */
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
  return voices.find((v) => rv.lang.test(v.lang.replace('_', '-')) && sex(v) && (rv.gender === 'f' || deep(v)))
    ?? voices.find((v) => rv.lang.test(v.lang.replace('_', '-')) && sex(v))
    ?? voices.find((v) => sex(v) && (rv.gender === 'f' || deep(v)))
    ?? voices.find(sex) ?? voices[0];
}

export function stopSpeaking(): void {
  if (voiceAvailable()) window.speechSynthesis.cancel();
}

export function speak(text: string): void {
  if (!voiceEnabled() || !text) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const rv = roadVoice();
  u.pitch = rv.pitch;
  u.rate = rv.rate;
  const voice = pickVoice(rv);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-GB';
  // a voice the phone lists but has not downloaded says nothing: if it has not begun in a moment, the phone's own voice says it instead (with this race's pitch and pace)
  let started = false;
  u.onstart = () => { started = true; };
  synth.speak(u);
  window.setTimeout(() => {
    if (started || synth.speaking) return;
    synth.cancel();
    const plain = new SpeechSynthesisUtterance(text);
    plain.pitch = rv.pitch; plain.rate = rv.rate; plain.lang = 'en-US';
    synth.speak(plain);
  }, 1400);
}

/** The road's instruction, said the way a Nord guide would say it. */
export function nordify(text: string): string {
  if (roadVoice().id === 'imperial') return imperialise(text);
  return text
    .replace(/^Head out/i, 'Take to the road')
    .replace(/^Arrive at your destination/i, 'You have arrived. Your journey ends here, traveller')
    .replace(/\bTurn left\b/i, 'Turn left, wanderer')
    .replace(/\bTurn right\b/i, 'Turn right, traveller')
    .replace(/Make a U-turn/i, 'Turn about, you have lost the path')
    .replace(/\bMerge\b/i, 'Join the high road')
    .replace(/roundabout/i, 'great stone circle');
}

/** The same instruction as the Imperial guide says it: brisk, bright and very British. */
function imperialise(text: string): string {
  return text
    .replace(/^Head out/i, 'Off we go')
    .replace(/^Arrive at your destination/i, 'Splendid, you have arrived')
    .replace(/\bTurn left\b/i, 'Turn left, if you please')
    .replace(/\bTurn right\b/i, 'Turn right, if you please')
    .replace(/Make a U-turn/i, 'Do turn around, traveller')
    .replace(/\bMerge\b/i, 'Join the Imperial road')
    .replace(/roundabout/i, 'roundabout, mind the traffic');
}

export function spokenDistance(meters: number): string {
  if (meters < 250) return `${Math.max(50, Math.round((meters * 3.281) / 50) * 50)} feet`;
  const mi = meters / 1609.34;
  if (mi < 0.2) return '1000 feet';
  const n = mi < 10 ? Math.round(mi * 10) / 10 : Math.round(mi);
  return `${n} ${n === 1 ? 'mile' : 'miles'}`;
}
