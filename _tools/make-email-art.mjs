// The header pictures of ElderMaps' emails (mail programs do not load web fonts, so the wordmark and the tagline are pictures): ELDERMAPS in Cinzel, and the tagline in IM Fell English italic,
// on the emails' parchment, at twice their size.   node _tools/make-email-art.mjs  -> public/email/wordmark.png, tagline.png
import fs from 'node:fs';
import path from 'node:path';
import { launch, wait } from './cdp.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'public', 'email'); fs.mkdirSync(OUT, { recursive: true });
const PARCH = '#e8d8ac';
const page = (w, h, css, text) => `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=IM+Fell+English:ital@1&display=block" rel="stylesheet">
<style>html,body{margin:0;background:${PARCH}}.f{width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;background:${PARCH}}${css}</style><div class="f"><div class="t">${text}</div></div>`;
const jobs = [
  { name: 'wordmark', w: 928, h: 130, text: 'ELDERMAPS', css: ".t{font-family:'Cinzel',serif;font-weight:700;font-size:96px;letter-spacing:.2em;padding-left:.55em;color:#2f2316;text-shadow:0 2px 0 rgba(255,246,214,.7);white-space:nowrap}", wait: "document.fonts.load('700 96px Cinzel')" },
  { name: 'tagline', w: 928, h: 64, text: 'Traversing the Realm of Earthriel', css: ".t{font-family:'IM Fell English',Georgia,serif;font-style:italic;font-size:40px;letter-spacing:.08em;color:#6b563a;white-space:nowrap}", wait: "document.fonts.load('italic 40px \"IM Fell English\"')" },
];
for (const j of jobs) {
  const file = path.join(process.env.TEMP, `em-email-${j.name}.html`); fs.writeFileSync(file, page(j.w, j.h, j.css, j.text));
  const b = await launch({ profile: path.join(process.env.TEMP, 'em-email-' + j.name + '-' + Date.now()) });
  await b.size(j.w, j.h, 1);
  await b.go('file:///' + file.split(String.fromCharCode(92)).join('/'), 30000);
  await b.eval(`${j.wait}.then(() => document.fonts.ready).then(() => true)`).catch(() => {});
  await wait(2500);
  await b.shot(path.join(OUT, j.name + '.png'));
  await b.close();
  console.log('wrote', j.name);
}
