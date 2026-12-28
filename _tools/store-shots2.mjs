// The App Store screenshots, second version: the real app (dev server on :5199), signed in as a real account (EM_EMAIL and EM_DIGITS in the environment), at the exact pixel sizes of each store format.
//   EM_EMAIL=.. EM_DIGITS=.. node _tools/store-shots2.mjs <out folder> [format ...] [-- scene ...]       formats: iphone, duo, ipad
// Nothing personal goes in a picture: the account's own page (name, e-mail, home address) is never shown; the inventory shot starts below it.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { launch, wait, until } from './cdp.mjs';
import { sessionItem } from './shots-session.mjs';
import { COMBAT_FLOW } from './store-flows.mjs';

const OUT = process.argv[2]; const rest = process.argv.slice(3); const dash = rest.indexOf('--');
const formatKeys = dash < 0 ? rest : rest.slice(0, dash); const only = dash < 0 ? [] : rest.slice(dash + 1);
/** name: [pixel width, pixel height, device pixel ratio, folder] */
const FORMATS = { iphone: [1179, 2556, 3, 'iPhone 6.1 in'], duo: [1398, 2034, 2, 'Duo'], ipad: [2048, 2732, 2, 'iPad 13 in'] };
const mapReady = "document.querySelectorAll('.em-pin').length > 8 && !document.querySelector('.em-loading')";

const tap = async (b, x, y) => { await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); };
const clickText = (b, sel, text) => b.eval(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>(e.textContent||'').trim().toUpperCase()===${JSON.stringify(text)}&&e.getBoundingClientRect().width>0);if(el){el.click();return 'clicked'}return 'none'})()`);
/** The entrance hall: tap it, craft and set down the three pieces. */
async function furnishHall(b, vw, vh) {
  await until(b, "document.querySelector('.em-bldg')", 120000); await wait(3000);
  await tap(b, vw / 2, vh * 0.53); await wait(3000);
  for (const name of ['HEARTHSTONE', 'CLOAK RACK', 'BOOT BENCH']) {
    await b.eval(`(()=>{const li=[...document.querySelectorAll('.em-build-list li')].find(x=>x.querySelector('b').textContent.trim()===${JSON.stringify(name)});const bt=li&&li.querySelector('button');if(bt&&!bt.disabled)bt.click()})()`); await wait(1500);
    await b.eval("(()=>{const o=document.querySelector('.em-placebar-ok');if(o)o.click()})()"); await wait(1800);
  }
}
const cityScene = (tab, lat, lng, zoom) => async (b) => {
  await until(b, 'window.__legendMap', 120000); await wait(4000);
  await b.eval(`(()=>{const w=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim().toUpperCase()===${JSON.stringify(tab)});if(w)w.click()})()`); await wait(3000);
  for (let i = 0; i < 3; i++) { await b.eval(`window.__legendMap.setCenter({lat:${lat},lng:${lng}});window.__legendMap.setZoom(${zoom})`); await wait(4000); }
};

/** name: { url, look?, style?, geo?, run(b, vw, vh) } */
const SCENES = {
  '01-dragonview-map': { url: '/?at=37.8,-121.2,6', look: 'vivid', run: async (b) => { await until(b, mapReady, 120000); await wait(7000); } },
  '02-parchment-map': { url: '/?at=48.5,10,5', look: 'oblivion', run: async (b) => { await until(b, mapReady, 120000); await wait(7000); } },
  '03-city-view': { url: '/?legendtest=us-ca-san-diego', run: cityScene('PLAT', 32.7157, -117.1611, 15) },
  '04-gazetteer': { url: '/?legendtest=us-ca-san-diego', run: cityScene('VIVIOGRAPH', 32.7163, -117.1665, 16) },
  '05-navigation': { url: '/?at=37.775,-122.42,13', geo: [37.7749, -122.4194], run: async (b) => {
    await until(b, 'window.__travel', 120000); await wait(3000);
    await b.eval("window.__travel({id:'k:test:Ferry',kind:'landmark',real:'Ferry Building',name:'Ferry Building',province:'cyrodiil',lat:37.7955,lng:-122.3937,fame:5,note:'landmark'})"); await wait(12000);
    for (let i = 0; i < 60; i++) { const ph = await b.eval('(performance.now()%2600)/2600'); if (ph > 0.3 && ph < 0.4) break; await wait(40); } } },
  '06-building-hall': { url: '/?housetest', style: 'imperial', run: async (b, vw, vh) => { await furnishHall(b, vw, vh); } },
  '07-building-rooms': { url: '/?housetest', style: 'imperial', run: async (b, vw, vh) => {
    await furnishHall(b, vw, vh);
    await tap(b, vw * 0.93, vh * 0.25); await wait(3500);
    for (let i = 0; i < 4; i++) { const st = await b.eval("(document.querySelector('.em-stylebox')||{}).textContent||''"); if (/IMPERIAL/i.test(st)) break; await b.eval("(()=>{const bt=[...document.querySelectorAll('.em-bldg-menu button')].find(x=>x.textContent.trim()==='▲');if(bt)bt.click()})()"); await wait(1200); }
    await b.eval("(()=>{const bb=[...document.querySelectorAll('.em-bldg-menu b')].find(x=>x.textContent.trim()==='GREAT HALL');let p=bb;for(let i=0;i<4&&p;i++){const bt=p.querySelector&&p.querySelector('button');if(bt){bt.click();return 'ok'}p=p.parentElement}})()"); await wait(4500); } },
  '08-fight-dragon': { url: '/?combattest=crest&img=/_test-tall.png', run: async (b) => { await until(b, 'window.__game', 120000); await wait(4000); for (let i = 0; i < 700; i++) { const ok = await b.eval("(()=>{const e=window.__game.enemies[0];return !!(e&&e.sky&&(e.sky.mode==='hover'||e.sky.mode==='swoop')&&e.p>0.25&&e.p<0.85)})()"); if (ok === true) break; await wait(300); } await wait(2500); } },
  '09-fight-wilds': { url: '/?combattest=waterfall&img=/_nat.png', run: async (b) => { await until(b, 'window.__game', 120000); await until(b, "window.__game.enemies.some(e=>e.p>0.55&&e.state!=='dying')", 120000); await wait(1500); } },
  '10-forge': { url: '/?forgetest', run: async (b) => { await until(b, "document.querySelector('.em-shop')", 120000); await wait(5000); } },
  '11-inventory': { url: '/?at=37.8,-121.2,6', run: async (b) => {
    await until(b, mapReady, 120000); await wait(4000); await clickText(b, 'button', 'INVENTORY'); await wait(11000);
    // the ledger of stores and the forge: below the account's own page, which is never shown
    await b.eval("(()=>{const e=[...document.querySelectorAll('*')].find(x=>x.children.length===0&&/^LOOT$/.test((x.textContent||'').trim()));if(e){e.scrollIntoView({block:'start'});const sc=document.querySelector('.em-app')||document.scrollingElement;sc.scrollTop+=40}})()"); await wait(2500); } },
  '12-quests': { url: '/?at=37.8,-121.2,6', run: async (b) => { await until(b, mapReady, 120000); await wait(4000); await clickText(b, 'button', 'QUESTS'); await wait(2500); await b.eval("(()=>{const l=document.querySelector('.em-ledger');const sc=document.querySelector('.em-app')||document.scrollingElement;if(l)sc.scrollTop+=l.getBoundingClientRect().top-8})()"); await wait(2500); } },
};

const session = await sessionItem();
for (const fk of formatKeys.length ? formatKeys : Object.keys(FORMATS)) {
  const [PW, PH, dsf, folder] = FORMATS[fk];
  const vw = Math.round(PW / dsf), vh = Math.round(PH / dsf);
  const dir = path.join(OUT, folder); fs.mkdirSync(dir, { recursive: true });
  const b = await launch({ keep: false, profile: path.join(process.env.TEMP, 'em-shots2-' + fk + '-' + Date.now()) });
  await b.size(vw, vh, dsf);
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await b.send('Network.enable'); await b.send('Network.setBlockedURLs', { urls: ['*found_places*', '*report-discovery*', '*/functions/v1/discover*'] });   // (a screenshot never records a discovery on the account it is signed in as)
  for (const [name, s] of Object.entries(SCENES)) {
    if (only.length && !only.some((o) => name.includes(o))) continue;
    const pre = `try{localStorage.setItem(${JSON.stringify(session.key)}, ${JSON.stringify(session.value)});localStorage.setItem('eldermaps:promo-wastelandmaps','1');localStorage.setItem('eldermaps:appbar',String(Date.now()));localStorage.setItem('eldermaps:look','${s.look ?? 'vivid'}');${s.style ? `localStorage.setItem('eldermaps:housestyle','${s.style}');` : ''}}catch(e){}`;
    const reg = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: pre });
    if (s.geo) { await b.send('Browser.grantPermissions', { permissions: ['geolocation'], origin: 'http://localhost:5199' }); await b.send('Emulation.setGeolocationOverride', { latitude: s.geo[0], longitude: s.geo[1], accuracy: 10 }); }
    await b.go('http://localhost:5199' + s.url, 2500);
    try { await s.run(b, vw, vh); } catch (e) { console.log(fk, name, 'scene error:', String(e).slice(0, 120)); }
    await b.eval(`(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const n=[];while(w.nextNode())n.push(w.currentNode);for(const t of n){const v=t.nodeValue||'';if(/@|isaac|wiley|gmail/i.test(v))t.nodeValue='';else if(/Polaris|La Mesa|\\bCA \\d{5}/i.test(v))t.nodeValue='A hall in the realm'}for(const e of document.querySelectorAll('p,a,div,span,small')){const t=(e.children.length===0?e.textContent:'')||'';if(/^(OPENING THE FORGE|Delete my account|Privacy policy)/i.test(t.trim()))e.style.display='none'}})()`);
    const png = await b.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(png.data, 'base64'), meta = await sharp(buf).metadata();
    const file = path.join(dir, `${name}-${PW}x${PH}.png`);
    if (meta.width !== PW || meta.height !== PH) await sharp(buf).resize(PW, PH, { fit: 'fill' }).png().toFile(file); else fs.writeFileSync(file, buf);
    console.log('wrote', path.relative(OUT, file));
    await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: reg.identifier });
  }
  await b.close();
}
