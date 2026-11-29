import { useRef, useState } from 'react';
import { ROAD_VOICES, ownedVoices, roadVoice, setRoadVoice } from './lib/voice';

/** The road's voice: tap to turn it on or off, hold to open the list of voices (release on one to choose it; voices not yet bought show a lock). */
export default function VoiceButton({ on, onToggle, onNote }: { on: boolean; onToggle: () => void; onNote: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [, bump] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const owned = ownedVoices();

  const pick = (id: string) => {
    if (!owned.includes(id)) { onNote('THIS VOICE PACK IS NOT YET YOURS. VOICE PACKS OF EVERY RACE ARE COMING TO THE SHOP.'); return; }
    setRoadVoice(id); bump((n) => n + 1); setOpen(false);
  };
  const down = () => { held.current = false; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { held.current = true; setOpen(true); }, 450); };
  const up = () => { window.clearTimeout(timer.current); };

  return (
    <span className="em-voice">
      <button type="button" className={'em-btn em-voice-btn' + (on ? ' on' : ' em-btn-ghost')} aria-pressed={on} aria-label="Road voice: tap to switch on or off, hold to choose a voice"
        onPointerDown={down} onPointerUp={up} onPointerLeave={up} onContextMenu={(e) => e.preventDefault()}
        onClick={() => { if (held.current) { held.current = false; return; } if (open) { setOpen(false); return; } onToggle(); }}>
        <span aria-hidden="true">♪</span> {roadVoice().name}
      </button>
      {open && (
        <ul className="em-voice-menu" role="listbox" aria-label="Voices of the road">
          {ROAD_VOICES.map((v) => (
            <li key={v.id}>
              <button type="button" role="option" aria-selected={roadVoice().id === v.id} className={roadVoice().id === v.id ? 'on' : ''} onClick={() => pick(v.id)} onPointerUp={(e) => { if (e.pointerType !== 'mouse') pick(v.id); }}>
                {v.name}{owned.includes(v.id) ? '' : ' 🔒'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
