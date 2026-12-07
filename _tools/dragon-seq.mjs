// A run of photographs of the dragon moving live (not held still), to look for doubled pictures and jumps.   node _tools/dragon-seq.mjs <out folder> <setup js> <count> <gap ms>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [OUT, setup, count = '24', gap = '120'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9711;
const profile = path.join(process.env.TEMP, 'em-dragon2'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: 'http://localhost:5199/?combattest=crest&img=/_test-wide.png' + (process.env.QS || '') });
await wait(9000);
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
for (let i = 0; i < 60; i++) { if (await run('!!(window.__game && window.__game.enemies[0] && window.__game.enemies[0].sky)')) break; await wait(500); }
await wait(1500);
await run(`(() => { const g = window.__game; const e = g.enemies[0]; const s = e.sky; g.paused = false; ${setup}; return 'ok'; })()`);
for (let i = 0; i < Number(count); i++) { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 }); fs.writeFileSync(path.join(OUT, String(i).padStart(2, '0') + '.jpg'), Buffer.from(s.data, 'base64')); await wait(Number(gap)); }
ws.close(); chrome.kill();
