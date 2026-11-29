import { useEffect, useRef, useState } from 'react';
import { findPlace } from './lib/google';

export interface HearthPick { address: string; lat: number; lng: number; placeId: string }

/** The id a home address carries (the same shape as any address glimpsed on the map). */
export const addressId = (lat: number, lng: number, name: string): string => `a:${lat.toFixed(5)},${lng.toFixed(5)}:${encodeURIComponent(name.slice(0, 80))}`;

/** Choosing the address of the hearthstile: type, and the addresses Google suggests come up under the field; choosing one fixes its place on the map. */
export default function HearthAddress({ value, onChange, placeholder }: { value: HearthPick | null; onChange: (p: HearthPick | null) => void; placeholder?: string }) {
  const [text, setText] = useState(value?.address ?? '');
  const [tips, setTips] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const token = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const picked = useRef(value?.address ?? '');
  useEffect(() => {
    const q = text.trim();
    if (q.length < 4 || q === picked.current) { setTips([]); return; }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary;
        token.current ??= new AutocompleteSessionToken();
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: token.current });
        if (!cancelled) setTips(suggestions.map((x) => x.placePrediction?.text.text).filter((x): x is string => !!x).slice(0, 5));
      } catch { if (!cancelled) setTips([]); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [text]);
  const choose = async (t: string) => {
    setBusy(true); setTips([]);
    const hit = await findPlace(t);
    setBusy(false);
    if (!hit) { onChange(null); return; }
    picked.current = hit.name; setText(hit.name);
    onChange({ address: hit.name, lat: hit.center.lat, lng: hit.center.lng, placeId: addressId(hit.center.lat, hit.center.lng, hit.name) });
  };
  return (
    <div className="em-hearthaddr">
      <input value={text} autoComplete="off" spellCheck={false} placeholder={placeholder ?? 'the address of your home'} aria-label="The address of your hearthstile"
        onChange={(e) => { setText(e.target.value); if (value) onChange(null); }} />
      {busy && <small className="em-fine">FINDING IT…</small>}
      {tips.length > 0 && <ul className="em-ledger-tips em-hearthaddr-tips" role="listbox">{tips.map((t) => <li key={t}><button type="button" onClick={() => void choose(t)}>{t}</button></li>)}</ul>}
      {value && <small className="em-fine">ESTABLISHED AS: {value.address}</small>}
    </div>
  );
}
