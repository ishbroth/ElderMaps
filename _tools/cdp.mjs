// A small driver for headless Chrome over its debugging port, kept open between steps (for the App Store screenshot scenes):
//   import { launch } from './cdp.mjs';  const b = await launch({ profile }); await b.size(393, 852, 3); await b.go(url); await b.shot('a.png'); await b.close();
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function launch({ profile = path.join(process.env.TEMP, 'em-shots-profile'), keep = true } = {}) {
  const port = 9300 + Math.floor(Math.random() * 500);
  if (!keep) fs.rmSync(profile, { recursive: true, force: true });
  const chrome = spawn(CH, ['--headless=new', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let tabs; for (let i = 0; i < 80; i++) { await wait(400); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not up yet */ } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  const api = {
    send,
    size: (w, h, dsf = 1, mobile = true) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile, screenWidth: w, screenHeight: h }),
    go: async (url, ms = 8000) => { await send('Page.navigate', { url }); await wait(ms); },
    eval: async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return r?.result?.value ?? r?.exceptionDetails?.text; },
    /** Click the first visible element matching the selector (or whose text matches `text`). */
    click: (sel, text) => api.eval(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(sel)})]; const el = els.find((e) => (!${JSON.stringify(text ?? '')} || (e.textContent || '').trim().toUpperCase().includes(${JSON.stringify((text ?? '').toUpperCase())})) && e.getBoundingClientRect().width > 0); if (!el) return 'none'; el.click(); return 'clicked'; })()`),
    type: (sel, value) => api.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'none'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); return 'typed'; })()`),
    shot: async (file) => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(s.data, 'base64')); return file; },
    close: async () => { try { ws.close(); } catch { /* gone */ } try { chrome.kill(); } catch { /* gone */ } if (chrome.pid) spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }); },
  };
  return api;
}
/** Waits until a page expression is true (up to `ms`), returns true or false. */
export async function until(b, expr, ms = 90000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await b.eval(`(()=>{try{return !!(${expr})}catch(e){return false}})()`); if (v === true) return true; await wait(1500); } return false; }
