// The App Store header images (wide banners): the Realm's map of the San Francisco area behind (its shields and icons), the New York render on the right with a dragon of the game breathing fire on it
// from far off, a stack of two phone scenes in the lower left (the Town Legend of San Francisco, and a journey along its roads with the pulse of blue light), and the ELDERMAPS wordmark with the
// tagline in the upper left. Made at the two sizes the store asks for (5244 x 2950 and 3840 x 1646) by drawing a web page in headless Chrome.
//   node _tools/store-art.mjs <art folder>          (once: takes the pictures from the running app)
//   node _tools/make-app-store-headers.mjs <art folder> <output folder>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [ART, OUT] = process.argv.slice(2);
if (!ART || !OUT) { console.log('usage: node _tools/make-app-store-headers.mjs <art folder> <output folder>'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '..');
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const jpeg = async (input, opts = {}) => { let img = sharp(input); if (opts.crop) img = img.extract(opts.crop); return `data:image/jpeg;base64,${(await img.jpeg({ quality: 92 }).toBuffer()).toString('base64')}`; };

const MAP = await jpeg(path.join(ART, 'map-sf.png'));
const NYC = await jpeg(path.join(ART, 'nyc-dragon.png'));
// the two phone scenes, cut to wide pictures (the middle of each)
const NAV = await jpeg(path.join(ART, 'nav-sf.png'), { crop: { left: 0, top: 880, width: 1170, height: 900 } });
const LEG = await jpeg(path.join(ART, 'legend-sf.png'), { crop: { left: 0, top: 900, width: 1125, height: 860 } });
const ICON = `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'resources', 'icon-only.png')).toString('base64')}`;

const fontOf = async (family) => {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' } })).text();
  const latin = css.split('/* ').find((part) => part.startsWith('latin */')) ?? css;
  const url = /https:[^) ]+woff2/.exec(latin)?.[0];
  if (!url) throw new Error('no font url for ' + family);
  return Buffer.from(await (await fetch(url)).arrayBuffer()).toString('base64');
};
const CINZEL = await fontOf('Cinzel:wght@700');
const FELL = await fontOf('IM+Fell+English:ital@1');

/** One header, sized from the height (u = 1% of the height); the writing stays well inside the middle, where the store does not crop. */
const page = (W, H) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: 'Cinzel'; font-weight: 700; src: url(data:font/woff2;base64,${CINZEL}) format('woff2'); }
@font-face { font-family: 'IM Fell English'; font-style: italic; src: url(data:font/woff2;base64,${FELL}) format('woff2'); }
html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #0b0d10; }
:root { --u: ${H / 100}px; }
.map { position: absolute; inset: 0; background: url(${MAP}) center / cover; filter: saturate(1.1) contrast(1.04); }
.shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(8,11,16,0.74) 0%, rgba(8,11,16,0.46) 30%, rgba(8,11,16,0.08) 55%, rgba(8,11,16,0) 70%), linear-gradient(0deg, rgba(8,11,16,0.55), rgba(8,11,16,0) 40%); }
.city { position: absolute; top: 0; right: 0; width: ${Math.max(48, Math.round(H * 1.05 / W * 100 + 6))}%; height: 100%; background: url(${NYC}) 50% 45% / cover; -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 30%); mask-image: linear-gradient(90deg, transparent 0%, #000 30%); }
.brand { position: absolute; left: 6%; top: calc(var(--u) * 9); display: flex; align-items: center; gap: calc(var(--u) * 3.2); }
.brand img { width: calc(var(--u) * 15); height: calc(var(--u) * 15); border-radius: 22%; box-shadow: 0 0 calc(var(--u) * 3) rgba(0,0,0,0.6); }
.brand h1 { margin: 0; font: 700 calc(var(--u) * 10.5) 'Cinzel', serif; letter-spacing: 0.17em; color: #f6ecce; text-shadow: 0 calc(var(--u) * 0.5) calc(var(--u) * 2.4) rgba(0,0,0,0.85); }
.tag { position: absolute; left: 6%; top: calc(var(--u) * 27); font: italic 400 calc(var(--u) * 5.4) 'IM Fell English', serif; letter-spacing: 0.06em; color: #ecdcb2; text-shadow: 0 calc(var(--u) * 0.4) calc(var(--u) * 2) rgba(0,0,0,0.85); }
.card { position: absolute; border: calc(var(--u) * 0.45) solid #f1e4bd; border-radius: calc(var(--u) * 1.4); box-shadow: 0 calc(var(--u) * 1.6) calc(var(--u) * 4.5) rgba(0,0,0,0.7); background-size: cover; background-position: center; }
.legend { left: 6%; bottom: calc(var(--u) * 9); width: calc(var(--u) * 62); height: calc(var(--u) * 41.4); background-image: url(${LEG}); }
.nav { left: calc(6% + var(--u) * 34); bottom: calc(var(--u) * 4.5); width: calc(var(--u) * 62); height: calc(var(--u) * 47.7); background-image: url(${NAV}); }
.cap { position: absolute; font: 700 calc(var(--u) * 2.1) 'Cinzel', serif; letter-spacing: 0.28em; color: #f6ecce; text-shadow: 0 0 calc(var(--u) * 1) #000; }
</style>
<div class="map"></div><div class="shade"></div><div class="city"></div>
<div class="brand"><img src="${ICON}"><h1>ELDERMAPS</h1></div>
<div class="tag">Traversing the Realm of Earthriel</div>
<div class="card legend"></div><div class="card nav"></div>`;

async function render(W, H, file) {
  const port = 9800 + Math.floor(Math.random() * 150);
  const profile = path.join(process.env.TEMP, 'em-hdr-' + Date.now());
  const chrome = spawn(CH, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const html = path.resolve(OUT, '_page.html'); fs.writeFileSync(html, page(W, H));
  await send('Page.navigate', { url: 'file:///' + html.replace(/\\/g, '/') });
  await wait(9000);
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, file), Buffer.from(shot.data, 'base64'));
  ws.close(); chrome.kill(); await wait(1500);
}
await render(3840, 1646, 'eldermaps-header-3840x1646.png');
await render(5244, 2950, 'eldermaps-header-5244x2950.png');
fs.rmSync(path.join(OUT, '_page.html'), { force: true });
console.log('done');
