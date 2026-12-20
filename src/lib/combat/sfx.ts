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
const buses = new WeakMap<AudioContext, AudioNode>();
/** The one place every sound goes: a compressor (so loud sounds do not drown the rest) and a lift in volume. */
function out(c: AudioContext): AudioNode {
  let b = buses.get(c);
  if (!b) {
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    const gain = c.createGain(); gain.gain.value = 1.9;
    comp.connect(gain); gain.connect(c.destination); b = comp; buses.set(c, b);
  }
  return b;
}
// the sound engine is woken by the first touch anywhere (a phone keeps it asleep until then), so the sounds of the fight that are not the answer to a tap are heard too
if (typeof window !== 'undefined') {
  const wake = () => { audio(); window.removeEventListener('pointerdown', wake, true); window.removeEventListener('touchend', wake, true); };
  window.addEventListener('pointerdown', wake, true); window.addEventListener('touchend', wake, true);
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
  src.connect(f); f.connect(g); g.connect(out(c)); src.start(c.currentTime + delay); src.stop(c.currentTime + delay + dur + 0.05);
}
/** A tone sweeping from f0 to f1. */
function tone(c: AudioContext, dur: number, f0: number, f1: number, vol: number, wave: OscillatorType = 'sine', delay = 0): void {
  const o = c.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f0, c.currentTime + delay); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), c.currentTime + delay + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime + delay); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + delay + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + dur);
  o.connect(g); g.connect(out(c)); o.start(c.currentTime + delay); o.stop(c.currentTime + delay + dur + 0.05);
}

/** A short click of noise (a crackle of flame or a spark): a burst of filtered noise a few thousandths of a second long. */
function click(c: AudioContext, at: number, dur: number, f: number, vol: number, type: BiquadFilterType = 'highpass'): void {
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true; src.playbackRate.value = 0.7 + Math.random() * 0.8;
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = 1.4;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, c.currentTime + at); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + at + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  src.connect(fl); fl.connect(g); g.connect(out(c)); src.start(c.currentTime + at); src.stop(c.currentTime + at + dur + 0.03);
}
/** Noise through a filter with a slow swell and a flutter of its volume (a roar, a wind): the sweep goes f0 -> f1 -> f2. */
function roar(c: AudioContext, dur: number, f: [number, number, number], q: number, vol: number, type: BiquadFilterType, flutter = 0, flutterHz = 9): void {
  const t = c.currentTime;
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true;
  const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f[0], t); fl.frequency.exponentialRampToValueAtTime(f[1], t + dur * 0.45); fl.frequency.exponentialRampToValueAtTime(f[2], t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (flutter > 0) { const lfo = c.createOscillator(); lfo.frequency.value = flutterHz; const lg = c.createGain(); lg.gain.value = vol * flutter; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(t + dur + 0.05); }
  src.connect(fl); fl.connect(g); g.connect(out(c)); src.start(t); src.stop(t + dur + 0.05);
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
  lp.connect(chop); chop.connect(g); g.connect(out(c));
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
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; master.connect(lp); lp.connect(out(c));
  roar(c, dur, [700, 520, 400], 3, vol * 0.12, 'bandpass', 0.3, 5);
}

/** A gruff shout from the chest, "arrgh": a falling pitch through the throat's resonances with a rasp of breath; one of four, picked at random. */
function cry(c: AudioContext, variant = Math.floor(Math.random() * 4)) {
  const t = c.currentTime;
  const V = [
    { f: 150, to: 88, dur: 0.55, fm: [650, 1050], vol: 0.34 }, { f: 128, to: 74, dur: 0.7, fm: [560, 880], vol: 0.36 },
    { f: 175, to: 105, dur: 0.45, fm: [720, 1200], vol: 0.32 }, { f: 112, to: 66, dur: 0.8, fm: [500, 780], vol: 0.38 },
  ][variant % 4];
  const master = c.createGain(); master.gain.setValueAtTime(0.0001, t); master.gain.exponentialRampToValueAtTime(V.vol, t + 0.05); master.gain.setValueAtTime(V.vol, t + V.dur * 0.35); master.gain.exponentialRampToValueAtTime(0.0001, t + V.dur);
  const bus = c.createGain();
  for (const fq of V.fm) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = 5; bus.connect(b); b.connect(master); }
  for (const mult of [1, 1.01, 0.5]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(V.f * mult, t); o.frequency.exponentialRampToValueAtTime(V.to * mult, t + V.dur);
    const vib = c.createOscillator(); vib.frequency.value = 22 + Math.random() * 8; const vg = c.createGain(); vg.gain.value = V.f * 0.04; vib.connect(vg); vg.connect(o.frequency);
    o.connect(bus); o.start(t); vib.start(t); o.stop(t + V.dur + 0.05); vib.stop(t + V.dur + 0.05);
  }
  master.connect(out(c));
  roar(c, V.dur, [900, 600, 400], 1.4, 0.16, 'bandpass', 0.5, 31);
}
/** A crunch of something breaking: a low thump, a burst of dull noise and a few bone-sharp clicks. */
function crunch(c: AudioContext, vol = 0.5) {
  tone(c, 0.22, 110, 38, vol, 'sine');
  roar(c, 0.3, [1500, 500, 220], 0.8, vol * 0.7, 'lowpass');
  for (let i = 0; i < 5; i++) click(c, 0.01 + Math.random() * 0.14, 0.01 + Math.random() * 0.02, 1400 + Math.random() * 2200, vol * (0.25 + Math.random() * 0.3));
}
/** A beast's or a dragon's growl: a low rough voice (a saw chopped by a fast tremble) with a throat's breath, rising and falling. */
function growl(c: AudioContext, dur: number, base: number, vol: number) {
  const t = c.currentTime;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1100, t + dur * 0.4); lp.frequency.linearRampToValueAtTime(380, t + dur);
  for (const mult of [1, 1.5, 0.5]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * mult, t); o.frequency.linearRampToValueAtTime(base * mult * 1.25, t + dur * 0.45); o.frequency.linearRampToValueAtTime(base * mult * 0.8, t + dur);
    const og = c.createGain(); og.gain.value = mult === 1 ? 0.6 : 0.28; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05);
  }
  const chop = c.createGain(); chop.gain.value = 0.55;
  const trem = c.createOscillator(); trem.type = 'square'; trem.frequency.value = 26; const tg = c.createGain(); tg.gain.value = 0.45; trem.connect(tg); tg.connect(chop.gain); trem.start(t); trem.stop(t + dur + 0.05);
  lp.connect(chop); chop.connect(g); g.connect(out(c));
  roar(c, dur, [500, 800, 350], 1.2, vol * 0.45, 'bandpass', 0.4, 13);
}
/** A voice placed at `at` seconds: a rough note from f0 to f1 through the throat's resonances `fm`, with a rasp of breath and a fast tremble. The mouths of beasts and dragons are made of these. */
function voice(c: AudioContext, at: number, dur: number, f0: number, f1: number, fm: number[], vol: number, rasp = 0.5, tremble = 28): void {
  const t = c.currentTime + at;
  const master = c.createGain(); master.gain.setValueAtTime(0.0001, t); master.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.08, dur * 0.2)); master.gain.setValueAtTime(vol, t + dur * 0.55); master.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const bus = c.createGain();
  for (const fq of fm) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = 4; bus.connect(b); b.connect(master); }
  for (const mult of [1, 1.012, 0.5]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * mult, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * mult), t + dur);
    const vib = c.createOscillator(); vib.frequency.value = tremble + Math.random() * 6; const vg = c.createGain(); vg.gain.value = f0 * 0.05; vib.connect(vg); vg.connect(o.frequency);
    o.connect(bus); o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  }
  master.connect(out(c));
  // the rasp: breath noise through the same throat
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true;
  const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = fm[0] * 1.4; nf.Q.value = 1.1;
  const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(vol * rasp, t + dur * 0.25); ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(nf); nf.connect(ng); ng.connect(out(c)); src.start(t); src.stop(t + dur + 0.05);
}
/** The dragon's scream when it breathes: several animals at once, blurred together (a hawk's screech, a lion's roar, a wolf's howl, a boar's squeal and a gull's cry, each a little out of time with the rest), shorter than the fire it comes with. */
function scream(c: AudioContext, vol: number): void {
  voice(c, 0.00, 1.0, 1750, 1050, [1200, 2600], vol * 0.55, 0.7, 40);   // hawk
  voice(c, 0.03, 1.05, 190, 95, [700, 1300], vol * 0.9, 0.6, 24);        // lion
  voice(c, 0.07, 0.95, 520, 760, [900, 1700], vol * 0.5, 0.4, 7);        // wolf (rising)
  voice(c, 0.02, 0.85, 1100, 1900, [1500, 2900], vol * 0.45, 0.5, 33);   // boar squeal
  voice(c, 0.10, 0.9, 2300, 1500, [1900, 3400], vol * 0.3, 0.6, 46);     // gull
  roar(c, 1.0, [1400, 2600, 900], 0.9, vol * 0.25, 'bandpass', 0.4, 37);
}
/** An electric zap: a bright falling tone chopped fast, the crack of the discharge and the spit of sparks ("bzzt"). */
function bzzt(c: AudioContext, vol: number): void {
  const t = c.currentTime;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.setValueAtTime(vol, t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1.2;
  const chop = c.createGain(); chop.gain.value = 0.5;
  const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 95; const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(chop.gain); lfo.start(t); lfo.stop(t + 0.4);
  for (const [fa, fb] of [[1900, 760], [2850, 1140]] as const) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fa, t); o.frequency.exponentialRampToValueAtTime(fb, t + 0.3); o.connect(bp); o.start(t); o.stop(t + 0.36); }
  bp.connect(chop); chop.connect(g); g.connect(out(c));
}
/** The wet gulp of a potion: three glugs and a breath out. */
function gulp(c: AudioContext) {
  [0, 0.17, 0.34].forEach((at, i) => { tone(c, 0.12, 260 - i * 20, 120, 0.2, 'sine', at); roar(c, 0.12, [700, 350, 200], 2, 0.07, 'bandpass'); });
  roar(c, 0.35, [2200, 1400, 900], 0.8, 0.07, 'bandpass');
}

export type Sfx = 'swing' | 'hit' | 'hurt' | 'arrow' | 'fire' | 'frost' | 'shock' | 'drain' | 'death' | 'dragon-death' | 'shout' | 'potion' | 'win' | 'lose' | 'tap' | 'cry' | 'dragon-bite' | 'dragon-tail' | 'dragon-bite-hit' | 'dragon-tail-hit' | 'breath-fire' | 'breath-ice' | 'breath-shock' | 'breathhit-fire' | 'breathhit-ice' | 'burn' | 'chill' | 'melee-beast' | 'melee-humanoid' | 'melee-undead' | 'melee-metal' | 'hit-fire' | 'hit-ice' | 'hit-dark' | 'hit-shock' | 'hit-spell' | 'hit-arrow' | 'strike-blade' | 'strike-blunt' | 'strike-arrow' | 'strike-magic';
export function sfx(kind: Sfx): void {
  const c = audio(); if (!c) return;
  switch (kind) {
    case 'swing': hiss(c, 0.22, 700, 2600, 0.22, 1.2); break;
    case 'hit': tone(c, 0.12, 120, 50, 0.3, 'sine'); roar(c, 0.12, [1800, 700, 300], 0.8, 0.14, 'lowpass'); break;
    case 'hurt': crunch(c, 0.4); break;
    case 'arrow': roar(c, 0.42, [1400, 3200, 1500], 1.4, 0.07, 'bandpass'); roar(c, 0.3, [3000, 5200, 2600], 0.9, 0.025, 'highpass'); break; // (a whisper of wind, no twang)
    case 'fire': {
      // a great ball of fire: the low whump of it catching, a deep roar that swells slowly and gutters, a body of mid roar so a phone's speaker has something to play, and the crackle and pop of burning
      tone(c, 0.5, 78, 32, 0.6, 'sine');
      roar(c, 1.5, [260, 520, 180], 0.6, 0.62, 'lowpass', 0.35, 9);
      roar(c, 1.4, [380, 700, 300], 0.7, 0.3, 'bandpass', 0.3, 11);
      for (let i = 0; i < 18; i++) click(c, 0.05 + Math.random() * 1.2, 0.012 + Math.random() * 0.03, 1500 + Math.random() * 3400, 0.08 + Math.random() * 0.22);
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
      bzzt(c, 0.34);
      buzz(c, 0.6, 105, 0.24);
      for (let i = 0; i < 14; i++) click(c, 0.03 + Math.random() * 0.5, 0.004 + Math.random() * 0.012, 3000 + Math.random() * 4500, 0.1 + Math.random() * 0.3);
      break;
    }
    case 'drain': chant(c, 1.1, 82 + Math.random() * 8, 0.3); break;
    case 'dragon-death': {
      // the dragon dies: a great thump that is felt, the flames taking it, and a Nordic choir of low voices chanting a long HUA over it as the skin falls to ash
      tone(c, 0.9, 64, 26, 0.8, 'sine'); tone(c, 0.35, 150, 50, 0.4, 'sine'); crunch(c, 0.3);
      roar(c, 2.2, [700, 1500, 300], 0.8, 0.22, 'lowpass', 0.3, 6);
      chant(c, 2.8, 82, 0.46); chant(c, 2.8, 123, 0.32); chant(c, 2.8, 164, 0.24);
      break;
    }
    case 'death': tone(c, 0.4, 260, 60, 0.28, 'sawtooth'); hiss(c, 0.35, 1200, 150, 0.15); break;
    case 'shout': {
      // the Thu'um: a deep sub swell, a great voice sweeping from "oh" to "ah", a rush of wind and a slow, sinking wobble as time stretches
      tone(c, 1.5, 48, 40, 0.42, 'sine'); tone(c, 1.5, 96, 62, 0.22, 'sawtooth');
      chant(c, 1.4, 70, 0.34);
      roar(c, 1.5, [300, 1400, 200], 0.7, 0.3, 'lowpass', 0.25, 3);
      break;
    }
    case 'cry': cry(c); break;
    case 'dragon-bite': voice(c, 0, 0.55, 105, 70, [420, 780], 0.55, 0.7, 20); voice(c, 0.55, 0.5, 190, 90, [650, 1150], 0.62, 0.6, 26); break;   // (a grr, then an arrgh; the snap comes with the bite itself)
    case 'dragon-tail': roar(c, 0.55, [700, 2600, 500], 1.1, 0.34, 'bandpass'); roar(c, 0.5, [300, 900, 250], 0.7, 0.2, 'lowpass'); break;
    case 'dragon-bite-hit': click(c, 0, 0.03, 1800, 0.7, 'bandpass'); click(c, 0.02, 0.03, 900, 0.6, 'bandpass'); crunch(c, 0.7); voice(c, 0.04, 0.35, 140, 70, [600, 1000], 0.4, 0.8, 22); break;   // (the jaws snapping shut)
    case 'dragon-tail-hit': crunch(c, 0.7); tone(c, 0.4, 70, 28, 0.5, 'sine'); break;
    case 'breath-fire': scream(c, 0.7); tone(c, 0.5, 70, 30, 0.45, 'sine'); roar(c, 1.7, [300, 640, 180], 0.6, 0.6, 'lowpass', 0.4, 9); roar(c, 1.6, [380, 700, 300], 0.7, 0.28, 'bandpass', 0.3, 11); for (let i = 0; i < 22; i++) click(c, 0.05 + Math.random() * 1.4, 0.012 + Math.random() * 0.03, 1500 + Math.random() * 3500, 0.07 + Math.random() * 0.2); break;
    case 'breath-shock': {
      // the electric breath: a scream, a rising crackle of noise and the rough buzz of current, with sparks spitting all through it
      scream(c, 0.6); roar(c, 1.6, [900, 2800, 1300], 3, 0.35, 'bandpass', 0.2, 4); bzzt(c, 0.9); buzz(c, 1.5, 110, 0.22);
      for (let i = 0; i < 26; i++) click(c, 0.04 + Math.random() * 1.5, 0.004 + Math.random() * 0.012, 3000 + Math.random() * 4500, 0.1 + Math.random() * 0.3);
      break;
    }
    case 'breath-ice': scream(c, 0.6); roar(c, 1.6, [500, 1500, 800], 5, 0.4, 'bandpass', 0.2, 3.5); roar(c, 1.6, [2400, 4500, 2600], 0.8, 0.1, 'highpass'); for (let i = 0; i < 34; i++) click(c, Math.random() * 1.7, 0.006 + Math.random() * 0.018, 2200 + Math.random() * 4200, 0.05 + Math.random() * 0.1, 'bandpass'); break;   // (frost is a crackle of ice: no tones, no pings)
    case 'breathhit-fire': crunch(c, 0.3); roar(c, 0.5, [900, 350, 180], 0.7, 0.4, 'lowpass', 0.4, 12); for (let i = 0; i < 10; i++) click(c, Math.random() * 0.5, 0.012, 1600 + Math.random() * 3000, 0.2); break;
    case 'breathhit-ice': click(c, 0, 0.05, 2400, 0.5); for (let i = 0; i < 16; i++) click(c, 0.03 + Math.random() * 0.6, 0.006 + Math.random() * 0.016, 2000 + Math.random() * 4000, 0.05 + Math.random() * 0.12, 'bandpass'); roar(c, 0.5, [2800, 1600, 1000], 2, 0.12, 'bandpass'); break;
    case 'burn': for (let i = 0; i < 9; i++) click(c, Math.random() * 0.5, 0.01 + Math.random() * 0.025, 1400 + Math.random() * 3000, 0.06 + Math.random() * 0.14); roar(c, 0.6, [500, 300, 200], 0.8, 0.07, 'lowpass', 0.5, 11); break;
    case 'chill': click(c, 0, 0.04, 2800, 0.3); for (let i = 0; i < 6; i++) click(c, Math.random() * 0.3, 0.008, 2400 + Math.random() * 3000, 0.06, 'bandpass'); break;
    case 'melee-beast': growl(c, 0.45, 95, 0.32); crunch(c, 0.34); break;
    case 'melee-humanoid': tone(c, 0.18, 130, 55, 0.3, 'sine'); roar(c, 0.16, [1400, 600, 300], 0.8, 0.18, 'lowpass'); roar(c, 0.22, [900, 500, 400], 1, 0.08, 'bandpass'); break;
    case 'melee-undead': for (let i = 0; i < 6; i++) click(c, Math.random() * 0.18, 0.015, 1800 + Math.random() * 1600, 0.25); tone(c, 0.2, 100, 45, 0.28, 'sine'); break;
    case 'melee-metal': tone(c, 0.35, 880, 840, 0.1, 'triangle'); tone(c, 0.3, 1330, 1290, 0.07, 'triangle'); tone(c, 0.18, 110, 45, 0.3, 'sine'); click(c, 0, 0.03, 3500, 0.3); break;
    case 'hit-fire': roar(c, 0.5, [900, 300, 160], 0.7, 0.34, 'lowpass', 0.4, 12); crunch(c, 0.2); break;
    case 'hit-ice': click(c, 0, 0.05, 2600, 0.4); tone(c, 0.35, 2400, 1500, 0.07, 'sine'); crunch(c, 0.18); break;
    case 'hit-dark': tone(c, 0.4, 110, 40, 0.34, 'sine'); roar(c, 0.45, [500, 250, 150], 0.9, 0.22, 'lowpass'); break;
    case 'hit-shock': click(c, 0, 0.02, 3800, 0.4); click(c, 0.05, 0.02, 3000, 0.3); click(c, 0.11, 0.02, 4200, 0.3); tone(c, 0.3, 140, 50, 0.36, 'sawtooth'); roar(c, 0.35, [3000, 1200, 500], 1.2, 0.22, 'bandpass', 0.6, 30); break;
    case 'hit-spell': tone(c, 0.25, 160, 60, 0.3, 'sine'); roar(c, 0.25, [2200, 900, 400], 1.3, 0.16, 'bandpass'); break;
    case 'hit-arrow': tone(c, 0.14, 190, 80, 0.3, 'sine'); click(c, 0, 0.03, 900, 0.3, 'bandpass'); break;
    case 'strike-blade': roar(c, 0.1, [4500, 2500, 1200], 0.9, 0.2, 'highpass'); tone(c, 0.12, 140, 55, 0.22, 'sine'); break;
    case 'strike-blunt': tone(c, 0.2, 95, 38, 0.5, 'sine'); roar(c, 0.25, [1300, 500, 200], 0.8, 0.3, 'lowpass'); click(c, 0.01, 0.03, 1100, 0.2); break;
    case 'strike-arrow': tone(c, 0.12, 170, 70, 0.28, 'sine'); click(c, 0, 0.03, 800, 0.25, 'bandpass'); break;
    case 'strike-magic': tone(c, 0.2, 120, 55, 0.25, 'sine'); roar(c, 0.2, [1500, 600, 300], 0.9, 0.12, 'lowpass'); break;
    case 'potion': gulp(c); break;
    case 'win': [0, 0.14, 0.28].forEach((d, i) => tone(c, 0.35, [392, 494, 587][i], [392, 494, 587][i], 0.2, 'triangle', d)); break;
    case 'lose': tone(c, 0.6, 220, 110, 0.3, 'sawtooth'); tone(c, 0.6, 165, 82, 0.25, 'sawtooth', 0.2); break;
    case 'tap': tone(c, 0.05, 900, 700, 0.08, 'sine'); break;
  }
}
