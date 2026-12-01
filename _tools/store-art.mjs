// The pictures the store banners are made from, taken from the running app (needs the dev server on :5199 and _data/store/nyc.png):
//   node _tools/store-art.mjs <out folder> [map|legend|dragon ...]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [OUT, ...what] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const want = (k) => !what.length || what.includes(k);
const ROOT = path.resolve(import.meta.dirname, '..');
const CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const port = 9713;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function session(w, h, dsf, url, geo) {
  const profile = path.join(process.env.TEMP, 'em-store-' + Date.now());
  const chrome = spawn(CH, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result ?? d.error); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile: false });
  if (geo) await send('Browser.grantPermissions', { permissions: ['geolocation'], origin: 'http://localhost:5199' }).catch(() => {});
  if (geo) await send('Emulation.setGeolocationOverride', { latitude: geo[0], longitude: geo[1], accuracy: 20 });
  await send('Page.navigate', { url });
  return {
    send, wait, async run(code) { return (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value; },
    async shot(file, clip) { const s = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); fs.writeFileSync(path.join(OUT, file), Buffer.from(s.data, 'base64')); },
    close() { ws.close(); chrome.kill(); },
  };
}
const HIDE = `(() => { const st = document.createElement('style'); st.textContent = '.em-ledger, .em-look-switch, .em-tools, .em-count, .em-head, .em-toast, .gm-style-cc, .gmnoprint, .gm-style a[href*="google.com/maps"], .gm-style img[src*="google"] { display: none !important; }'; document.head.appendChild(st); })()`;

if (want('dragon')) {
  fs.copyFileSync(path.join(ROOT, '_data/store/nyc.png'), path.join(ROOT, 'public/_nyc.png'));
  const s = await session(1400, 800, 1, 'http://localhost:5199/?bannerart&scale=2.5&h=0.13&u=0.64&v=0.26&tu=0.5&tv=0.5');
  for (let i = 0; i < 60; i++) { if (await s.run('!!window.__bannerDone')) break; await wait(500); }
  const url = await s.run(`document.getElementById('banner-canvas').toDataURL('image/png')`);
  fs.writeFileSync(path.join(OUT, 'nyc-dragon.png'), Buffer.from(url.split(',')[1], 'base64'));
  s.close(); fs.rmSync(path.join(ROOT, 'public/_nyc.png'), { force: true });
}
if (want('map')) {
  const s = await session(1311, 737, 2, 'http://localhost:5199/');
  await wait(20000);
  await s.run(HIDE);
  await s.run(`window.__em.setCenter({ lat: 53.6, lng: -3.2 }); window.__em.setZoom(5)`);
  await wait(9000);
  await s.shot('map-uk.png');
  s.close();
}
if (want('legend')) {
  const s = await session(390, 844, 3, 'http://localhost:5199/?legendtest', [37.7749, -122.4194]);
  await wait(20000);
  await s.run(`window.__legend('us-ca-san-francisco')`);
  await wait(14000);
  await s.shot('legend-sf.png');
  s.close();
}
if (want('nav')) {
  const s = await session(390, 844, 3, 'http://localhost:5199/', [37.7749, -122.4194]);
  await wait(22000);
  await s.run(`window.__travel({ id: 'k:test:Ferry', kind: 'landmark', real: 'Ferry Building', name: 'Ferry Building', province: 'cyrodiil', lat: 37.7955, lng: -122.3937, fame: 5, note: 'landmark' })`);
  await wait(11000);
  // (the pulse of blue light goes out from the rider and fades; the picture is taken a little way into it)
  for (let i = 0; i < 40; i++) { const ph = await s.run(`(performance.now() % 2600) / 2600`); if (ph > 0.3 && ph < 0.4) break; await wait(40); }
  await s.shot('nav-sf.png');
  s.close();
}
if (want('city')) {
  // the city map in its town legend (the textured buildings), as the app shows it once the legend is owned
  const s = await session(390, 844, 3, 'http://localhost:5199/?legendtest=us-ca-san-francisco', [37.7749, -122.4194]);
  await wait(4000);
  await s.run(`localStorage.setItem('eldermaps:look', 'oblivion'); location.reload()`);
  await wait(22000);
  console.log('fog', await s.run(`typeof window.__fog + ' ' + JSON.stringify(window.__em?.getCenter()?.toJSON())`));
  await s.run(`window.__fog('us-ca-san-francisco', 37.806, -122.455)`);
  await wait(12000);
  console.log('after', await s.run(`JSON.stringify(window.__em?.getCenter()?.toJSON()) + ' z' + window.__em?.getZoom()`));
  await s.run(HIDE);
  await s.run(`window.__em.setZoom(15)`);
  await wait(16000);
  await wait(14000); await s.shot('legend-sf-town.png');
  s.close();
}
