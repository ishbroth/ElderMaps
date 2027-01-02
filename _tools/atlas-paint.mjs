// Paints an area of a city as ONE soft, quasi-realistic fantasy picture, roads and all (see _tools/atlas-paint/paint.html), in headless Chrome, and stitches it:
//   node _tools/atlas-paint.mjs <out.png> <metroPack> <south> <west> <north> <east> [zoom=18] [tall=1.9] [tilt=0.5]     -> out.png (transparent nowhere: the sea is cut afterwards by atlas-shore.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..');
const [out, pack, S, W, N, E, Z = '18', TALL = '1.9', TILT = '0.5'] = process.argv.slice(2);
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x');
  let f = null, type = 'text/plain';
  if (u.pathname === '/paint.html') { f = path.join(ROOT, '_tools', 'atlas-paint', 'paint.html'); type = 'text/html'; }
  else if (u.pathname.startsWith('/pack/')) { f = path.join(ROOT, '_data', 'world-packs', path.basename(u.pathname)); type = 'application/json'; }
  if (!f || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': type }); fs.createReadStream(f).pipe(s);
}).listen(5413);
const WIN = process.platform === 'win32', CH = process.env.CHROME_PATH || (WIN ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome'), port = 9716;   // (CHROME_PATH on a server)
const profile = path.join(process.env.TEMP || process.env.TMPDIR || '/tmp', 'em-paint'); fs.rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CH, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--disable-gpu', ...(WIN ? [] : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']), 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { await wait(500); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch { /* not yet */ } }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const run = async (code) => (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }))?.result?.value;
await send('Page.enable'); await send('Runtime.enable');
await send('Page.navigate', { url: `http://localhost:5413/paint.html?pack=${pack}&s=${S}&w=${W}&n=${N}&e=${E}&z=${Z}&tall=${TALL}&tilt=${TILT}${process.env.PLAIN ? '&plain=1' : ''}${process.env.MASSES ? '&masses=1' : ''}${process.env.ROWS ? '&rows=1' : ''}${process.env.ROOFS ? `&roofs=${process.env.ROOFS.replace(/#/g, '')}&walls=${(process.env.WALLS ?? '').replace(/#/g, '')}` : ''}${process.env.FLAT ? '&flat=1' : ''}${process.env.CANTON ? `&canton=${process.env.CANTON}` : ''}${process.env.CITY_ROAD ? `&road=${process.env.CITY_ROAD.slice(1)}&ground=${process.env.CITY_GROUND.slice(1)}` : ''}` });
let info = null;
for (let i = 0; i < 400 && !info; i++) { await wait(1500); info = await run('window.__done ? JSON.stringify(window.__done) : ""') || null; const err = await run('window.__err || null'); if (err) { console.log('error', err); break; } }
if (!info) { chrome.kill(); srv.close(); process.exit(1); }
const { w, h, thin, open, rows, blockPts } = JSON.parse(info);
if (rows) fs.writeFileSync(out + '.blocks.json', JSON.stringify(blockPts)); else fs.rmSync(out + '.blocks.json', { force: true });
if (rows) fs.writeFileSync(out + '.rows', String(rows)); else fs.rmSync(out + '.rows', { force: true });   // (house blocks were drawn as one building each: the painter is told so)
if (rows) console.log('house blocks drawn as one:', rows); console.log('painted', w, 'x', h, thin ? '(thinly built: houses drawn bigger)' : '');
if (thin) fs.writeFileSync(out + '.thin', '1'); else fs.rmSync(out + '.thin', { force: true });
if (process.env.CANTON && !thin) { fs.writeFileSync(out + '.canton', process.env.CANTON); fs.writeFileSync(out + '.cantons.json', await run('JSON.stringify(window.__cantons || [])')); } else fs.rmSync(out + '.canton', { force: true });   // (cantons drawn: the painter is told so, and canton-swap.mjs where the chosen ones stand)
if (open) fs.writeFileSync(out + '.open', String(open)); else fs.rmSync(out + '.open', { force: true });   // (vacant blocks were drawn as fields, gardens, ruins: the painter is told so)
if (open) console.log('vacant blocks dressed:', open);   // (the painter is told so: atlas-ai-whole.mjs)
const HH = 500, parts = [];
for (let i = 0; i * HH < h; i++) { const d = await run(`window.strip(${i}, ${HH})`); if (!d) break; parts.push({ input: Buffer.from(d.split(',')[1], 'base64'), left: 0, top: i * HH }); }
await sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).png().toFile(out);
console.log('wrote', out);
ws.close(); chrome.kill(); srv.close();
