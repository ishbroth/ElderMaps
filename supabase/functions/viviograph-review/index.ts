// A Viviograph that failed all its tries is HELD: the neighbourhood is closed to buyers and the owner is emailed the failed pictures, to choose one of them or ask for another go.
// The hold is a file in the private bucket (renders/holds/<dir>.json), written by the renderer (_tools/render-worker.mjs).
// POST { action: 'held', dir }                        (service key only: the renderer)  ->  { sent }        the letter to the owner
// POST { action: 'view', dir, token }                 ->  { name, status, attempts: [{ n, why, url }] }
// POST { action: 'decide', dir, token, choice }       choice 1 | 2 | 3 | 'none'        ->  { ok }           the renderer places the chosen picture, or paints again
// The buttons in the letter open eldermaps.com/review.html, and only a press on that page decides anything (mail scanners open links by themselves).
// Secrets: ADMIN_EMAIL (who is written to), RESEND_API_KEY, RESEND_FROM; GITHUB_DISPATCH_TOKEN wakes the renderer at once when set.
// Deploy: supabase functions deploy viviograph-review --no-verify-jwt

import { corsHeaders, reply, serviceClient } from '../_shared/common.ts';
import { sendMail } from '../_shared/mail.ts';

interface Hold { dir: string; name: string; unlockKey: string; token: string; status: 'held' | 'decided' | 'resolved'; attempts: { n: number; why: string; full: string; preview: string }[] }

const load = async (dir: string): Promise<Hold | null> => {
  const { data } = await serviceClient().storage.from('renders').download(`holds/${dir}.json`);
  if (!data) return null;
  try { return JSON.parse(await data.text()) as Hold; } catch { return null; }
};
const save = (h: Hold) => serviceClient().storage.from('renders').upload(`holds/${h.dir}.json`, new Blob([JSON.stringify(h)], { type: 'application/json' }), { upsert: true, contentType: 'application/json' });
const link = async (path: string): Promise<string> => (await serviceClient().storage.from('renders').createSignedUrl(path, 60 * 60 * 24 * 365)).data?.signedUrl ?? '';
const clean = (s: string): string => s.replace(/[<>&"]/g, '').slice(0, 200);

/** Only a service key may call refund_gazetteer (asked about nobody, it changes nothing). */
async function fromService(req: Request): Promise<boolean> {
  const key = req.headers.get('apikey') ?? '';
  if (!key) return false;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/refund_gazetteer`, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) },
    body: JSON.stringify({ p_user: '00000000-0000-0000-0000-000000000000', p_unlock_key: '' }),
  });
  return r.ok;
}

async function write(h: Hold): Promise<boolean> {
  const to = Deno.env.get('ADMIN_EMAIL');
  if (!to) return false;
  const page = (c: string) => `https://eldermaps.com/review.html?dir=${encodeURIComponent(h.dir)}&t=${h.token}&c=${c}`;
  const button = (c: string, label: string) => `<a href="${page(c)}" style="display:inline-block;background:#2f2316;color:#f2e6c4;text-decoration:none;font-weight:bold;letter-spacing:2px;padding:12px 24px;border:2px solid #b48a3c;border-radius:3px;">${label}</a>`;
  const shown: string[] = [];
  for (const a of h.attempts) shown.push(`<b>${a.n}.</b> Refused for: ${clean(a.why)}<br><img src="${await link(a.preview)}" width="460" style="display:block;width:100%;height:auto;margin:8px 0;border:1px solid #5a4128;">${button(String(a.n), 'CHOOSE ' + a.n)}`);
  return sendMail(to, `Viviograph held: ${clean(h.name)} (choose 1, 2 or 3)`, {
    heading: `${clean(h.name)} failed every try`,
    paragraphs: ['The buyer has their septims back, and this neighbourhood is closed to new purchases until you decide. Choose the picture to put in the game, or ask for another go.', ...shown, `None good enough? ${button('none', 'PAINT IT AGAIN')}`],
    small: [h.dir],
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const { action, dir, token, choice } = (await req.json().catch(() => ({}))) as { action?: string; dir?: string; token?: string; choice?: string };
  if (typeof dir !== 'string' || !/^[a-z0-9-]+$/.test(dir)) return reply(req, { error: 'bad request' }, 400);
  const h = await load(dir);
  if (action === 'held') {
    if (!(await fromService(req))) return reply(req, { error: 'not allowed' }, 401);
    return reply(req, { sent: h ? await write(h) : false });
  }
  if (!h || typeof token !== 'string' || token !== h.token) return reply(req, { error: 'This link is no longer good.' }, 403);
  if (action === 'view') return reply(req, { name: h.name, status: h.status, attempts: await Promise.all(h.attempts.map(async (a) => ({ n: a.n, why: a.why, url: await link(a.preview) }))) });
  if (action === 'decide') {
    if (h.status !== 'held') return reply(req, { error: 'This one has already been decided.' }, 409);
    const pick = String(choice);
    if (pick !== 'none' && !h.attempts.some((a) => String(a.n) === pick)) return reply(req, { error: 'no such picture' }, 400);
    const { data, error } = await serviceClient().from('render_jobs').update({ status: 'queued', attempt: 0, last_note: `review:${pick}`, updated_at: new Date().toISOString() }).eq('unlock_key', h.unlockKey).select('id');
    if (error || !data?.length) return reply(req, { error: 'The order could not be queued.' }, 500);
    h.status = 'decided';
    await save(h);
    const gh = Deno.env.get('GITHUB_DISPATCH_TOKEN');
    if (gh) { try { await fetch('https://api.github.com/repos/ishbroth/ElderMaps/actions/workflows/render-worker.yml/dispatches', { method: 'POST', headers: { Authorization: `Bearer ${gh}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ElderMaps-review' }, body: JSON.stringify({ ref: 'main' }), signal: AbortSignal.timeout(6000) }); } catch { /* the timer will pick it up */ } }
    return reply(req, { ok: true });
  }
  return reply(req, { error: 'bad action' }, 400);
});
