// A picture of any page of the dev server (headless Chrome over its debugging port):   node _tools/page-shot.mjs "<url>" <out.png> [width=1100] [height=800] [waitMs=12000]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [url, out, W = '1100', H = '800', WAIT = '12000', JS = ''] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe', port = 9733 + Math.floor(Math.random() * 40);
const profile = path.join(process.env.TEMP, 'em-pageshot-' + port); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', '--use-angle=swiftshader', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const done = (code) => { try { chrome.kill(); } catch { /* gone */ } if (chrome.pid) spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }); process.exit(code); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
setTimeout(() => { console.log('timed out'); done(1); }, 120000);
let tabs; for (let i = 0; i < 60; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: Number(W), height: Number(H), deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await wait(Number(WAIT));
if (JS) { await send('Runtime.evaluate', { expression: JS, awaitPromise: true }); await wait(2500); }
const s = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(out, Buffer.from(s.data, 'base64'));
console.log('wrote', out);
done(0);
