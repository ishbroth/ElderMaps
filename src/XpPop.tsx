import { useEffect, useState } from 'react';
import { XP_EVENT, xpText } from './lib/xp';

/** The experience popups: each floats up a few pixels and fades over about a second, in the map's own lettering. Several at once are stacked so none covers another. */
export default function XpPopups() {
  const [pops, setPops] = useState<{ id: number; text: string }[]>([]);
  useEffect(() => {
    let n = 0;
    const on = (e: Event) => {
      const id = ++n, text = xpText(Number((e as CustomEvent).detail));
      setPops((p) => [...p.slice(-4), { id, text }]);
      window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1300);
    };
    window.addEventListener(XP_EVENT, on);
    return () => window.removeEventListener(XP_EVENT, on);
  }, []);
  return <div className="em-xp-pops" aria-live="polite">{pops.map((p) => <span key={p.id} className="em-xp-pop">{p.text}</span>)}</div>;
}
