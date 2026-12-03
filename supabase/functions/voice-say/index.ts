// The spoken lines of the road's guide for the races whose voices a phone cannot make: a cloud voice says the line in that land's accent and kept for everyone (a line said once is never made twice).
//
// POST { race, text }  ->  { url }   (a link, good for an hour, to the spoken line)  |  { error }
// Only for those who own the voice pack. Deploy: supabase functions deploy voice-say

import { callerId, corsHeaders, reply, serviceClient } from '../_shared/common.ts';

/** How each race speaks: the cloud voice used, and how it is told to sound. */
const STYLES: Record<string, { voice: string; style: string }> = {
  nord: { voice: 'Charon', style: 'Say in a very deep, booming, resonant bass voice with a slight Swedish accent, slowly and commandingly, like a proud warrior of the far north' },
  redguard: { voice: 'Orus', style: 'Say with a warm, rich North African and Arabian accent (like a proud desert warrior from Morocco or Egypt), swift, confident and melodic' },
  altmer: { voice: 'Aoede', style: 'Say in a soft, dreamy, ethereal, angelic woman\'s voice, airy and melodious, serene, as if sung by a golden spirit, with a faint echoing shimmer' },
  khajiit: { voice: 'Achird', style: 'Say in a smooth, languid, sly feline voice with a low purring rumble in the throat, rolling the r sounds, friendly and a little mischievous' },
  argonian: { voice: 'Gacrux', style: 'Say in a low, raspy, slow reptilian voice, with a soft snake-like hissing on the s sounds' },
  orsimer: { voice: 'Algenib', style: 'Say in a very deep, gravelly, booming growl, like a huge orc warrior, guttural and heavy, slowly, with a snarl' },
};

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** The words as they are given to the voice: a Khajiit purrs now and then, an Argonian hisses on its s sounds. */
function dressed(race: string, text: string): string {
  if (race === 'khajiit') return (hash(text) % 3 === 0 ? 'Mrrrrr. ' : '') + text.replace(/\br/gi, (m) => m + 'r');
  if (race === 'argonian') return text.replace(/\b(\w*?)s(\w*)\b/gi, (m, a: string, b: string) => (hash(m) % 2 === 0 ? `${a}ss${b}` : m)).replace(/(\w)s\b/g, '$1ss');
  return text;
}

/** 16-bit mono PCM at 24 kHz as a WAV file. */
function wav(pcm: Uint8Array, rate = 24000): Uint8Array {
  const out = new Uint8Array(44 + pcm.length), v = new DataView(out.buffer);
  const tag = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  tag(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tag(36, 'data'); v.setUint32(40, pcm.length, true); out.set(pcm, 44);
  return out;
}
const unb64 = (b: string): Uint8Array => { const bin = atob(b); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  const user = await callerId(req);
  if (!user) return reply(req, { error: 'sign_in' }, 401);
  const b = (await req.json().catch(() => ({}))) as { race?: string; text?: string };
  const race = String(b.race ?? ''), text = String(b.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 240);
  const st = STYLES[race];
  if (!st || text.length < 2) return reply(req, { error: 'bad_line' }, 400);
  const db = serviceClient();
  const { data: owned } = await db.from('voice_unlocks').select('voice_id').eq('user_id', user).eq('voice_id', 'all').maybeSingle();
  if (!owned) return reply(req, { error: 'locked' }, 403);

  const path = `voice/${race}-${hash(text).toString(16)}${hash(text + race).toString(16)}.wav`;
  const have = await db.storage.from('renders').createSignedUrl(path, 3600);
  if (!have.error && have.data) return reply(req, { url: have.data.signedUrl });

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return reply(req, { error: 'unavailable' }, 503);
  const model = Deno.env.get('GEMINI_TTS_MODEL') ?? 'gemini-2.5-flash-preview-tts';
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: `${st.style}: ${dressed(race, text)}` }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: st.voice } } } } }),
    });
    if (!res.ok) { console.error('voice-say', res.status, (await res.text()).slice(0, 200)); return reply(req, { error: 'unavailable' }, 502); }
    const body = await res.json();
    const part = (body.candidates?.[0]?.content?.parts ?? []).find((p: { inlineData?: { data?: string } }) => p.inlineData?.data);
    const data = part?.inlineData?.data as string | undefined;
    if (!data) return reply(req, { error: 'unavailable' }, 502);
    const pcm = unb64(data);
    const file = /wav/i.test(part?.inlineData?.mimeType ?? '') ? pcm : wav(pcm);
    const up = await db.storage.from('renders').upload(path, file, { contentType: 'audio/wav', upsert: true });
    if (up.error) return reply(req, { error: 'server' }, 500);
    const signed = await db.storage.from('renders').createSignedUrl(path, 3600);
    return signed.error || !signed.data ? reply(req, { error: 'server' }, 500) : reply(req, { url: signed.data.signedUrl });
  } catch (e) { console.error('voice-say failed', e instanceof Error ? e.message : e); return reply(req, { error: 'unavailable' }, 502); }
});
