// Finds a room that can be torn down in the local house and tears it down, reporting each step.   node _tools/demolish-scan.mjs   (dev server on :5199)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9733;
const profile = path.join(process.env.TEMP, 'em-demo2'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 60; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch {} }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') console.log('EXC', JSON.stringify(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 300)); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5199/?housetest&seedhouse' });
await wait(35000);
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
const n = await run(`document.querySelectorAll('.em-bldg-room').length`);
console.log('rooms', n);
for (let i = 0; i < n; i++) {
  await run(`document.querySelectorAll('.em-bldg-room')[${i}].dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
  await wait(1800);
  const t = await run(`[...document.querySelectorAll('button')].map((b) => b.textContent || '').filter((x) => /TEAR/i.test(x)).join(' | ')`);
  console.log(i, t.slice(0, 120));
  if (/^TEAR THIS ROOM DOWN$/.test(t.trim())) {
    await run(`[...document.querySelectorAll('button')].find((b) => /^TEAR THIS ROOM DOWN$/.test((b.textContent || '').trim())).click()`);
    await wait(1200);
    console.log('confirm shown', await run(`!!document.querySelector('.em-bldg-confirm')`));
    const before = await run(`document.querySelectorAll('.em-bldg-room').length`);
    await run(`[...document.querySelectorAll('.em-bldg-confirm button')].find((b) => /TEAR IT DOWN/.test(b.textContent || '')).click()`);
    await wait(2500);
    console.log('rooms', before, '->', await run(`document.querySelectorAll('.em-bldg-room').length`), 'note:', await run(`document.querySelector('.em-house-note')?.textContent ?? ''`));
    break;
  }
  await run(`document.querySelector('.em-bldg').dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
  await wait(900);
}
const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(process.env.TEMP + '/demolish2.png', Buffer.from(s.data, 'base64'));
ws.close(); chrome.kill();
