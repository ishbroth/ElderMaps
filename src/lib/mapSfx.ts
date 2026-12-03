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
