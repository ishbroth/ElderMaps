import Coin from './Coin';
import { useEffect, useState } from 'react';
import { PROVINCES, type ProvinceId } from './lib/lore';
import { legendStatus, legendUnlock, type LegendStatus } from './lib/townLegend';
import type { Metro } from './lib/world';

interface Props {
  metro: Metro;
  province: ProvinceId;
  signedIn: boolean;
  /** Septims held. */
  septims: number;
  onNeedsAccount: () => void;
  onSpent: () => void;
  /** The legend is the traveller's (it was already, or has just been bought): the city's own map takes on its textures, in place. */
  onOwned: (metro: Metro) => void;
  onClose: () => void;
}

/** The Town Legend of a city: asking the server whether this person has bought it, and buying it. Once it is theirs the city's own map (where they stand) is dressed in it, in place: this is only the shop window. */
export default function TownLegend({ metro, province, signedIn, septims, onNeedsAccount, onSpent, onOwned, onClose }: Props) {
  const [status, setStatus] = useState<LegendStatus | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const cost = status?.cost ?? 44;

  useEffect(() => {
    // (while developing, ?legendtest opens the map without the server, to look at it)
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('legendtest')) { setStatus({ unlocked: true, count: 0, cost: 44 }); return; }
    if (!signedIn) return;
    let off = false;
    void legendStatus(metro.id).then((r) => { if (!off) { if (r.ok) setStatus(r.data); else setProblem('THE MAP COULD NOT BE READ RIGHT NOW. TRY AGAIN IN A MOMENT'); } });
    return () => { off = true; };
  }, [signedIn, metro.id]);

  // already theirs: straight into the city's own map
  useEffect(() => { if (status?.unlocked) onOwned(metro); }, [status?.unlocked]); // eslint-disable-line react-hooks/exhaustive-deps

  const buy = async () => {
    setBusy(true); setProblem('');
    const r = await legendUnlock(metro.id);
    setBusy(false);
    if (!r.ok) { setProblem(r.reason === 'no_credits' ? `YOU NEED ${(cost * 100).toLocaleString('en-US')} SEPTIMS (BUYING MORE OPENS SOON)` : 'THAT DID NOT GO THROUGH: NOTHING WAS TAKEN'); return; }
    if (r.data.charged) onSpent();
    setStatus((s) => (s ? { ...s, unlocked: true } : { unlocked: true, count: 0, cost }));
  };

  return (
    <div className="em-legend" role="dialog" aria-modal="true" aria-label={`The Town Legend of ${metro.name}`}>
      <header className="em-legend-head">
        <b>{metro.name.toUpperCase()}</b><small>{PROVINCES[province].name}</small>
        <button type="button" className="em-btn em-btn-ghost" onClick={onClose}>CLOSE</button>
      </header>
      {!signedIn && (
        <div className="em-legend-gate"><h2>THE TOWN LEGEND</h2><p>The whole city dressed in the buildings and roads of its land, every address travellers have rendered there, and the road itself drawn the same way. Sign in to see it.</p><button type="button" className="em-btn" onClick={onNeedsAccount}>ENTER THE REALM</button></div>
      )}
      {signedIn && !status && !problem && <div className="em-legend-gate"><p>READING THE LEGEND…</p></div>}
      {signedIn && status && !status.unlocked && (
        <div className="em-legend-gate">
          <h2>THE TOWN LEGEND OF {metro.name.toUpperCase()}</h2>
          <p>The city's own map, dressed in the roofs and walls of its districts, with every address travellers have rendered there{status.count > 0 ? ` (${status.count} so far)` : ''}, and the road drawn the same way on a journey through it.</p>
          <p><b>IT CLEARS THE FOG OF THE CITY:</b> the whole of {metro.name} is lit at once, with no gate to clear and no addresses to buy first.</p>
          <p className="em-septims"><Coin size={20} /> {(cost * 100).toLocaleString('en-US')}</p>
          <p className="em-fine">You hold {septims.toLocaleString('en-US')}.</p>
          <button type="button" className="em-btn" disabled={busy} onClick={() => void buy()}>{busy ? 'BUYING…' : 'BUY THE TOWN LEGEND'}</button>
        </div>
      )}
      {problem && <p className="em-note em-legend-note">{problem}</p>}
    </div>
  );
}
