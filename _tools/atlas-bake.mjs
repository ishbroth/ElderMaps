// Bakes the Town Atlas world layer of one area into ONE big static picture (the live painting, grabbed canvas by canvas and stitched), for a pre-rendered tile atlas.
//   node _tools/atlas-bake.mjs <out.png> <south> <west> <north> <east> [zoom=18]     (dev server on :5199, ?legendtest)
// The map is moved in steps over the area; at each stop the layer's canvas is read back and its middle square is cut out (the canvases are painted on the WORLD, so the squares meet).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const [out, S, W, N, E, zoomArg = '18'] = process.argv.slice(2);
const south = Number(S), west = Number(W), north = Number(N), east = Number(E), Z = Number(zoomArg);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9714;
const profile = path.join(process.env.TEMP, 'em-bake'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch {} }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
const VIEW = 1100;   // the map's size in pixels (device pixel ratio 1)
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: VIEW, height: VIEW, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5199/?legendtest=us-ca-san-diego&notiles' });
await wait(40000);
const cLat = (south + north) / 2, cLng = (west + east) / 2;
await run(`window.__fog('us-ca-san-diego', ${cLat}, ${cLng})`);
await wait(9000);
// world pixels at this zoom (256-pixel tiles, Web Mercator)
const WORLD = 256 * 2 ** Z;
const wx = (lng) => ((lng + 180) / 360) * WORLD;
const wy = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; };
const unx = (x) => (x / WORLD) * 360 - 180;
const uny = (y) => { const n = Math.PI - (2 * Math.PI * y) / WORLD; return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };
const x0 = Math.floor(wx(west)), x1 = Math.ceil(wx(east)), y0 = Math.floor(wy(north)), y1 = Math.ceil(wy(south));
const width = x1 - x0, height = y1 - y0, STEP = 900;   // (the middle 900 pixels of each canvas are kept)
console.log('picture', width, 'x', height, 'at zoom', Z);
const parts = [];
for (let y = y0; y < y1; y += STEP) for (let x = x0; x < x1; x += STEP) {
  const cx = x + STEP / 2, cy = y + STEP / 2;
  await run(`(function(){ const m = window.__em_map; m.setZoom(${Z}); m.setCenter({lat:${uny(cy)},lng:${unx(cx)}}); })()`);
  let data = null, prev = -1;
  // (the canvas is taken when it has stopped changing: the ground art and the buildings arrive one after another)
  for (let t = 0; t < 30 && !data; t++) {
    await wait(t === 0 ? 7000 : 3500);
    const r = await run(`(function(){ const c = [...document.querySelectorAll('canvas')].filter((k) => k.style.position === 'absolute' && k.style.pointerEvents === 'none' && k.style.visibility === 'visible' && k.width > 800).sort((a, b) => b.width - a.width)[0]; if (!c) return null; const g = c.getContext('2d'), px = g.getImageData(0, 0, c.width, c.height).data; let n = 0, sum = 0; for (let i = 0; i < px.length; i += 4 * 61) { if (px[i + 3] > 0) { n++; sum += px[i] + px[i + 1] * 3 + px[i + 2] * 7; } } return JSON.stringify({ n, sum, w: c.width, h: c.height }); })()`);
    if (!r) continue;
    const info = JSON.parse(r), key = info.n * 1e6 + (info.sum % 1e6);
    if (info.n >= 200 && key === prev) data = await run(`(function(){ const c = [...document.querySelectorAll('canvas')].filter((k) => k.style.position === 'absolute' && k.style.pointerEvents === 'none' && k.style.visibility === 'visible' && k.width > 800).sort((a, b) => b.width - a.width)[0]; return JSON.stringify({ w: c.width, h: c.height, url: c.toDataURL('image/png') }); })()`);
    prev = key;
  }
  if (!data) { console.log('no canvas at', x, y); continue; }
  const d = JSON.parse(data), buf = Buffer.from(d.url.split(',')[1], 'base64');
  // the canvas is centred on the map's centre; cut the middle STEP x STEP out of it
  const left = Math.round((d.w - STEP) / 2), top = Math.round((d.h - STEP) / 2);
  const w = Math.min(STEP, x1 - x), h = Math.min(STEP, y1 - y);
  parts.push({ input: await sharp(buf).extract({ left, top, width: w, height: h }).png().toBuffer(), left: x - x0, top: y - y0 });
  console.log('grabbed', x - x0, y - y0);
}
ws.close(); chrome.kill();
await sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).png().toFile(out);
console.log('wrote', out);
