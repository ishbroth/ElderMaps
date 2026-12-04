// Photographs the Town Atlas world layer over downtown San Diego.  node _tools/world-shots.mjs <out prefix> [zoom,zoom...] [lat lng]   (dev server on :5199, ?legendtest)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [prefix, zooms = '16,17,18', lat = '32.7157', lng = '-117.1647'] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9713;
const profile = path.join(process.env.TEMP, 'em-world'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch {} }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(d.params.type)) console.log('CON', JSON.stringify(d.params.args.map((a) => a.value ?? a.description)).slice(0, 300)); if (d.method === 'Runtime.exceptionThrown') console.log('EXC', JSON.stringify(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 400)); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'http://localhost:5199/?legendtest=us-ca-san-diego' });
await wait(25000);
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
await run(`window.__fog('us-ca-san-diego', ${lat}, ${lng})`);
await wait(9000);
for (const z of zooms.split(',').map(Number)) {
  console.log('zoomrun', await run(`(function(){ const m = window.__em_map; if (m) { m.setZoom(${z}); m.setCenter({lat:${lat},lng:${lng}}); } return m ? m.getZoom() + ' ' + document.querySelectorAll('canvas').length : 'nomap'; })()`));
  await wait(10000);
  const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${prefix}-z${z}.png`, Buffer.from(s.data, 'base64'));
}
ws.close(); chrome.kill();
