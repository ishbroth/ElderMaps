import { STYLES, type StyleId } from './lib/styleRules';

export type Hold = 'all' | StyleId;

const ORDER: Hold[] = ['all', ...STYLES.map((s) => s.id)];

/** "Holds: All": a single-line selector, up and down through the realms one at a time (like the style picker of the building game). At "All" it is plain black; on any realm it is lit like a switched-on button, and that realm's lands show on the map in their own colours under a heavy shadow over the rest. */
export default function HoldsButton({ hold, onHold }: { hold: Hold; onHold: (h: Hold) => void }) {
  const at = Math.max(0, ORDER.indexOf(hold));
  const label = hold === 'all' ? 'All' : STYLES.find((s) => s.id === hold)?.name ?? 'All';
  const step = (d: number) => onHold(ORDER[(at + d + ORDER.length) % ORDER.length]);
  return (
    <div className={'em-holds' + (hold !== 'all' ? ' lit' : '')} role="group" aria-label="Holds: choose a realm to light up on the map">
      <div className="em-holds-label" aria-live="polite">Holds: {label}</div>
      <div className="em-holds-arrows">
        <button type="button" className="em-holds-step" aria-label="Previous realm" onClick={() => step(-1)}>▲</button>
        <button type="button" className="em-holds-step" aria-label="Next realm" onClick={() => step(1)}>▼</button>
      </div>
    </div>
  );
}
