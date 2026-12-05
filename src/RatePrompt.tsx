import { useEffect, useState } from 'react';
import { dueToRate, markAsked, rated, USE_BEFORE_ASK } from './lib/rateApp';

/**
 * "Enjoying ElderMaps? Rate it" with five stars, in the store apps only: it appears after a few minutes of use (never while on the road or with another window open), once, then again
 * every week until a star is tapped. Tapping a star opens the store's own review and ends the asking; NOT NOW waits for next week.
 */
export default function RatePrompt({ quiet }: { /** Something else has the screen (a journey, a window): wait. */ quiet: boolean }) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(0);
  const [lit, setLit] = useState(0);

  // counts the seconds the app is open and in front
  useEffect(() => {
    if (!dueToRate()) return;
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') setUsed((n) => n + 5); }, 5000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (open || quiet || used < USE_BEFORE_ASK || !dueToRate()) return;
    markAsked();
    setOpen(true);
  }, [used, quiet, open]);

  if (!open) return null;
  const close = () => setOpen(false);
  const pick = (n: number) => { setLit(n); void rated().then(() => window.setTimeout(close, 400)); };
  return (
    <div className="em-faceoffer" role="dialog" aria-modal="true" aria-label="Rate ElderMaps">
      <div className="em-faceoffer-card" onClick={(e) => e.stopPropagation()}>
        <h3>ENJOYING ELDERMAPS?</h3>
        <p>A rating helps other travellers find it.</p>
        <div className="em-stars" role="group" aria-label="Rate from one to five stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className={`em-star${n <= lit ? ' on' : ''}`} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} onMouseEnter={() => setLit(n)} onClick={() => pick(n)}>★</button>
          ))}
        </div>
        <button type="button" className="em-btn em-btn-ghost" onClick={close}>NOT NOW</button>
      </div>
    </div>
  );
}
