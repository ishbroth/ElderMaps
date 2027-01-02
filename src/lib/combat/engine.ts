// The combat game's rules. Enemies walk out of the picture's ground toward the traveller, growing as they come (their size follows the picture's perspective: see Spawns.person);
// the traveller holds a finger on the screen to charge an attack and lets go to strike, so a quick tap is a weak blow and a held one a heavy one. A sword or axe needs its swing
// to finish before the next blow counts; the bow draws and arcs its arrow; magic builds a bolt, a spike or a fireball; life drain is a stream that runs while the finger is down.

import { climb, cruise, stoop, type Air } from './wingbeat';
import { BOSSES, ENEMIES, STRIKE_SHARE, enemyById, healthForLevel, isSpell, playerPowerForLevel, scaledWaves, strengthForLevel, threatOf, weaponAt, type Arsenal, type BossId, type EnemyId, type EnemyType, type Enchant, type ItemCls, type RaidPlan, type Weapon } from './data';

/** Where enemies come from: the horizon line (v), spots on the ground (u, v) they step out of, and how big people look in the picture. */
export interface Spawns {
  horizon: number;
  points: { u: number; v: number }[];
  scale?: number;
  buildingM?: number;
  person?: { v: number; h: number };
  high?: { u: number; v: number }[];
  edges?: { u: number; v: number }[];
}
export const DEFAULT_SPAWNS: Spawns = { horizon: 0.56, points: [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 0.18, 0.5, 0.78].map((u, i) => ({ u, v: 0.62 + (i % 3) * 0.05 })) };

const PERSON_HEIGHT = 0.3;
/** How far along (of the way from the far end of the street to the player) a foe stands while it waits for its turn, and strikes from at 1. */
const HOLD = 0.62;
/** What a foe's blow sounds like, by what it is. */
const meleeSound = (id: string): string => (['skeleton', 'wight', 'gjenganger'].includes(id) ? 'melee-undead' : ['brassspider', 'brasssphere', 'colossus'].includes(id) ? 'melee-metal' : ['bandit', 'banditmaned', 'banditscale', 'vampire', 'vampirelord', 'sorcerer', 'dremora'].includes(id) ? 'melee-humanoid' : 'melee-beast');

/** How hard a dragon hits (a share of what other foes of its kind would): it is to be barely beaten, at any level, by anyone playing at a middling pace with the best weapon of their level. */
const DRAGON_MERCY = 0.72, DRAGON_HEALTH = 1.6;   // (about a third of the way back from the original difficulty: at level 13 with the best weapon the dragon has 0.9 of its original health against the traveller blows and hits 0.72 as hard)
/** The attack timings of the dragon close up (seconds): when the blow lands, when a breath starts to blast, and how long the whole attack is. */
export const ATTACK = { bite: { hit: 1.12, total: 2.0 }, tail: { hit: 0.8, total: 1.4 }, breath: { hit: 0, blast: 0.95, total: 3.0 } }; // the feet are below the bottom of the screen when it is on you: you see the chest, not the whole body
const lerpN = (a: number, b: number, t: number): number => a + (b - a) * t;
const strikeHeight = (size: number) => Math.min(1.1, 0.7 * Math.pow(size, 0.55)); // (a fifth less than before: foes had been coming up too large)
export const SLOW_FACTOR = 0.3;
export const SLOW_SECONDS = 8;
/** How close an enemy must be (how far along its walk) for a sword or axe to reach it. */
const REACH_P = 0.45;
/** Seconds the drain is shut off after the finger is lifted (shorter when a weapon struck at the same moment). */
const DRAIN_REST = 1.5;
const DRAIN_REST_WITH_BLOW = 0.8;
const TAP_STRENGTH = 0.2;
/** A touch shorter than this (seconds) is a tap; longer is a drawn bow, an overhead blow. */
const TAP_SECONDS = 0.3;
/** A tapped arrow only reaches an enemy that is closer than about two steps off. */
const WEAK_P = 0.3;
/** How close (how far along its walk) an enemy must be for magic to land: well short of a sword's reach, and a bow drawn back fully reaches the farthest of all. A dragon in the sky is a big mark, so its magic reach is a bit nearer. */
const MAGIC_P = 0.16;
const MAGIC_P_SKY = 0.32;
const smooth01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Both one-handed weapons drawn back this long (seconds) strike together. */
const DUAL_HOLD = 1;
/** The second of the two blows ('pow, POW') comes this long after the first. */
const POW_GAP = 0.3;
/** A life drain that has run this long without a rest makes the hand shake, and it must cool this long. */
const DRAIN_LIMIT = 7, DRAIN_COOL = 1.6;

export interface Enemy {
  id: number;
  type: EnemyType;
  boss: boolean;
  u0: number; v0: number; toU: number;
  u: number; v: number;
  /** How far along its way (0 to 1). */
  p: number;
  /** The seconds the whole way takes. */
  travel: number;
  hp: number; maxHp: number;
  state: 'walking' | 'ready' | 'advance' | 'striking' | 'retreat' | 'aiming' | 'leaving' | 'dying';
  /** When it last shot or cast from where it stands (the game's clock), for its attack movement. */
  castT?: number;
  /** Foot enemies fight one at a time in turn: the seconds before this one may take its turn, the shots it still has to fire from where it stands back, and where it stands in the line. */
  cd?: number; shots?: number; slotU?: number; lastTurn?: number;
  /** Shots fired from afar so far (a shooter stops at a distance for three, then rushes in); and whether this one carries a bow (a bandit archer). */
  aim?: number; archer?: boolean;
  t: number;
  hurt: number;
  phase: number;
  exit: number;
  /** Seconds it is slowed by frost, and its walking pose clock. */
  chill: number;
  /** An Enchanted weapon's fire, frost or shock showing over the whole of the foe for a moment (t counts up to life). */
  ench?: { style: Enchant; t: number; life: number };
  /** Burning from a fire weapon (seconds left, health lost a second, the part not yet taken off), and stunned by a shock one (seconds). */
  burn?: { left: number; dps: number; acc: number; shown: number };
  stun?: number;
  gait: number;
  /** Where it stops to fight, how far along its walk (a bow stops farthest out, magic nearer, a blade at the usual place), and how hard it is running (0 a walk, 1 flat out). */
  hold: number; run: number;
  lift: number;
  /** A dragon in the sky of a city picture: circling far off, swooping in close and pausing to strike, then back up. */
  sky?: {
    mode: 'circle' | 'swoop' | 'hover' | 'retreat'; /** The wingbeat clock, what the beat is doing now, and how far it is carrying him off his path (wingbeat.ts). */ wb?: number; air?: Air | null; rise?: number; t: number; next: number; baseV: number; hit: number; attacking: boolean; /** 0 to 1: how far the head has come out of the picture at the player (the bite). */ bite: number; /** Whether it is a fire dragon or a frost one for good (its breath, its eyes and the glow in its skin), and whether it still owes the city a breath on its way round. */ element?: 'fire' | 'ice' | 'shock'; owed?: boolean; /** The part of the picture's height the flight is laid into now: where the screen's top is, and how much of it shows. */ win?: { v0: number; span: number };
    /** The attack under way while it hovers close: a bite (the head comes in, tilts, opens and snaps), a tail whip (it turns and lashes) or a breath (the head comes in and blasts). */
    atk?: 'bite' | 'tail' | 'breath' | null; /** Seconds into that attack. */ atkT?: number; /** What a breath is made of. */ kind?: 'fire' | 'ice' | 'shock'; /** The attack before this one (never the same twice running). */ last?: string; /** Seconds before the next attack. */ cool?: number; /** The blow of this attack has landed. */ dealt?: boolean;
    /** Breathing fire or frost down onto the city while it circles far off (for show): its kind and the seconds it has been going, and when the next is. */
    far?: { kind: 'fire' | 'ice' | 'shock'; t: number } | null; nextFar?: number;
    /** The angle round the circle it flies (kept going through a swoop, a hover and a retreat so it rejoins the circle where it would be), and where a swoop or retreat started from. */
    ph?: number; u0?: number; p0?: number; dv?: number;
    /** The circle's other motions: how near it comes round (a slow wave), the way it turns, how fast it turns now and the seconds until it changes direction. */
    dp?: number; dir?: number; vel?: number; dirT?: number; /** On the way back to the ring: how far along, where from, and which way he is heading. */ tau?: number; v0?: number; heading?: number; /** Which of the four heads he wears (dragon3dV17), 0 to 3; 4 to 15 are the same four with the bony, spined face (three dragons in four). */ head?: number;
  };
}

export interface Effect {
  kind: 'slash' | 'arrow' | 'bolt' | 'spike' | 'fireball' | 'burst' | 'miss' | 'shout' | 'number' | 'incoming' | 'enchant';
  /** For an incoming shot: what it is (arrow, spell, dark, fire, ice). */
  style?: string;
  u0: number; v0: number; u: number; v: number;
  t: number; life: number; size: number;
  /** A number to show (damage), and whether it was a full-strength blow. */
  value?: number; crit?: boolean;
  /** How high an arrow's arc rises (a share of the screen's height), and the kind of a slash (a wide sweep, an overhead chop, or both weapons crossing). */
  arc?: number; pose?: 'sweep' | 'overhead' | 'dual';
}

export type Outcome = 'fighting' | 'won' | 'lost';

/** One hand's weapon or spell and what it is doing. */
export interface Slot {
  weapon: Weapon;
  /** 0 to 1 while the finger is down. */
  charge: number;
  /** Seconds before it can begin charging again (the swing, shot or cast is still going on, or the drain is resting). */
  cd: number;
  /** 0 to 1: how far through the swing it is (for the picture of the hands), and 0 when it is not swinging. */
  swing: number;
  charging: boolean;
  /** Seconds the finger has been down on this hand (how long it was drawn back). */
  held: number;
  /** Which hand it is in: the left (always magic), the right (always the one-handed weapon), or both (a two-handed weapon or the bow). */
  hand: 'left' | 'right' | 'both';
  /** This hand's own finger: down or not, and where it points. */
  holding: boolean;
  aim: { u: number; v: number };
  /** How the weapon moves in the swing now going on (for the picture of the arms), and which of its two one-handed blows comes next. */
  style?: 'stab' | 'back' | 'sweep' | 'hammer' | 'cross';
  alt?: boolean;
  /** A life drain that has been running: seconds of drain since its last rest (after seven the hand shakes and has to cool for a moment). */
  heat?: number;
  /** The foe this hand's life drain is streaming from now (each hand draws its own beam). */
  drainAt?: Enemy | null;
}

export interface GameOptions {
  plan: RaidPlan;
  spawns: Spawns;
  arsenal: Arsenal;
  /** The enchantment picked for each Enchanted weapon (by kind). */
  enchants?: Partial<Record<ItemCls, Enchant | null>>;
  /** What is in the hands (one or two items: a second only when two hands are unlocked). */
  hands: ItemCls[];
  level?: number;
  /** The dragon of the traveller's own home city: it is made quite gentle. */
  homeDragon?: boolean;
  /** Health potions and shouts the traveller carries. */
  potions?: number;
  shouts?: number;
  random?: () => number;
  /** How wide an enemy's picture is against its height, for aiming (given by the screen). */
  ratio?: (e: Enemy) => number;
  /** The picture has sky to fly in and the plan is a dragon: where the sky ends (the dragon circles above that). */
  dragonSky?: { v: number };
}

export class Game {
  readonly plan: RaidPlan;
  readonly spawns: Spawns;
  readonly arsenal: Arsenal;
  readonly enchants: Partial<Record<ItemCls, Enchant | null>>;
  slots: Slot[] = [];
  maxHealth: number;
  health: number;
  paused = false;
  potions: number;
  shouts: number;
  /** Seconds of slowed time left, and of the shout's flash. */
  slowLeft = 0;
  shoutT = 0;
  /** Struck down with a potion in the pack: the fight waits for the answer. */
  downed = false;
  /** Told when a blow lands (hit) or is taken (hurt), so the phone can buzz. */
  onBuzz?: (kind: 'hit' | 'hurt' | 'heavy' | 'rumble' | 'buzz') => void;
  /** A sound the screen should make (a dragon's bite, a blow taken, a breath, a strike): named here, made there. */
  onSfx?: (name: string) => void;
  /** Burning or chilled (after a breath or a spell): health drains for a few seconds, with a crackle or a crack and a low shake of the phone. */
  afflict: { kind: 'fire' | 'ice' | 'shock'; left: number; tick: number } | null = null;
  /** What the last blow struck with, for its sound. */
  strikeKind: 'blade' | 'blunt' | 'arrow' | 'magic' = 'blade';
  enemies: Enemy[] = [];
  effects: Effect[] = [];
  outcome: Outcome = 'fighting';
  killed = 0;
  /** What was vanquished, by kind (the server turns it into experience). */
  killedBy: Record<string, number> = {};
  escaped = 0;
  banner = '';
  /** Set by the screen while the dragon's model is still on its way: he does not come (nor does his health bar) until he can be seen. */
  skyHidden = false;
  bannerT = 0;
  shake = 0;
  hitFlash = 0;
  /** Any finger down, and where the last one pointed (each hand keeps its own, on its slot). */
  get holding(): boolean { return this.slots.some((s) => s.holding); }
  aim = { u: 0.5, v: 0.6 };
  /** The part of the picture that is on the screen (when it is zoomed in, its sides are cut off): enemies stay inside it. */
  /** What is on the screen, in the picture's units: its left, right and top edge, and (set by the screen) the lowest line a foe may stand on: above the buttons and the joystick and above the picture's own bottom edge. */
  view: { u0: number; u1: number; v0: number; v1?: number; safeV?: number } = { u0: 0, u1: 1, v0: 0 };
  /** The line a foe's feet end on, as it stands waiting. */
  private standV(): number { return Math.min(0.9, Math.max(0.5, this.view.safeV ?? 0.84)); }
  /** Where a coming foe is: from where it started to the line it stands on (when it has come as far as it holds), and on toward you as it strikes. */
  private vAt(e: Enemy): number {
    const stand = this.standV(), hold = Math.max(0.2, e.hold ?? HOLD), end = e.v0 + (stand - e.v0) / hold, raw = e.v0 + (end - e.v0) * e.p;
    // a foe may come right up to you, but its BODY stays in the picture and above the buttons: the middle of it never goes lower than a little above the line the buttons start at (or the picture's own bottom edge); the feet may go below it and be cut off, the more so the closer it comes
    const centre = (this.view.safeV ?? 0.84) - 0.1;
    return Math.min(raw, centre + 0.5 * this.heightOf(e));
  }
  /** The enemy the drain is on now, if it is streaming. */
  drainOn: Enemy | null = null;
  ratio: (e: Enemy) => number;
  private random: () => number;
  private nextId = 1;
  private wave = -1;
  private toSpawn: { type: EnemyType; boss: boolean }[] = [];
  private spawnGap = 0;
  private pause = 1.2;
  private bossDone = false;
  private quota = 0;
  /** Whose turn it is to step forward and strike (one at a time), and the number of foes that have been let in. */
  private turn: number | null = null;
  t = 0;
  private order: { type: EnemyType; boss: boolean }[][];
  private strength: number;
  private easy = 1;
  /** A dragon's breath coming at the screen (fire or ice), 0 to 1.4 seconds. */
  breath: { t: number; kind: 'fire' | 'ice' | 'shock' } | null = null;
  /** The breath has already struck (it does so just after it starts). */
  breathLanded = false;
  private easyBoss = 1;
  /** What the traveller's blows are multiplied by at this level, and the beginner's ease of a dragon's health (set in the constructor). */
  private playerPow = 1;
  private dragonEase = 1;
  private pending: { t: number; run: () => void }[] = [];
  private finalBoss: BossId | null;
  private dragonSky: { v: number } | null;

  constructor(o: GameOptions) {
    this.plan = o.plan; this.spawns = o.spawns; this.arsenal = o.arsenal; this.enchants = o.enchants ?? {};
    this.random = o.random ?? Math.random;
    this.ratio = o.ratio ?? (() => 0.5);
    this.maxHealth = healthForLevel(o.level ?? 0);
    this.health = this.maxHealth;
    this.potions = o.potions ?? 0;
    this.shouts = o.shouts ?? 0;
    this.strength = strengthForLevel(o.level ?? 0);
    // a beginner meets weaker foes: they toughen with the traveller's level (the dragons most of all)
    const lv = Math.max(0, o.level ?? 0);
    const best = Math.max(...(Object.entries(o.arsenal) as [ItemCls, number][]).filter(([, t]) => t > 0).map(([c, t]) => weaponAt(c, Math.max(1, t)).damage), 16);
    const power = Math.pow(best / 16, 0.85); // a stronger weapon meets tougher foes, so a fight takes about as long whatever you carry
    const late = 1; // (the foes no longer grow faster than you beyond the early levels: they grow along the slowing curve of the levels, half as much as you do: see data.ts)
    this.playerPow = playerPowerForLevel(lv);
    this.easy = (0.45 + 0.55 * Math.min(1, lv / 12)) * late * power;
    this.easyBoss = (0.1 + 0.9 * Math.min(1, lv / 30)) * late * power * (o.homeDragon ? 0.3 : 1);
    // The dragon is meant to be BARELY beaten, every time, by anyone who aims and fires at a middling pace, at any level, with the best weapon of that level. Its health follows the LEVEL (along the slowing curve, half what the traveller's grows:
    // see data.ts), not the weapon: a weaker weapon makes the same fight harder, a better one easier. The beginner's ease is gentler still: it reaches the full figure at level 13. It hits less hard than other foes (DRAGON_MERCY).
    this.dragonEase = (0.08 + 0.92 * Math.min(1, lv / 13) ** 2) * (o.homeDragon ? 0.3 : 1);
    this.setHands(o.hands);
    // the foes come one after another and are fought in turn, so there are fewer of them than there were when each struck once and left: a set number for the place, fewer for the strong kinds
    const total = scaledWaves(o.plan, o.level ?? 0).reduce((a, b) => a + b, 0);
    const first = o.plan.enemies[0] ? enemyById(o.plan.enemies[0]) : null;
    // a shield city has no lesser foes: the dragon alone, from the first moment (it is who must be killed to clear the gates)
    this.quota = o.plan.boss === 'dragon' && o.plan.dragonSky ? 0 : o.plan.exact ? total : Math.max(o.plan.enemies.length ? 2 : 0, Math.min(first && threatOf(first) === 'strong' ? 3 : 7, Math.ceil(total * 0.45)));
    this.order = [Array.from({ length: this.quota }, () => ({ type: enemyById(o.plan.enemies[Math.floor(this.random() * o.plan.enemies.length)]), boss: false }))];
    // a dragon is never an ordinary enemy, and only some places have one as the last boss: a shield city always (its plan ends in one), a smaller town or city (not a shield) now and then (1 in 20), and no other place ever
    this.finalBoss = o.plan.boss;
    this.dragonSky = o.dragonSky ?? null;
    if (o.plan.dragonSky && o.plan.boss !== 'dragon' && this.random() < 0.05) this.finalBoss = 'dragon';
    if (this.finalBoss === 'dragon') this.pause = 2.4;   // (long enough to hear it coming)
  }

  /** A weapon as it is carried: an Enchanted one has the enchantment its owner chose. */
  private armed(c: ItemCls, tier: number): Weapon { const w = weaponAt(c, tier); return w.enchanted ? { ...w, enchant: this.enchants[c] ?? 'fire' } : w; }

  /** Puts these into the hands (the weapons the traveller owns, up to two, and a two-handed weapon or a bow takes both). */
  setHands(classes: ItemCls[]) {
    const owned = classes.filter((c) => this.arsenal[c] > 0);
    const list = owned.length ? owned : (['onehand'] as ItemCls[]);
    const mk = (c: ItemCls, hand: Slot['hand']): Slot => ({ weapon: this.armed(c, this.arsenal[c] || 1), charge: 0, cd: 0, swing: 0, charging: false, held: 0, hand, holding: false, aim: { u: 0.5, v: 0.6 }, alt: hand === 'left' });
    const first = list[0];
    if (first === 'twohand' || first === 'bow') { this.slots = [mk(first, 'both')]; return; }
    // the right hand holds the one-handed weapon and the left hand holds magic, always; a hand with nothing for it stays empty
    const sword = list.find((c) => c === 'onehand'), spell = list.find((c) => isSpell(c));
    this.slots = [...(sword ? [mk(sword, 'right')] : []), ...(spell ? [mk(spell, 'left')] : [])];
    if (!this.slots.length) this.slots = [mk('onehand', 'right')];
  }

  /** Arms the hands as the wheel chose: a two-handed weapon or the bow (both), or an item in the left and/or the right hand (each a one-handed weapon or a school of magic, at the tier given). */
  arm(choice: { both?: { cls: ItemCls; tier: number } | null; left?: { cls: ItemCls; tier: number } | null; right?: { cls: ItemCls; tier: number } | null }) {
    const mk = (it: { cls: ItemCls; tier: number }, hand: Slot['hand']): Slot => ({ weapon: this.armed(it.cls, it.tier), charge: 0, cd: 0, swing: 0, charging: false, held: 0, hand, holding: false, aim: { u: 0.5, v: 0.6 }, alt: hand === 'left' });
    if (choice.both) { this.slots = [mk(choice.both, 'both')]; return; }
    const slots: Slot[] = [];
    if (choice.right) slots.push(mk(choice.right, 'right'));
    if (choice.left) slots.push(mk(choice.left, 'left'));
    this.slots = slots.length ? slots : [mk({ cls: 'onehand', tier: 1 }, 'right')];
  }

  get totalEnemies(): number { return this.quota + (this.finalBoss ? 1 : 0); }
  get remaining(): number { return Math.max(0, this.totalEnemies - this.killed - this.escaped); }
  get alive(): Enemy[] { return this.enemies.filter((e) => e.state !== 'dying' && e.state !== 'leaving'); }
  get shouting(): boolean { return this.slowLeft > 0; }

  // ---- the finger ----

  /** One finger works every hand: wherever it touches, both hands (with two) aim there. */
  press(u: number, v: number, _side: 'left' | 'right' = 'right') {
    if (this.outcome !== 'fighting' || this.paused || this.downed) return;
    this.aim = { u, v };
    for (const s of this.slots) { s.holding = true; s.aim = { u, v }; if (s.weapon.cls !== 'drain' && s.cd <= 0) { s.charging = true; s.charge = 0; s.held = 0; } }
  }
  move(u: number, v: number, _side: 'left' | 'right' = 'right') { this.aim = { u, v }; for (const s of this.slots) if (s.holding) s.aim = { u, v }; }
  setAim(u: number, v: number, _side: 'left' | 'right' = 'right') { this.aim = { u, v }; for (const s of this.slots) s.aim = { u, v }; }
  /**
   * Lifts the finger: whatever was charging strikes, with a strength by how long it was held. With two hands the blows come one after the other, the right hand first and the left a split second behind
   * it ("pow, POW"): two one-handed weapons held back a full second end in a big second blow (and a buzz in the hand). A life drain just stops and rests.
   */
  release(_side: 'left' | 'right' = 'right') {
    const hands = this.slots.filter((s) => s.holding);
    if (!hands.length) return;
    const strikers = hands.filter((s) => s.weapon.cls !== 'drain' && s.charging).sort((a, b) => (a.hand === 'left' ? 1 : 0) - (b.hand === 'left' ? 1 : 0));
    const bigPair = this.slots.length > 1 && strikers.length === 2 && strikers.every((s) => s.weapon.cls === 'onehand' && s.held >= DUAL_HOLD);
    strikers.forEach((s, i) => {
      const strength = Math.max(TAP_STRENGTH, s.charge), big = bigPair && i === 1;
      s.holding = false; s.charging = false;
      const run = () => { this.strike(s, big ? 1 : strength, big ? 'dual' : undefined); s.charge = 0; };
      if (i === 0) run(); else { s.cd = Math.max(s.cd, POW_GAP * i + 0.02); this.pending.push({ t: POW_GAP * i, run }); }   // (until its own blow is struck this hand is busy: a new press then cannot start a charge the blow would wipe)
    });
    const struck = strikers.length > 0;
    for (const s of hands) {
      s.holding = false;
      if (s.weapon.cls === 'drain') { s.charging = false; s.heat = 0; s.cd = Math.max(s.cd, struck ? DRAIN_REST_WITH_BLOW : DRAIN_REST); }
    }
    if (!this.slots.some((s) => s.holding && s.weapon.cls === 'drain')) this.drainOn = null;
  }

  // ---- finding what was aimed at ----

  /** Is the enemy within a hand-held weapon's reach? A dragon in the sky is not until it has come down to attack (it hovers in front, wings beating): out of reach of a blade while it circles and swoops in, though magic and arrows can reach it sooner. */
  inMelee(e: Enemy): boolean { return e.p >= REACH_P && (!e.sky || e.sky.mode === 'hover'); }

  /** The enemy at this point (the one in front if several), or the nearest within a hand's width. */
  pick(u: number, v: number, meleeOnly = false): Enemy | null {
    let best: Enemy | null = null; let bestScore = Infinity;
    for (const e of this.alive) {
      if (meleeOnly && !this.inMelee(e)) continue;
      const h = this.heightOf(e), w = h * this.ratio(e);
      const inside = u >= e.u - w / 2 && u <= e.u + w / 2 && v >= e.v - h && v <= e.v + 0.02;
      const d = Math.hypot(u - e.u, (v - (e.v - h / 2)) * 1.1);
      const score = inside ? -e.v : d + 1;
      if ((inside || d < 0.14) && score < bestScore) { best = e; bestScore = score; }
    }
    return best;
  }

  // ---- blows ----

  /** The traveller takes a blow worth a share of their health (the share is the range for the foe's kind, scaled). */
  private hurt(share: [number, number], scale = 1, sound = 'hurt') {
    if (this.outcome !== 'fighting' || this.downed) return;
    const [lo, hi] = share;
    this.health -= this.maxHealth * (lo + this.random() * (hi - lo)) * this.strength * scale;
    this.shake = 0.5; this.hitFlash = 1; this.onBuzz?.(sound === 'breathhit-shock' ? 'buzz' : sound.startsWith('breathhit') ? 'heavy' : 'hurt'); this.onSfx?.(sound);
    if (this.health <= 0) { if (this.potions > 0) { this.health = 0; this.downed = true; } else { this.health = 0; this.outcome = 'lost'; } }
  }

  private damage(e: Enemy, amountIn: number, crit = false, ench?: Enchant | null) {
    if (e.state === 'dying') return;
    const amount = amountIn * this.playerPow;   // (the traveller's blows grow with the level: see data.ts)
    e.hp -= amount; e.hurt = 0.18; this.onBuzz?.('hit'); this.onSfx?.('strike-' + this.strikeKind);
    // an Enchanted weapon leaves a little fire, frost or shock on the foe it strikes (only on that foe)
    if (ench && ench !== this.immuneTo(e)) this.enchantBite(e, amount, ench);
    this.effects.push({ kind: 'number', u0: e.u, v0: e.v - this.heightOf(e) * 0.8, u: e.u, v: e.v - this.heightOf(e) * 0.8, t: 0, life: 0.8, size: crit ? 1.4 : 1, value: Math.round(amount), crit });
    this.finish(e);
  }

  /** A foe whose health has run out dies (once). */
  private finish(e: Enemy) {
    if (e.hp <= 0 && e.state !== 'dying') { e.state = 'dying'; e.t = 0; this.killed++; this.killedBy[e.type.id] = (this.killedBy[e.type.id] ?? 0) + 1; if (e.type.id === 'dragon') this.onSfx?.('dragon-death'); }
  }

  /** Extra health taken off by an enchantment (it shows as a smaller number of its own), apart from the blow itself. */
  private chip(e: Enemy, amount: number, size = 0.8) {
    if (e.state === 'dying' || amount < 1) return;
    e.hp -= amount;
    this.effects.push({ kind: 'number', u0: e.u, v0: e.v - this.heightOf(e) * 0.95, u: e.u, v: e.v - this.heightOf(e) * 0.95, t: 0, life: 0.7, size, value: Math.round(amount), crit: false });
    this.finish(e);
  }

  /** The enchantment that does nothing to this foe: a dragon shrugs off its own element (one with no element of its own breathes fire), the Storm Golem shock, the Brass Colossus fire, the giants frost. */
  private immuneTo(e: Enemy): Enchant | null {
    if (e.type.id === 'dragon') { const el = e.sky?.element ?? 'fire'; return el === 'ice' ? 'frost' : el; }
    return e.type.id === 'stormgolem' ? 'shock' : e.type.id === 'colossus' ? 'fire' : e.type.id === 'giant' || e.type.id === 'giantchief' ? 'frost' : null;
  }

  /** What an Enchanted weapon does besides the blow: FIRE sets the foe burning (about half the blow's damage again over three seconds, and it keeps burning while it fights); FROST chills it (it moves at two fifths speed for a few seconds) and adds a quarter of the blow, nearly half again to one already chilled (the cold cracks it); SHOCK adds a third and stuns it for a moment, and the bolt leaps to the nearest other foe for a third of the blow. The look of it (over the whole body) goes on for as long as the effect lasts. */
  private enchantBite(e: Enemy, amount: number, ench: Enchant) {
    if (ench === 'fire') {
      const dps = Math.max(e.burn?.dps ?? 0, (amount * 0.5) / 3);
      e.burn = { left: 3, dps, acc: e.burn?.acc ?? 0, shown: e.burn?.shown ?? 0 };
      e.ench = { style: 'fire', t: 0, life: 3.2 };
    } else if (ench === 'frost') {
      const was = e.chill > 0;
      e.chill = Math.max(e.chill, 3);
      e.ench = { style: 'frost', t: 0, life: 3 };
      this.chip(e, amount * (was ? 0.45 : 0.25), was ? 1.05 : 0.85);
    } else {
      e.ench = { style: 'shock', t: 0, life: 0.9 };
      e.stun = Math.max(e.stun ?? 0, 0.4);
      this.chip(e, amount * 0.3);
      let near: Enemy | null = null, best = 0.3;
      for (const o of this.enemies) { if (o === e || o.state === 'dying' || o.state === 'leaving' || this.immuneTo(o) === 'shock') continue; const d = Math.hypot(o.u - e.u, (o.v - e.v) * 0.7); if (d < best) { best = d; near = o; } }
      if (near) { near.ench = { style: 'shock', t: 0, life: 0.7 }; near.stun = Math.max(near.stun ?? 0, 0.25); this.chip(near, amount * 0.33); this.effects.push({ kind: 'bolt', u0: e.u, v0: e.v - this.heightOf(e) * 0.5, u: near.u, v: near.v - this.heightOf(near) * 0.5, t: 0, life: 0.22, size: 1 }); }
    }
  }

  private strike(slot: Slot, strength: number, mode?: 'dual') {
    const w = slot.weapon;
    const crit = strength >= 0.98;
    const dmg = w.damage * (0.25 + 0.75 * strength) * (crit ? 1.25 : 1);
    const target = this.pick(slot.aim.u, slot.aim.v, w.melee);
    slot.cd = w.swing; slot.swing = 0.0001;
    // how the arm moves: two one-handed blows in turn (a stab, then a backslash; the other hand starts with the other one), a two-handed weapon swiping across (tapped) or hammering down (held), both blades crossing
    if (mode === 'dual') slot.style = 'cross';
    else if (w.cls === 'twohand') slot.style = slot.held < TAP_SECONDS ? 'sweep' : 'hammer';
    else if (w.cls === 'onehand') { slot.style = slot.alt ? 'back' : 'stab'; slot.alt = !slot.alt; }
    else slot.style = undefined;
    this.strikeKind = w.cls === 'bow' ? 'arrow' : (w.cls === 'shock' || w.cls === 'frost' || w.cls === 'fire' || w.cls === 'drain') ? 'magic' : slot.style === 'hammer' ? 'blunt' : 'blade';
    if (slot.style === 'hammer' || slot.style === 'cross') this.onSfx?.('cry'); // (the shout of a power blow)
    const fromU = slot.hand === 'both' ? 0.5 : slot.hand === 'right' ? (this.slots.length > 1 ? 0.65 : 0.6) : (this.slots.length > 1 ? 0.35 : 0.4);
    if (w.cls === 'bow' || w.cls === 'twohand' || mode === 'dual') { this.special(slot, strength, mode, fromU); return; }
    if (!target) { this.effects.push({ kind: w.melee ? 'miss' : w.cls === 'shock' ? 'bolt' : w.cls === 'frost' ? 'spike' : 'fireball', u0: fromU, v0: 1, u: slot.aim.u, v: slot.aim.v, t: 0, life: w.melee ? 0.3 : 0.4, size: strength }); return; }
    const tu = target.u, tv = target.v - this.heightOf(target) * 0.55;
    // magic only lands on what has come within its (middling) reach: farther off it fizzles out on the way
    if (!w.melee && target.p < (target.sky ? MAGIC_P_SKY : MAGIC_P)) {
      this.effects.push({ kind: w.cls === 'shock' ? 'bolt' : w.cls === 'frost' ? 'spike' : 'fireball', u0: fromU, v0: 1, u: fromU + (tu - fromU) * 0.38, v: 1 + (tv - 1) * 0.38, t: 0, life: 0.3, size: strength * 0.6 });
      return;
    }
    const id = target.id;
    const alive = () => this.enemies.find((x) => x.id === id && x.state !== 'dying');
    if (w.melee) {
      this.effects.push({ kind: 'slash', u0: fromU, v0: 1, u: tu, v: tv, t: 0, life: 0.32, size: 1 });
      this.pending.push({ t: w.swing * 0.5, run: () => { const e = alive(); if (e) { this.damage(e, dmg, crit, w.enchant); this.shake = Math.max(this.shake, 0.15); } } });
      return;
    }
    if (w.cls === 'shock') {
      this.effects.push({ kind: 'bolt', u0: fromU, v0: 1, u: tu, v: tv, t: 0, life: 0.3, size: strength });
      this.pending.push({ t: 0.06, run: () => { const e = alive(); if (e) this.damage(e, dmg, crit); } });
      // it leaps to the nearest others: one at the first two tiers, two from the third
      let last = target; const chains = w.tier >= 3 ? 2 : 1;
      for (let c = 0; c < chains; c++) {
        const next = this.alive.filter((o) => o.id !== last.id && o.id !== id).sort((a, b) => Math.hypot(a.u - last.u, a.v - last.v) - Math.hypot(b.u - last.u, b.v - last.v))[0];
        if (!next || Math.hypot(next.u - last.u, next.v - last.v) > 0.3) break;
        const nid = next.id, nu = next.u, nv = next.v - this.heightOf(next) * 0.55;
        this.effects.push({ kind: 'bolt', u0: last.u, v0: last.v - this.heightOf(last) * 0.55, u: nu, v: nv, t: 0, life: 0.3, size: strength * 0.7 });
        this.pending.push({ t: 0.1 + c * 0.08, run: () => { const e = this.enemies.find((x) => x.id === nid && x.state !== 'dying'); if (e) this.damage(e, dmg * 0.5); } });
        last = next;
      }
    } else if (w.cls === 'frost') {
      this.effects.push({ kind: 'spike', u0: fromU, v0: 1, u: tu, v: tv, t: 0, life: 0.28, size: strength });
      this.pending.push({ t: 0.28, run: () => { const e = alive(); if (e) { this.damage(e, dmg, crit); e.chill = 2.5 + 2 * strength; } this.effects.push({ kind: 'burst', u0: tu, v0: tv, u: tu, v: tv, t: 0, life: 0.3, size: 0.6 }); } });
    } else if (w.cls === 'fire') {
      this.effects.push({ kind: 'fireball', u0: fromU, v0: 1, u: tu, v: tv, t: 0, life: 0.36, size: 0.5 + strength });
      this.pending.push({ t: 0.36, run: () => {
        const e = alive(); if (e) this.damage(e, dmg, crit);
        for (const o of this.alive) if (o.id !== id && Math.hypot(o.u - tu, (o.v - tv) * 1.2) < 0.13 + 0.07 * strength) this.damage(o, dmg * 0.5);
        this.effects.push({ kind: 'burst', u0: tu, v0: tv, u: tu, v: tv, t: 0, life: 0.45, size: 1 + strength }); this.shake = Math.max(this.shake, 0.2);
      } });
    }
  }

  /** The blows that differ by how the finger was used: a tapped bow is a weak arrow that reaches only near enemies and a drawn one lobs in an arc to where it was let go; a two-handed
   *  weapon sweeps when tapped and brings an overhead blow down on an enemy when held; two one-handed weapons drawn back together strike as one. */
  private special(slot: Slot, strength: number, mode: 'dual' | undefined, fromU: number) {
    const w = slot.weapon, tap = slot.held < TAP_SECONDS, crit = strength >= 0.98, au = slot.aim.u, av = slot.aim.v;
    const later = (t: number, run: () => void) => this.pending.push({ t, run });
    if (w.cls === 'bow') {
      // the better the bow the faster the arrow flies (every one faster than the first arrows were)
      const speedUp = Math.max(0, Math.min(3, w.tier - 1)), tapLife = [0.2, 0.18, 0.16, 0.14][speedUp], flightOf = [0.5, 0.44, 0.4, 0.36][speedUp];
      if (tap) {
        const t = this.pick(au, av), dmg = w.damage * 0.12;
        if (t && t.p >= WEAK_P) {
          const id = t.id, tu = t.u, tv = t.v - this.heightOf(t) * 0.55;
          this.effects.push({ kind: 'arrow', u0: 0.5, v0: 1, u: tu, v: tv, t: 0, life: tapLife, size: 0.3, arc: 0 });
          later(tapLife, () => { const e = this.enemies.find((x) => x.id === id && x.state !== 'dying'); if (e) this.damage(e, dmg, false, w.enchant); });
        } else {
          // too far off: it flies a little way and drops
          this.effects.push({ kind: 'arrow', u0: 0.5, v0: 1, u: 0.5 + (au - 0.5) * 0.35, v: 1 + (av - 1) * 0.35, t: 0, life: tapLife, size: 0.3, arc: 0 });
        }
        return;
      }
      const dmg = w.damage * (0.3 + 0.7 * strength) * (crit ? 1.25 : 1), flight = flightOf;
      this.effects.push({ kind: 'arrow', u0: 0.5, v0: 1, u: au, v: av, t: 0, life: flight, size: 0.6 + 0.4 * strength, arc: 0.1 });
      // the farther it was drawn the farther it carries: a fully drawn bow reaches the smallest, farthest foe the moment it appears
      const reach = WEAK_P * Math.pow(1 - Math.min(1, strength), 1.5);
      later(flight, () => {
        const e0 = this.pick(au, av), e = e0 && e0.p >= reach ? e0 : null;
        if (e) this.damage(e, dmg, crit, w.enchant);
        this.effects.push({ kind: 'burst', u0: au, v0: av, u: au, v: av, t: 0, life: 0.25, size: e ? 0.6 : 0.3 });
      });
      return;
    }
    if (w.cls === 'twohand') {
      if (tap) {
        // a sweep: it takes in the near enemies on both sides of where it was aimed, for a modest blow each
        const hit = this.alive.filter((e) => this.inMelee(e) && Math.abs(e.u - au) < 0.32).map((e) => e.id);
        this.effects.push({ kind: 'slash', u0: fromU, v0: 1, u: au, v: av, t: 0, life: 0.4, size: 1.9, pose: 'sweep' });
        later(w.swing * 0.5, () => { for (const id of hit) { const e = this.enemies.find((x) => x.id === id && x.state !== 'dying'); if (e) this.damage(e, w.damage * 0.45, false, w.enchant); } this.shake = Math.max(this.shake, 0.25); });
        return;
      }
      const t = this.pick(au, av, true);
      if (!t) { this.effects.push({ kind: 'miss', u0: fromU, v0: 1, u: au, v: av, t: 0, life: 0.35, size: 1 }); return; }
      const id = t.id, tu = t.u, tv = t.v - this.heightOf(t) * 0.55, dmg = w.damage * (0.6 + 0.9 * strength) * (crit ? 1.25 : 1);
      this.effects.push({ kind: 'slash', u0: tu, v0: 0, u: tu, v: tv, t: 0, life: 0.38, size: 1.8, pose: 'overhead' });
      later(w.swing * 0.55, () => {
        const e = this.enemies.find((x) => x.id === id && x.state !== 'dying'); if (e) this.damage(e, dmg, crit, w.enchant);
        for (const o of this.alive) if (o.id !== id && Math.hypot(o.u - tu, o.v - tv) < 0.14 && this.inMelee(o)) this.damage(o, dmg * 0.5);
        this.shake = Math.max(this.shake, 0.55);
      });
      return;
    }
    if (mode === 'dual') {
      const t = this.pick(au, av, true);
      if (!t) { this.effects.push({ kind: 'miss', u0: fromU, v0: 1, u: au, v: av, t: 0, life: 0.35, size: 1.3 }); return; }
      const id = t.id, tu = t.u, tv = t.v - this.heightOf(t) * 0.55, dmg = w.damage * 1.7;
      this.effects.push({ kind: 'slash', u0: fromU, v0: 1, u: tu, v: tv, t: 0, life: 0.36, size: 1.5, pose: 'dual' });
      later(w.swing * 0.5, () => { const e = this.enemies.find((x) => x.id === id && x.state !== 'dying'); if (e) { this.damage(e, dmg, true, w.enchant); this.onBuzz?.('heavy'); } this.shake = Math.max(this.shake, 0.45); });
    }
  }

  // ---- potions and shouts ----

  /** The shout: a wave that knocks the enemies back, then slows the whole fight. */
  useShout(): boolean {
    if (this.shouts <= 0 || this.outcome !== 'fighting' || this.slowLeft > 0) return false;
    this.shouts--; this.slowLeft = SLOW_SECONDS; this.shoutT = 1.2;
    this.effects.push({ kind: 'shout', u0: 0.5, v0: 1, u: 0.5, v: 0.6, t: 0, life: 1.2, size: 1 });
    for (const e of this.alive) { e.p = Math.max(0, e.p - 0.12); this.damage(e, 6); }
    return true;
  }
  /** Drinks a potion when struck down: back to full health, and the fight goes on. */
  /** Drinks a health potion in the middle of the fight (it fills the health). */
  quaff() { if (!this.downed && this.potions > 0 && this.health < this.maxHealth && this.outcome === 'fighting') { this.potions--; this.health = this.maxHealth; } }
  drink() { if (this.downed && this.potions > 0) { this.potions--; this.health = this.maxHealth; this.downed = false; } }
  fall() { if (this.downed) { this.downed = false; this.outcome = 'lost'; } }

  // ---- the enemies ----

  /** How tall an enemy is in picture heights: small at the start, filling the screen when it strikes. */
  heightOf(e: Enemy): number {
    const pr = this.spawns.person;
    const scale = this.spawns.scale ?? 1;
    // a dragon over a city: small and far off in the sky, filling the view when it hovers close
    if (e.sky) return (0.09 + 0.62 * Math.pow(Math.max(0, (e.p - 0.12) / 0.74), 1.1)) * (e.sky.win?.span ?? 1);
    const vv = e.type.flying ? Math.max(e.v0, this.spawns.horizon + 0.15) : e.v0;
    const start = pr
      ? Math.max(0.016, pr.h * Math.max(0, vv - this.spawns.horizon) / Math.max(0.05, pr.v - this.spawns.horizon)) * Math.pow(e.type.size, 0.55)
      : Math.max(0.035 * Math.max(1, scale * 0.7), PERSON_HEIGHT * Math.min(1, Math.max(0, (e.v0 - this.spawns.horizon) / (1 - this.spawns.horizon))) * scale * Math.pow(e.type.size, 0.55));
    const end = Math.max(start, strikeHeight(e.type.size) * (e.type.strike ?? 1));
    const lunge = e.state === 'striking' ? 1 + 0.12 * Math.min(1, e.t / 0.35) : 1;
    return start * Math.pow(end / start, Math.min(1, Math.max(0, e.p))) * lunge;
  }

  /** A place in the line for a new foe: one of the spots across the screen that no other foe stands in. */
  private slotFor(lo: number, hi: number): number {
    const taken = this.enemies.filter((e) => e.state !== 'dying' && e.state !== 'leaving' && !e.sky).map((e) => e.slotU ?? e.toU);
    const spots = [0.22, 0.5, 0.78].map((k) => lo + (hi - lo) * k);
    return spots.find((u) => taken.every((t) => Math.abs(t - u) > 0.1)) ?? spots[Math.floor(this.random() * 3)];
  }

  private spawn(type: EnemyType, boss: boolean) {
    if (type.id === 'dragon') {   // (a dragon always comes by air, sky in the picture or not)
      const v = Math.max(0.18, Math.min(0.5, (this.dragonSky?.v ?? 0.6) * 0.5));
      this.enemies.push({ id: this.nextId++, type, boss: true, u0: 0.5, v0: v, toU: 0.5, u: 0.5, v, p: 0.12, travel: 1, hp: Math.max(40, Math.round(type.hp * 1.4 * DRAGON_HEALTH * this.strength * this.dragonEase)), maxHp: Math.max(40, Math.round(type.hp * 1.4 * DRAGON_HEALTH * this.strength * this.dragonEase)), state: 'walking', t: 0, hurt: 0, phase: 0, exit: 1, chill: 0, gait: 0, lift: 0, hold: HOLD, run: 0, sky: { mode: 'circle', t: 0, next: 7 + this.random() * 4.5, baseV: v, hit: 0, attacking: false, bite: 0, element: ((r: number) => (r < 1 / 3 ? 'fire' : r < 2 / 3 ? 'ice' : 'shock'))(this.random()) as 'fire' | 'ice' | 'shock', head: Math.floor(this.random() * 16), owed: true } });
      return;
    }
    const pts = this.spawns.points;
    const raw = pts[Math.floor(this.random() * pts.length)] ?? { u: 0.5, v: 0.64 };
    const { u0: vu0, u1: vu1 } = this.view; const pad = Math.min(0.08, (vu1 - vu0) / 6);
    const point = { u: Math.min(vu1 - pad, Math.max(vu0 + pad, raw.u)), v: raw.v };
    const v0 = Math.min(Math.max(this.spawns.horizon + 0.02, point.v, this.view.v0 + 0.1), Math.max(this.spawns.horizon + 0.02, this.standV() - 0.14));
    const wavePace = Math.max(0.65, 1.2 - 0.07 * Math.max(0, this.wave));
    const travel = Math.min(24, Math.max(8, 6.5 * (0.065 / type.speed) * wavePace * (boss ? 1.2 : 1) * 1.7)) * (0.88 + this.random() * 0.24);
    const archer = !boss && /^bandit/.test(type.id) && this.random() < 0.4;
    // a bow stands farthest back, magic nearer, a blade comes up to the usual place
    const hold = archer ? 0.3 : type.ranged ? 0.46 : HOLD;
    this.enemies.push({
      id: this.nextId++, type, boss, u0: point.u, v0, toU: this.slotFor(vu0 + pad, vu1 - pad), slotU: undefined, u: point.u, v: v0, p: 0, travel, aim: 0, archer, hold, run: 0,
      hp: Math.max(8, Math.round(type.hp * (this.strength * (boss ? this.easyBoss : this.easy)))), maxHp: Math.max(8, Math.round(type.hp * (this.strength * (boss ? this.easyBoss : this.easy)))), state: 'walking', t: 0, hurt: 0, phase: this.random() * 6.28, exit: this.random() < 0.5 ? -1 : 1, chill: 0, gait: 0, lift: 0,
    });
  }

  /**
   * The dragon's flight is reckoned as if the whole picture showed, then laid into the part of it that is on the screen: a phone turned sideways crops the top and foot of the picture away,
   * and his circle, his size and his attacks shrink and move with what is left.
   */
  private flyDragon(e: Enemy, dt: number) {
    const s = e.sky as NonNullable<Enemy['sky']>;
    let v0 = this.view.v0, span = Math.max(0.35, (this.view.v1 ?? 1) - v0);
    if (v0 > 0.02) { v0 += 0.1 * span; span *= 0.9; }   // (a cropped picture is a short screen: the name and health bar take more of its top)
    if (s.win) e.v = (e.v - s.win.v0) / s.win.span - (s.rise ?? 0);
    this.flyRing(e, dt);
    // the wings, and what they do to him
    s.wb = (s.wb ?? e.id * 1.7) + dt;
    const prog = Math.min(1, Math.max(0, (e.p - (s.p0 ?? 0.12)) / (0.86 - (s.p0 ?? 0.12))));
    s.air = s.mode === 'circle' ? (s.far ? null : cruise(s.wb)) : s.mode === 'retreat' ? climb(s.wb) : s.mode === 'swoop' ? stoop(prog, s.wb) : null;
    s.rise = (s.rise ?? 0) + ((s.air?.rise ?? 0) - (s.rise ?? 0)) * Math.min(1, dt * 7);
    e.v += s.rise;
    // circling or climbing away he never goes so high that the top of him leaves the screen (his body is drawn above this point, the bigger the nearer he is)
    if (s.mode === 'circle' || s.mode === 'retreat') e.v = Math.max(e.v, 0.04 + 0.8 * (0.09 + 0.62 * Math.pow(Math.max(0, (e.p - 0.12) / 0.74), 1.1)));
    s.win = { v0, span }; e.v = v0 + e.v * span;
  }

  /** The dragon over a city: circle, swoop in, hover and strike, retreat, and again. */
  private flyRing(e: Enemy, dt: number) {
    const s = e.sky as NonNullable<Enemy['sky']>;
    s.t += dt; e.gait += dt * 4.5;
    // guards: a dragon whose numbers have gone wrong (not a number), or whose attack never ends, is put back on its circle instead of freezing
    if (![e.u, e.v, e.p, s.ph, s.t, s.vel].every((n) => n === undefined || Number.isFinite(n))) { s.ph = 0; s.t = 0; s.vel = 0.4 * (s.dir ?? 1); s.mode = 'circle'; s.far = null; s.atk = null; s.attacking = false; s.bite = 0; e.p = 0.2; e.u = 0.5; e.v = 0.4; }
    if (s.atk && (s.atkT ?? 0) > 5) { s.atk = null; s.attacking = false; s.bite = 0; s.cool = 0.5; }
    if (s.mode === 'swoop' && s.t > 9) { s.mode = 'hover'; s.t = 0; e.p = 0.86; }
    const amp = Math.min(0.34, Math.max(0.1, (this.view.u1 - this.view.u0) / 2 - 0.08));
    // the circle: it flies a ring seen from a little above, across the front going one way (nearer, lower, bigger) and across the back coming the other (farther, higher, smaller)
    if (s.ph === undefined) s.ph = 0;
    if (s.dp === undefined) { s.dp = this.random() * 6; s.dir = this.random() < 0.5 ? 1 : -1; s.vel = 0.4 * s.dir; s.dirT = 4 + this.random() * 4; }
    // it comes round nearer and then farther on a slow, uneven wave (so magic can reach it now and then, before it attacks), and turns about now and then
    const depth = (dp: number, ph = 0) => Math.max(0.1, Math.min(0.54, 0.3 + 0.2 * Math.cos(ph) + 0.035 * Math.sin(dp) + 0.02 * Math.sin(2.3 * dp + 1)));
    const ring = (ph: number, dp: number) => { const p = depth(dp, ph), line = Math.max(0, (p - 0.12) / 0.74); return { u: 0.5 + amp * Math.sin(ph) * (1 - 0.25 * line), v: s.baseV + (0.84 - s.baseV) * line * 0.9 + 0.03 * Math.cos(ph), p }; };
    if (s.mode !== 'hover' && s.mode !== 'retreat') {
      const want = (s.dir ?? 1) * (0.5 + 0.22 * (0.5 + 0.5 * Math.sin(s.t * 0.37)));
      s.vel = (s.vel ?? 0.4) + (want - (s.vel ?? 0.4)) * Math.min(1, dt * 0.9);
      s.ph += s.vel * dt * (s.far ? 0.18 : s.mode === 'circle' ? (s.air?.speed ?? 1) : 1); s.dp += dt * 0.31;   // (it all but stops on its path while it breathes)
    }
    if (s.mode === 'circle') {
      const r = ring(s.ph, s.dp);
      // (arriving from a retreat or a swoop it is drawn onto the ring, not set down on it)
      const k = Math.min(1, dt * 3);
      e.p += (r.p - e.p) * k; e.u += (r.u - e.u) * k; e.v += (r.v - e.v) * k;
      // now and then it breathes fire or frost down onto the city, for show
      if (s.far) { s.far.t += dt; if (s.far.t >= 2.8) { s.far = null; s.nextFar = s.t + 1.5 + this.random() * 2; } }
      else if (((s.t >= (s.nextFar ?? 1.2) && s.next - s.t > 2.6) || s.owed) && Math.abs(Math.cos(s.ph)) > 0.9) { s.far = { kind: s.element ?? 'fire', t: 0 }; s.owed = false; }
      // it leaves the ring for the attack at the side where the ring itself is turning it toward you (its heading there is already toward the player), never from the far side with its back to you, so it never has to spin round
      if (s.t >= s.next && !s.far && (Math.sin(s.ph) * (Math.sign(s.vel ?? s.dir ?? 1) || 1) < -0.82 || s.t >= s.next + 16)) { s.mode = 'swoop'; s.t = 0; s.far = null; s.p0 = e.p; s.dv = e.v - (s.baseV + (0.84 - s.baseV) * ((e.p - 0.12) / 0.74)); }
    } else if (s.mode === 'swoop') {
      e.p = Math.min(0.86, e.p + (dt / 3) * (s.air?.speed ?? 1));
      e.u += (0.5 - e.u) * Math.min(1, dt * 2.2);
      { const prog = Math.min(1, Math.max(0, (e.p - (s.p0 ?? 0.12)) / (0.86 - (s.p0 ?? 0.12)))); e.v = s.baseV + (0.84 - s.baseV) * ((e.p - 0.12) / 0.74) + (s.dv ?? 0) * (1 - prog * prog * (3 - 2 * prog)); }
      if (e.p >= 0.86) { s.mode = 'hover'; s.t = 0; s.hit = 0; }
    } else if (s.mode === 'hover') {
      // it holds in front, in reach of a sword, and attacks: a bite, a tail whip or a breath, picked at random (never the same twice running)
      e.p = 0.86; e.u = 0.5 + 0.06 * Math.sin(s.t * 1.2); e.v = 0.84 + 0.01 * Math.sin(s.t * 2.1);
      if (!s.atk) {
        s.cool = (s.cool ?? 0.7) - dt;
        if (s.cool <= 0) {
          const options = (['bite', 'tail', 'breath'] as const).filter((k) => k !== s.last);
          s.atk = options[Math.floor(this.random() * options.length)]; s.atkT = 0; s.dealt = false; s.last = s.atk; s.kind = s.element ?? 'fire'; if (s.atk !== 'breath') this.onSfx?.('dragon-' + s.atk);
        }
      } else {
        s.atkT = (s.atkT ?? 0) + dt;
        const hitAt = s.atk === 'bite' ? ATTACK.bite.hit : s.atk === 'tail' ? ATTACK.tail.hit : ATTACK.breath.hit;
        if (s.atk === 'breath' && !this.breath && !s.dealt && s.atkT >= ATTACK.breath.blast) { this.breath = { t: 0, kind: s.kind ?? 'fire' }; if ((s.kind ?? 'fire') === 'shock') this.onBuzz?.('buzz'); this.onSfx?.('breath-' + (s.kind ?? 'fire')); } // (it lands its own blow when the blast ends)
        if (s.atk !== 'breath' && !s.dealt && s.atkT >= hitAt) {
          s.dealt = true;
          const [lo, hi] = STRIKE_SHARE.medium;
          this.health -= this.maxHealth * (lo + this.random() * (hi - lo)) * this.strength * DRAGON_MERCY; this.shake = 0.7; this.hitFlash = 1; this.onBuzz?.('heavy'); this.onSfx?.('dragon-' + s.atk + '-hit');
          if (this.health <= 0) { if (this.potions > 0) { this.health = 0; this.downed = true; } else { this.health = 0; this.outcome = 'lost'; } }
        }
        if (s.atk === 'breath' && this.breath) s.dealt = true;
        if (s.atkT >= (s.atk === 'bite' ? ATTACK.bite.total : s.atk === 'tail' ? ATTACK.tail.total : ATTACK.breath.total)) { s.atk = null; s.cool = 0.8 + this.random() * 0.9; s.hit++; }
      }
      s.attacking = !!s.atk; s.bite = s.atk === 'bite' ? Math.min(1, (s.atkT ?? 0) / 1.2) : 0;
      // it leaves when it has had its few attacks (never half way through one)
      // (it joins the ring going AWAY from you, round the back, as it is flying away: going the other way it would join facing you and then have to turn right round)
      if (!s.atk && s.t >= 8.5) { s.mode = 'retreat'; s.t = 0; s.attacking = false; s.bite = 0; s.u0 = e.u; s.p0 = e.p; { s.dir = this.random() < 0.5 ? -1 : 1; s.ph = (Math.PI / 2) * s.dir; s.vel = 0.5 * s.dir; s.tau = 0; s.v0 = e.v; s.heading = 2.1 * s.dir; } }
    } else {
      // it climbs away along one curve that ends at the side of the ring ALREADY GOING the way the ring goes there (away, round the back), and is turned the way it is moving all along the curve:
      // so it joins the circle facing the way it will fly, with nothing to spin round
      s.dp += dt * 0.31;
      const dir = s.dir ?? 1, end = ring(s.ph, s.dp), next = ring(s.ph + 0.01 * dir, s.dp);
      // with each beat of its wings it surges forward: a few powerful flaps carry it back up
      s.tau = Math.min(1, (s.tau ?? 0) + (dt / 4) * (0.6 + 0.7 * Math.max(0, Math.sin(s.t * Math.PI * 2 * 0.95 - 0.6))));
      const t = s.tau, m = 1 - t;
      const bez = (a: number, b: number, c: number, d: number): number => m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d;
      const slope = (a: number, b: number, c: number, d: number): number => 3 * (m * m * (b - a) + 2 * m * t * (c - b) + t * t * (d - c));
      const U = [s.u0 ?? 0.5, 0.5 + dir * amp * 0.75, end.u - (next.u - end.u) * 80, end.u] as const, P = [s.p0 ?? 0.86, (s.p0 ?? 0.86) - 0.14, end.p - (next.p - end.p) * 80, end.p] as const;
      e.u = bez(...U); e.p = bez(...P);
      const q = t * t * (3 - 2 * t), vLine = s.baseV + (0.84 - s.baseV) * ((e.p - 0.12) / 0.74);
      e.v = lerpN(vLine, end.v, q * q) + ((s.v0 ?? 0.84) - (s.baseV + (0.84 - s.baseV) * (((s.p0 ?? 0.86) - 0.12) / 0.74))) * (1 - q);
      s.heading = Math.atan2(slope(...U) / amp, slope(...P) / 0.2);
      if (s.tau >= 1) { s.mode = 'circle'; s.t = 0; s.next = 9 + this.random() * 5; s.owed = true; s.vel = 0.5 * dir; }
    }
  }

  update(dt: number) {
    if (this.outcome !== 'fighting' || this.paused || this.downed) return;
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.t += dt;
    if (this.turn !== null && !this.enemies.some((x) => x.id === this.turn && (x.state === 'advance' || x.state === 'striking' || x.state === 'retreat'))) this.turn = null; // (the one whose turn it was fell, or left)
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.4);
    this.shoutT = Math.max(0, this.shoutT - dt);
    this.slowLeft = Math.max(0, this.slowLeft - dt);
    // the breath hurts less than half a second after it starts to leave the mouth (the crackle and the shaking with it), and the burning or the cold lasts about a second after the breath has stopped
    if (this.breath) {
      this.breath.t += dt;
      if (!this.breathLanded && this.breath.t >= 0.4) { this.breathLanded = true; this.hurt(STRIKE_SHARE.strong, DRAGON_MERCY, 'breathhit-' + this.breath.kind); this.afflict = { kind: this.breath.kind, left: 2.0, tick: 0.25 }; }
      if (this.breath.t >= 1.4) { this.breath = null; this.breathLanded = false; }
    }
    if (this.afflict && this.outcome === 'fighting' && !this.downed) {
      this.afflict.left -= dt; this.afflict.tick -= dt;
      if (this.afflict.tick <= 0) {
        this.afflict.tick = 0.55;
        this.health -= this.maxHealth * 0.012 * this.strength; this.hitFlash = Math.max(this.hitFlash, 0.25);
        this.onSfx?.(this.afflict.kind === 'fire' ? 'burn' : this.afflict.kind === 'shock' ? 'shock' : 'chill'); this.onBuzz?.('rumble');
        if (this.health <= 0) { if (this.potions > 0) { this.health = 0; this.downed = true; } else { this.health = 0; this.outcome = 'lost'; } }
      }
      if (this.afflict.left <= 0) this.afflict = null;
    }
    const edt = dt * (this.slowLeft > 0 ? SLOW_FACTOR : 1);

    // pending blows and the effects
    for (const q of this.pending) q.t -= dt;
    const due = this.pending.filter((q) => q.t <= 0); this.pending = this.pending.filter((q) => q.t > 0);
    for (const q of due) q.run();
    for (const f of this.effects) f.t += dt;
    this.effects = this.effects.filter((f) => f.t < f.life);

    // the hands
    for (const s of this.slots) {
      if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
      if (s.swing > 0) { s.swing += dt / Math.max(0.05, s.weapon.swing); if (s.swing >= 1) s.swing = 0; }
      if (s.holding && !s.charging && s.cd <= 0 && s.swing <= 0 && s.weapon.cls !== 'drain') { s.charging = true; s.charge = 0; s.held = 0; }   // (it was still busy when the finger came down: it starts to charge the moment it is free, so the two hands do not fall out of step)
      if (s.charging) s.held += dt;
      if (s.charging && s.weapon.charge > 0) s.charge = Math.min(1, s.charge + dt / s.weapon.charge);
    }
    // the drain: a stream while the finger is down and it is not resting
    this.drainOn = null;
    for (const s of this.slots) if (s.weapon.cls === 'drain' && !(s.holding && s.cd <= 0)) s.heat = Math.max(0, (s.heat ?? 0) - dt * 1.2);
    for (const drain of this.slots.filter((q) => q.weapon.cls === 'drain')) {
    drain.drainAt = null;
    if (drain.holding && drain.cd <= 0) {
      drain.heat = (drain.heat ?? 0) + dt;
      if (drain.heat >= DRAIN_LIMIT) { drain.heat = 0; drain.cd = DRAIN_COOL; this.onBuzz?.('rumble'); }
      const t = this.pick(drain.aim.u, drain.aim.v) ?? this.alive.sort((a, b) => b.v - a.v)[0] ?? null;
      if (t && t.p >= (t.sky ? MAGIC_P_SKY : MAGIC_P)) {
        // what it takes from a foe is at least a share of that foe's whole health (a big foe, a dragon, would otherwise hardly feel it: 12 a second off fourteen hundred), but what it GIVES BACK is by the spell alone
        const base = drain.weapon.damage * dt * this.playerPow, dealt = Math.max(base, t.maxHp * 0.001 * drain.weapon.damage * dt);
        this.drainOn = t; drain.drainAt = t; t.hp -= dealt; t.hurt = Math.max(t.hurt, 0.05);
        this.health = Math.min(this.maxHealth, this.health + base * 0.5);
        if (t.hp <= 0 && t.state !== 'dying') { t.state = 'dying'; t.t = 0; this.killed++; this.killedBy[t.type.id] = (this.killedBy[t.type.id] ?? 0) + 1; if (t.type.id === 'dragon') this.onSfx?.('dragon-death'); }
      }
    }
    }

    // who comes next: the foes are let in one at a time at intervals (never more than three standing at once); after the last of them has fallen, the boss, if the place has one
    if (this.toSpawn.length === 0 && this.order[0].length === 0 && this.alive.length === 0 && !this.enemies.some((e) => e.state === 'leaving')) {
      if (this.finalBoss && !this.bossDone) {
        if (this.finalBoss === 'dragon') { this.banner = 'Strange sounds from the sky...'; this.bannerT = 0.5; }
        this.pause -= dt;
        if (this.pause <= 0 && !(this.finalBoss === 'dragon' && this.skyHidden)) { this.bossDone = true; this.toSpawn = [{ type: enemyById(this.finalBoss), boss: true }]; this.banner = this.finalBoss === 'dragon' ? 'A DRAGON!' : 'BOSS'; this.bannerT = 2.6; this.pause = 1.4; this.spawnGap = 0; }
      } else if (this.enemies.every((e) => e.state === 'dying' ? e.t > (e.type.id === 'dragon' ? 3.4 : 0.9) : true)) {
        this.outcome = 'won';
      }
    }
    this.spawnGap -= edt;
    const standing = this.enemies.filter((e) => e.state !== 'dying' && e.state !== 'leaving' && !e.boss).length;
    // mammoths and giants are huge: never more than two of them standing at once (a third waits, and a lesser foe from the line goes first)
    const isBig = (t: EnemyType): boolean => t.id === 'mammoth' || t.id === 'giant';
    const bigStanding = this.enemies.filter((e) => e.state !== 'dying' && e.state !== 'leaving' && !e.boss && isBig(e.type)).length;
    if (this.toSpawn.length === 0 && this.order[0].length > 0 && standing < 3 && this.spawnGap <= 0) {
      const at = bigStanding >= 2 ? this.order[0].findIndex((q) => !isBig(q.type)) : 0;
      if (at >= 0) { const nx = this.order[0].splice(at, 1)[0] as { type: EnemyType; boss: boolean }; this.toSpawn.push(nx); }
    }
    if (this.toSpawn.length > 0 && this.spawnGap <= 0) {
      const next = this.toSpawn.shift() as { type: EnemyType; boss: boolean };
      this.spawn(next.type, next.boss);
      this.spawnGap = 2.6 + this.random() * 1.6;
    }

    // the enemies
    for (const e of this.enemies) {
      e.t += dt; e.hurt = Math.max(0, e.hurt - dt);
      if (e.ench) { e.ench.t += dt; if (e.ench.t >= e.ench.life) e.ench = undefined; }
      if (e.chill > 0) e.chill = Math.max(0, e.chill - dt);
      if (e.burn && e.state !== 'dying') {
        // burning: the health goes a little at a time (a number is shown about every half second), and the fire on it lasts as long as it burns
        e.burn.left -= dt; e.burn.acc += e.burn.dps * dt;
        if (e.burn.acc >= 1) { const whole = Math.floor(e.burn.acc); e.burn.acc -= whole; e.hp -= whole; e.burn.shown += whole; this.finish(e); }
        if (e.burn && e.burn.shown >= Math.max(3, e.maxHp * 0.02)) { this.effects.push({ kind: 'number', u0: e.u, v0: e.v - this.heightOf(e) * 0.95, u: e.u, v: e.v - this.heightOf(e) * 0.95, t: 0, life: 0.6, size: 0.7, value: Math.round(e.burn.shown), crit: false }); e.burn.shown = 0; }
        if (e.burn && e.burn.left <= 0) e.burn = undefined;
        else if (e.ench && e.ench.style === 'fire' && e.ench.t > e.ench.life - 0.6 && e.burn && e.burn.left > 0.6) e.ench.t = e.ench.life - 0.6;
      }
      if (e.stun && e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      const slow = e.stun && e.stun > 0 ? 0 : e.chill > 0 ? 0.4 : 1;
      if (e.sky && e.state === 'walking') { this.flyDragon(e, edt); continue; }
      if (e.state === 'walking') {
        // coming up to where it will stand
        // far off it RUNS, and slows to a walk as it comes into range
        const mult = lerpN(2.1, 0.8, smooth01((e.p - 0.2) / 0.28));
        e.p = Math.min(e.hold, e.p + (edt * slow * mult) / e.travel);
        e.run += (Math.max(0, Math.min(1, (mult - 0.8) / 1.3)) - e.run) * Math.min(1, edt * 5);
        e.gait += edt * slow * mult * (1.05 / Math.sqrt(Math.max(0.5, e.type.size)));
        e.v = this.vAt(e);
        e.u = e.u0 + (e.toU - e.u0) * Math.min(1, e.p / e.hold) * 0.7 + Math.sin(e.phase + e.p * 6.5) * 0.018 * (1 - e.p);
        e.lift = e.type.flying ? 0.02 + 0.015 * Math.sin(e.gait * 2) : Math.abs(Math.sin(e.gait * Math.PI)) * 0.006;
        if (e.p >= e.hold) { e.state = 'ready'; e.t = 0; e.cd = 0.5 + this.random() * 1.2; e.shots = 0; }
      } else if (e.state === 'ready') {
        // standing its ground: it sways a little, keeps its place in the line, and waits its turn (or, if it fights from a distance, fires)
        e.gait += edt * slow * 0.5;
        e.run *= 1 - Math.min(1, edt * 6);
        e.cd = (e.cd ?? 0) - edt * slow;
        e.p += (e.hold + 0.015 * Math.sin(e.t * 1.6 + e.phase) - e.p) * Math.min(1, edt * 4);
        e.v = this.vAt(e);
        const slotU = e.slotU ?? e.toU;
        e.u += (slotU + Math.sin(e.t * 0.9 + e.phase) * 0.012 - e.u) * Math.min(1, edt * 1.5);
        e.lift = Math.abs(Math.sin(e.gait * Math.PI)) * 0.003;
        if ((e.type.ranged || e.archer) && (e.shots ?? 0) > 0 && (e.cd ?? 0) <= 0) {
          // from where it stands back: one shot or cast, then the next
          e.shots = (e.shots ?? 1) - 1; e.cd = e.type.every * (0.9 + this.random() * 0.5); e.castT = this.t;
          const style = e.archer ? 'arrow' : e.type.id === 'sorcerer' ? (this.random() < 0.5 ? 'fire' : 'ice') : e.type.id === 'vampirelord' || e.type.id === 'vampire' ? 'dark' : e.type.id === 'stormgolem' ? 'shock' : 'spell';
          const fromV = e.v - this.heightOf(e) * 0.55;
          const toU = 0.5 + (this.random() - 0.5) * 0.2;
          this.effects.push({ kind: 'incoming', style, u0: e.u, v0: fromV, u: toU, v: 1.05, t: 0, life: 0.85, size: 1 });
          this.pending.push({ t: 0.85, run: () => { this.hurt(STRIKE_SHARE.weak, 0.3, 'hit-' + style); if (style === 'fire' || style === 'ice') this.afflict = { kind: style, left: 1.6, tick: 0.5 }; } });
        } else if ((e.cd ?? 0) <= 0 && this.turn === null) {
          // its turn: it steps forward to strike (one at a time; the one that has waited longest goes first)
          const waiting = this.enemies.filter((o) => o.state === 'ready' && (o.cd ?? 0) <= 0 && !o.sky && !((o.type.ranged || o.archer) && (o.shots ?? 0) > 0));
          waiting.sort((p, q) => (p.lastTurn ?? 0) - (q.lastTurn ?? 0));
          if (waiting[0] === e) { this.turn = e.id; e.state = 'advance'; e.t = 0; }
        }
      } else if (e.state === 'advance') {
        e.p = Math.min(1, e.p + ((1 - HOLD) / 0.65) * edt * slow);
        e.gait += edt * slow * 2.4;
        e.run += (0.75 - e.run) * Math.min(1, edt * 6);
        e.v = this.vAt(e);
        e.lift = Math.abs(Math.sin(e.gait * Math.PI)) * 0.008;
        if (e.p >= 1) { e.state = 'striking'; e.t = 0; }
      } else if (e.state === 'striking') {
        // the wind-up, then the blow, then it steps back
        if (e.t >= 0.7) {
          const [lo, hi] = STRIKE_SHARE[threatOf(e.type)];
          this.health -= this.maxHealth * (lo + this.random() * (hi - lo)) * this.strength; this.onBuzz?.(threatOf(e.type) === 'strong' ? 'heavy' : 'hurt'); this.onSfx?.(meleeSound(e.type.id));
          this.shake = 0.6; this.hitFlash = 1;
          e.state = 'retreat'; e.t = 0;
          if (this.health <= 0) { if (this.potions > 0) { this.health = 0; this.downed = true; } else { this.health = 0; this.outcome = 'lost'; } }
        }
      } else if (e.state === 'retreat') {
        e.p = Math.max(e.hold, e.p - ((1 - HOLD) / 0.8) * edt * slow);
        e.run *= 1 - Math.min(1, edt * 4);
        e.gait += edt * slow * 1.2;
        e.v = this.vAt(e);
        e.lift = Math.abs(Math.sin(e.gait * Math.PI)) * 0.006;
        if (e.p <= e.hold) {
          e.state = 'ready'; e.t = 0; e.lastTurn = this.t; this.turn = null;
          e.cd = e.type.every * (0.8 + this.random() * 0.6);
          if (e.type.ranged || e.archer) { e.shots = 1 + (this.random() < 0.5 ? 1 : 0); e.cd = Math.min(e.cd, 0.9); }
        }
      } else if (e.state === 'leaving') {
        e.u += e.exit * edt * 0.25; e.v = Math.min(1, e.v + edt * 0.05);
      }
    }
    this.enemies = this.enemies.filter((e) => (e.state === 'dying' ? e.t < (e.type.id === 'dragon' ? 4.4 : 1.6) : e.state === 'leaving' ? e.t < 1.1 : true));
  }
}

export { BOSSES, ENEMIES };
export type { BossId, EnemyId };
