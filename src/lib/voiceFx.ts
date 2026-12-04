// What is layered under the road's voice to give a race its own sound where the phone's speech cannot (a phone says one voice at a time, but the sound engine can play under it): a purr for the
// Khajiit, a growl for the Orsimer, a shimmer for the Altmer, and a hiss at the end of a line for the Argonian.

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
const audio = (): AudioContext | null => {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
};
const noise = (c: AudioContext): AudioBuffer => {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = noiseBuf.getChannelData(0); let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }   // (brown noise: a soft low rumble)
  return noiseBuf;
};
const white = (c: AudioContext): AudioBuffer => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };

/** A cat's purr: a soft rumble swelling and fading about twenty-six times a second. */
function purr(c: AudioContext, dur: number): void {
  const t = c.currentTime;
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 330; bp.Q.value = 0.7;
  const trem = c.createGain(); trem.gain.value = 0.5;
  const lfo = c.createOscillator(); lfo.frequency.value = 26; const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(trem.gain);
  const env = c.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1.0, t + 0.35); env.gain.setValueAtTime(1.0, t + Math.max(0.4, dur - 0.5)); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp); bp.connect(trem); trem.connect(env); env.connect(c.destination);
  src.start(t); lfo.start(t); src.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
}
/** The growl of an orc under the words: a rough low saw with a wobble, and a rasp of breath. */
function growl(c: AudioContext, dur: number): void {
  const t = c.currentTime;
  const env = c.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.32, t + 0.3); env.gain.setValueAtTime(0.32, t + Math.max(0.35, dur - 0.4)); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 3;
  for (const f of [112, 168]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.85, t + dur); const v = c.createOscillator(); v.frequency.value = 14; const vg = c.createGain(); vg.gain.value = f * 0.07; v.connect(vg); vg.connect(o.frequency); o.connect(lp); o.start(t); v.start(t); o.stop(t + dur + 0.05); v.stop(t + dur + 0.05); }
  const src = c.createBufferSource(); src.buffer = noise(c); src.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 300; nf.Q.value = 0.8; const ng = c.createGain(); ng.gain.value = 0.7; src.connect(nf); nf.connect(ng); ng.connect(lp);
  lp.connect(env); env.connect(c.destination); src.start(t); src.stop(t + dur + 0.05);
}
/** A shimmer for the golden voice: a few high soft tones in a slow tremble, like a chorus far off. */
function shimmer(c: AudioContext, dur: number): void {
  const t = c.currentTime;
  const env = c.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.014, t + 0.5); env.gain.setValueAtTime(0.014, t + Math.max(0.55, dur - 0.5)); env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
  [[523, 0], [784, 0.2], [1047, 0.5], [1319, 0.9]].forEach(([f, ph]) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const tr = c.createOscillator(); tr.frequency.value = 3.2 + ph; const tg = c.createGain(); tg.gain.value = 0.35; const og = c.createGain(); og.gain.value = 0.65; tr.connect(tg); tg.connect(og.gain); o.connect(og); og.connect(env); o.start(t); tr.start(t); o.stop(t + dur + 0.5); tr.stop(t + dur + 0.5); });
  env.connect(c.destination);
}
/** The hiss of a snake at the end of a line: a breath of high noise that thins away. */
export function hissEnd(): void {
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(); src.buffer = white(c); src.loop = true;
  const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.setValueAtTime(4600, t); hp.frequency.exponentialRampToValueAtTime(3000, t + 0.7); hp.Q.value = 1.4;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
  src.connect(hp); hp.connect(g); g.connect(c.destination); src.start(t); src.stop(t + 0.8);
}
/** Starts the layer for a race under a line about `dur` seconds long. */
export function voiceLayer(layer: 'purr' | 'growl' | 'shimmer' | undefined, dur: number, key: string): void {
  if (!layer) return;
  const c = audio(); if (!c) return;
  let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  // a purr now and then (not under every line), the others under each
  if (layer === 'purr') { if (h % 5 < 3) purr(c, Math.min(6, dur + 0.6)); return; }
  if (layer === 'growl') growl(c, Math.min(7, dur + 0.4));
  else shimmer(c, Math.min(7, dur));
}

// A phone keeps its sound engine silent until a touch has woken it: the first touch anywhere wakes it, so a purr or a hiss under a line is heard.
if (typeof document !== 'undefined') {
  const wake = (): void => { audio(); };
  document.addEventListener('pointerdown', wake, { passive: true });
  document.addEventListener('touchend', wake, { passive: true });
}
