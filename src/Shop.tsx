import { buzz } from './lib/haptics';
import { useEffect, useRef, useState } from 'react';
import { tradeFor, type Trade, buyItem, chooseEnchant, loadShop, type ShopItem, type ShopState } from './lib/shop';
import { LOOT, isHerb, lootNameIn } from './lib/loot';
import { CLASS_NAME, MAX_TIER, weaponAt, weaponName, type Enchant, type ItemCls } from './lib/combat/data';
import ItemIcon from './ItemIcon';
import { SPELL_ORDER, equip, equippedTier, getLoadout } from './lib/loadout';

const BASE = import.meta.env.BASE_URL;

const canPay = (cost: Record<string, number>, loot: Record<string, number>): boolean => Object.entries(cost).every(([k, n]) => (loot[k] ?? 0) >= n);
/** The pieces of a cost that the bag is short of. Each costs 400 septims, if the traveller agrees to pay it. */
export const shortOf = (cost: Record<string, number>, loot: Record<string, number>): { id: string; n: number }[] => Object.entries(cost).map(([id, n]) => ({ id, n: n - (loot[id] ?? 0) })).filter((x) => x.n > 0);
export const SHORT_PRICE = 400;

/** What a cost asks for, each part bright where the bag has enough of it. */
function CostLine({ cost, loot, region }: { cost: Record<string, number>; loot: Record<string, number>; region: string | null | undefined }) {
  const entries = Object.entries(cost).filter(([, n]) => n > 0).sort((a, b) => Number(isHerb(a[0])) - Number(isHerb(b[0])) || LOOT.findIndex((l) => l.id === a[0]) - LOOT.findIndex((l) => l.id === b[0]));
  return <div className="em-gun-cost">{entries.map(([k, n], i) => <span key={k} className={(loot[k] ?? 0) >= n ? 'has' : 'lack'}>{i ? ', ' : ''}{n} {lootNameIn(k, region)}</span>)}</div>;
}

/** The question when a craft is short of loot: pay 400 septims for each piece that is missing. */
function Exchange({ item, loot, septims, region, busy, onYes, onNo }: { item: ShopItem; loot: Record<string, number>; septims: number; region: string | null | undefined; busy: boolean; onYes: () => void; onNo: () => void }) {
  const short = shortOf(item.cost, loot);
  const price = short.reduce((n, x) => n + x.n, 0) * SHORT_PRICE;
  return (
    <div className="em-exchange" role="dialog" aria-label="Exchange septims for loot">
      <p><b>EXCHANGE {price.toLocaleString('en-US')} SEPTIMS FOR {short.map((x) => `${x.n} ${lootNameIn(x.id, region).toUpperCase()}`).join(', ')}?</b></p>
      <small>You hold {septims.toLocaleString('en-US')} septims. Each missing piece costs {SHORT_PRICE}.</small>
      <div>
        <button type="button" className="em-btn em-btn-ghost" onClick={onNo}>NOT NOW</button>
        <button type="button" className="em-btn" disabled={busy || septims < price} onClick={onYes}>{septims < price ? `NEED ${price.toLocaleString('en-US')} SEPTIMS` : 'EXCHANGE'}</button>
      </div>
    </div>
  );
}

/** An open spellbook with the sign of its school floating over it: a flame, a snowflake, a bolt of lightning, or a hollow heart half filled for the draining of life. */
export function SpellIcon({ school, size = 64 }: { school: ItemCls; size?: number }) {
  const sign = school === 'fire'
    ? <path d="M32 6c3 7 10 11 10 20 0 6-4 10-10 10s-10-4-10-10c0-4 2-7 4-9 0 4 2 6 4 6 0-6-2-9 2-17z" fill="#ff8a24" stroke="#ffd36a" strokeWidth="1.6" strokeLinejoin="round" />
    : school === 'frost'
      ? <g stroke="#bfe8ff" strokeWidth="2.6" strokeLinecap="round" fill="none"><path d="M32 6v30M19 13l26 16M45 13 19 29" /><path d="M28 9l4 4 4-4M28 33l4-4 4 4M17 17l5 1-1 5M43 29l-5-1 1-5M47 17l-5 1 1 5M21 29l5-1-1-5" strokeWidth="1.6" /></g>
      : school === 'shock'
        ? <path d="M36 4 20 22h10l-6 16 18-20H32z" fill="#ffe96a" stroke="#fff6b0" strokeWidth="1.4" strokeLinejoin="round" />
        : <g><path d="M32 36C14 24 16 10 26 10c4 0 6 3 6 6 0-3 2-6 6-6 10 0 12 14-6 26z" fill="none" stroke="#e8e0d0" strokeWidth="2.2" strokeLinejoin="round" /><path d="M32 36C14 24 16 10 26 10c4 0 6 3 6 6v20z" fill="#c8323c" /></g>;
  void sign;
  return <img src={`${BASE}combat/weapons/book-${school}.webp`} width={size} height={size} alt="" aria-hidden="true" draggable={false} style={{ objectFit: 'contain' }} />;
}

/** The old drawn book (kept for a place the pictures are not wanted). */
export function DrawnSpellIcon({ school, size = 64 }: { school: ItemCls; size?: number }) {
  const sign = school === 'fire'
    ? <path d="M32 6c3 7 10 11 10 20 0 6-4 10-10 10s-10-4-10-10c0-4 2-7 4-9 0 4 2 6 4 6 0-6-2-9 2-17z" fill="#ff8a24" stroke="#ffd36a" strokeWidth="1.6" strokeLinejoin="round" />
    : school === 'frost'
      ? <g stroke="#bfe8ff" strokeWidth="2.6" strokeLinecap="round" fill="none"><path d="M32 6v30M19 13l26 16M45 13 19 29" /><path d="M28 9l4 4 4-4M28 33l4-4 4 4M17 17l5 1-1 5M43 29l-5-1 1-5M47 17l-5 1 1 5M21 29l5-1-1-5" strokeWidth="1.6" /></g>
      : school === 'shock'
        ? <path d="M36 4 20 22h10l-6 16 18-20H32z" fill="#ffe96a" stroke="#fff6b0" strokeWidth="1.4" strokeLinejoin="round" />
        : <g><path d="M32 36C14 24 16 10 26 10c4 0 6 3 6 6 0-3 2-6 6-6 10 0 12 14-6 26z" fill="none" stroke="#e8e0d0" strokeWidth="2.2" strokeLinejoin="round" /><path d="M32 36C14 24 16 10 26 10c4 0 6 3 6 6v20z" fill="#c8323c" /></g>;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M6 44c8-4 18-4 26 2 8-6 18-6 26-2v10c-8-4-18-4-26 2-8-6-18-6-26-2z" fill="#6b4a2a" stroke="#2b1c10" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M9 42c7-3 16-3 23 2 7-5 16-5 23-2v9c-7-3-16-3-23 2-7-5-16-5-23-2z" fill="#e8dcb8" stroke="#8a7550" strokeWidth="1" />
      <path d="M32 44v11" stroke="#8a7550" strokeWidth="1" /><path d="M14 46c4-1 9-1 13 1M14 49c4-1 9-1 13 1M37 47c4-2 9-2 13-1M37 50c4-2 9-2 13-1" stroke="#a8956a" strokeWidth="0.8" fill="none" />
      {sign}
    </svg>
  );
}

/** A face in profile with its mouth wide open, shouting, and the waves of the shout going out from it (drawn for the game: the nose, the open lips and the chin, and three waves). */
export function ShoutIcon({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3c2.4 3.8 3.6 6.6 5 10l3.8 3.2-2.4 1.2 2 2.2-3.8 2 3.8 2.2-2.2 1.8c.2 3-1 4.4-3.5 5.2L8 36" />
      <path d="M22.7 17.8A6 6 0 0 1 22.7 25.2" /><path d="M26.7 14.7A11 11 0 0 1 26.7 28.3" /><path d="M30.6 11.6A16 16 0 0 1 30.6 31.4" />
    </svg>
  );
}

/** A small magnifying glass: pressed or hovered, it tells the rule in small text. */
function Hint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="em-hint">
      <button type="button" className="em-hint-btn" aria-label="How this works" title={text} onClick={() => setOpen(!open)} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6.5" /><path d="M15 15l6 6" /></svg>
      </button>
      {open && <small className="em-hint-text">{text}</small>}
    </span>
  );
}

/** One kind of weapon (or one school of magic): one picture at a time, with an arrow up to the next and one down to the one before. A tier already made is equipped as soon as it is shown; the next to make shows its cost and a CRAFT button, and the ones beyond wait for it. */
function GunCard({ cls, state, region, busy, onCraft, label, noBack, ask }: { cls: ItemCls; state: ShopState; region: string | null | undefined; busy: string; onCraft: (item: ShopItem, enchant?: Enchant) => void; label?: string; /** Magic: once a tier is made the ones before it are gone (there is no going back down). */ noBack?: boolean; /** Asked when this weapon is Enchanted and still has no enchantment: the pick comes over the weapon's own box. */ ask?: ((e: 'fire' | 'frost' | 'shock') => void) | null }) {
  const owned = Number(state.arsenal[cls]) || (cls === 'onehand' ? 1 : 0);
  const [, tick] = useState(0);
  const mine = equippedTier(state.arsenal, cls);
  const floor = noBack ? Math.max(1, owned) : 1;
  const maxTier = MAX_TIER[cls];
  const [shown, setShown] = useState<number>(Math.max(floor, Math.min(maxTier, owned > 0 ? (noBack ? owned : mine) : 1)));
  const last = useRef(owned);
  useEffect(() => { if (owned > last.current) { setShown(owned); equip(cls, owned); tick((n) => n + 1); } last.current = owned; }, [owned, cls]);
  const w = weaponAt(cls, shown);
  const enchant = (state.enchants?.[cls] ?? null) as Enchant | null;
  const item = state.items.find((i) => i.id === `${cls}${shown}`);
  const have = shown <= owned;
  const next = shown === owned + 1;
  const loadout = getLoadout();
  const spell = (SPELL_ORDER as string[]).includes(cls);
  const equipped = have && (spell ? shown === owned : equippedTier(state.arsenal, cls, loadout) === shown);
  const affordable = !!item && canPay(item.cost, state.loot);
  const go = (to: number) => {
    const t = Math.max(floor, Math.min(maxTier, to));
    if (t === shown) return;
    setShown(t);
    if (t <= owned) { equip(cls, t); tick((n) => n + 1); }
  };
  const swipe = useRef<number | null>(null);
  const art = `${BASE}combat/weapons/${w.art}-solo.webp`;
  const asking = !!w.enchanted && !have;   // (the step up to the Enchanted tier is the pick of the enchantment itself)
  const name = asking ? 'Enchant Item?' : weaponName(w, enchant);
  return (
    <div className="em-gun" role="group" aria-label={`${label ?? CLASS_NAME[cls]}: ${name}`}>
      {ask && owned >= 5 && !enchant && <EnchantPick onPick={ask} over />}
      <div className={`em-gun-card${have ? ' have' : affordable && next ? ' can' : ' dim'}`}
        onPointerDown={(e) => { swipe.current = e.clientY; }}
        onPointerUp={(e) => { const y0 = swipe.current; swipe.current = null; if (y0 === null) return; const d = e.clientY - y0; if (Math.abs(d) > 28) go(shown + (d < 0 ? 1 : -1)); }}>
        <div className="em-gun-main">
          <div className="em-gun-name"><b>{name.toUpperCase()}</b></div>
          <div className="em-gun-stats"><span>DAMAGE <b>{w.damage}</b></span><span>TIER <b>{shown}</b></span></div>
          {!have && item && <CostLine cost={item.cost} loot={state.loot} region={region} />}
          {!have && (next
            ? asking ? <EnchantButtons disabled={busy === item?.id} onPick={(e) => item && onCraft(item, e)} /> : <button type="button" className="em-btn" disabled={busy === item?.id} onClick={() => item && onCraft(item)}>{busy === item?.id ? '…' : spell ? 'INCANTATE' : 'CRAFT'}</button>
            : <small>CRAFT {weaponAt(cls, Math.max(1, shown - 1)).name.toUpperCase()} FIRST</small>)}
          {have && <button type="button" className="em-btn em-btn-ghost" disabled>{equipped ? 'EQUIPPED' : 'EQUIPPING…'}</button>}
        </div>
        <div className="em-gun-pic">{spell ? <SpellIcon school={cls} size={84} /> : <i className={w.enchanted ? 'em-enchanted' : undefined} style={{ backgroundImage: `url(${art})`, ['--art' as string]: `url(${art})` }} aria-hidden="true" />}</div>
      </div>
      <div className="em-gun-arrows">
        <button type="button" aria-label="The next one up" disabled={shown >= maxTier} onClick={() => go(shown + 1)}>▲</button>
        <button type="button" aria-label="The one below" disabled={shown <= floor} onClick={() => go(shown - 1)}>▼</button>
      </div>
    </div>
  );
}

/** The three enchantments to choose between. */
function EnchantButtons({ onPick, disabled }: { onPick: (e: Enchant) => void; disabled?: boolean }) {
  return <div className="em-enchant-row">{(['fire', 'frost', 'shock'] as const).map((e) => <button key={e} type="button" className="em-btn" disabled={disabled} onClick={() => onPick(e)}>{e.toUpperCase()}</button>)}</div>;
}

/** The pick of an enchantment, asked of an Enchanted weapon that has been owned without one. */
function EnchantPick({ onPick, over }: { onPick: (e: Enchant) => void; /** Over the weapon's box (not at the top of the forge). */ over?: boolean }) {
  return (
    <div className={`em-enchant-pick${over ? ' em-enchant-over' : ''}`} role="dialog" aria-label="Choose the enchantment">
      <p><b>ENCHANT ITEM?</b></p>
      <EnchantButtons onPick={onPick} />
    </div>
  );
}

/** A health potion or a shout: a thin box (the name, how many are held, the picture) and under it the three ways to pay for one on the board (each can be used once until the board changes). */
function Draught({ item, state, region, busy, onTrade, icon, count, name }: { item: 'potion' | 'shout'; state: ShopState; region: string | null | undefined; busy: string; onTrade: (item: 'potion' | 'shout', t: Trade) => void; icon: React.ReactNode; count: number; name: string }) {
  const board = state.trades?.[item] ?? [];
  return (
    <div className="em-draught-box">
      <div className="em-gun-card em-draught em-draught-thin dim">
        <div className="em-gun-main"><div className="em-gun-name"><b>{name}</b><span>× {count}</span></div></div>
        <div className="em-gun-pic em-draught-ico">{icon}</div>
      </div>
      {board.length === 0 && <p className="em-fine">THE BOARD IS BEING WRITTEN…</p>}
      {board.map((t) => {
        const can = canPay(t.cost, state.loot);
        return (
          <div key={t.id} className={'em-trade ' + (t.bought ? 'bought' : can ? 'can' : 'dim')}>
            <CostLine cost={t.cost} loot={state.loot} region={region} />
            <button type="button" className="em-btn" disabled={t.bought || busy === t.id} onClick={() => onTrade(item, t)}>{t.bought ? 'BOUGHT' : busy === t.id ? '…' : 'CRAFT'}</button>
          </div>
        );
      })}
    </div>
  );
}

const MAGIC_NAMES: Partial<Record<ItemCls, string>> = { fire: 'FLAME', frost: 'FROST', shock: 'SHOCK', drain: 'LIFE DRAIN' };
const untilText = (ms: number): string => { const m = Math.max(0, Math.round(ms / 60000)); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };

/** The forge and the alchemist: what the loot in the bag buys (the list itself, to sit in a page or a popup). */
export function ShopBody({ onBought, region, preview, septims = 0 }: { onBought: () => void; region?: string | null; /** The septims held (a missing piece of loot can be paid for with 400 of them). */ septims?: number; /** (dev only) a made-up shop to look at without an account */ preview?: ShopState }) {
  const [state, setState] = useState<ShopState | null>(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (preview) { setState(preview); return; } void loadShop().then((s) => setState(s ?? null)); }, [preview]);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(id); }, []);
  // when the board changes, the asks are fetched again
  useEffect(() => { if (state?.windowEnds && now >= state.windowEnds) void loadShop().then((s) => s && setState(s)); }, [now, state?.windowEnds]);

  const [exchange, setExchange] = useState<ShopItem | null>(null);
  /** The way on the board being paid for, while the question of paying septims for missing pieces is up. */
  const [pendingTrade, setPendingTrade] = useState<{ item: 'potion' | 'shout'; trade: Trade } | null>(null);
  // an Enchanted weapon owned without its enchantment asks for it
  const needsEnchant = state ? (['onehand', 'twohand', 'bow'] as ItemCls[]).find((c) => Number(state.arsenal[c]) >= 5 && !state.enchants?.[c]) : undefined;
  const pickEnchant = async (e: 'fire' | 'frost' | 'shock') => { if (!needsEnchant) return; setBusy('enchant'); const ok = await chooseEnchant(needsEnchant, e); setBusy(''); if (ok) { buzz('success'); setState(await loadShop()); onBought(); } else setNote('THE ENCHANTMENT DID NOT TAKE: TRY AGAIN'); };
  /** Crafting: if the bag is short of some pieces the question of paying septims for them comes first. */
  const craft = (item: ShopItem, enchant?: Enchant) => { wanted.current = enchant ?? null; if (state && shortOf(item.cost, state.loot).length > 0) { setExchange(item); return; } void doCraft(item, false); };
  /** The enchantment picked for the weapon being made (kept while the question of paying for missing pieces is up). */
  const wanted = useRef<Enchant | null>(null);
  const doCraft = async (item: ShopItem, payShort: boolean) => {
    setBusy(item.id); setNote(''); setExchange(null);
    const r = await buyItem(item.id, payShort);
    setBusy('');
    if (r === 'ok') {
      buzz('success');
      if (item.kind === 'weapon' && item.cls && item.tier) equip(item.cls as ItemCls, item.tier);
      if (item.kind === 'weapon' && item.cls && item.tier === 5 && wanted.current && !(await chooseEnchant(item.cls, wanted.current))) setNote('THE ENCHANTMENT DID NOT TAKE: CHOOSE IT AGAIN');
      setState(await loadShop()); onBought();
    } else setNote(r === 'cannot_pay' ? 'NOT ENOUGH LOOT OR SEPTIMS' : r === 'owned' ? 'YOU HAVE THAT ALREADY' : r === 'need_previous' ? 'CRAFT THE EARLIER ONE FIRST' : r === 'need_magic' ? 'LEARN A SCHOOL OF MAGIC FIRST' : 'THAT DID NOT GO THROUGH: NOTHING WAS TAKEN');
  };
  const onTrade = (item: 'potion' | 'shout', t: Trade) => {
    if (!state) return;
    if (shortOf(t.cost, state.loot).length > 0) { setPendingTrade({ item, trade: t }); setExchange({ id: t.id, name: item === 'potion' ? 'Health Potion' : 'Shout', kind: item, cost: t.cost, herbs: 0, owned: false, locked: false, canBuy: false }); return; }
    void doTrade(item, t, false);
  };
  const doTrade = async (item: 'potion' | 'shout', t: Trade, payShort: boolean) => {
    setBusy(t.id); setNote(''); setExchange(null); setPendingTrade(null);
    const r = await tradeFor(item, t.id, payShort);
    setBusy('');
    if (r === 'ok') { buzz('success'); setState(await loadShop()); onBought(); }
    else { setNote(r === 'cannot_pay' ? 'NOT ENOUGH LOOT OR SEPTIMS' : r === 'bought' ? 'THAT WAY IS SPENT UNTIL THE BOARD CHANGES' : 'THAT DID NOT GO THROUGH: NOTHING WAS TAKEN'); setState(await loadShop()); }
  };
  if (!state) return <p className="em-fine">OPENING THE FORGE…</p>;
  const itemOf = (id: string) => state.items.find((i) => i.id === id);
  const magic = SPELL_ORDER.some((c) => Number(state.arsenal[c]) > 0);
  const dual = itemOf('dual');
  const dualCan = !!dual && magic && !state.pack.dual && canPay(dual.cost, state.loot);

  return (
    <div className="em-forge">
      {note && <p className="em-note">{note}</p>}
      {exchange && <Exchange item={exchange} loot={state.loot} septims={septims} region={region} busy={!!busy} onYes={() => (pendingTrade ? void doTrade(pendingTrade.item, pendingTrade.trade, true) : void doCraft(exchange, true))} onNo={() => { setExchange(null); setPendingTrade(null); }} />}
      <h2 className="em-forge-title">VITALITY</h2>
      <section>
        <h3><ItemIcon kind="potion" size={20} /> HEALTH POTION</h3>
        <Draught item="potion" state={state} region={region} busy={busy} onTrade={onTrade} icon={<ItemIcon kind="potion" size={40} />} count={state.pack.potions} name="HEALTH POTION" />
      </section>
      <section>
        <h3><ShoutIcon size={20} /> SHOUT</h3>
        <Draught item="shout" state={state} region={region} busy={busy} onTrade={onTrade} icon={<ShoutIcon size={40} />} count={state.pack.shouts} name="SHOUT" />
      </section>
      <h2 className="em-forge-title">FORGE</h2>
      <section>
        <h3><ItemIcon kind="onehand" size={20} /> ONE-HANDED</h3>
        <GunCard cls="onehand" state={state} region={region} busy={busy} onCraft={craft} ask={needsEnchant === 'onehand' && !preview ? (e) => void pickEnchant(e) : null} />
        <div className={`em-gun-card em-dual ${state.pack.dual ? 'have' : dualCan ? 'can' : 'dim'}`}>
          <div className="em-gun-main">
            <div className="em-gun-name"><b>DUAL AGONY</b>{state.pack.dual ? <span>UNLOCKED</span> : <Hint text="Dual Agony brings up both hands at once: magic in the left, your weapon in the right, each answering its own thumb. You must know a school of magic first (the left hand holds it). Its price changes with the board, every few hours." />}</div>
            {state.pack.dual
              ? <small>BOTH HANDS COME UP IN A FIGHT</small>
              : magic && dual
                ? <>
                    <CostLine cost={dual.cost} loot={state.loot} region={region} />
                    <button type="button" className="em-btn" disabled={busy === 'dual'} onClick={() => craft(dual)}>{busy === 'dual' ? '…' : 'TRAIN'}</button>
                  </>
                : <small>LEARN MAGIC FIRST</small>}
          </div>
          <div className="em-gun-pic"><i style={{ backgroundImage: `url(${BASE}combat/weapons/dualagony.webp)` }} aria-hidden="true" /></div>
        </div>
        {state.pack.dual && (Number(state.arsenal.onehand) || 1) >= 2 && (() => {
          const pair = itemOf('pair'); const can = !!pair && !state.pack.pair && canPay(pair.cost, state.loot);
          const wp = weaponAt('onehand', Math.max(1, Number(state.arsenal.onehand) || 1) as 1 | 2 | 3 | 4);
          const wurl = `url(${BASE}combat/weapons/${wp.art}.webp)`, furl = `url(${BASE}combat/weapons/firehand.webp)`;
          return (
            <div className={`em-gun-card em-dual ${state.pack.pair ? 'have' : can ? 'can' : 'dim'}`}>
              <div className="em-gun-main">
                <div className="em-gun-name"><b>BALANCED FORCE</b>{state.pack.pair && <span>UNLOCKED</span>}</div>
                <small>{`TWO ${wp.name.toUpperCase()}S, OR TWO SPELLS`}</small>
                {!state.pack.pair && pair && <><CostLine cost={pair.cost} loot={state.loot} region={region} /><button type="button" className="em-btn" disabled={busy === 'pair'} onClick={() => craft(pair)}>{busy === 'pair' ? '…' : 'CRAFT'}</button></>}
              </div>
              <div className="em-gun-pic em-bal-ico">
                <span className="em-bal-set"><i style={{ backgroundImage: furl }} aria-hidden="true" /><i style={{ backgroundImage: furl, transform: 'scaleX(-1)' }} aria-hidden="true" /></span>
                <span className="em-bal-set"><i style={{ backgroundImage: wurl, transform: 'scaleX(-1)' }} aria-hidden="true" /><i style={{ backgroundImage: wurl }} aria-hidden="true" /></span>
              </div>
            </div>
          );
        })()}
      </section>
      <section><h3><ItemIcon kind="twohand" size={20} /> TWO-HANDED</h3><GunCard cls="twohand" state={state} region={region} busy={busy} onCraft={craft} ask={needsEnchant === 'twohand' && !preview ? (e) => void pickEnchant(e) : null} /></section>
      <section><h3><ItemIcon kind="bow" size={20} /> BOW</h3><GunCard cls="bow" state={state} region={region} busy={busy} onCraft={craft} ask={needsEnchant === 'bow' && !preview ? (e) => void pickEnchant(e) : null} /></section>
      <h2 className="em-forge-title">DARK ARTS</h2>
      {SPELL_ORDER.map((c) => (
        <section key={c}><h3><SpellIcon school={c} size={20} /> {MAGIC_NAMES[c]}</h3><GunCard cls={c} state={state} region={region} busy={busy} onCraft={craft} label={MAGIC_NAMES[c]} noBack /></section>
      ))}
      {state.windowEnds && <p className="em-fine">PRICES UPDATE IN {untilText(state.windowEnds - now)}.</p>}
    </div>
  );
}

/** The forge and the alchemist as a popup. */
export default function Shop({ onClose, onBought, septims = 0 }: { onClose: () => void; onBought: () => void; septims?: number }) {
  return (
    <div className="em-scene-back" role="dialog" aria-modal="true" aria-label="The forge and the alchemist" onClick={onClose}>
      <article className="em-scene em-shop" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="em-card-x" onClick={onClose} aria-label="Close">×</button>
        <h2>FORGE & ALCHEMIST</h2>
        <ShopBody onBought={onBought} septims={septims} />
      </article>
    </div>
  );
}
