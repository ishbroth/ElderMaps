// A desktop-size picture of the map screen and a measure of what runs off the right edge.   node _tools/desk-shot.mjs <out.png> [width] [height]   (dev server on :5199)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [out, W = '1440', H = '900'] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9741;
const profile = path.join(process.env.TEMP, 'em-desk'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 60; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch {} }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: Number(W), height: Number(H), deviceScaleFactor: 1, mobile: false });
await send('Browser.grantPermissions', { permissions: ['geolocation'], origin: 'http://localhost:5199' }).catch(() => {});
await send('Emulation.setGeolocationOverride', { latitude: 39.5, longitude: -98.3, accuracy: 20 });
await send('Page.navigate', { url: 'http://localhost:5199/' });
await wait(35000);
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
console.log(await run(`JSON.stringify({ vw: innerWidth, docW: document.documentElement.scrollWidth, over: [...document.querySelectorAll('.em-app, .em-stage, .em-ledger, .em-search, .em-ledger-tabs, .em-ledger-body, .em-app > *')].map((e) => { const r = e.getBoundingClientRect(); return (e.className || e.tagName).toString().slice(0, 28) + ' ' + Math.round(r.left) + '-' + Math.round(r.right); }).slice(0, 14) })`));
const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out, Buffer.from(s.data, 'base64'));
ws.close(); chrome.kill();
