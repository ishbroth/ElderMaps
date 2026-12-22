// The sign-up and sign-in emails Supabase Auth sends (through Resend), made from the same parchment look as every other ElderMaps email (supabase/functions/_shared/mail.ts).
//   node _tools/make-email-templates.mjs  -> supabase/templates/confirmation.html, magic_link.html     (applied with _tools/push-email-templates.sh)
import fs from 'node:fs';
import path from 'node:path';
import { mailHtml } from '../supabase/functions/_shared/mail.ts';
const OUT = path.resolve(import.meta.dirname, '..', 'supabase', 'templates');
const URL = '{{ .ConfirmationURL }}';
fs.writeFileSync(path.join(OUT, 'confirmation.html'), mailHtml({
  heading: 'Welcome to ElderMaps, wanderer.',
  paragraphs: ['Your world is about to be torn through the planes of Oblivion and into the realm of Earthriel. Confirm your email to claim your hearth and your name in the ledger.'],
  button: { label: 'CONFIRM MY EMAIL', url: URL },
  small: ['Did not ask for this? You can ignore this email, and nothing will happen.'],
}));
fs.writeFileSync(path.join(OUT, 'magic_link.html'), mailHtml({
  heading: 'The gates are open.',
  paragraphs: ['Follow the link below on this device to enter ElderMaps. If you forgot your four-digit hearth number, this is also how you choose a new one: your places, ledger and septims stay exactly as they are.'],
  button: { label: 'ENTER THE REALM', url: URL },
  small: ['Did not ask for this? You can ignore this email: nothing changes unless you open the link.'],
}));
console.log('templates written');
