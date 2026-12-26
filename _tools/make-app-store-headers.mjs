// The App Store header images (wide banners): the Realm's map of the San Francisco area behind (its shields and icons), the New York render on the right with a dragon of the game breathing fire on it
// from far off, a stack of two phone scenes in the lower left (the Town Atlas of San Francisco, and a journey along its roads with the pulse of blue light), and the ELDERMAPS wordmark with the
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

const MAP = await jpeg(path.join(ART, 'map-uk.png'));
const EIFFEL = (h) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(h / 2)}" height="${h}" viewBox="0 0 100 200"><g fill="#8a6f62" opacity="0.88"><path d="M8 200C22 150 34 110 42 70L46 40 48 8 50 0 52 8 54 40 58 70C66 110 78 150 92 200L80 200C72 172 64 158 50 158 36 158 28 172 20 200Z"/><rect x="30" y="104" width="40" height="6"/><rect x="36" y="64" width="28" height="5"/><rect x="44" y="30" width="12" height="4"/><rect x="18" y="150" width="64" height="4"/><path d="M40 70L60 110M60 70L40 110M34 110L66 154M66 110L34 154" stroke="#9a7f70" stroke-width="1.6" fill="none"/></g></svg>`);
const NYC_BUF = await sharp(path.join(ART, 'nyc-dragon.png')).composite([{ input: await sharp(EIFFEL(200)).blur(0.3).toBuffer(), left: 1215, top: 805 }]).jpeg({ quality: 92 }).toBuffer();
const NYC = `data:image/jpeg;base64,${NYC_BUF.toString('base64')}`;
const WALL = await jpeg(path.join(ART, 'imperial-wall.png'));
// the two phone scenes, cut to wide pictures (the middle of each)
const NAV = await jpeg(path.join(ART, 'nav-sf.png'), { crop: { left: 0, top: 880, width: 1170, height: 900 } });
const LEG = await jpeg(path.join(ART, 'dragonview-sf.png'));   // (the San Francisco peninsula at the large map's own zoom, DragonView: made by the screenshot rig, 1620 x 980)
const ICON = `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png')).toString('base64')}`;

const fontOf = async (family) => {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' } })).text();
  const latin = css.split('/* ').find((part) => part.startsWith('latin */')) ?? css;
  const url = /https:[^) ]+woff2/.exec(latin)?.[0];
  if (!url) throw new Error('no font url for ' + family);
  return Buffer.from(await (await fetch(url)).arrayBuffer()).toString('base64');
};
const JOST300 = await fontOf('Jost:wght@300');
const JOST400 = await fontOf('Jost:wght@400');

// The writing and the two map cards keep their left-hand layout, nudged in from the edge so the store does not clip them: [left edge, size] as shares of the width / of the full layout.
// (The search results picture is squarer: there the block is sized by width and set half way down.)
const PLACE = { '3840x1646': { left: 0.165, k: 0.9 }, '5244x2950': { left: 0.165, k: 0.9 }, '3840x2560': { left: 0.12, wide: 0.62 } };

/** One header, sized from the height (u = 1% of the height). */
const page = (W, H) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: 'Jost'; font-weight: 300; src: url(data:font/woff2;base64,${JOST300}) format('woff2'); }
@font-face { font-family: 'Jost'; font-weight: 400; src: url(data:font/woff2;base64,${JOST400}) format('woff2'); }
html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #0b0d10; }
:root { --u: ${H / 100}px; }
.map { position: absolute; inset: 0; background: url(${MAP}) center / cover; filter: saturate(1.1) contrast(1.04); }
.shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(8,11,16,0.74) 0%, rgba(8,11,16,0.46) 40%, rgba(8,11,16,0.02) 62%, rgba(8,11,16,0) 70%), linear-gradient(0deg, rgba(8,11,16,0.55), rgba(8,11,16,0) 40%); }
.city { position: absolute; top: 0; right: 0; width: ${Math.max(58, Math.round(H * 1.05 / W * 100 + 16))}%; height: 100%; background: url(${NYC}) 50% 45% / cover; -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 16%); mask-image: linear-gradient(90deg, transparent 0%, #000 16%); }
.brand { position: absolute; left: 6%; top: calc(var(--u) * 9); display: flex; align-items: center; gap: calc(var(--u) * 3.2); }
.brand img { width: calc(var(--u) * 15); height: calc(var(--u) * 15); border-radius: 22%; box-shadow: 0 0 calc(var(--u) * 3) rgba(0,0,0,0.6); }
.brand h1 { margin: 0; font: 300 calc(var(--u) * 10.5) 'Jost', sans-serif; letter-spacing: 0.34em; color: #f2f2ee; text-shadow: 0 calc(var(--u) * 0.5) calc(var(--u) * 2.4) rgba(0,0,0,0.85); }
.tag { position: absolute; left: 6%; top: calc(var(--u) * 27); font: 400 calc(var(--u) * 3.6) 'Jost', sans-serif; white-space: nowrap; text-transform: uppercase; letter-spacing: 0.36em; color: #e6e1cf; text-shadow: 0 calc(var(--u) * 0.4) calc(var(--u) * 2) rgba(0,0,0,0.85); }
.card { position: absolute; border: calc(var(--u) * 0.45) solid #f1e4bd; border-radius: calc(var(--u) * 1.4); box-shadow: 0 calc(var(--u) * 1.6) calc(var(--u) * 4.5) rgba(0,0,0,0.7); background-size: cover; background-position: center; }
.legend { left: 6%; bottom: calc(var(--u) * 6); width: calc(var(--u) * 72); height: calc(var(--u) * 48); background-image: url(${LEG}); }
.nav { left: calc(6% + var(--u) * 42); bottom: calc(var(--u) * 3); width: calc(var(--u) * 46); height: calc(var(--u) * 35.4); background-image: url(${NAV}); }
.wall { position: absolute; top: 0; right: 0; height: 100%; width: ${Math.round(H * 0.34 / W * 100)}%; background: url(${WALL}) 70% 50% / cover; -webkit-mask-image: radial-gradient(ellipse 100% 56% at 0% 50%, transparent 0%, transparent 54%, rgba(0,0,0,0.6) 78%, #000 96%), linear-gradient(90deg, transparent 0%, #000 38%); -webkit-mask-composite: source-in; mask-image: radial-gradient(ellipse 100% 56% at 0% 50%, transparent 0%, transparent 54%, rgba(0,0,0,0.6) 78%, #000 96%), linear-gradient(90deg, transparent 0%, #000 38%); mask-composite: intersect; }
.wallshade { position: absolute; top: 0; right: 0; height: 100%; width: ${Math.round(H * 0.36 / W * 100)}%; background: radial-gradient(ellipse 100% 56% at 0% 50%, rgba(6,8,12,0) 0%, rgba(6,8,12,0) 54%, rgba(6,8,12,0.5) 90%); -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 45%); mask-image: linear-gradient(90deg, transparent 0%, #000 45%); pointer-events: none; }
.block { position: absolute; inset: 0; }
.eart { color: #000; text-shadow: 0 0 calc(var(--u) * 1.2) rgba(255,246,220,0.75), 0 0 calc(var(--u) * 0.4) rgba(255,246,220,0.9); }
.cap { position: absolute; font: 400 calc(var(--u) * 2.1) 'Jost', sans-serif; letter-spacing: 0.28em; color: #f6ecce; text-shadow: 0 0 calc(var(--u) * 1) #000; }
${H === 2560 ? '.city { top: 24%; right: -13%; height: 76%; -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 22%), linear-gradient(180deg, transparent 0%, #000 24%); -webkit-mask-composite: source-in; mask-image: linear-gradient(90deg, transparent 0%, #000 22%), linear-gradient(180deg, transparent 0%, #000 24%); mask-composite: intersect; } .shade { background: linear-gradient(180deg, rgba(8,11,16,0.78) 0%, rgba(8,11,16,0.55) 24%, rgba(8,11,16,0) 46%), linear-gradient(90deg, rgba(8,11,16,0.74) 0%, rgba(8,11,16,0.46) 40%, rgba(8,11,16,0) 70%); }' : ''}
</style>
<div class="map"></div><div class="shade"></div><div class="city"></div><div class="wallshade"></div><div class="wall"></div>
<div class="block"><div class="brand"><img src="${ICON}"><h1>ELDERMAPS</h1></div>
<div class="tag">Traversing the Realm of <span class="eart">Earthriel</span></div>
<div class="card legend"></div><div class="card nav"></div></div>`;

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
  // the block is measured, then nudged right (and tightened a little)
  await send('Runtime.evaluate', { expression: `(() => { const p = ${JSON.stringify(PLACE[W + 'x' + H])}, b = document.querySelector('.block'), r = ['.brand img', '.brand h1', '.tag', '.legend', '.nav'].map((q) => document.querySelector(q).getBoundingClientRect()); const x0 = Math.min(...r.map((a) => a.left)), x1 = Math.max(...r.map((a) => a.right)), y0 = Math.min(...r.map((a) => a.top)), y1 = Math.max(...r.map((a) => a.bottom)); const y = (y0 + y1) / 2, k = p.k || (p.wide * ${W}) / (x1 - x0), to = p.wide ? ${H} / 2 : y; b.style.transformOrigin = x0 + 'px ' + y + 'px'; b.style.transform = 'translate(' + (p.left * ${W} - x0) + 'px,' + (to - y) + 'px) scale(' + k + ')'; })()` });
  await wait(1500);
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, file), Buffer.from(shot.data, 'base64'));
  ws.close(); chrome.kill(); await wait(1500);
}
await render(3840, 1646, 'eldermaps-header-3840x1646.png');
await render(5244, 2950, 'eldermaps-header-5244x2950.png');
await render(3840, 2560, 'eldermaps-search-results-3840x2560.png');
fs.rmSync(path.join(OUT, '_page.html'), { force: true });
console.log('done');
