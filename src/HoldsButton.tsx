import { useRef, useState } from 'react';
import { STYLES, type StyleId } from './lib/styleRules';

export type Hold = 'all' | StyleId;

/** "Holds: All": the button that picks which realm's lands the map lights up. Hold it to open the list, slide to a realm and let go to choose it (or open it, then tap one); the realm's territories (and its districts in a city) show in their own colours and the rest of the map is toned down. */
export default function HoldsButton({ hold, onHold }: { hold: Hold; onHold: (h: Hold) => void }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const label = hold === 'all' ? 'All' : STYLES.find((s) => s.id === hold)?.name ?? 'All';
  const at = (x: number, y: number): string => (document.elementFromPoint(x, y)?.closest('[data-hold]') as HTMLElement | null)?.dataset.hold ?? '';
  const down = () => {
    held.current = false; window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      held.current = true; setOpen(true);
      const move = (e: PointerEvent) => setHover(at(e.clientX, e.clientY));
      const up = (e: PointerEvent) => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        const v = at(e.clientX, e.clientY); setHover('');
        if (v) { onHold(v as Hold); setOpen(false); }
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }, 450);
  };
  return (
    <div className="em-holds">
      <button type="button" className={'em-switch em-holds-btn' + (hold !== 'all' ? ' on' : '')} aria-haspopup="listbox" aria-expanded={open} aria-label={'Holds: ' + label + '. Hold to choose a realm to light up on the map.'}
        onPointerDown={down} onPointerUp={() => window.clearTimeout(timer.current)} onContextMenu={(e) => e.preventDefault()}
        onClick={() => { if (held.current) { held.current = false; return; } if (open) setOpen(false); }}>
        Holds: {label}
      </button>
      {open && (
        <div className="em-holds-menu" role="listbox" aria-label="Realms">
          {([['all', 'All'], ...STYLES.map((s) => [s.id, s.name] as [string, string])] as [string, string][]).map(([id, name]) => (
            <button key={id} type="button" role="option" data-hold={id} aria-selected={hold === id} className={(hold === id ? 'on' : '') + (hover === id ? ' hover' : '')} onClick={() => { onHold(id as Hold); setOpen(false); }}>{name}</button>
          ))}
        </div>
      )}
    </div>
  );
}
