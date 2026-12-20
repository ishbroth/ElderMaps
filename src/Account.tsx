import { useEffect, useRef, useState } from 'react';
import HearthAddress, { type HearthPick } from './HearthAddress';
import { CHARACTER_TYPES, saveSetup, sendSignInLink, signInWithFaceId, signInWithHearth, type Account } from './lib/account';
import { loadWorld } from './lib/world';
import { randomCharacterName } from './lib/names';
import SigilPicker, { Quill, type SigilChoice } from './Sigil';
import { db } from './lib/account';
import { linkWithOtherGame, otherAppInstalled } from './lib/partnerLink';
import { nameIsClean, FOUL_NOTE } from './lib/clean';
import { faceIdName, forgetFaceId, savedFaceIds } from './lib/faceid';

/** The portrait of a character type. (A drawn emblem for now; the painted portraits replace it when they are made: public/portraits/<id>.jpg is used when it exists.) */
function Portrait({ id, name, sex }: { id: string; name: string; sex: 'm' | 'f' }) {
  const [missing, setMissing] = useState(false);
  const hue = (CHARACTER_TYPES.findIndex((c) => c.id === id) * 36 + 20) % 360;
  if (!missing) return <img className="em-portrait" src={`${import.meta.env.BASE_URL}portraits/${id}${sex === 'f' ? '-f' : ''}.jpg`} alt={name} onError={() => setMissing(true)} draggable={false} />;
  return <div className="em-portrait em-portrait-emblem" style={{ background: `radial-gradient(circle at 50% 35%, hsl(${hue} 35% 38%), hsl(${hue} 30% 14%))` }} aria-label={name}><span>{name.slice(0, 1)}</span></div>;
}

/** Choose a character type by swiping left and right (or with the arrows). */
function TypePicker({ value, onChange, sex, onSex }: { value: string; onChange: (id: string) => void; sex: 'm' | 'f'; onSex?: (s: 'm' | 'f') => void }) {
  const i = Math.max(0, CHARACTER_TYPES.findIndex((c) => c.id === value));
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = track.current; if (el) el.scrollLeft = i * el.clientWidth; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (to: number) => {
    const n = (to + CHARACTER_TYPES.length) % CHARACTER_TYPES.length;
    onChange(CHARACTER_TYPES[n].id);
    track.current?.scrollTo({ left: n * (track.current.clientWidth), behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = track.current; if (!el || !el.clientWidth) return;
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (CHARACTER_TYPES[n] && CHARACTER_TYPES[n].id !== value) onChange(CHARACTER_TYPES[n].id);
  };
  return (
    <>
    {onSex && (
      <div className="em-seg em-sex" role="group" aria-label="Male or female">
        <button type="button" className={sex === 'm' ? 'on' : ''} onClick={() => onSex('m')}>MALE</button>
        <button type="button" className={sex === 'f' ? 'on' : ''} onClick={() => onSex('f')}>FEMALE</button>
      </div>
    )}
    <div className="em-types">
      <button type="button" className="em-types-arrow" aria-label="Previous" onClick={() => go(i - 1)}>‹</button>
      <div className="em-types-track" ref={track} onScroll={onScroll}>
        {CHARACTER_TYPES.map((c) => (
          <figure key={c.id} className="em-type">
            <Portrait key={`${c.id}${sex}`} id={c.id} name={c.name} sex={sex} />
            <figcaption><b>{c.name.toUpperCase()}</b><i>{c.blurb}</i></figcaption>
          </figure>
        ))}
      </div>
      <button type="button" className="em-types-arrow" aria-label="Next" onClick={() => go(i + 1)}>›</button>
    </div>
    </>
  );
}

/** Signing in, the first-time setup (character, home, hearth number) and the account's own card. */
export default function AccountModal({ account, onClose, auto }: { account: Account; onClose: () => void; /** Opened by the app itself because an account is saved behind Face ID: the check starts at once. */ auto?: boolean }) {
  const signedIn = !!account.session;
  const needsSetup = signedIn && account.loaded && (!account.profile?.characterName || !account.home?.hearthNumber || !account.profile?.sigilCity);
  const [mode, setMode] = useState<'in' | 'new' | 'link'>('in');
  const [otherHere, setOtherHere] = useState(false);
  useEffect(() => { void otherAppInstalled().then(setOtherHere); }, []);
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  // setup
  const [name, setName] = useState(account.profile?.characterName ?? '');
  const [type, setType] = useState(account.profile?.characterType ?? CHARACTER_TYPES[0].id);
  const [sex, setSex] = useState<'m' | 'f'>(account.profile?.characterSex ?? 'm');
  const [sigil, setSigil] = useState<SigilChoice | null>(account.profile?.sigilCity ? { city: account.profile.sigilCity, iso: account.profile.sigilIso ?? '' } : null);
  const [hearthPick, setHearthPick] = useState<HearthPick | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(account.profile?.characterName && account.home?.hearthNumber !== undefined ? 3 : 1);
  const [number, setNumber] = useState(account.home?.hearthNumber !== undefined ? String(account.home.hearthNumber).padStart(4, '0') : '');

  const link = async () => {
    setBusy(true); setNote('');
    const problem = await sendSignInLink(email);
    setBusy(false);
    if (problem) setNote(problem); else setSent(true);
  };
  const [face, setFace] = useState<string | null>(null);
  const [saved, setSaved] = useState(savedFaceIds());
  const autoTried = useRef(false);
  const withFace = async (who: string) => {
    setBusy(true); setNote('');
    const result = await signInWithFaceId(who);
    if (result === null) { await account.refresh(); onClose(); return; }
    if (result !== 'cancelled') setNote(result);
    setBusy(false);
  };
  useEffect(() => { let off = false; void faceIdName().then((n) => { if (!off) setFace(n); }); return () => { off = true; }; }, []);
  useEffect(() => { if (auto && face && saved.length === 1 && !autoTried.current) { autoTried.current = true; void withFace(saved[0]); } }, [auto, face, saved.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const hearth = async () => {
    setBusy(true); setNote('');
    const problem = await signInWithHearth(email.trim().toLowerCase(), digits);
    setBusy(false);
    if (problem) setNote(problem); else { await account.refresh(); onClose(); }
  };
  /** Links with the WastelandMaps account of this email (checked there with its vault number); a new account is made here with the same email and number, an existing one is simply linked and signed into as usual. */
  const linkOther = async () => {
    setBusy(true); setNote('');
    const em = email.trim().toLowerCase();
    const r = await linkWithOtherGame(em, digits);
    if (!r.ok) { setBusy(false); setNote(r.message); return; }
    if (r.created) {
      const problem = await signInWithHearth(em, digits);
      setBusy(false);
      if (problem) { setMode('in'); setNote(problem); } else { await account.refresh(); onClose(); }
      return;
    }
    setBusy(false); setMode('in'); setDigits('');
    setNote('Linked. You already had an account here: enter its serf number to go in. What you found in WastelandMaps is now marked here.');
  };
  const [editAddr, setEditAddr] = useState(false);
  const [newAddr, setNewAddr] = useState<HearthPick | null>(null);
  /** Establishes (or moves) the hearthstile: the address and where it stands, kept with the account. */
  const moveHearth = async () => {
    if (!account.session || !newAddr) return;
    setBusy(true); setNote('');
    const w = await loadWorld();
    const homeMetro = w.metros.map((m) => ({ m, d: Math.hypot((m.lat - newAddr.lat) * 111.32, (m.lng - newAddr.lng) * 111.32 * Math.cos((newAddr.lat * Math.PI) / 180)) })).filter((q) => q.d <= q.m.radiusKm).sort((p, q) => p.d - q.d)[0]?.m.id ?? null;
    const changes = (account.home?.placeId ? (account.home.changes ?? 0) + 1 : 0);
    const { error } = await db().from('user_home').update({ address: newAddr.address, lat: newAddr.lat, lng: newAddr.lng, place_id: newAddr.placeId, home_metro: homeMetro, home_changes: changes, skipped: false, updated_at: new Date().toISOString() }).eq('user_id', account.session.user.id);
    setBusy(false);
    if (error) { setNote('The hearthstile could not be saved. Try again.'); return; }
    await account.refresh(); setEditAddr(false); setNewAddr(null);
  };
  const saveEdit = async () => {
    if (!account.session) return;
    if (name.trim().length < 2) { setNote('Choose a name of at least two letters.'); return; }
    if (!nameIsClean(name)) { setNote(FOUL_NOTE); return; }
    setBusy(true); setNote('');
    const id = account.session.user.id;
    const prof = await db().from('profiles').update({ character_name: name.trim(), character_type: type, character_sex: sex, sigil_city: sigil?.city ?? null, sigil_iso: sigil?.iso ?? null, updated_at: new Date().toISOString() }).eq('user_id', id);
    if (prof.error) { setBusy(false); setNote(prof.error.code === '22023' ? FOUL_NOTE : prof.error.code === '23505' ? 'That name is taken. Choose another.' : 'The changes could not be saved. Try again.'); return; }
    await account.refresh();
    setBusy(false);
    onClose();
  };
  const next1 = () => {
    if (name.trim().length < 2) { setNote('Choose a name of at least two letters.'); return; }
    if (!nameIsClean(name)) { setNote(FOUL_NOTE); return; }
    if (!/^\d{4}$/.test(number)) { setNote('The serf number is four digits.'); return; }
    setNote(''); setStep(2);
  };
  const finish = async (skipAddress = false) => {
    if (!account.session || !sigil) { setNote('Choose a sigil first.'); return; }
    setBusy(true); setNote('');
    const w = await loadWorld();
    const c = w.cities.crest.find((x) => x[0] === sigil.city && x[5] === sigil.iso);
    const pick = skipAddress ? null : hearthPick;
    const homeMetro = pick ? (w.metros.map((m) => ({ m, d: Math.hypot((m.lat - pick.lat) * 111.32, (m.lng - pick.lng) * 111.32 * Math.cos((pick.lat * Math.PI) / 180)) })).filter((q) => q.d <= q.m.radiusKm).sort((p, q) => p.d - q.d)[0]?.m.id ?? null) : null;
    const problem = await saveSetup(account.session.user.id, { characterName: name.trim(), characterType: type, characterSex: sex, sigilCity: sigil.city, sigilIso: sigil.iso, address: pick?.address ?? sigil.city, lat: pick?.lat ?? c?.[1] ?? 0, lng: pick?.lng ?? c?.[2] ?? 0, placeId: pick?.placeId, homeMetro, hearthNumber: Number(number) });
    setBusy(false);
    if (problem) { setNote(problem); if (/name/i.test(problem)) setStep(1); return; }
    await account.refresh();
    onClose();
  };

  return (
    <div className="em-scene-back" role="dialog" aria-modal="true" aria-label="Your account" onClick={onClose}>
      <article className="em-scene em-account" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="em-card-x" onClick={onClose} aria-label="Close">×</button>

        {!signedIn && (
          <>
            <h2>{mode === 'in' ? 'ENTER THE REALM' : mode === 'link' ? 'LINK TO WASTELANDMAPS' : 'CONSCRIBE'}</h2>
            {mode === 'link' && <p className="em-fine">Give the email and the four-digit vault number of your WastelandMaps account. Your account here is made with the same email and number, and the places you have found in both games are shared from now on. Their experience points are yours here when you first glimpse and clear them.</p>}
            <label className="em-field">EMAIL<input type="email" value={email} autoComplete="email" inputMode="email" onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
            {mode !== 'new' && <label className="em-field">{mode === 'link' ? 'WASTELANDMAPS VAULT NUMBER' : 'SERF NUMBER'}<input value={digits} inputMode="numeric" maxLength={4} pattern="[0-9]*" type="text" autoComplete="off" onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="four digits" /></label>}
            {mode === 'new' && !sent && <p className="em-fine">A link will be sent to this address. Open it on this device to confirm it is yours: you will then make your character and choose your serf number.</p>}
            {mode === 'new' && sent && <p className="em-fine">The link is on its way. Open it on this device to finish.</p>}
            {mode === 'in' && face && saved.length > 0 && (
              <div className="em-faceid">
                {saved.length === 1
                  ? <button type="button" className="em-btn" disabled={busy} onClick={() => void withFace(saved[0])}>ENTER WITH {face}</button>
                  : <><p className="em-fine">Which account? ({face})</p>{saved.map((who) => <button key={who} type="button" className="em-btn" disabled={busy} onClick={() => void withFace(who)}>{who}</button>)}</>}
              </div>
            )}
            {note && <p className="em-note">{note}</p>}
            <div className="em-card-buttons">
              {mode === 'link' ? (
                <>
                  <button type="button" className="em-btn" disabled={busy || !/^\S+@\S+\.\S+$/.test(email) || digits.length !== 4} onClick={() => void linkOther()}>{busy ? 'LINKING…' : 'LINK THE TWO'}</button>
                  <button type="button" className="em-btn em-btn-ghost" onClick={() => { setMode('in'); setNote(''); }}>BACK</button>
                </>
              ) : mode === 'in' ? (
                <>
                  <button type="button" className="em-btn" disabled={busy || !/^\S+@\S+\.\S+$/.test(email) || digits.length !== 4} onClick={() => void hearth()}>{busy ? 'OPENING…' : 'ENTER THE REALM'}</button>
                  <button type="button" className="em-btn em-btn-ghost" onClick={() => { setMode('new'); setNote(''); setSent(false); }}>CONSCRIBE</button>
                  {otherHere && <button type="button" className="em-btn em-btn-ghost" onClick={() => { setMode('link'); setNote(''); setDigits(''); }}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6 }} fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>LINK TO WASTELANDMAPS</button>}
                </>
              ) : (
                <>
                  <button type="button" className="em-btn" disabled={busy || !/^\S+@\S+\.\S+$/.test(email)} onClick={() => void link()}>{busy ? 'SENDING…' : sent ? 'SEND AGAIN' : 'SEND ME THE LINK'}</button>
                  <button type="button" className="em-btn em-btn-ghost" onClick={() => { setMode('in'); setNote(''); }}>BACK</button>
                </>
              )}
            </div>
            {mode === 'in' && face && saved.length > 0 && <p className="em-fine">{face === 'FACE ID' ? 'Face ID' : face === 'TOUCH ID' ? 'Touch ID' : 'Biometric'} entry is on for this phone. <button type="button" className="em-link" onClick={() => void forgetFaceId().then(() => setSaved([]))}>Turn it off</button></p>}
          </>
        )}

        {signedIn && !account.loaded && <p className="em-fine">Reading your record…</p>}

        {needsSetup && step !== 4 && (
          <>
            {step === 1 && (
              <>
                <h2>YOUR NAME</h2>
                <label className="em-field">CHARACTER NAME
                  <span className="em-sigil-search"><input value={name} maxLength={20} autoComplete="off" spellCheck={false} onChange={(e) => setName(e.target.value)} placeholder="what the realm will call you" /><button type="button" className="em-btn em-btn-ghost" onClick={() => setName(randomCharacterName())}>CONCOCT</button></span>
                </label>
                <label className="em-field">SERF NUMBER (FOUR DIGITS: YOUR PASSWORD)<input value={number} inputMode="numeric" maxLength={4} pattern="[0-9]*" onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="four digits" /></label>
                {note && <p className="em-note">{note}</p>}
                <div className="em-card-buttons"><button type="button" className="em-btn" onClick={next1}>NEXT</button></div>
              </>
            )}
            {step === 2 && (
              <>
                <h2>MAKE YOUR CHARACTER</h2>
                <TypePicker value={type} onChange={setType} sex={sex} onSex={setSex} />
                <div className="em-card-buttons"><button type="button" className="em-btn" onClick={() => setStep(3)}>NEXT</button><button type="button" className="em-btn em-btn-ghost" onClick={() => setStep(1)}>BACK</button></div>
              </>
            )}
            {step === 3 && (
              <>
                <h2>CHOOSE YOUR SIGIL</h2>
                <SigilPicker value={sigil} onChange={setSigil} />
                {note && <p className="em-note">{note}</p>}
                <div className="em-card-buttons"><button type="button" className="em-btn" disabled={!sigil} onClick={() => { setNote(''); setStep(4); }}>NEXT</button><button type="button" className="em-btn em-btn-ghost" onClick={() => setStep(2)}>BACK</button></div>
              </>
            )}
          </>
        )}

        {needsSetup && step === 4 && (
          <>
            <h2>ESTABLISH YOUR HEARTHSTILE</h2>
            <p className="em-fine">The address of the place you live. It is the first address offered whenever you search the map, and the house you build stands on it. You must glimpse it and purge it on the map before you can enter your house.</p>
            <HearthAddress value={hearthPick} onChange={setHearthPick} />
            {note && <p className="em-note">{note}</p>}
            <div className="em-card-buttons">
              <button type="button" className="em-btn" disabled={busy || !hearthPick} onClick={() => void finish()}>{busy ? 'SAVING…' : 'BEGIN'}</button>
              <button type="button" className="em-btn em-btn-ghost" onClick={() => setStep(3)}>BACK</button>
              <button type="button" className="em-btn em-btn-ghost" disabled={busy} onClick={() => { setHearthPick(null); void finish(true); }}>LATER</button>
            </div>
          </>
        )}
        {signedIn && account.loaded && !needsSetup && (
          <>
            <h2>EDIT YOUR CHARACTER</h2>
            <TypePicker value={type} onChange={setType} sex={sex} onSex={setSex} />
            <label className="em-field">CHARACTER NAME
              <span className="em-sigil-search"><input value={name} maxLength={20} autoComplete="off" spellCheck={false} onChange={(e) => setName(e.target.value)} /><button type="button" className="em-btn em-btn-ghost" onClick={() => setName(randomCharacterName())}>CONCOCT</button></span>
            </label>
            <p className="em-fine em-edit-label">HOME SIGIL</p>
            <SigilPicker value={sigil} onChange={setSigil} />
            {!account.home?.placeId && (
              <div className="em-edit-home">
                <p className="em-fine em-edit-label">HEARTHSTILE</p>
                <HearthAddress value={newAddr} onChange={setNewAddr} />
                <div className="em-card-buttons"><button type="button" className="em-btn" disabled={busy || !newAddr} onClick={() => void moveHearth()}>ESTABLISH HEARTHSTILE</button></div>
              </div>
            )}
            {account.home?.address && account.home.placeId && (
              <div className="em-edit-home">
                <p className="em-fine em-edit-label">HEARTHSTILE <button type="button" className="em-quill" aria-label="Change your hearth address" title="Change your hearth address" onClick={() => setEditAddr((v) => !v)}><Quill size={16} /></button></p>
                <p className="em-fine">{account.home.address}</p>
                {editAddr && (
                  <>
                    <p className="em-fine">Moving your hearthstile: the new address must be glimpsed and purged on the map before you can enter your house there. Only the first few moves keep your home city's dragon gentle.</p>
                    <HearthAddress value={newAddr} onChange={setNewAddr} />
                    <div className="em-card-buttons"><button type="button" className="em-btn" disabled={busy || !newAddr} onClick={() => void moveHearth()}>MOVE MY HEARTHSTILE</button></div>
                  </>
                )}
              </div>
            )}
            {note && <p className="em-note">{note}</p>}
            <div className="em-card-buttons"><button type="button" className="em-btn" disabled={busy} onClick={() => void saveEdit()}>{busy ? 'SAVING…' : 'SAVE'}</button><button type="button" className="em-btn em-btn-ghost" disabled={busy} onClick={onClose}>CANCEL</button></div>
          </>
        )}
      </article>
    </div>
  );
}
