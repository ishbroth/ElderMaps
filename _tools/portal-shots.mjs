// Screenshots of the Reveal portal at set moments: node _tools/portal-shots.mjs <outPrefix> <ms,ms,...>   (needs the dev server on :5199 and public/_test-*.png)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [prefix, times = '1500,2600,3800,5500'] = process.argv.slice(2);
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9446', '--window-size=420,860', '--user-data-dir=' + process.env.TEMP + '/cdp-portal'], { stdio: 'ignore' });
let tabs;
for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 500)); try { tabs = await (await fetch('http://127.0.0.1:9446/json')).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 420, height: 860, deviceScaleFactor: 1, mobile: false });
// load the page, wait for it to settle, then start the portal fresh and photograph it on a clock
await send('Page.navigate', { url: 'http://localhost:5199/?revealtest' });
await new Promise((r) => setTimeout(r, 4000));
const t0 = Date.now();
await send('Runtime.evaluate', { expression: 'location.reload()' });
await new Promise((r) => setTimeout(r, 1500));
const start = Date.now();
for (const ms of times.split(',').map(Number)) {
  const wait = ms - (Date.now() - start); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${prefix}-${ms}.png`, Buffer.from(shot.data, 'base64'));
}
void t0;
ws.close(); chrome.kill(); process.exit(0);
