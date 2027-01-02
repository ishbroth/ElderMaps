import { watchScribing } from './lib/scribeWatch';
import Coin from './Coin';
import { useEffect, useState } from 'react';
import { PROVINCES, type ProvinceId } from './lib/lore';
import { legendBorder, legendStatus, legendUnlock, type LegendStatus } from './lib/townLegend';
import type { Metro } from './lib/world';
import { hoodKey, type Hood } from './lib/atlasTiles';

interface Props {
  metro: Metro;
  /** The neighbourhood whose Viviograph this is (bought one at a time). */
  hood?: Hood | null;
  province: ProvinceId;
  signedIn: boolean;
  /** Septims held. */
  septims: number;
  onNeedsAccount: () => void;
  onSpent: () => void;
  /** The legend is the traveller's (it was already, or has just been bought): the city's own map takes on its textures, in place. */
  onOwned: (metro: Metro, key: string) => void;
  onClose: () => void;
}

/** The Town Atlas of a city: asking the server whether this person has bought it, and buying it. Once it is theirs the city's own map (where they stand) is dressed in it, in place: this is only the shop window. */
export default function TownLegend({ metro, hood, province, signedIn, septims, onNeedsAccount, onSpent, onOwned, onClose }: Props) {
  const key = hood ? hoodKey(metro.id, hood) : metro.id, place = hood ? hood.name : metro.name;
  const [status, setStatus] = useState<LegendStatus | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const cost = status?.cost ?? 12;
  const [border, setBorder] = useState<string | null>(null);
  useEffect(() => { setBorder(null); if (!signedIn || !hood) return; let off = false; void legendBorder(key).then((t) => { if (!off) setBorder(t); }); return () => { off = true; }; }, [signedIn, key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // (while developing, ?legendtest opens the map without the server, to look at it)
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('legendtest')) { setStatus({ unlocked: true, count: 0, cost: 12 }); return; }
    if (!signedIn) return;
    let off = false;
    void legendStatus(key).then((r) => { if (!off) { if (r.ok) setStatus(r.data); else setProblem('THE MAP COULD NOT BE READ RIGHT NOW. TRY AGAIN IN A MOMENT'); } });
    return () => { off = true; };
  }, [signedIn, key]);

  // already theirs: straight into the city's own map
  useEffect(() => { if (status?.unlocked) onOwned(metro, key); }, [status?.unlocked]); // eslint-disable-line react-hooks/exhaustive-deps

  const buy = async () => {
    setBusy(true); setProblem('');
    const r = await legendUnlock(key);
    setBusy(false);
    if (!r.ok && r.reason === 'paused') { setStatus((s) => (s ? { ...s, paused: true } : s)); return; }
    if (!r.ok) { setProblem(r.reason === 'no_credits' ? `YOU NEED ${(cost * 100).toLocaleString('en-US')} SEPTIMS (BUYING MORE OPENS SOON)` : 'THAT DID NOT GO THROUGH: NOTHING WAS TAKEN'); return; }
    if (r.data.charged) onSpent();
    if (hood) watchScribing(metro.id, hood);
    setStatus((s) => (s ? { ...s, unlocked: true } : { unlocked: true, count: 0, cost }));
  };

  return (
    <div className="em-legend" role="dialog" aria-modal="true" aria-label={`The Viviograph of ${place}`}>
      <header className="em-legend-head">
        <b>{place.toUpperCase()}</b><small>{PROVINCES[province].name}</small>
        <button type="button" className="em-btn em-btn-ghost" onClick={onClose}>CLOSE</button>
      </header>
      {!signedIn && (
        <div className="em-legend-gate"><h2>THE VIVIOGRAPH</h2><p>A Living Atlas Set in Motion by Ancient Dark Magic. Includes the Boundaries of this Hamlet and All Points within Plotted by Fellow Travelers. Sign in to see it.</p><button type="button" className="em-btn" onClick={onNeedsAccount}>ENTER THE REALM</button></div>
      )}
      {signedIn && !status && !problem && <div className="em-legend-gate"><p>READING THE LEGEND…</p></div>}
      {signedIn && status && !status.unlocked && status.paused && (
        <div className="em-legend-gate"><h2>THE VIVIOGRAPH OF {place.toUpperCase()}</h2><p>The Viviograph for {place} cannot be scribed at this moment. Try again after the next moonrise.</p></div>
      )}
      {signedIn && status && !status.unlocked && !status.paused && (
        <div className="em-legend-gate">
          <h2>THE VIVIOGRAPH OF {place.toUpperCase()}</h2>
          <p>A Living Atlas Set in Motion by Ancient Dark Magic. Includes the Boundaries of this Hamlet and All Points within Plotted by Fellow Travelers{status.count > 0 ? ` (${status.count} so far)` : '.'}</p>
          {border && <p className="em-legend-border">{border}</p>}
          <p className="em-septims"><Coin size={20} /> {(cost * 100).toLocaleString('en-US')}</p>
          <p className="em-fine">You hold {septims.toLocaleString('en-US')}.</p>
          <button type="button" className="em-btn" disabled={busy} onClick={() => void buy()}>{busy ? 'BUYING…' : 'BUY THE VIVIOGRAPH'}</button>
        </div>
      )}
      {problem && <p className="em-note em-legend-note">{problem}</p>}
    </div>
  );
}
