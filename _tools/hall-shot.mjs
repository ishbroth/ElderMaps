// A picture of the test house with its hallways joined every way (seedhouse=2 by default).   node _tools/hall-shot.mjs <out.png> [style] [seed]   (dev server on :5199)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [out, style = 'telvanni', seed = '2'] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9000 + Math.floor(Math.random() * 900);
const profile = path.join(process.env.TEMP, 'em-hall-' + port);
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 60; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch {} }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') console.log('EXC', (d.params.exceptionDetails.exception?.description || '').slice(0, 300)); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 900, deviceScaleFactor: 1.5, mobile: false });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('eldermaps:housestyle','${style}')` });
await send('Page.navigate', { url: `http://localhost:5199/?housetest&seedhouse=${seed}${process.env.HQ || ""}` });
await wait(Number(process.env.WAIT || 14000));
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
await run(`(() => { const st = document.createElement('style'); st.textContent = '.em-ward-arrival{display:none!important}'; document.head.appendChild(st); })()`); await wait(1200);
await wait(1000);
if (process.env.PRE) { for (const step of process.env.PRE.split('@@')) { console.log(await run(step)); await wait(Number(process.env.PREWAIT || 1800)); } }
const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out, Buffer.from(s.data, 'base64'));
if (process.env.PROBE) { const [px,py]=process.env.PROBE.split(',').map(Number); const seen={}; for (let dx=-14;dx<=14;dx+=2) for (let dy=-14;dy<=14;dy+=2) { const r = await run('JSON.stringify(document.elementsFromPoint('+(px+dx)+','+(py+dy)+').filter(e=>e.tagName==="IMG").map(e=>e.getAttribute("src").slice(-30)+" "+(e.style.clipPath||"").slice(0,40)))'); seen[r]=(seen[r]||0)+1; } console.log(seen); }
if (process.env.EVAL) console.log(await run(process.env.EVAL));
console.log(await run(`document.title`));
ws.close(); chrome.kill();
