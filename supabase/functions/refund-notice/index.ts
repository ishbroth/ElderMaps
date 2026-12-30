// Tells a buyer, in the realm's own voice, that their Viviograph could not be made and their septims are back. Called by the renderer (_tools/render-worker.mjs) right after
// refund_gazetteer gives the purchase back, and by nothing else: the caller must hold the service key.
// POST { user, name, why }  ->  { sent: boolean }      why: 'mead' (the pictures were made and refused) or 'wells' (a paid service stopped: nothing could be painted)
// Deploy: supabase functions deploy refund-notice --no-verify-jwt

import { reply, serviceClient } from '../_shared/common.ts';
import { sendMail, type MailParts } from '../_shared/mail.ts';

/** True when the caller's key is a service key: only such a key may call refund_gazetteer (asked about nobody, it changes nothing). */
async function fromService(req: Request): Promise<boolean> {
  const key = req.headers.get('apikey') ?? '';
  if (!key) return false;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/refund_gazetteer`, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) },
    body: JSON.stringify({ p_user: '00000000-0000-0000-0000-000000000000', p_unlock_key: '' }),
  });
  return r.ok;
}

const letter = (place: string): MailParts => ({
  heading: 'By word of the Cartographers’ Guild',
  paragraphs: [
    'Hail, wanderer.',
    `It grieves us to send word that the Viviograph of <b>${place}</b> could not be finished. The deep wells of magicka that feed our enchanted engines have run all but dry, and our cartographers’ quills fell still before the work was worthy of your eyes. We will not hand you a half-wrought map.`,
    'Your septims have been returned to your purse, every last one. Nothing is owed.',
    'Give the wells a little while to fill again, then return to that quarter and commission it anew. May your roads run clear and your lantern never gutter.',
    '<i>The Cartographers of Earthriel</i>',
  ],
  button: { label: 'ENTER THE REALM', url: 'https://eldermaps.com' },
  small: ['If the wells fail you a second time, write to support@eldermaps.com.'],
});

/** The pictures were painted and none was good enough: the quarter is closed until the owner has mended it. */
const meadLetter = (place: string): MailParts => ({
  heading: 'By word of the Cartographers’ Guild',
  paragraphs: [
    'Hail, wanderer.',
    `Our scribes imbibed a tad too much mead last night, and hence your Viviograph of <b>${place}</b> did not materialise properly. We will not hand you a half-wrought map.`,
    'Your septims have been returned to your purse, every last one. Nothing is owed.',
    'That quarter is closed to new commissions while our scribes sleep it off and mend their work. Look in on it again in a day or two. May your roads run clear and your lantern never gutter.',
    '<i>The Cartographers of Earthriel</i>',
  ],
  button: { label: 'ENTER THE REALM', url: 'https://eldermaps.com' },
  small: ['Questions? Write to support@eldermaps.com.'],
});

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  if (!(await fromService(req))) return reply(req, { error: 'not allowed' }, 401);
  const { user, name, why } = (await req.json().catch(() => ({}))) as { user?: unknown; name?: unknown; why?: unknown };
  if (typeof user !== 'string') return reply(req, { error: 'no user' }, 400);
  const { data } = await serviceClient().auth.admin.getUserById(user);
  const to = data?.user?.email;
  if (!to) return reply(req, { sent: false });
  const place = (typeof name === 'string' && name ? name : 'your neighbourhood').replace(/[<>&"]/g, '').slice(0, 80);
  const sent = why === 'mead' ? await sendMail(to, 'Our scribes had too much mead: your septims are returned', meadLetter(place)) : await sendMail(to, 'The wells of magicka ran dry: your septims are returned', letter(place));
  return reply(req, { sent });
});
