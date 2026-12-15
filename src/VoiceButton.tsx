import { useEffect, useRef, useState } from 'react';
import { ROAD_VOICES, VOICE_COST_SEPTIMS, ownedVoices, rememberOwnedVoices, roadVoice, setRoadVoice, speak } from './lib/voice';
import { voiceBuy, voiceStatus } from './lib/voicePacks';

interface Props { on: boolean; onToggle: () => void; onNote: (t: string) => void; signedIn: boolean; septims: number; onNeedsAccount: () => void; onSpent: () => void }

/** The road's voice: tap to turn it on or off; hold to open the list of voices, slide to one and let go to choose it (or open it, then tap one). A voice not yet bought offers its pack. */
export default function VoiceButton({ on, onToggle, onNote, signedIn, septims, onNeedsAccount, onSpent }: Props) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState('');
  const [offer, setOffer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, bump] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const owned = ownedVoices();

  useEffect(() => { if (signedIn) void voiceStatus().then((o) => { if (o) bump((n) => n + 1); }); }, [signedIn]);

  const pick = (id: string) => {
    if (!ownedVoices().includes(id)) { setOffer(id); return; }
    setRoadVoice(id); setOffer(null); setOpen(false); bump((n) => n + 1);
    window.setTimeout(() => speak('Take to the road, traveller.'), 100);
  };
  const buy = async (id: string) => { // (one pack holds every voice: the one asked for is chosen once it is bought)
    if (!signedIn) { onNeedsAccount(); return; }
    setBusy(true);
    const r = await voiceBuy();
    setBusy(false);
    if (!r.ok) { onNote(r.reason === 'no_credits' ? `THE VOICE PACK COSTS ${VOICE_COST_SEPTIMS.toLocaleString('en-US')} SEPTIMS: YOU DO NOT HAVE ENOUGH` : 'THAT DID NOT GO THROUGH: NOTHING WAS TAKEN'); return; }
    rememberOwnedVoices(true);
    onSpent(); setRoadVoice(id); setOffer(null); setOpen(false); bump((n) => n + 1);
    window.setTimeout(() => speak('Take to the road, traveller.'), 100);
  };

  // the menu is open while the finger or mouse is still down: sliding over a voice marks it, letting go on it chooses it
  const voiceAt = (x: number, y: number): string => (document.elementFromPoint(x, y)?.closest('[data-voice]') as HTMLElement | null)?.dataset.voice ?? '';
  const down = () => {
    held.current = false;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      held.current = true; setOpen(true); setOffer(null);
      const move = (e: PointerEvent) => setHover(voiceAt(e.clientX, e.clientY));
      const up = (e: PointerEvent) => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        const v = voiceAt(e.clientX, e.clientY); setHover('');
        if (v) pick(v);
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }, 450);
  };
  const cancel = () => { window.clearTimeout(timer.current); };
  const offered = ROAD_VOICES.find((v) => v.id === offer);

  return (
    <span className="em-voice">
      <button type="button" className={'em-btn em-voice-btn' + (on ? ' on' : ' em-btn-ghost')} aria-pressed={on} aria-label="Road voice: tap to switch on or off, hold to choose a voice"
        onPointerDown={down} onPointerUp={cancel} onContextMenu={(e) => e.preventDefault()}
        onClick={() => { if (held.current) { held.current = false; return; } if (open) { setOpen(false); setOffer(null); return; } onToggle(); }}>
        <span aria-hidden="true">♪</span> <span className="em-voice-name" style={{ fontSize: `${Math.min(1, 6.6 / Math.max(1, roadVoice().name.length)).toFixed(2)}em` }}>{roadVoice().name}</span>
      </button>
      {open && (
        <div className="em-voice-menu" role="listbox" aria-label="Voices of the road">
          {offered ? (
            <div className="em-voice-offer">
              <b>THE VOICE PACK</b>
              <i>One pack gives every race's voice: Nord, Breton, Redguard, Dunmer, Altmer, Bosmer, Orsimer, Khajiit and Argonian. {offered.name}: {offered.blurb}.</i>
              <span>{VOICE_COST_SEPTIMS.toLocaleString('en-US')} SEPTIMS · you hold {septims.toLocaleString('en-US')}</span>
              <div><button type="button" disabled={busy} onClick={() => void buy(offered.id)}>{busy ? 'BUYING…' : 'BUY'}</button><button type="button" onClick={() => setOffer(null)}>BACK</button></div>
            </div>
          ) : ROAD_VOICES.map((v) => (
            <button key={v.id} type="button" role="option" data-voice={v.id} aria-selected={roadVoice().id === v.id} className={(roadVoice().id === v.id ? 'on' : '') + (hover === v.id ? ' hover' : '')} onClick={() => pick(v.id)}>
              {v.name}{owned.includes(v.id) ? '' : ' 🔒'}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
