// Tries the Holds button in headless Chrome: node _tools/holds-test.mjs <outPrefix>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [prefix] = process.argv.slice(2);
const port = 9600 + Math.floor(Math.random() * 300);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, '--user-data-dir=' + process.env.TEMP + '/em-holds-' + port, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 60; i++) { await sleep(400); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
const shot = async (n) => fs.writeFileSync(`${prefix}-${n}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1.5, mobile: true });
await send('Page.navigate', { url: 'http://localhost:5199/?at=29.9,-90.0,5' });
await sleep(30000);
await shot('1-all');
console.log('button', await ev("(() => { const b = document.querySelector('.em-holds-btn'); return b ? b.textContent + ' @' + JSON.stringify(b.getBoundingClientRect()) : 'none'; })()"), 'zoom', await ev("JSON.stringify(document.querySelector('.em-zoom')?.getBoundingClientRect())"));
// hold it
const r = JSON.parse(await ev("JSON.stringify(document.querySelector('.em-holds-btn').getBoundingClientRect())"));
const x = r.left + r.width / 2, y = r.top + r.height / 2;
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
await sleep(800); await shot('2-menu');
console.log('menu', await ev("document.querySelectorAll('.em-holds-menu button').length"));
const t = JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('.em-holds-menu button')].filter(b => /Argonian/.test(b.textContent)).map(b => b.getBoundingClientRect())[0] || null)"));
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: t.left + 20, y: t.top + 10, button: 'left' });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: t.left + 20, y: t.top + 10, button: 'left', clickCount: 1 });
await sleep(2500); await shot('3-argonian');
console.log('after', await ev("document.querySelector('.em-holds-btn').textContent"));
ws.close(); chrome.kill();
