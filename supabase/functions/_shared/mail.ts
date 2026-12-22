// ElderMaps' emails: one parchment look for all of them (the welcome, the link welcome, and the sign-up and sign-in emails that Supabase Auth sends through Resend: those are generated from this same
// look by _tools/make-email-templates.mjs into supabase/templates/). The header pictures are public/email/wordmark.png and tagline.png on eldermaps.com.
const SITE = 'https://eldermaps.com';
const INK = '#2f2316', DIM = '#6b563a', PARCH = '#e8d8ac', LINE = '#5a4128', GOLD = '#b48a3c';

export interface MailParts { heading?: string; paragraphs: string[]; button?: { label: string; url: string }; small?: string[] }

/** The whole email as HTML (a button's url may be a Supabase template tag such as {{ .ConfirmationURL }}). */
export function mailHtml(p: MailParts): string {
  const serif = "Georgia,'Times New Roman',serif";
  const paras = p.paragraphs.map((t) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;">${t}</p>`).join('\n    ');
  const head = p.heading ? `<p style="margin:0 0 14px;font-size:20px;line-height:1.3;font-weight:bold;letter-spacing:.04em;">${p.heading}</p>\n    ` : '';
  const btn = p.button ? `<p style="margin:6px 0 22px;"><a href="${p.button.url}" style="display:inline-block;background:${INK};color:#f2e6c4;text-decoration:none;font-family:${serif};font-weight:bold;letter-spacing:3px;padding:12px 24px;border-radius:3px;border:2px solid ${GOLD};">${p.button.label}</a></p>\n    ` : '';
  const fall = p.button && p.button.url.includes('{{') ? `<p style="margin:0 0 6px;font-size:12px;color:${DIM};line-height:1.5;">If the button does not work, copy this link into your browser:<br><span style="word-break:break-all;">${p.button.url}</span></p>\n    ` : '';
  const small = (p.small ?? []).map((t) => `<p style="margin:14px 0 0;font-size:12px;color:${DIM};line-height:1.5;">${t}</p>`).join('\n    ');
  return `<div style="background:#1b140d;padding:28px 12px;font-family:${serif};">
  <div style="max-width:520px;margin:0 auto;background:${PARCH};border:2px solid ${LINE};border-radius:6px;padding:28px;color:${INK};">
    <p style="margin:0;line-height:0;text-align:center;"><img src="${SITE}/email/wordmark.png" width="464" height="65" alt="ELDERMAPS" style="display:block;border:0;width:100%;max-width:464px;height:auto;font-family:${serif};font-size:30px;font-weight:bold;letter-spacing:6px;color:${INK};"></p>
    <p style="margin:0 0 18px;line-height:0;text-align:center;"><img src="${SITE}/email/tagline.png" width="464" height="32" alt="Traversing the Realm of Earthriel" style="display:block;border:0;width:100%;max-width:464px;height:auto;font-family:${serif};font-style:italic;font-size:15px;color:${DIM};"></p>
    <p style="margin:0 0 18px;text-align:center;font-size:14px;color:${GOLD};letter-spacing:.6em;line-height:1;">&#9670; &#9670; &#9670;</p>
    ${head}${paras}
    ${btn}${fall}${small}
    <p style="margin:18px 0 0;font-size:12px;color:${DIM};line-height:1.5;">ElderMaps is an unofficial fan project.</p>
  </div>
</div>`;
}

/** The same email as plain text (for mail programs that show no pictures). */
export function mailText(p: MailParts): string {
  const strip = (h: string): string => h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '');
  return [p.heading ? strip(p.heading) : '', ...p.paragraphs.map(strip), p.button ? `${strip(p.button.label)}: ${p.button.url}` : '', ...(p.small ?? []).map(strip), 'ElderMaps is an unofficial fan project.'].filter(Boolean).join('\n\n') + '\n';
}

/** Sends one email through Resend (needs RESEND_API_KEY and RESEND_FROM). True when it was accepted. */
export async function sendMail(to: string, subject: string, p: MailParts): Promise<boolean> {
  const key = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('RESEND_FROM');
  if (!key || !from) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to, subject, html: mailHtml(p), text: mailText(p) }), signal: AbortSignal.timeout(12000) });
    return r.ok;
  } catch { return false; }
}

/** The welcome to a new wanderer. */
export const WELCOME: MailParts = {
  heading: 'Welcome to ElderMaps, wanderer.',
  paragraphs: [
    'Your world has been torn through the planes of Oblivion and into the realm of Earthriel. Every street, river and crumbling corner of every city is now a land of legend, and the gates stand open at the end of your block.',
    'Ride out, glimpse the places you pass, clear them of their guardians, raise a hearth of your own, and commission the cartographers to paint your streets in the Gazetteer. The realm will remember every step.',
  ],
  button: { label: 'ENTER THE REALM', url: SITE },
  small: ['Questions, or lost on the road? Write to support@eldermaps.com.'],
};

/** The welcome when an account is linked from WastelandMaps. */
export const WELCOME_LINKED: MailParts = {
  heading: 'Welcome to ElderMaps: your account is linked.',
  paragraphs: [
    'Your account was made from your WastelandMaps account, with the same email and the same four-digit number. The places you have already found there are marked as discovered here; their experience points are yours the first time you glimpse and clear them.',
    'You can change your number in either game at any time.',
  ],
  button: { label: 'ENTER THE REALM', url: SITE },
  small: ['If you did not do this, write to support@eldermaps.com.'],
};
