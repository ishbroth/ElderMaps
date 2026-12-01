// A line of text that comes up as a decoder unscrambling the dragon tongue: every letter starts as a wedge-stroke dragon character and turns, one after another, into the real letter; when the words change
// (more places came into view, the map was zoomed) the whole line scrambles and decodes again. The characters are drawn here (angular strokes with wedge heads, in the manner of the dragon script), not a font.

import { useEffect, useRef, useState } from 'react';

const rnd = (n: number): number => { const x = Math.sin(n * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); };

/** One dragon character, from its number: three or four strokes (a stem, a bar, a hook, a wedge) on a small grid, each ending in a wedge, so every number gives its own shape. */
function glyphPath(n: number): string {
  const d: string[] = [];
  const count = 3 + (n % 2);
  for (let k = 0; k < count; k++) {
    const type = Math.floor(rnd(n * 7 + k * 3.1) * 4);
    const x = 2 + Math.floor(rnd(n * 5 + k * 1.7) * 3) * 4;
    const y = 2 + Math.floor(rnd(n * 3 + k * 2.3) * 3) * 4.5;
    const len = 5 + Math.floor(rnd(n * 11 + k) * 2) * 3;
    if (type === 0) d.push(`M${x} ${y}V${y + len}`, `M${x - 1.5} ${y}L${x + 1.5} ${y}L${x} ${y + 2.4}Z`);
    else if (type === 1) d.push(`M${x - 3} ${y}H${x + 3}`, `M${x + 3} ${y - 1.4}L${x + 3} ${y + 1.4}L${x + 5} ${y}Z`);
    else if (type === 2) d.push(`M${x - 2} ${y}L${x + 2} ${y + len * 0.7}`, `M${x + 2} ${y + len * 0.7 - 2.2}L${x + 3.4} ${y + len * 0.7 + 0.6}L${x + 0.4} ${y + len * 0.7 + 0.6}Z`);
    else d.push(`M${x - 2} ${y + 2}L${x + 2} ${y + 2}L${x} ${y - 1}Z`, `M${x} ${y + 2}V${y + len * 0.6}`);
  }
  return d.join('');
}

const PATHS = Array.from({ length: 40 }, (_, i) => glyphPath(i + 1));
const slotOf = (ch: string): number => (/[A-Z]/.test(ch) ? ch.charCodeAt(0) - 65 : /\d/.test(ch) ? 26 + Number(ch) : 36 + (ch.charCodeAt(0) % 4));

function Glyph({ n }: { n: number }) {
  return <svg viewBox="-2 -2 18 18" width="0.86em" height="0.96em" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true"><path d={PATHS[n % PATHS.length]} /></svg>;
}

export default function DragonCount({ text }: { text: string }) {
  const [done, setDone] = useState(0);      // how many letters are decoded
  const [tick, setTick] = useState(0);      // the scrambled ones change shape as this moves
  const last = useRef('');
  useEffect(() => {
    if (last.current === text) return;
    last.current = text;
    setDone(0);
    let n = 0;
    const timer = window.setInterval(() => {
      setTick((t) => t + 1);
      if (n % 2 === 1) setDone((d) => Math.min(text.length, d + 1));
      n++;
      if (n > text.length * 2 + 4) window.clearInterval(timer);
    }, 55);
    return () => window.clearInterval(timer);
  }, [text]);
  const chars = [...text.toUpperCase()];
  return (
    <span className="em-dragon" aria-label={text} role="text">
      {chars.map((ch, i) => (ch === ' ' || ch === '·' || i < done
        ? <span key={i} className="em-dragon-real">{ch === ' ' ? ' ' : ch}</span>
        : <span key={i} className="em-dragon-glyph"><Glyph n={(slotOf(ch) + Math.floor(rnd(tick * 13 + i * 7) * 37)) % 40} /></span>))}
    </span>
  );
}
