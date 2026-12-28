// "LEVEL UP": a banner that shines in from left to right across whatever is on screen, and fades out the same way, with its sound. It is driven by the account's level itself, so it does not
// matter what earned it (a find, a fight, building). The level last announced is kept on the phone: one reached while the app was away is shown when it comes back.
import { useEffect, useState } from 'react';
import { buzz } from './lib/haptics';
import { levelSound } from './lib/levelSound';

export default function LevelUp({ userId, level }: { userId: string | null; level: number | null }) {
  const [shown, setShown] = useState<{ level: number; id: number } | null>(null);
  useEffect(() => {
    if (!userId || level === null) return;
    const key = `eldermaps:level:${userId}`;
    const look = () => {
      if (document.hidden) return;
      let before: string | null = null;
      try { before = localStorage.getItem(key); if (before !== null && level <= Number(before)) return; localStorage.setItem(key, String(level)); } catch { return; }
      if (before === null) return;   // (the first time on this phone: nothing was reached just now)
      setShown({ level, id: Date.now() });
      levelSound(); buzz('success');
    };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [userId, level]);
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setShown(null), 3000);
    return () => window.clearTimeout(t);
  }, [shown]);
  if (!shown) return null;
  return (
    <div className="em-levelup" role="status" key={shown.id}>
      <div><b>LEVEL UP</b><span>Level {shown.level}</span></div>
      <div className="em-levelup-glint" aria-hidden="true"><b>LEVEL UP</b><span>Level {shown.level}</span></div>
    </div>
  );
}
