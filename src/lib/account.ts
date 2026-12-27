// Accounts: signing in (an emailed link, then the serf number), the character, the home and the septims. The twin of WastelandMaps' account.ts, cut down to what step 1 needs.

import { deviceId } from './device';
import { APP_SCHEME, NATIVE_AUTH_REDIRECT, isNative , platform} from './native';
import { clearSignedOut, forgetFaceId, markSignedOut, offerAtSignOut, offerFaceId, readFaceId } from './faceid';
import { useCallback, useEffect, useState } from 'react';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Whether the server is configured (the site works as a plain map without it). */
export const accountsEnabled = !!URL && !!ANON;

let client: SupabaseClient | null = null;
export function db(): SupabaseClient {
  if (!client) client = createClient(URL as string, ANON as string, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return client;
}

/** 1 credit = 100 septims. */
export const SEPTIMS_PER_CREDIT = 100;
export const septims = (credits: number): number => credits * SEPTIMS_PER_CREDIT;

/** The kinds of character, with the names people see (our own) and a line about each. The ids are what is stored. */
export const CHARACTER_TYPES: { id: string; name: string; blurb: string }[] = [
  { id: 'frostkin', name: 'Nord', blurb: 'Tall northern clansfolk, at home in snow and smoke.' },
  { id: 'highmarcher', name: 'Bretons', blurb: 'Knights and mages of the misty castles.' },
  { id: 'sunblade', name: 'Redguards', blurb: 'Desert sword-masters, quick and proud.' },
  { id: 'maned', name: 'Khajiit', blurb: 'Cat-folk traders and thieves of the sunlit south.' },
  { id: 'scalekin', name: 'Argonians', blurb: 'Lizard-folk of the marsh, patient and strange.' },
  { id: 'emberkin', name: 'Dunmer', blurb: 'Ash-skinned elves with red eyes and long memories.' },
  { id: 'gilded', name: 'Altmer', blurb: 'Golden high elves of the crystal isle.' },
  { id: 'greenkin', name: 'Bosmer', blurb: 'Forest elves, light of foot and sharp of eye.' },
  { id: 'tuskborn', name: 'Orsimer', blurb: 'Stronghold orcs, forge-smiths and fierce friends.' },
  { id: 'aurelian', name: 'Imperials', blurb: 'Imperial folk of the roads and the marble cities.' },
];

export interface Profile { characterName: string | null; characterType: string | null; /** 'm' or 'f' */ characterSex: 'm' | 'f' | null; /** The city whose shield is theirs, and its country. */ sigilCity: string | null; sigilIso: string | null }
export interface Home { address?: string; lat?: number; lng?: number; placeId?: string; hearthNumber?: number; skipped: boolean; /** The city the hearth stands in (null in the open country), and how many times it has been set. */ metro?: string | null; changes?: number; /** The name the traveller gave their hearthstile (only they see it). */ hearthName?: string | null }

export interface Account {
  session: Session | null;
  email: string | null;
  /** Whether the first look at the account has finished. */
  loaded: boolean;
  profile: Profile | null;
  home: Home | null;
  /** The septims held. */
  septims: number;
  /** Points earned by discovering places (they fill the level bar). */
  points: number;
  /** The loot in the bag, by kind, and what is carried. */
  loot: Record<string, number>;
  pack: { potions: number; shouts: number; dual: boolean };
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

export function useAccount(): Account {
  const [session, setSession] = useState<Session | null>(null);
  // which account the record has been read for ('none' for nobody): the record counts as loaded only for the account that is signed in now, so right after a sign-in it is not taken for an empty one
  const [loadedFor, setLoadedFor] = useState<string | null>(accountsEnabled ? null : 'none');
  const loaded = !accountsEnabled || loadedFor === (session?.user.id ?? 'none');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [home, setHome] = useState<Home | null>(null);
  const [balance, setBalance] = useState(0);
  /** Septims found in loot that have not yet made a whole credit (under a hundred). */
  const [loose, setLoose] = useState(0);
  const [points, setPoints] = useState(0);
  const [loot, setLoot] = useState<Record<string, number>>({});
  const [pack, setPack] = useState({ potions: 0, shouts: 0, dual: false });

  useEffect(() => {
    if (!accountsEnabled) return;
    const { data } = db().auth.onAuthStateChange((event, s) => { if (event === 'SIGNED_IN') clearSignedOut(); setSession(s); });
    void db().auth.getSession().then(({ data: d }) => setSession(d.session));
    // one device at a time: a sign-in elsewhere ends this session on the server; it is looked for every minute while the app is in front, and whenever it comes back
    const look = () => { if (document.visibilityState === 'visible') void checkSessionAlive(); };
    const timer = window.setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => { data.subscription.unsubscribe(); window.clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, []);

  const refresh = useCallback(async () => {
    if (!accountsEnabled) return;
    const s = (await db().auth.getSession()).data.session;
    if (!s) { setProfile(null); setHome(null); setBalance(0); setLoot({}); setPack({ potions: 0, shouts: 0, dual: false }); setLoadedFor('none'); return; }
    const [p, h, c, lb, pk, ds, cx, hn] = await Promise.all([

      db().from('profiles').select('character_name,character_type,character_sex,sigil_city,sigil_iso').eq('user_id', s.user.id).maybeSingle(),
      db().from('user_home').select('place_id,address,lat,lng,hearth_number,skipped,home_metro,home_changes').eq('user_id', s.user.id).maybeSingle(),
      db().from('credits').select('*').eq('user_id', s.user.id).maybeSingle(),
      db().from('loot_bag').select('loot_id,qty').eq('user_id', s.user.id),
      db().from('pack').select('potions,shouts,dual').eq('user_id', s.user.id).maybeSingle(),
      db().from('discoveries').select('points').eq('user_id', s.user.id),
      db().from('combat_xp').select('tenths').eq('user_id', s.user.id).maybeSingle(),
      db().from('user_home').select('hearth_name').eq('user_id', s.user.id).maybeSingle(),   // (asked apart, so a missing column can never spoil the rest)
    ]);
    const bag: Record<string, number> = {};
    for (const r of (lb.data ?? []) as { loot_id: string; qty: number }[]) bag[r.loot_id] = r.qty;
    setLoot(bag);
    setPack({ potions: pk.data?.potions ?? 0, shouts: pk.data?.shouts ?? 0, dual: !!pk.data?.dual });
    setProfile(p.data ? { characterName: p.data.character_name ?? null, characterType: p.data.character_type ?? null, characterSex: p.data.character_sex === 'f' ? 'f' : p.data.character_sex === 'm' ? 'm' : null, sigilCity: p.data.sigil_city ?? null, sigilIso: p.data.sigil_iso ?? null } : { characterName: null, characterType: null, characterSex: null, sigilCity: null, sigilIso: null });
    setHome(h.data ? { placeId: h.data.place_id ?? undefined, address: h.data.address ?? undefined, lat: h.data.lat ?? undefined, lng: h.data.lng ?? undefined, hearthNumber: h.data.hearth_number ?? undefined, skipped: !!h.data.skipped, metro: h.data.home_metro ?? null, changes: h.data.home_changes ?? 0, hearthName: ((hn.data as { hearth_name?: string | null } | null)?.hearth_name ?? null) } : null);
    setBalance((c.data?.balance as number | undefined) ?? 0);
    setLoose((c.data as { loose?: number } | null)?.loose ?? 0);
    setPoints(Math.floor(((ds.data ?? []) as { points: number }[]).reduce((n, r) => n + (r.points ?? 0), 0) + ((cx.data as { tenths?: number } | null)?.tenths ?? 0) / 10));
    setLoadedFor(s.user.id);
  }, []);

  useEffect(() => { if (accountsEnabled) void refresh(); }, [session?.user.id, refresh]);

  const signOut = useCallback(async () => { markSignedOut(); await db().auth.signOut(); setProfile(null); setHome(null); setBalance(0); setLoose(0); setPoints(0); setLoot({}); offerAtSignOut(); }, []);

  return { session, email: session?.user.email ?? null, loaded, profile, home, septims: septims(balance) + loose, points, loot, pack, refresh, signOut };
}

/** Sends the emailed sign-in link. Null when it went; else a message. */
export async function sendSignInLink(email: string): Promise<string | null> {
  const { error } = await db().auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: isNative() ? NATIVE_AUTH_REDIRECT : window.location.origin + window.location.pathname } });
  if (!error) return null;
  return /rate|seconds|too many/i.test(error.message) ? 'A link was sent a moment ago. Give it a minute, then ask again.' : 'The link could not be sent. Check the address and try again.';
}

/** Signs in with the email and the four-digit hearth number. Null when it worked, else a message. Five wrong tries lock it until it is reset by an emailed link. */
export async function signInWithHearth(email: string, digits: string): Promise<string | null> {
  try {
    const res = await fetch(`${URL}/functions/v1/hearth-sign-in`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON as string, Authorization: `Bearer ${ANON}` }, body: JSON.stringify({ email, digits }) });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; access_token?: string; refresh_token?: string; error?: string; left?: number };
    if (body.ok && body.access_token && body.refresh_token) {
      const { error } = await db().auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
      if (error) return 'Signing in did not go through. Try again.';
      offerFaceId(email, `serf-${digits}`); // in the app, asks whether to use Face ID next time
      void claimSession();
      return null;
    }
    if (body.error === 'locked') return 'Too many wrong tries: this account is locked. Write to support@eldermaps.com and we will unlock it.';
    if (body.error === 'wrong') return `That email and number do not match.${typeof body.left === 'number' && body.left > 0 ? ` ${body.left} ${body.left === 1 ? 'try' : 'tries'} left.` : ''}`;
    return 'Signing in did not go through. Check your connection and try again.';
  } catch { return 'Signing in did not go through. Check your connection and try again.'; }
}

/** Signs in with what Face ID (or Touch ID) unlocks for this email. Null when it worked, 'cancelled' when they backed out or the check did not match, else a message. */
export async function signInWithFaceId(email: string): Promise<string | null> {
  const saved = await readFaceId(email);
  if (saved === 'cancelled') return 'cancelled';
  if (!saved) return 'No sign-in is saved for that account on this phone. Enter with your serf number.';
  const digits = /^serf-(\d{4})$/.exec(saved.password)?.[1];
  if (!digits) { await forgetFaceId(email); return 'That saved sign-in no longer works. Enter with your email and serf number.'; }
  const problem = await signInWithHearth(saved.email, digits);
  if (problem && /do not match/.test(problem)) { await forgetFaceId(email); return 'That saved sign-in no longer works. Enter with your email and serf number.'; }
  return problem;
}

/** Saves the character and the home, then sets the hearth password from the saved number. Null when it all went; else a message. */
export async function saveSetup(userId: string, p: { characterName: string; characterType: string; characterSex: 'm' | 'f'; sigilCity: string; sigilIso: string; address: string; lat: number; lng: number; placeId?: string; /** The metro the home address stands in. */ homeMetro?: string | null; hearthNumber: number }): Promise<string | null> {
  const prof = await db().from('profiles').upsert({ user_id: userId, character_name: p.characterName, character_type: p.characterType, character_sex: p.characterSex, sigil_city: p.sigilCity, sigil_iso: p.sigilIso, updated_at: new Date().toISOString() });
  if (prof.error) return prof.error.code === '22023' ? 'That name will show on the leaderboard: choose another.' : prof.error.code === '23505' ? 'That name is taken. Choose another.' : 'The character could not be saved. Try again.';
  const home = await db().from('user_home').upsert({ user_id: userId, address: p.placeId ? p.address : null, lat: p.placeId ? p.lat : null, lng: p.placeId ? p.lng : null, place_id: p.placeId ?? null, home_metro: p.placeId ? (p.homeMetro ?? null) : null, hearth_number: p.hearthNumber, skipped: !p.placeId, updated_at: new Date().toISOString() });
  if (home.error) return home.error.code === '23505' ? `Serf number ${String(p.hearthNumber).padStart(4, '0')} already belongs to someone else. Pick a different number.` : 'The home could not be saved. Try again.';
  const email = (await db().auth.getSession()).data.session?.user.email;
  const { error } = await db().functions.invoke('set-hearth-password', { body: {} });
  if (error) return 'Saved, but the number could not be set as your password. Open the account again to retry.';
  // setting the password ends every session of the account, this one too: sign straight back in with the new number
  return email ? signInWithHearth(email, String(p.hearthNumber).padStart(4, '0')) : null;
}

// ---- discoveries ----

/** The ids of the places this person has discovered (kept on the account, so they follow them to any device). */
export async function loadFound(userId: string): Promise<string[]> {
  const { data } = await db().from('found_places').select('place_id').eq('user_id', userId);
  return ((data ?? []) as { place_id: string }[]).map((r) => r.place_id);
}

/** Tells the server a place was reached on foot: it checks the position, records the discovery and answers with the points it added. Null if it could not be recorded. */
export async function reportDiscovery(userId: string, spot: { id: string; name: string; real: string; lat: number; lng: number; kind?: string }, here: { lat: number; lng: number }, metroId?: string, gazetteer?: string): Promise<{ added: number; total: number; loot?: Record<string, number> | null; septims?: number } | null> {
  const kept = await db().from('found_places').upsert({ user_id: userId, place_id: spot.id, name: spot.name, old_name: spot.real !== spot.name ? spot.real : null, lat: spot.lat, lng: spot.lng }, { onConflict: 'user_id,place_id', ignoreDuplicates: true });
  void kept;
  const { data, error } = await db().functions.invoke('report-discovery', { body: { placeId: spot.id, lat: spot.lat, lng: spot.lng, userLat: here.lat, userLng: here.lng, ...(metroId ? { metroId, points: spot.kind === 'crest' ? 50 : 30 } : {}), ...(gazetteer ? { gazetteer } : {}) } });
  return error || !data ? null : (data as { added: number; total: number; loot?: Record<string, number> | null });
}

/** Deletes the account and everything tied to it. The server needs the word DELETE and the serf number. Null when it is gone; else a message. */
export async function deleteAccount(serf: string): Promise<string | null> {
  const { data, error } = await db().functions.invoke('delete-account', { body: { confirm: 'DELETE', serf } });
  if (!error && (data as { ok?: boolean } | null)?.ok) { await forgetFaceId(); await db().auth.signOut(); return null; }
  let reason = 'server';
  const response = (error as { context?: Response } | null)?.context;
  if (response) { try { reason = ((await response.json()) as { error?: string }).error ?? 'server'; } catch { /* no body */ } }
  return reason === 'wrong_serf' ? 'THAT IS NOT YOUR SERF NUMBER.' : 'THE ACCOUNT COULD NOT BE DELETED. TRY AGAIN IN A MOMENT.';
}

/** The app was opened by the sign-in email's link (com.eldermaps.app://auth#access_token=...): finish signing in with it. */
export async function completeSignInFromUrl(url: string): Promise<boolean> {
  if (!url.startsWith(NATIVE_AUTH_REDIRECT) && !url.startsWith(APP_SCHEME)) return false;
  const hash = new URLSearchParams(url.includes('#') ? url.slice(url.indexOf('#') + 1) : '');
  const query = new URLSearchParams(url.includes('?') ? url.slice(url.indexOf('?') + 1).split('#')[0] : '');
  const access = hash.get('access_token');
  const refresh = hash.get('refresh_token');
  if (access && refresh) {
    const { error } = await db().auth.setSession({ access_token: access, refresh_token: refresh });
    if (!error) void claimSession();
    return !error;
  }
  const code = query.get('code');
  if (code) {
    const { error } = await db().auth.exchangeCodeForSession(code);
    if (!error) void claimSession();
    return !error;
  }
  return false;
}

/** Makes a glimpsed address the home hearth. Null when it was done; else a message. */
export async function setHearth(placeId: string): Promise<string | null> {
  const { data, error } = await db().functions.invoke('set-hearth', { body: { placeId } });
  if (!error && (data as { ok?: boolean } | null)?.ok) return null;
  let reason = 'failed';
  const response = (error as { context?: Response } | null)?.context;
  if (response) { try { reason = ((await response.json()) as { error?: string }).error ?? 'failed'; } catch { /* no body */ } }
  return reason === 'not_glimpsed' ? 'GLIMPSE THE ADDRESS FIRST.' : 'THE HEARTH COULD NOT BE SET. TRY AGAIN IN A MOMENT.';
}

/** The welcome gift of 500 septims for being signed in from the phone app: in the app it is claimed (once per person, the server checks); on the website it only asks whether it is still waiting. */
export async function welcomeBonus(): Promise<{ granted: boolean; waiting: boolean; septims?: number }> {
  const action = isNative() ? 'claim' : 'status';
  const device = action === 'claim' ? await deviceId() : null;
  const { data, error } = await db().functions.invoke('welcome-bonus', { body: { action, device }, headers: isNative() ? { 'x-client-info': `eldermaps-app-${platform()}` } : undefined });
  if (error || !data) return { granted: false, waiting: false };
  if (action === 'claim') return { granted: data.granted === true, waiting: false, septims: data.septims as number | undefined };
  return { granted: false, waiting: data.claimed === false };
}

/** One device at a time: signing in here signs every other device of this account out (their sessions end on the server; they notice within a minute, or when they are opened). */
export async function claimSession(): Promise<void> {
  try {
    // the account the reviewers use may be signed in on several devices at once
    const { data } = await db().auth.getSession();
    if (data.session?.user.email?.toLowerCase() === 'welpcustomer@yahoo.com') return;
    await db().auth.signOut({ scope: 'others' });
  } catch { /* the other devices are signed out the next time they are checked */ }
}
/** Is this device's session still alive on the server? Only a refusal from the server ends it here (no connection is not a sign-out); it says so with an 'em-session-ended' event. */
export async function checkSessionAlive(): Promise<void> {
  void import('./partnerLink').then((m) => m.syncPartner());
  const { data } = await db().auth.getSession();
  if (!data.session) return;
  const { error } = await db().auth.getUser();
  const status = (error as { status?: number } | null)?.status;
  if (error && (status === 401 || status === 403 || /session.*(not found|missing|invalid)|invalid.*(jwt|token)/i.test(error.message))) {
    await db().auth.signOut({ scope: 'local' });
    window.dispatchEvent(new CustomEvent('em-session-ended'));
  }
}

/** Keeps a place on the account's list of found places (the traveller's own hearths are theirs: never "undiscovered"). */
export async function keepFound(userId: string, place: { id: string; name: string; lat: number; lng: number }): Promise<void> {
  await db().from('found_places').upsert({ user_id: userId, place_id: place.id, name: place.name, old_name: null, lat: place.lat, lng: place.lng }, { onConflict: 'user_id,place_id', ignoreDuplicates: true });
}
