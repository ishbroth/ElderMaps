// The scene scripts of the store screenshots (run in the page): the house, the journey, the fight with the dragon. Taken from store-shots.mjs.
export const HOUSE_FLOW = (rooms, pieces, level) => `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = async (sel, text) => { const b = [...document.querySelectorAll(sel)].find((x) => !text || x.textContent.trim().toUpperCase().startsWith(text)); if (!b) return false; b.click(); await wait(500); return true; };
  const tick = async () => { const ok = document.querySelector('.em-placebar-ok'); if (ok) { ok.click(); await wait(700); } };
  const make = async (name) => { const li = [...document.querySelectorAll('.em-build-list li')].find((x) => x.querySelector('b').textContent.trim() === name); const b = li && li.querySelector('button'); if (b && !b.disabled) { b.click(); await wait(450); await tick(); return true; } return false; };
  await click('button', 'OPEN THE ENTRANCE HALL'); await make('HEARTHSTONE'); await make('CLOAK RACK'); await make('BOOT BENCH');
  await click('.em-card-x', '‹');
  const build = async (name) => { for (const c of [...document.querySelectorAll('.em-cell-free')]) { c.click(); await wait(250); const li = [...document.querySelectorAll('.em-sheet .em-build-list li')].find((x) => x.querySelector('b').textContent.trim() === name.toUpperCase()); const b = li && li.querySelector('button'); if (b && !b.disabled) { b.click(); await wait(700); return true; } } return false; };
  for (const r of ${JSON.stringify(rooms)}) await build(r);
  ${level ? '' : `
  const first = [...document.querySelectorAll('.em-cell-room')].find((x) => x.textContent.startsWith(${JSON.stringify(rooms[0].slice(0, 3).toUpperCase())}));
  if (first) { first.click(); await wait(600); for (const p of ${JSON.stringify(pieces)}) await make(p); }`}
  window.scrollTo(0, 0);
  return 'ready';
})()`;

export const NAV_FLOW = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 60 && !window.__travel; i++) await wait(250);
  await wait(2500);
  window.__travel({ id: 'k:test', kind: 'landmark', real: 'Forsyth Park', name: 'Forsyth Park', province: 'cyrodiil', lat: 32.0687, lng: -81.0962, fame: 0, note: '' });
  await wait(12000);
  return 'ready';
})()`;

export const COMBAT_FLOW = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 120 && !window.__game; i++) await wait(250);
  await wait(1500);
  // the bow
  const open = [...document.querySelectorAll('.em-combat button')].find((b) => /HANDED|BOW|MAGIC|FIRE|FROST|SHOCK|DRAIN/i.test(b.textContent));
  if (open) { open.click(); await wait(500); }
  const bow = [...document.querySelectorAll('.em-wheel button')].find((b) => /BOW/i.test(b.textContent));
  if (bow) { bow.click(); await wait(500); }
  const g = window.__game;
  // wait for the dragon to come in close
  for (let i = 0; i < 160; i++) { const e = g.enemies[0]; if (e && e.sky && (e.sky.mode === 'hover' || e.sky.mode === 'swoop') && e.p > 0.5) break; await wait(150); }
  const e = g.enemies[0];
  const stage = document.querySelector('.em-combat-stage') || document.querySelector('.em-combat canvas');
  const cv = document.querySelector('.em-combat canvas');
  const r = cv.getBoundingClientRect();
  const u = e ? e.u : 0.5, v = e ? e.v - 0.1 : 0.4;
  const fire = (type) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: r.left + u * r.width, clientY: r.top + v * r.height }));
  fire('pointerdown'); await wait(900); fire('pointermove');
  return 'ready';
})()`;

