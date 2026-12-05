// A picture of the world map with the clouds on.  node _tools/clouds-shot.mjs <out.png>   (dev server on :5199)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const out = process.argv[2] ?? 'clouds.png';
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9716;
const profile = path.join(process.env.TEMP, 'em-clouds'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch {} }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Browser.grantPermissions', { permissions: ['geolocation'], origin: 'http://localhost:5199' }).catch(() => {}); await send('Emulation.setGeolocationOverride', { latitude: 39.5, longitude: -98.3, accuracy: 20 });
await send('Page.navigate', { url: 'http://localhost:5199/' });
await wait(35000);
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
console.log(await run(`(() => { const m = window.__em_map; if (!m) return 'nomap'; m.setZoom(4); m.setCenter({ lat: 40, lng: -100 }); return 'zoom ' + m.getZoom() + ' overlays ' + m.overlayMapTypes.getLength() + ' type ' + m.getMapTypeId() + ' cloudbtn ' + (document.querySelector('.em-cloud')?.className ?? 'none'); })()`));
await wait(12000);
const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out, Buffer.from(s.data, 'base64'));
ws.close(); chrome.kill();
