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

/** A short click of noise (a crackle of flame or a spark): a burst of filtered noise a few thousandths of a second long. */
function click(c: AudioContext, at: number, dur: number, f: number, vol: number, type: BiquadFilterType = 'highpass'): void {
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true; src.playbackRate.value = 0.7 + Math.random() * 0.8;
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = 1.4;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime + at); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + at + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  src.connect(fl); fl.connect(g); g.connect(c.destination); src.start(c.currentTime + at); src.stop(c.currentTime + at + dur + 0.03);
}
/** Noise through a filter with a slow swell and a flutter of its volume (a roar, a wind): the sweep goes f0 -> f1 -> f2. */
function roar(c: AudioContext, dur: number, f: [number, number, number], q: number, vol: number, type: BiquadFilterType, flutter = 0, flutterHz = 9): void {
  const t = c.currentTime;
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true;
  const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f[0], t); fl.frequency.exponentialRampToValueAtTime(f[1], t + dur * 0.45); fl.frequency.exponentialRampToValueAtTime(f[2], t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (flutter > 0) { const lfo = c.createOscillator(); lfo.frequency.value = flutterHz; const lg = c.createGain(); lg.gain.value = vol * flutter; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(t + dur + 0.05); }
  src.connect(fl); fl.connect(g); g.connect(c.destination); src.start(t); src.stop(t + dur + 0.05);
}
/** The buzz of electricity: a rough hum (a square and a saw an octave up) chopped fast and unevenly. */
function buzz(c: AudioContext, dur: number, hz: number, vol: number): void {
  const t = c.currentTime;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const lp = c.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = hz * 5; lp.Q.value = 0.9;
  for (const [type, mult, v] of [['square', 1, 1], ['sawtooth', 2.01, 0.55]] as const) {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(hz * mult, t); o.frequency.linearRampToValueAtTime(hz * mult * 1.06, t + dur);
    const og = c.createGain(); og.gain.value = v; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05);
  }
  // the chop: a gate opening and shutting some fifty times a second, never quite evenly
  const chop = c.createGain(); chop.gain.value = 0.5;
  const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.setValueAtTime(48, t); lfo.frequency.linearRampToValueAtTime(63, t + dur);
  const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(chop.gain); lfo.start(t); lfo.stop(t + dur + 0.05);
  lp.connect(chop); chop.connect(g); g.connect(c.destination);
}
/** A low chant of ghouls: a few deep voices a little out of tune, wavering, shaped by the throat's own resonances (an "oh" and an "ah"), with breath. */
function chant(c: AudioContext, dur: number, base: number, vol: number): void {
  const t = c.currentTime;
  const master = c.createGain(); master.gain.setValueAtTime(0.0001, t); master.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35); master.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const formants: [number, number, number][] = [[430, 7, 1], [850, 9, 0.6], [2300, 10, 0.18]];
  const bus = c.createGain();
  for (const [fq, q, v] of formants) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = q; const bg = c.createGain(); bg.gain.value = v; bus.connect(b); b.connect(bg); bg.connect(master); }
  [[1, 0], [1.012, 0.8], [0.994, 1.7], [1.5, 0.4], [0.5, 1.1]].forEach(([mult, ph], i) => {
    const o = c.createOscillator(); o.type = 'sawtooth';
    const f0 = base * mult;
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (i % 2 ? 1.06 : 0.95), t + dur);
    const vib = c.createOscillator(); vib.frequency.value = 4.6 + i * 0.4; const vg = c.createGain(); vg.gain.value = f0 * 0.018; vib.connect(vg); vg.connect(o.frequency);
    const og = c.createGain(); og.gain.value = i === 3 ? 0.35 : i === 4 ? 0.6 : 0.5;
    o.connect(og); og.connect(bus); o.start(t + ph * 0.01); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  });
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; master.connect(lp); lp.connect(c.destination);
  roar(c, dur, [700, 520, 400], 3, vol * 0.12, 'bandpass', 0.3, 5);
}

export type Sfx = 'swing' | 'hit' | 'hurt' | 'arrow' | 'fire' | 'frost' | 'shock' | 'drain' | 'death' | 'shout' | 'potion' | 'win' | 'lose' | 'tap';
export function sfx(kind: Sfx): void {
  const c = audio(); if (!c) return;
  switch (kind) {
    case 'swing': hiss(c, 0.22, 700, 2600, 0.22, 1.2); break;
    case 'hit': tone(c, 0.16, 190, 55, 0.35, 'triangle'); hiss(c, 0.1, 1800, 400, 0.18, 0.8); break;
    case 'hurt': tone(c, 0.3, 140, 45, 0.4, 'sawtooth'); hiss(c, 0.18, 900, 200, 0.2); break;
    case 'arrow': tone(c, 0.12, 520, 180, 0.22, 'triangle'); hiss(c, 0.3, 2200, 5000, 0.12, 2); break;
    case 'fire': {
      // flames: a deep roar that swells and gutters, a rush of air at the start, and the crackle and pop of burning
      roar(c, 1.15, [900, 420, 260], 0.7, 0.42, 'lowpass', 0.4, 10);
      roar(c, 0.35, [500, 1800, 900], 1.2, 0.22, 'bandpass');
      for (let i = 0; i < 16; i++) click(c, 0.04 + Math.random() * 1.0, 0.012 + Math.random() * 0.03, 1600 + Math.random() * 3600, 0.08 + Math.random() * 0.22);
      break;
    }
    case 'frost': {
      // a cold wind: a howl rising and falling through the middle of the sound, a thin whistle over it and the hush of blown snow
      roar(c, 1.2, [420, 1150, 640], 5, 0.34, 'bandpass', 0.18, 3.2);
      roar(c, 1.2, [900, 1700, 1100], 9, 0.05, 'bandpass', 0.3, 2.1);
      roar(c, 1.0, [2600, 4200, 2200], 0.8, 0.07, 'highpass');
      break;
    }
    case 'shock': {
      // electricity: the sharp snap of the discharge, then a rough buzz and the spit of sparks
      click(c, 0, 0.05, 2500, 0.55);
      buzz(c, 0.55, 105, 0.22);
      for (let i = 0; i < 14; i++) click(c, 0.03 + Math.random() * 0.5, 0.004 + Math.random() * 0.012, 3000 + Math.random() * 4500, 0.1 + Math.random() * 0.3);
      break;
    }
    case 'drain': chant(c, 1.1, 82 + Math.random() * 8, 0.3); break;
    case 'death': tone(c, 0.4, 260, 60, 0.28, 'sawtooth'); hiss(c, 0.35, 1200, 150, 0.15); break;
    case 'shout': tone(c, 0.9, 90, 55, 0.5, 'sawtooth'); tone(c, 0.9, 135, 80, 0.25, 'square'); hiss(c, 0.8, 500, 120, 0.25, 0.5, 'lowpass'); break;
    case 'potion': tone(c, 0.1, 500, 700, 0.15, 'sine'); tone(c, 0.1, 600, 800, 0.15, 'sine', 0.12); tone(c, 0.12, 700, 900, 0.15, 'sine', 0.24); break;
    case 'win': [0, 0.14, 0.28].forEach((d, i) => tone(c, 0.35, [392, 494, 587][i], [392, 494, 587][i], 0.2, 'triangle', d)); break;
    case 'lose': tone(c, 0.6, 220, 110, 0.3, 'sawtooth'); tone(c, 0.6, 165, 82, 0.25, 'sawtooth', 0.2); break;
    case 'tap': tone(c, 0.05, 900, 700, 0.08, 'sine'); break;
  }
}
