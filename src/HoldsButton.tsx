import { useRef } from 'react';
import { STYLES, type StyleId } from './lib/styleRules';

/** ('dwarven' is a people of the city districts only: the large map has no land of theirs, so it is offered inside a city.) */
export type Hold = 'all' | StyleId | 'dwarven';

/** The realms in the order the selector steps through them. */
const ORDER: Hold[] = ['all', 'imperial', 'nordic', 'breton', 'redguard', 'orcish', 'argonian', 'khajiit', 'bosmer', 'altmer', 'telvanni', 'velothi', 'hlaalu', 'redoran', 'oblivion'];

/** "Holds: All": a single-line selector, up and down through the realms one at a time (like the style picker of the building game), by the two small arrows or by a thumb: slide a finger up or down on the words and it steps to the next realm, one step for each short slide, and it cycles round. At "All" it is plain black; on any realm it is lit like a switched-on button, and that realm's lands show on the map in their own colours under a heavy shadow over the rest. */
export default function HoldsButton({ hold, onHold, word = 'Holds', icons }: { hold: Hold; onHold: (h: Hold) => void; /** 'Holds' on the large map, 'Districts' inside a city. */ word?: string; /** Over a Viviograph of the traveller's own: the toggle that takes the icons off the picture. */ icons?: { off: boolean; onToggle: () => void } }) {
  const order: Hold[] = word === 'Districts' ? [...ORDER, 'dwarven'] : ORDER;
  const at = Math.max(0, order.indexOf(hold));
  const label = hold === 'all' ? 'All' : hold === 'dwarven' ? 'Dwarven' : STYLES.find((s) => s.id === hold)?.name ?? 'All';
  const step = (d: number) => onHold(order[(at + d + order.length) % order.length]);
  const drag = useRef<{ y: number; at: number } | null>(null);
  const STEP_PX = 16;   // (a short slide of the thumb: not a wheel to spin)
  const down = (e: React.PointerEvent) => { drag.current = { y: e.clientY, at }; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const n = Math.trunc((d.y - e.clientY) / STEP_PX);   // (up goes to the next, down to the one before)
    if (n !== 0) { onHold(order[((d.at + n) % order.length + order.length) % order.length]); }
  };
  const up = () => { drag.current = null; };
  return (
    <div className={'em-holds' + (hold !== 'all' ? ' lit' : '')} role="group" aria-label="Holds: choose a realm to light up on the map">
      <div className="em-holds-label" aria-live="polite" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: 'none' }}>{word}: {label}</div>
      <div className="em-holds-arrows">
        <button type="button" className="em-holds-step" aria-label="Previous realm" onClick={() => step(-1)}><svg viewBox="0 0 10 6" width="9" height="5.4" aria-hidden="true"><path d="M0 6 5 0 10 6Z" fill="currentColor" /></svg></button>
        <button type="button" className="em-holds-step" aria-label="Next realm" onClick={() => step(1)}><svg viewBox="0 0 10 6" width="9" height="5.4" aria-hidden="true"><path d="M0 0 5 6 10 0Z" fill="currentColor" /></svg></button>
      </div>
      {icons && <button type="button" className={'em-holds-icons' + (icons.off ? '' : ' on')} aria-pressed={!icons.off} onClick={icons.onToggle}>Icons</button>}
    </div>
  );
}
