// A photograph of the app after it has had time to load:  node _tools/page-shot.mjs <url> <out.png> [width] [height] [wait ms] [js to run]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const [url, out, w = '390', h = '844', ms = '22000', js = ''] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe', port = 9716; const wait = (n) => new Promise((r) => setTimeout(r, n));
const profile = path.join(process.env.TEMP, 'em-ps-' + Date.now());
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: Number(w), height: Number(h), deviceScaleFactor: 2, mobile: Number(w) < 700 });
await send('Page.navigate', { url }); await wait(Number(ms));
if (process.env.WAIT2) await wait(Number(process.env.WAIT2));
if (js) { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (process.env.PRINT) console.log(JSON.stringify(r.result?.value ?? r)); await wait(3000); }
const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out, Buffer.from(s.data, 'base64')); ws.close(); chrome.kill();
