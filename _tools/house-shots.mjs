// Walks the house screen (?housetest) through its camera stages and photographs each:  node _tools/house-shots.mjs <outPrefix> [style]   (needs the dev server on :5199)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [prefix, style = ''] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9447', '--window-size=390,844', '--user-data-dir=' + process.env.TEMP + '/cdp-house'], { stdio: 'ignore' });
let tabs;
for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 500)); try { tabs = await (await fetch('http://127.0.0.1:9447/json')).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = async (js) => (await send('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true }))?.result?.value;
const shot = async (name) => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${prefix}-${name}.png`, Buffer.from(s.data, 'base64')); console.log('shot', name); };
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
if (style) await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('eldermaps:housestyle','${style}')` });
await send('Page.navigate', { url: process.env.HURL || 'http://localhost:5199/?housetest' });
await sleep(7000);
const tap = (sel, n = 0) => run(`(() => { const e = [...document.querySelectorAll('${sel}')][${n}]; if (!e) return 'none'; e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 'ok'; })()`);
await shot('1-layout');
await tap('.em-bldg-room'); await sleep(900); await shot('2-mid-entry');
// light the hearthstone (the house will not build until it is)
await run(`(() => { const li = [...document.querySelectorAll('.em-build-list li')].find((l) => l.textContent.toUpperCase().startsWith('HEARTHSTONE')); li && li.querySelector('button').click(); })()`); await sleep(500); await shot('3-placing');
await run(`document.querySelector('.em-placebar-ok')?.click()`); await sleep(800);
// build: a hallway and rooms beside it
const build = async (cellIdx, name) => { await tap('.em-bldg-free', cellIdx); await sleep(400); const r = await run(`(() => { const li = [...document.querySelectorAll('.em-build-list li')].find((l) => l.textContent.toUpperCase().startsWith('${name}')); const b = li && li.querySelector('button'); if (b && !b.disabled) { b.click(); return 'built'; } return 'no'; })()`); await sleep(700); return r; };
// back to close up so the + cells show, then build
await run(`document.querySelector('.em-bldg-menu .em-card-x')?.click()`); await sleep(800); await shot('4-close');
console.log(await build(0, 'HALLWAY'), await build(0, 'HERB GARDEN'));
await run(`document.querySelector('.em-bldg').dispatchEvent(new MouseEvent('click', { bubbles: true }))`); await sleep(900); await shot('5-after-blank');
await run(`document.querySelector('.em-bldg').dispatchEvent(new MouseEvent('click', { bubbles: true }))`); await sleep(900); await shot('6-layout-again');
ws.close(); chrome.kill(); process.exit(0);
