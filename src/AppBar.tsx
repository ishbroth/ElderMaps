import { useEffect, useState } from 'react';
import { isNative, storeUrl } from './lib/native';

const KEY = 'eldermaps:appbar';
const SECONDS = 120;          // two minutes of use before it asks
const QUIET_DAYS = 14;        // and not again for two weeks once it has been closed

/** On the website only: after two minutes of use on this device, a black banner across the top invites the visitor to the app, with the 500 septims that come with the first download. */
export default function AppBar() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (isNative()) return;
    try { const last = Number(localStorage.getItem(KEY) ?? 0); if (last && Date.now() - last < QUIET_DAYS * 86_400_000) return; } catch { /* no storage: it is shown */ }
    let used = 0;
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') used += 1; if (used >= SECONDS) { window.clearInterval(id); setShow(true); } }, 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* no storage */ } setShow(false); };
  return (
    <div className="em-appbar" role="region" aria-label="Get the app">
      <span>The realm is richer in the app</span>
      <a href={storeUrl()} target="_blank" rel="noreferrer" onClick={close}>Download it and claim 500 free septims</a>
      <button type="button" aria-label="Close" onClick={close}>×</button>
    </div>
  );
}
