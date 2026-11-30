// Starts a journey in San Francisco (a faked position) and photographs the road and the pulse.   node _tools/nav-shots.mjs <out prefix> <ms,ms,...>   (needs the dev server on :5199)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [prefix, times = '9000,10500,12000'] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9712;
const profile = path.join(process.env.TEMP, 'em-nav'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Browser.grantPermissions', { permissions: ['geolocation'], origin: 'http://localhost:5199' }).catch(() => {});
await send('Emulation.setGeolocationOverride', { latitude: 37.7749, longitude: -122.4194, accuracy: 20 });
await send('Page.navigate', { url: 'http://localhost:5199/' });
await wait(22000);
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
const t0 = Date.now();
await run(`window.__travel && window.__travel({ id: 'k:test:Ferry', kind: 'landmark', real: 'Ferry Building', name: 'Ferry Building', province: 'cyrodiil', lat: 37.7955, lng: -122.3937, fame: 5, note: 'landmark' })`);
for (const ms of times.split(',').map(Number)) { const w = ms - (Date.now() - t0); if (w > 0) await wait(w); const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${prefix}-${ms}.png`, Buffer.from(s.data, 'base64')); }
ws.close(); chrome.kill();
