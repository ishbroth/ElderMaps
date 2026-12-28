import { useEffect, useState } from 'react';

/** The loading bar alone, with no words: shown while a fight is being made ready. */
export default function RiftBar() {
  const [p, setP] = useState(0.04);
  useEffect(() => {
    const t0 = performance.now();
    const timer = window.setInterval(() => setP(Math.min(0.96, 1 - Math.exp(-((performance.now() - t0) / 1000) / 1.2))), 120);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="em-progress-wrap">
      <div className="em-progress" role="progressbar" aria-label="The fight is being made ready" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}><i style={{ width: `${Math.round(p * 100)}%` }} /></div>
    </div>
  );
}
