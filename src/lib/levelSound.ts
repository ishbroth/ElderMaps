// The sound of a new level: a deep choir of men, a short "HUU" and then a long rising "RAH", each over a drum, in a great stone hall. Made here from oscillators (our
// own sound, not a recording of anyone's). It follows the same sound switch as the fights.
import { sfxOn } from './combat/sfx';

let ctx: AudioContext | null = null;
const audio = (): AudioContext | null => {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state !== 'running') void ctx.resume();
    return ctx;
  } catch { return null; }
};
// (a phone lets sound start only after a touch: wake it on the first one, so a level reached later is heard)
if (typeof window !== 'undefined') for (const ev of ['touchend', 'pointerup', 'keydown']) window.addEventListener(ev, () => void audio(), { once: true, capture: true });

/** The hall: two and a bit seconds of dying noise to convolve with. */
function hall(c: AudioContext): ConvolverNode {
  const n = Math.round(c.sampleRate * 2.2), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); }
  const v = c.createConvolver(); v.buffer = b; return v;
}

/** One sung syllable: several men a little out of tune with each other, shaped by the vowel's resonances. */
function sing(c: AudioContext, out: AudioNode, at: number, len: number, from: number, to: number, formants: [number, number][], level: number): void {
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, at); env.gain.exponentialRampToValueAtTime(level, at + 0.07);
  env.gain.setValueAtTime(level, at + len * 0.6); env.gain.exponentialRampToValueAtTime(0.0001, at + len);
  env.connect(out);
  const shape = formants.map(([f, amp]) => { const bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 7; g.gain.value = amp; bp.connect(g).connect(env); return bp; });
  for (const [mult, detune] of [[1, -14], [1, 3], [1, 16], [0.5, -5], [0.5, 9], [1.5, -8]]) {
    const o = c.createOscillator(), wobble = c.createOscillator(), depth = c.createGain();
    o.type = 'sawtooth'; o.detune.value = detune;
    o.frequency.setValueAtTime(from * mult, at); o.frequency.exponentialRampToValueAtTime(to * mult, at + Math.min(0.18, len));
    wobble.frequency.value = 4.6 + Math.random(); depth.gain.value = from * mult * 0.007;
    wobble.connect(depth).connect(o.frequency);
    for (const s of shape) o.connect(s);
    o.start(at); wobble.start(at); o.stop(at + len + 0.05); wobble.stop(at + len + 0.05);
  }
}

function drum(c: AudioContext, out: AudioNode, at: number, level: number): void {
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.35);
  g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
  o.connect(g).connect(out); o.start(at); o.stop(at + 0.75);
}

export function levelSound(): void {
  if (!sfxOn()) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.03, mix = c.createDynamicsCompressor(), room = hall(c), wet = c.createGain();
  mix.connect(c.destination); wet.gain.value = 0.55; room.connect(wet).connect(mix);
  const out = c.createGain(); out.connect(mix); out.connect(room);
  drum(c, out, t, 0.5);
  sing(c, out, t, 0.42, 98, 110, [[320, 1], [800, 0.5], [2400, 0.08]], 0.55);              // HUU
  drum(c, out, t + 0.45, 0.7);
  sing(c, out, t + 0.45, 1.45, 131, 147, [[700, 1], [1100, 0.75], [2500, 0.22]], 0.75);    // RAH
}
