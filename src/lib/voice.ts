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

/** The voices of the road: the Imperial guide comes free, the other races' voice packs are to be bought. (A browser has one deep English voice; the races differ in pitch and pace until real recordings arrive.) */
export interface RoadVoice { id: string; name: string; pitch: number; rate: number; free: boolean }
export const ROAD_VOICES: RoadVoice[] = [
  { id: 'imperial', name: 'IMPERIAL', pitch: 0.72, rate: 0.9, free: true },
  { id: 'nord', name: 'NORD', pitch: 0.55, rate: 0.85, free: false },
  { id: 'breton', name: 'BRETON', pitch: 0.9, rate: 0.95, free: false },
  { id: 'redguard', name: 'REDGUARD', pitch: 0.65, rate: 1.0, free: false },
  { id: 'dunmer', name: 'DUNMER', pitch: 0.8, rate: 0.8, free: false },
  { id: 'altmer', name: 'ALTMER', pitch: 1.1, rate: 0.92, free: false },
  { id: 'bosmer', name: 'BOSMER', pitch: 1.0, rate: 1.08, free: false },
  { id: 'orsimer', name: 'ORSIMER', pitch: 0.45, rate: 0.8, free: false },
  { id: 'khajiit', name: 'KHAJIIT', pitch: 1.0, rate: 0.85, free: false },
  { id: 'argonian', name: 'ARGONIAN', pitch: 0.6, rate: 0.75, free: false },
];
const VOICE_KEY = 'eldermaps:voice-id';
/** The voice packs this device owns (the free Imperial guide always). */
export const ownedVoices = (): string[] => {
  try { return ['imperial', ...JSON.parse(localStorage.getItem('eldermaps:voices-owned') ?? '[]')]; } catch { return ['imperial']; }
};
export function roadVoice(): RoadVoice {
  let id = 'imperial';
  try { id = localStorage.getItem(VOICE_KEY) ?? 'imperial'; } catch { /* fine */ }
  const v = ROAD_VOICES.find((x) => x.id === id);
  return v && ownedVoices().includes(v.id) ? v : ROAD_VOICES[0];
}
export function setRoadVoice(id: string): void { try { localStorage.setItem(VOICE_KEY, id); } catch { /* fine */ } }

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const deep = (v: SpeechSynthesisVoice) => /daniel|ryan|george|arthur|oliver|thomas|google uk english male|male/i.test(v.name);
  return voices.find((v) => /en-GB/i.test(v.lang) && deep(v)) ?? voices.find((v) => /en-(IE|GB)/i.test(v.lang)) ?? voices.find(deep) ?? voices[0];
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
  const voice = pickVoice();
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-GB';
  synth.speak(u);
}

/** The road's instruction, said the way a Nord guide would say it. */
export function nordify(text: string): string {
  return text
    .replace(/^Head out/i, 'Take to the road')
    .replace(/^Arrive at your destination/i, 'You have arrived. Your journey ends here, traveller')
    .replace(/\bTurn left\b/i, 'Turn left, wanderer')
    .replace(/\bTurn right\b/i, 'Turn right, traveller')
    .replace(/Make a U-turn/i, 'Turn about, you have lost the path')
    .replace(/\bMerge\b/i, 'Join the high road')
    .replace(/roundabout/i, 'great stone circle');
}

export function spokenDistance(meters: number): string {
  if (meters < 250) return `${Math.max(50, Math.round((meters * 3.281) / 50) * 50)} feet`;
  const mi = meters / 1609.34;
  if (mi < 0.2) return '1000 feet';
  const n = mi < 10 ? Math.round(mi * 10) / 10 : Math.round(mi);
  return `${n} ${n === 1 ? 'mile' : 'miles'}`;
}
