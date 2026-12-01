// The sounds of the fighting game, made on the spot with the phone's own sound engine (nothing to download): a whoosh for a blade, a thud for a blow, a twang for the bow, the roar of fire, the
// chime of ice, the crack of lightning, the hum of the drain, the boom of a shout. One switch mutes them all (kept for next time).

const KEY = 'eldermaps:sfx';
let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;

export const sfxOn = (): boolean => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSfxOn = (on: boolean): void => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* fine */ } };

function audio(): AudioContext | null {
  if (!sfxOn()) return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}
function noise(c: AudioContext): AudioBuffer {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
/** A burst of filtered noise: frequency sweeping from f0 to f1 over `dur` seconds. */
function hiss(c: AudioContext, dur: number, f0: number, f1: number, vol: number, q = 1, type: BiquadFilterType = 'bandpass', delay = 0): void {
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true;
  const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, c.currentTime + delay); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), c.currentTime + delay + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime + delay); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + delay + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + dur);
  src.connect(f); f.connect(g); g.connect(c.destination); src.start(c.currentTime + delay); src.stop(c.currentTime + delay + dur + 0.05);
}
/** A tone sweeping from f0 to f1. */
function tone(c: AudioContext, dur: number, f0: number, f1: number, vol: number, wave: OscillatorType = 'sine', delay = 0): void {
  const o = c.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f0, c.currentTime + delay); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), c.currentTime + delay + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime + delay); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + delay + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + dur);
  o.connect(g); g.connect(c.destination); o.start(c.currentTime + delay); o.stop(c.currentTime + delay + dur + 0.05);
}

export type Sfx = 'swing' | 'hit' | 'hurt' | 'arrow' | 'fire' | 'frost' | 'shock' | 'drain' | 'death' | 'shout' | 'potion' | 'win' | 'lose' | 'tap';
export function sfx(kind: Sfx): void {
  const c = audio(); if (!c) return;
  switch (kind) {
    case 'swing': hiss(c, 0.22, 700, 2600, 0.22, 1.2); break;
    case 'hit': tone(c, 0.16, 190, 55, 0.35, 'triangle'); hiss(c, 0.1, 1800, 400, 0.18, 0.8); break;
    case 'hurt': tone(c, 0.3, 140, 45, 0.4, 'sawtooth'); hiss(c, 0.18, 900, 200, 0.2); break;
    case 'arrow': tone(c, 0.12, 520, 180, 0.22, 'triangle'); hiss(c, 0.3, 2200, 5000, 0.12, 2); break;
    case 'fire': hiss(c, 0.7, 600, 180, 0.3, 0.6, 'lowpass'); hiss(c, 0.5, 3000, 1200, 0.1, 3, 'bandpass', 0.05); break;
    case 'frost': tone(c, 0.5, 2400, 1500, 0.1, 'sine'); tone(c, 0.5, 3600, 2200, 0.07, 'sine', 0.04); hiss(c, 0.4, 6000, 3000, 0.08, 4); break;
    case 'shock': hiss(c, 0.28, 5000, 800, 0.35, 0.5, 'highpass'); tone(c, 0.2, 140, 60, 0.3, 'square'); break;
    case 'drain': tone(c, 0.6, 180, 260, 0.14, 'sawtooth'); tone(c, 0.6, 187, 270, 0.12, 'sawtooth'); break;
    case 'death': tone(c, 0.4, 260, 60, 0.28, 'sawtooth'); hiss(c, 0.35, 1200, 150, 0.15); break;
    case 'shout': tone(c, 0.9, 90, 55, 0.5, 'sawtooth'); tone(c, 0.9, 135, 80, 0.25, 'square'); hiss(c, 0.8, 500, 120, 0.25, 0.5, 'lowpass'); break;
    case 'potion': tone(c, 0.1, 500, 700, 0.15, 'sine'); tone(c, 0.1, 600, 800, 0.15, 'sine', 0.12); tone(c, 0.12, 700, 900, 0.15, 'sine', 0.24); break;
    case 'win': [0, 0.14, 0.28].forEach((d, i) => tone(c, 0.35, [392, 494, 587][i], [392, 494, 587][i], 0.2, 'triangle', d)); break;
    case 'lose': tone(c, 0.6, 220, 110, 0.3, 'sawtooth'); tone(c, 0.6, 165, 82, 0.25, 'sawtooth', 0.2); break;
    case 'tap': tone(c, 0.05, 900, 700, 0.08, 'sine'); break;
  }
}
