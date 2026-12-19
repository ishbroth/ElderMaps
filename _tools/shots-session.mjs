// A signed-in session for the screenshot browser: signs in once from here (the dev server's address is not allowed by the sign-in function), and returns what the page keeps in localStorage.
// The email and the four digits come from EM_EMAIL and EM_DIGITS in the environment (never written to a file).
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY;
export async function sessionItem() {
  const r = await fetch(`${URL_}/functions/v1/hearth-sign-in`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ email: process.env.EM_EMAIL, digits: process.env.EM_DIGITS }) });
  const j = await r.json(); if (!j.ok) throw new Error('sign-in failed');
  const u = await (await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${j.access_token}` } })).json();
  const ref = new globalThis.URL(URL_).hostname.split('.')[0];
  return { key: `sb-${ref}-auth-token`, value: JSON.stringify({ access_token: j.access_token, refresh_token: j.refresh_token, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3500, user: u }) };
}
