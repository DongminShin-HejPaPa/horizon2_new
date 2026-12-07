// Tactical naval battle on a small grid. Wind makes upwind moves cost double.
import { G, setUI, openModal, emit } from '../game/store';
import type { NpcFleet } from '../game/types';
import { SHIP, CANNON } from '../game/data/ships';
import { NATIONS } from '../game/data/world';
import { GOOD } from '../game/data/goods';
import { clamp, duty, rnd, freeCap, maxShips, shipName, levelOf } from '../game/rules';
import { npcById } from '../game/systems/npc';
import { windAt } from '../game/systems/wind';
import { addFame, addXp, log } from '../game/systems/progress';
import { makeShip, trimCargo, shipValue } from '../game/game';
import { storyCheck } from '../game/systems/story';
import type { BattleSummary } from '../ui/modals/Modals';
import { jo } from '../game/josa';

export const BW = 13, BH = 7;

export interface Unit {
  id: number; side: 0 | 1; type: string; name: string; hp: number; maxHp: number; crew: number; guns: number; cannon: string;
  x: number; y: number; mp: number; moved: boolean; acted: boolean; gone: null | 'sunk' | 'captured' | 'fled';
  flag: boolean; uid?: number; npcIdx?: number;
}
export interface Anim { kind: 'move' | 'shot' | 'board' | 'sink' | 'float'; a: number; b?: number; path?: [number, number][]; t0: number; dur: number; text?: string; color?: string }
export interface Battle {
  fleetId: number; units: Unit[]; turn: number; phase: 'player' | 'enemy' | 'over'; sel: number | null;
  wind: { dx: number; dy: number; dir: number; str: number }; auto: boolean; anims: Anim[]; log: string[];
  enemyName: string; enemyKind: NpcFleet['kind']; result?: BattleSummary; duel?: { a: number; b: number; attacker: 0 | 1 };
  peaceful: boolean;
}

export let B: Battle | null = null;
const subs = new Set<() => void>();
export function onBattle(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
export function bEmit() { subs.forEach((f) => f()); }

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function startBattle(fleetId: number) {
  const f = npcById(fleetId);
  if (!f) return;
  const w = windAt(G.at.lon, G.at.lat, G.day);
  const rad = (w.dir * Math.PI) / 180;
  const units: Unit[] = [];
  const crewCap = G.fleet.reduce((a, s) => a + SHIP[s.type].crewMax, 0);
  let id = 1;
  const ys = (n: number) => { const c = Math.floor(BH / 2); const out = [c]; for (let k = 1; out.length < n; k++) { out.push(c - k); if (out.length < n) out.push(c + k); } return out; };
  const py = ys(G.fleet.length);
  G.fleet.forEach((s, i) => {
    const t = SHIP[s.type];
    units.push({ id: id++, side: 0, type: s.type, name: s.name, hp: s.hp, maxHp: s.maxHp, crew: Math.round(G.crew * (t.crewMax / crewCap)), guns: s.guns, cannon: s.cannon, x: i === 0 ? 1 : 1 + (i % 2), y: py[i], mp: mpOf(s.type), moved: false, acted: false, gone: null, flag: i === 0, uid: s.uid });
  });
  const ey = ys(f.ships.length);
  f.ships.forEach((s, i) => {
    units.push({ id: id++, side: 1, type: s.type, name: s.name, hp: s.hp, maxHp: s.maxHp, crew: s.crew, guns: s.guns, cannon: s.cannon, x: BW - 2 - (i === 0 ? 0 : i % 2), y: ey[i], mp: mpOf(s.type), moved: false, acted: false, gone: null, flag: i === 0, npcIdx: i });
  });
  const peaceful = f.kind === 'merchant' || (f.kind === 'navy' && G.relations[f.nation!] > -30);
  B = {
    fleetId, units, turn: 1, phase: 'player', sel: units[0].id, wind: { dx: Math.sin(rad), dy: -Math.cos(rad), dir: w.dir, str: w.str }, auto: false, anims: [],
    log: [`${jo(f.kind === 'boss' ? '검은 돛' : f.name, '과')} 교전을 시작했다.`], enemyName: f.kind === 'boss' ? '바르텔의 검은 돛 함대' : f.name, enemyKind: f.kind, peaceful,
  };
  if (peaceful && f.nation) {
    G.relations[f.nation] = clamp(G.relations[f.nation] - (f.kind === 'navy' ? 35 : 25), -100, 100);
    if (!G.flags.marque) G.relations[G.nation] = clamp(G.relations[G.nation] - 8, -100, 100);
    log(`${NATIONS[f.nation].short} 선단을 공격했다. 관계가 악화되었다.`, 'battle');
  }
  setUI({ screen: 'battle', paused: true, panel: null });
  bEmit();
}

function mpOf(type: string) {
  const t = SHIP[type];
  return clamp(Math.round(1.2 + t.speed / 3.2 + t.agility / 6), 2, 6);
}

export const alive = (u: Unit) => !u.gone;
export const unitAt = (x: number, y: number) => B!.units.find((u) => alive(u) && u.x === x && u.y === y);
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function stepCost(u: Unit, dx: number, dy: number) {
  if (SHIP[u.type].rig === 'oar') return 1;
  const len = Math.hypot(dx, dy);
  const dot = (dx * B!.wind.dx + dy * B!.wind.dy) / len; // +1 downwind
  if (dot < -0.6 && B!.wind.str > 0.25) return SHIP[u.type].rig === 'lateen' ? 1.5 : 2;
  return 1;
}

/** Reachable cells → path */
export function reach(u: Unit): Map<string, [number, number][]> {
  const out = new Map<string, [number, number][]>();
  if (u.moved) return out;
  const best = new Map<string, number>();
  const q: { x: number; y: number; c: number; p: [number, number][] }[] = [{ x: u.x, y: u.y, c: 0, p: [] }];
  best.set(`${u.x},${u.y}`, 0);
  while (q.length) {
    q.sort((a, b) => a.c - b.c);
    const cur = q.shift()!;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= BW || ny >= BH) continue;
      if (unitAt(nx, ny)) continue;
      const c = cur.c + stepCost(u, dx, dy);
      if (c > u.mp + 1e-6) continue;
      const k = `${nx},${ny}`;
      if ((best.get(k) ?? 1e9) <= c) continue;
      best.set(k, c);
      const p: [number, number][] = [...cur.p, [nx, ny]];
      out.set(k, p);
      q.push({ x: nx, y: ny, c, p });
    }
  }
  return out;
}

function gunnery(u: Unit) {
  if (u.side === 0) return duty('gun');
  const f = npcById(B!.fleetId);
  return 38 + (f?.level ?? 2) * 5;
}
function valor(u: Unit) {
  if (u.side === 0) return Math.max(duty('valor'), duty('lead'));
  const f = npcById(B!.fleetId);
  return 40 + (f?.level ?? 2) * 5 + (B!.enemyKind === 'boss' ? 12 : 0);
}

export function inRange(a: Unit, b: Unit) { return a.guns > 0 && dist(a, b) <= CANNON[a.cannon].range && dist(a, b) >= 1; }

function now() { return performance.now(); }
function push(a: Omit<Anim, 't0'>, delay = 0) { B!.anims.push({ ...a, t0: now() + delay }); }
export function animating() { if (!B) return false; const t = now(); B.anims = B.anims.filter((a) => t < a.t0 + a.dur); return B.anims.length > 0; }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function say(t: string) { B!.log.unshift(t); if (B!.log.length > 30) B!.log.length = 30; }

export function moveUnit(u: Unit, path: [number, number][]) {
  if (!path.length) return;
  const from: [number, number] = [u.x, u.y];
  const [x, y] = path[path.length - 1];
  u.x = x; u.y = y; u.moved = true;
  push({ kind: 'move', a: u.id, path: [from, ...path], dur: 140 * path.length });
  bEmit();
}

export function fire(a: Unit, b: Unit) {
  const c = CANNON[a.cannon];
  const d = dist(a, b);
  const rangeF = 1.15 - (d / c.range) * 0.35;
  const g = gunnery(a);
  const hit = a.guns * c.dmg * (0.5 + g / 100 * 0.75) * rnd(0.75, 1.2) * rangeF * 0.95;
  const crewHit = Math.round(hit * rnd(0.18, 0.32));
  b.hp = Math.max(0, b.hp - Math.round(hit));
  b.crew = Math.max(0, b.crew - crewHit);
  a.acted = true; a.moved = true;
  push({ kind: 'shot', a: a.id, b: b.id, dur: 420 });
  push({ kind: 'float', a: b.id, dur: 900, text: `−${Math.round(hit)}`, color: '#8e2c1f' }, 300);
  say(`${a.side ? '적' : '아군'} ${a.name}의 포격 — ${b.name} 선체 −${Math.round(hit)}, 선원 −${crewHit}`);
  if (b.hp <= 0) { b.gone = 'sunk'; push({ kind: 'sink', a: b.id, dur: 900 }, 380); say(`${b.name} 침몰!`); }
  else if (b.crew <= 0) { b.gone = 'captured'; say(`${b.name}의 선원이 모두 쓰러졌다. 배를 점령했다.`); }
  bEmit();
}

/** Boarding. Returns 'duel' if a captain's duel should start. */
export function board(a: Unit, b: Unit): 'duel' | 'done' {
  a.acted = true; a.moved = true;
  if (a.flag && b.flag && !B!.auto) { B!.duel = { a: a.id, b: b.id, attacker: a.side }; bEmit(); return 'duel'; }
  melee(a, b);
  return 'done';
}

function melee(a: Unit, b: Unit) {
  const moraleA = a.side === 0 ? 0.75 + G.morale / 400 : 1;
  const moraleB = b.side === 0 ? 0.75 + G.morale / 400 : 1;
  const sa = a.crew * (0.55 + valor(a) / 110) * moraleA * rnd(0.85, 1.15);
  const sb = b.crew * (0.6 + valor(b) / 110) * moraleB * rnd(0.85, 1.15) * 1.08;
  const lossB = Math.round(Math.min(b.crew, sa * rnd(0.22, 0.38)));
  const lossA = Math.round(Math.min(a.crew, sb * rnd(0.16, 0.3)));
  a.crew -= lossA; b.crew -= lossB;
  push({ kind: 'board', a: a.id, b: b.id, dur: 650 });
  say(`${jo(a.name, '이')} ${b.name}에 접현 — 아측 −${lossA}, 상대 −${lossB}`);
  if (b.crew <= 0) { b.gone = 'captured'; b.crew = 0; say(`${b.name} 나포!`); }
  if (a.crew <= 0) { a.gone = 'captured'; a.crew = 0; say(`${jo(a.name, '이')} 역으로 점령당했다!`); }
  bEmit();
}

export function resolveDuel(win: boolean) {
  const d = B!.duel!;
  const a = B!.units.find((u) => u.id === d.a)!, b = B!.units.find((u) => u.id === d.b)!;
  B!.duel = undefined;
  const loser = win ? (d.attacker === 0 ? b : a) : (d.attacker === 0 ? a : b);
  const winner = loser === a ? b : a;
  if (loser.side === 1) {
    loser.gone = 'captured';
    say(`일기토 승리! 적장이 칼을 내려놓았다. ${loser.name} 나포.`);
  } else {
    const l = Math.round(loser.crew * 0.35);
    loser.crew -= l;
    say(`일기토 패배… 선원들이 동요해 ${l}명을 잃고 물러섰다.`);
    if (loser.crew <= 0) loser.gone = 'captured';
  }
  void winner;
  bEmit();
  checkEnd();
}

export function wait1(u: Unit) { u.moved = true; u.acted = true; bEmit(); }

export function checkEnd(): boolean {
  if (!B || B.phase === 'over') return true;
  const mine = B.units.filter((u) => u.side === 0 && alive(u));
  const theirs = B.units.filter((u) => u.side === 1 && alive(u));
  const myFlag = B.units.find((u) => u.side === 0 && u.flag)!;
  const theirFlag = B.units.find((u) => u.side === 1 && u.flag)!;
  if (!theirs.length || theirFlag.gone) { finish(theirFlag.gone ? 'win' : 'win'); return true; }
  if (!mine.length || myFlag.gone) { finish('lose'); return true; }
  return false;
}

export async function endTurn() {
  if (!B || B.phase !== 'player') return;
  B.phase = 'enemy';
  B.sel = null;
  bEmit();
  await enemyPhase();
  if (!B || (B.phase as string) === 'over') return;
  B.turn++;
  for (const u of B.units) { u.moved = false; u.acted = false; }
  if (B.turn > 30) { say('해가 저물어 양측이 물러났다.'); finish('fled'); return; }
  B.phase = 'player';
  B.sel = B.units.find((u) => u.side === 0 && alive(u))?.id ?? null;
  bEmit();
  if (B.auto) { await autoPlayer(); }
}

async function enemyPhase() {
  for (const u of B!.units.filter((x) => x.side === 1)) {
    if (!B || B.phase === 'over') return;
    if (!alive(u)) continue;
    await aiAct(u, 0);
    if (checkEnd()) return;
    await wait(120);
  }
}

export async function autoPlayer() {
  if (!B) return;
  for (const u of B.units.filter((x) => x.side === 0)) {
    if (!B || B.phase !== 'player') return;
    if (!alive(u) || u.acted) continue;
    await aiAct(u, 1);
    if (checkEnd()) return;
    await wait(100);
  }
  if (B && B.phase === 'player' && B.auto) await endTurn();
}

async function aiAct(u: Unit, foeSide: 0 | 1) {
  const foes = B!.units.filter((x) => x.side === foeSide && alive(x));
  if (!foes.length) return;
  const fleeing = u.side === 1 && (B!.enemyKind === 'merchant' ? true : u.hp < u.maxHp * 0.22);
  const reachMap = reach(u);
  const cells: [number, number, [number, number][]][] = [[u.x, u.y, []], ...[...reachMap.entries()].map(([k, p]) => { const [x, y] = k.split(',').map(Number); return [x, y, p] as [number, number, [number, number][]]; })];
  if (fleeing) {
    const edge = u.side === 1 ? BW - 1 : 0;
    let best = cells[0];
    for (const c of cells) if (Math.abs(c[0] - edge) < Math.abs(best[0] - edge)) best = c;
    moveUnit(u, best[2]);
    await wait(150 * best[2].length + 60);
    if (u.x === edge && Math.random() < 0.7) { u.gone = 'fled'; say(`${jo(u.name, '이')} 전장을 이탈했다.`); bEmit(); return; }
    const t = foes.filter((f) => inRange(u, f)).sort((a, b) => a.hp - b.hp)[0];
    if (t) { fire(u, t); await wait(450); }
    return;
  }
  // boarding opportunity
  const target = foes.slice().sort((a, b) => (a.crew + a.hp * 0.3) - (b.crew + b.hp * 0.3))[0];
  const canBoard = u.crew > target.crew * 1.35 && u.crew > 12;
  if (canBoard) {
    let best: [number, number, [number, number][]] | null = null;
    for (const c of cells) if (dist({ x: c[0], y: c[1] }, target) === 1 && (!best || c[2].length < best[2].length)) best = c;
    if (best) {
      moveUnit(u, best[2]);
      await wait(150 * best[2].length + 60);
      const r = board(u, target);
      if (r === 'duel') { await new Promise<void>((res) => { const off = onBattle(() => { if (!B?.duel) { off(); res(); } }); }); }
      await wait(500);
      return;
    }
  }
  // gunnery: get within range, prefer range-1 distance, avoid adjacency if enemy outnumbers
  const R = CANNON[u.cannon].range;
  let bestC = cells[0], bestS = -1e9;
  for (const c of cells) {
    const p = { x: c[0], y: c[1] };
    let s = 0;
    const inR = foes.filter((f) => dist(p, f) <= R && dist(p, f) >= 1);
    if (inR.length) s += 50 + Math.max(...inR.map((f) => (1 - f.hp / f.maxHp) * 20));
    const nearest = Math.min(...foes.map((f) => dist(p, f)));
    s -= Math.abs(nearest - Math.max(2, R - 1)) * 6;
    const adjFoe = foes.filter((f) => dist(p, f) === 1);
    if (adjFoe.some((f) => f.crew > u.crew * 1.2)) s -= 40;
    s -= c[2].length * 0.5;
    if (s > bestS) { bestS = s; bestC = c; }
  }
  moveUnit(u, bestC[2]);
  await wait(150 * bestC[2].length + 60);
  const t = foes.filter((f) => inRange(u, f)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (t) { fire(u, t); await wait(500); }
  else u.acted = true;
}

export function retreat() {
  if (!B) return;
  const mine = B.units.filter((u) => u.side === 0 && alive(u));
  const foes = B.units.filter((u) => u.side === 1 && alive(u));
  const gap = Math.min(...mine.map((m) => Math.min(...foes.map((f) => dist(m, f)))));
  const p = clamp(0.25 + gap * 0.12 + (duty('sea') - 50) / 200, 0.1, 0.92);
  if (Math.random() < p) { say('전 함대가 돛을 펼쳐 이탈했다.'); finish('fled'); }
  else {
    say('이탈에 실패했다! 적이 길을 막았다.');
    for (const u of mine) { u.moved = true; u.acted = true; }
    bEmit();
    endTurn();
  }
}

function finish(kind: 'win' | 'lose' | 'fled') {
  if (!B) return;
  B.phase = 'over';
  const f = npcById(B.fleetId);
  const sum: BattleSummary = { win: kind === 'win', fled: kind === 'fled', gold: 0, captured: [], sunk: 0, lostShips: [], fame: 0, goods: [], enemy: B.enemyName };
  // apply damage back to the player's fleet
  const crewLeft = B.units.filter((u) => u.side === 0).reduce((a, u) => a + (u.gone === 'captured' || u.gone === 'sunk' ? 0 : u.crew), 0);
  for (const u of B.units.filter((x) => x.side === 0)) {
    const s = G.fleet.find((x) => x.uid === u.uid);
    if (!s) continue;
    if (u.gone === 'sunk' || u.gone === 'captured') {
      if (G.fleet.length > 1 && s !== G.fleet[0]) { G.fleet = G.fleet.filter((x) => x !== s); sum.lostShips.push(shipName(s)); }
      else s.hp = Math.max(1, Math.round(s.maxHp * 0.12));
    } else s.hp = Math.max(1, u.hp);
  }
  G.crew = Math.max(kind === 'lose' ? Math.max(4, departMinOf()) : 1, crewLeft);
  let lvl = 2;
  if (f) {
    lvl = f.level;
    const enemyUnits = B.units.filter((u) => u.side === 1);
    let value = 0;
    for (const u of enemyUnits) {
      const ns = f.ships[u.npcIdx!];
      ns.hp = u.hp; ns.crew = u.crew;
      if (u.gone === 'sunk') { sum.sunk++; G.tally.sunk++; value += SHIP[u.type].price; }
      if (u.gone === 'captured') {
        G.tally.captured++; value += SHIP[u.type].price;
        const ship = makeShip(u.type, u.name === SHIP[u.type].name ? `${u.name} ${G.nextUid}호` : u.name, u.guns, u.cannon);
        ship.hp = Math.min(ship.maxHp, Math.max(Math.round(ship.maxHp * 0.3), u.hp)); // a story flagship's reinforced hull does not come with it
        if (G.fleet.length < maxShips()) { G.fleet.push(ship); sum.captured.push(`${SHIP[u.type].name} (합류)`); }
        else { const v = Math.round(shipValue(ship) * 0.8); sum.gold += v; sum.captured.push(`${SHIP[u.type].name} (매각 ${v.toLocaleString()})`); }
      }
    }
    if (kind === 'win') {
      const booty = Math.round(value * (f.kind === 'pirate' || f.kind === 'boss' ? 0.14 : 0.08) + f.level * 150 * (f.kind === 'boss' ? 6 : 1));
      sum.gold += booty;
      // cargo
      const ratio = enemyUnits.some((u) => u.gone === 'captured') ? 1 : 0.35;
      for (const [gid, n0] of Object.entries(f.cargo ?? {})) {
        const n = Math.min(freeCap(), Math.round(n0 * ratio));
        if (n <= 0) continue;
        const lot = G.cargo[gid] ?? { qty: 0, cost: 0 };
        lot.cost = (lot.cost * lot.qty + GOOD[gid].base * 0.3 * n) / (lot.qty + n);
        lot.qty += n; G.cargo[gid] = lot;
        sum.goods.push([gid, n]);
      }
      sum.fame = Math.round(value / 420 + f.level * 8) * (f.kind === 'boss' ? 4 : 1);
      if (B.peaceful) sum.fame = Math.round(sum.fame * 0.5);
      addFame('battle', sum.fame);
      addXp('battle', sum.fame + 20);
      G.tally.won++;
      if (f.kind === 'pirate' || f.kind === 'boss') G.tally.pirates++;
      if (f.questId) { const q = G.quests.find((x) => x.id === f.questId); if (q) q.due = -1; }
      if (f.kind === 'boss') G.flags.bartelDefeated = 1;
      if (f.story) G.flags[`beat_${f.story}`] = 1;
      G.npc = G.npc.filter((x) => x.id !== f.id);
      G.morale = clamp(G.morale + 10, 0, 100);
      log(`${jo(B.enemyName, '을')} 격파했다.`, 'battle');
    } else if (kind === 'lose') {
      const lostGold = Math.round(G.gold * (f.kind === 'merchant' ? 0 : 0.25));
      G.gold -= lostGold;
      if (f.kind !== 'merchant') { G.cargo = {}; }
      sum.gold = -lostGold;
      G.morale = clamp(G.morale - 20, 0, 100);
      f.cooldown = 10; f.aware = 0; f.dest = null;
      log(`${B.enemyName}에게 패했다.`, 'battle');
    } else {
      f.cooldown = 6; f.aware = 0; f.dest = null;
      // drop dead ships from the npc
      f.ships = f.ships.filter((_, i) => { const u = enemyUnits.find((x) => x.npcIdx === i); return u && !u.gone; });
      if (!f.ships.length) G.npc = G.npc.filter((x) => x.id !== f.id);
      addXp('battle', 8);
    }
  }
  if (sum.gold > 0) G.gold += sum.gold;
  G.crew = Math.min(G.crew, G.fleet.reduce((a, s) => a + SHIP[s.type].crewMax, 0));
  trimCargo();
  void lvl; void levelOf;
  B.result = sum;
  bEmit();
}

export function leaveBattle() {
  if (!B?.result) return;
  const r = B.result;
  B = null;
  setUI({ screen: 'sea', paused: true });
  openModal('battle-result', r);
  storyCheck('battle');
  if (r.win === false && !r.fled && G.fleet[0].hp <= 2) {
    // towed home
  }
  emit();
}

function departMinOf() { return Math.ceil(G.fleet.reduce((a, s) => a + SHIP[s.type].crewMin, 0) * 0.5); }

export function nationOf() { const f = B && npcById(B.fleetId); return f?.nation ?? null; }
