// Headless playthrough bot. Plays a hero for N game-days with a simple strategy that follows the story,
// checking invariants after every simulation step. Catches crashes, NaN, stuck voyages and unreachable chapters.
//   npx tsx scripts/dev/sim.ts elena 1500 [seed]
const realSetTimeout = globalThis.setTimeout;
// battle animations and toasts wait on timers: run them immediately
(globalThis as unknown as { setTimeout: unknown }).setTimeout = ((f: () => void) => realSetTimeout(f, 0)) as unknown;

import { loadWorld, distKm } from '../../src/map/geo';
import { findPath } from '../../src/map/path';
import { G, ui, setUI, closeModal } from '../../src/game/store';
import { PORT, PORTS } from '../../src/game/data/ports';
import { SHIP } from '../../src/game/data/ships';
import { DISCOVERY, DISCOVERIES } from '../../src/game/data/discoveries';
import type { HeroId } from '../../src/game/types';
import {
  newGame, depart, buySupplies, volunteers, departMin, supplyOnCredit, supplyCostFor, hireCrew, repairAll, repairCost, reportAll, canReport, promote, payDebt,
  invest, buyShip, sellShip, setFlagship, yardStock, enterPort, refitGuns, expedition, expeditionCost, rumor, borrow, repay,
} from '../../src/game/game';
import { sell, quoteSell } from '../../src/game/systems/economy';
import { planBuys } from '../../src/game/systems/traderoute';
import { buy } from '../../src/game/systems/economy';
import { seaTick, setRoute, nearbyDiscovery, search, cruiseKmPerDay, estimateDays } from '../../src/game/systems/sailing';
import { board, accept, turnIn } from '../../src/game/systems/quests';
import { nextRank } from '../../src/game/systems/progress';
import { storyCheck, chapterGoal, storyTarget, storyGoods, FINDS_ALL } from '../../src/game/systems/story';
import { isHostile, odds, tryEscape, npcById, tribute, surrenderCargo } from '../../src/game/systems/npc';
import * as battle from '../../src/battle/engine';
import { crewMax, crewMin, fleetCap, freeCap, usedCap, supplyDays, canEnter, maxShips, isFriendlyPort } from '../../src/game/rules';
import { seaKm } from '../../src/game/data/seadist';

const hero = (process.argv[2] ?? 'elena') as HeroId;
const DAYS = Number(process.argv[3] ?? 1500);
let seed = Number(process.argv[4] ?? 1);
Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const problems: string[] = [];
const note = (s: string) => { if (problems.length < 60) problems.push(`[d${Math.floor(G.day)}] ${s}`); };
const stats: Record<string, number> & { modals: Record<string, number> } = { voyages: 0, battles: 0, won: 0, lost: 0, fled: 0, events: 0, scenes: 0, stuck: 0, wrecks: 0, modals: {} as Record<string, number> };
const chapterLog: string[] = [];
const voyageLog: [number, number, number][] = [];
let lastChapter = -1;

function check(where: string) {
  const bad = (v: number) => !Number.isFinite(v);
  if (bad(G.gold) || bad(G.crew) || bad(G.water) || bad(G.food) || bad(G.morale) || bad(G.day)) note(`${where}: NaN core ${JSON.stringify({ g: G.gold, c: G.crew, w: G.water, f: G.food, m: G.morale })}`);
  if (G.gold < 0) note(`${where}: negative gold ${G.gold}`);
  if (G.crew < 0) note(`${where}: negative crew`);
  if (G.crew > crewMax() + 0.5) note(`${where}: crew ${G.crew} > max ${crewMax()}`);
  if (!G.fleet.length) note(`${where}: empty fleet`);
  for (const s of G.fleet) { if (bad(s.hp) || s.hp > s.maxHp + 0.01 || s.hp <= 0 && G.fleet.length > 0) { if (s.hp <= 0 || bad(s.hp) || s.hp > s.maxHp + 0.01) note(`${where}: ship hp ${s.hp}/${s.maxHp}`); } }
  for (const [k, l] of Object.entries(G.cargo)) if (!(l.qty > 0) || bad(l.cost)) note(`${where}: cargo ${k} ${JSON.stringify(l)}`);
  if (usedCap() > fleetCap() + 1) note(`${where}: over capacity ${usedCap()}/${fleetCap()}`);
  if (bad(G.at.lon) || bad(G.at.lat) || Math.abs(G.at.lon) > 180.01) note(`${where}: bad position ${G.at.lon},${G.at.lat}`);
  for (const f of G.npc) if (bad(f.lon) || bad(f.lat)) note(`${where}: npc NaN`);
  if (G.chapter !== lastChapter) { chapterLog.push(`d${Math.floor(G.day)} → ch${G.chapter} ${chapterGoal().title}`); lastChapter = G.chapter; }
}

async function fight(id: number) {
  stats.battles++;
  battle.startBattle(id);
  const B0 = battle.B;
  if (!B0) { note('startBattle produced no battle'); return; }
  B0.auto = true;
  // the bot handles duels: win with a fair chance
  const off = battle.onBattle(() => { if (battle.B?.duel) battle.resolveDuel(Math.random() < 0.55); });
  await battle.autoPlayer();
  for (let k = 0; k < 4000 && battle.B && battle.B.phase !== 'over'; k++) await new Promise((r) => realSetTimeout(r, 0));
  off();
  if (!battle.B || battle.B.phase !== 'over') { note('battle did not finish'); return; }
  const r = battle.B.result!;
  if (r.win) stats.won++; else if (r.fled) stats.fled++; else stats.lost++;
  battle.leaveBattle();
}

async function drainModals() {
  for (let k = 0; k < 50 && ui.modal; k++) {
    const m = ui.modal;
    stats.modals[m.kind] = (stats.modals[m.kind] ?? 0) + 1;
    if (m.kind === 'encounter') {
      const f = npcById((m.data as { id: number }).id);
      closeModal();
      if (!f) continue;
      // a sensible captain: fight when the odds are good, otherwise run, pay or give up the cargo
      if (odds(f) < 0.8 || (f.kind === 'boss' && odds(f) < 1)) { await fight(f.id); continue; }
      if (tryEscape(f)) { stats.escaped = (stats.escaped ?? 0) + 1; continue; }
      if (f.kind === 'pirate' && G.gold >= tribute(f)) { G.gold -= tribute(f); f.cooldown = 8; f.aware = 0; f.dest = null; stats.paid = (stats.paid ?? 0) + 1; continue; }
      if (f.kind === 'pirate' && Object.keys(G.cargo).length) { surrenderCargo(f); stats.surrendered = (stats.surrendered ?? 0) + 1; continue; }
      await fight(f.id);
      continue;
    }
    if (m.kind === 'wreck') {
      stats.wrecks++;
      if (stats.wrecks <= 6) note(`wreck at ${G.at.lon.toFixed(1)},${G.at.lat.toFixed(1)} daysAtSea ${G.daysAtSea.toFixed(0)} water ${G.water.toFixed(0)} food ${G.food.toFixed(0)} dest ${G.route?.dest} last ${G.lastPort} fleet ${G.fleet.length} cap ${fleetCap()} gold ${G.gold}`);
      closeModal();
      G.crew = Math.max(crewMin(), 8); G.morale = 30; G.cargo = {}; G.gold = Math.round(G.gold * 0.7);
      for (const s of G.fleet) s.hp = Math.max(s.hp, Math.round(s.maxHp * 0.3));
      G.route = null; enterPort(G.lastPort);
      continue;
    }
    if (m.kind === 'event') stats.events++;
    if (m.kind === 'scene') stats.scenes++;
    closeModal();
  }
}

/** Sail to a point; returns when docked or after a time limit. */
async function sailTo(lon: number, lat: number, dest: string | null, hunt?: (d: number) => number | null) {
  if (G.at.port && G.crew < departMin()) { hireCrew(departMin() - G.crew); if (G.crew < departMin()) volunteers(); }
  if (G.at.port && !depart()) { note('depart refused'); return false; }
  const pts = findPath(G.at.lon, G.at.lat, lon, lat);
  if (!pts || pts.length < 2) { note(`no path to ${dest ?? `${lon},${lat}`}`); if (!G.at.port) enterPort(G.lastPort); return false; }
  const from = G.lastPort;
  const estDays = dest ? seaKm(from, dest) / cruiseKmPerDay() : 0;
  const windDays = estimateDays(pts);
  setRoute(pts, dest);
  stats.voyages++;
  const start = G.day;
  const limit = 400;
  setUI({ speed: 4, paused: false, screen: 'sea' });
  while (G.route && !G.at.port) {
    if (G.day - start > limit) { note(`voyage to ${dest} exceeded ${limit} days (at ${G.at.lon.toFixed(1)},${G.at.lat.toFixed(1)})`); stats.stuck++; break; }
    await drainModals();
    if (G.at.port) break;
    if (!G.route) break;
    setUI({ paused: false });
    const before = G.day;
    seaTick(0.5);
    if (process.env.NOPIRATE) G.npc = G.npc.filter((f) => f.kind !== 'pirate' || f.story);
    if (G.day === before && !ui.modal) { note('seaTick made no progress'); stats.stuck++; break; }
    check('sea');
    if (nearbyDiscovery() && Math.random() < 0.5) { search(); }
    if (hunt) { const id = hunt(0); if (id != null) { await fight(id); await drainModals(); if (!G.route) break; } }
  }
  if (dest && G.at.port === dest && estDays > 3) voyageLog.push([estDays, windDays, G.day - start]);
  await drainModals();
  if (!G.at.port && !G.route) {
    // route lost (battle, wreck handled): go back to the last port
    const p = PORT[G.lastPort];
    const back = findPath(G.at.lon, G.at.lat, p.lon, p.lat);
    if (back) { setRoute(back, p.id); setUI({ paused: false }); for (let k = 0; k < 3000 && G.route && !G.at.port; k++) { await drainModals(); setUI({ paused: false }); seaTick(0.5); } }
    await drainModals();
    if (!G.at.port) enterPort(G.lastPort);
  }
  return !!G.at.port;
}

let pointDays = 40;
function portBusiness(next: string | null) {
  const pid = G.at.port!;
  const p = PORT[pid];
  turnIn(pid);
  // sell what pays
  for (const gid of Object.keys(G.cargo)) {
    if (G.quests.some((q) => q.kind === 'procure' && q.good === gid)) continue;
    if (storyGoods().includes(gid) && !(gid === 'clove' && pid === 'venice')) continue;
    const lot = G.cargo[gid];
    if (quoteSell(pid, gid, lot.qty) >= lot.cost * lot.qty * 1.02 || (G.flags[`held_${gid}`] as number) > 4) { sell(pid, gid, lot.qty); delete G.flags[`held_${gid}`]; }
    else G.flags[`held_${gid}`] = ((G.flags[`held_${gid}`] as number) || 0) + 1;
  }
  if (canReport(pid)) { const r = reportAll(pid); if (r) storyCheck('report'); }
  if (p.capital && p.nation === G.nation && nextRank() >= 0) promote();
  if (G.hero === 'elena' && pid === 'venice' && ((G.flags.debt as number) || 0) > 0) {
    // grow the working capital first, pay as the deadline nears
    const left = ((G.flags.debtDue as number) || 0) - G.day;
    const keep = left < 150 ? 1500 : left < 300 ? 5000 : 12000;
    if (G.gold > keep + 1000) payDebt(G.gold - keep);
  }
  if (G.gold < 600 && !Object.keys(G.cargo).length && PORT[pid].kind === 'port' && G.loan === 0) { borrow(3000); stats.borrowed = (stats.borrowed ?? 0) + 1; }
  if (G.loan > 0 && G.gold > G.loan + 6000) repay(G.loan);
  if (G.fleet.some((s) => s.hp < s.maxHp)) { const c = G.fleet.reduce((a, s) => a + repairCost(s), 0); if (c < G.gold * 0.5) repairAll(); }
  if (p.kind === 'port') { const want = Math.min(crewMax(), Math.max(crewMin() + 5, Math.round(crewMax() * (G.hero === 'rafael' ? 0.95 : 0.75)))) - G.crew; if (want > 0) hireCrew(Math.min(want, Math.floor((G.gold * 0.3) / 24))); }
  // an explorer trades the little pinnace for a hull that can carry water across an ocean
  if (G.hero === 'thomas' && fleetCap() < 300 && p.kind === 'port') {
    const st = yardStock(pid).filter((t) => t.cap >= 300 && t.speed >= 6 && t.price < G.gold - 3000).sort((a, b) => b.speed - a.speed)[0];
    if (st && buyShip(st.id)) { const nu = Math.max(...G.fleet.map((x) => x.uid)); setFlagship(nu); for (const s of [...G.fleet]) if (s.uid !== nu) sellShip(s.uid); stats.upgraded = (stats.upgraded ?? 0) + 1; }
  }
  if (G.gold > (G.hero === 'elena' ? 15000 : G.hero === 'thomas' ? 60000 : 40000) && G.fleet.length < maxShips()) {
    const st = yardStock(pid).sort((a, b) => (G.hero === 'rafael' ? b.guns - a.guns : b.cap - a.cap));
    if (st[0] && st[0].price < G.gold * 0.5 && buyShip(st[0].id)) {
      const s = G.fleet[G.fleet.length - 1];
      refitGuns(s.uid, G.hero === 'rafael' ? 'culverin' : 'saker', Math.floor(SHIP[s.type].guns * (G.hero === 'rafael' ? 0.9 : 0.4)));
    }
  }
  if (G.hero === 'elena' && G.chapter >= 5 && !p.nation && p.kind === 'port' && G.gold > 20000 && !isFriendlyPort(pid)) invest(pid, 3000);
  if (G.gold > 3000 && p.kind === 'port' && Math.random() < 0.15) rumor(pid);
  for (const d of DISCOVERIES) if (d.inland === pid && !G.found[d.id] && G.gold > expeditionCost(d.id) * 3 && G.hero === 'thomas') { expedition(d.id); }
  // quests
  if (p.kind === 'port' && p.size >= 2 && G.quests.length < 3) {
    for (const q of board(pid)) {
      if (G.quests.length >= 3) break;
      if (q.kind === 'bounty' && G.hero === 'rafael') accept(q);
      else if (q.kind === 'deliver' && ((next && q.to === next) || G.gold < 500)) accept(q);
      else if (q.kind === 'survey' && G.hero === 'thomas') accept(q);
    }
  }
  // load goods for the next port
  if (next && p.kind === 'port') {
    const leg = seaKm(pid, next) / cruiseKmPerDay();
    const supplies = Math.max(1, G.crew) * 0.02 * (leg * 1.5 + 8) * 2;
    for (const pk of planBuys(pid, next, 'auto', Math.max(0, G.gold - 1500), Math.max(0, freeCap() - supplies))) buy(pid, pk.gid, pk.n);
  }
  const days = next ? Math.ceil((seaKm(pid, next) / cruiseKmPerDay()) * 1.5 + 8) : pointDays;
  const c = supplyCostFor(days);
  if (c.w + c.f > 0) {
    if (c.w + c.f > freeCap()) {
      // drop goods to make room for water and food
      for (const gid of Object.keys(G.cargo)) if (c.w + c.f > freeCap() && !storyGoods().includes(gid)) sell(pid, gid, G.cargo[gid].qty);
    }
    if (c.cost <= G.gold) buySupplies(c.w, c.f); else { buySupplies(Math.floor(G.gold / 2 / 0.6), Math.floor(G.gold / 2 / 1.4)); if (supplyDays() < 10 && supplyOnCredit()) stats.credit = (stats.credit ?? 0) + 1; }
  }
  check('port');
}

function cargo(gid: string) { return G.cargo[gid]?.qty ?? 0; }
function cargoUnitsSafe() { return Object.values(G.cargo).reduce((a, l) => a + l.qty, 0); }

/** Spend money on a stronger fleet before a story battle. */
function prepare() {
  const pid = G.at.port!;
  const yard = yardStock(pid);
  if (G.fleet.length < maxShips()) {
    const st = yard.filter((t) => t.price < G.gold * 0.6).sort((a, b) => b.guns - a.guns)[0];
    if (st && buyShip(st.id)) { const s = G.fleet[G.fleet.length - 1]; refitGuns(s.uid, 'saker', Math.floor(SHIP[s.type].guns * 0.6)); }
  }
  // a captain readying for a set battle fits the heaviest guns the purse allows
  const gun = G.gold > 120000 ? 'culverin' : 'saker';
  for (const s of G.fleet) if ((s.guns < SHIP[s.type].guns * 0.85 || s.cannon !== gun && gun === 'culverin') && G.gold > 4000) refitGuns(s.uid, gun, Math.floor(SHIP[s.type].guns * 0.85));
  // swap the smallest hull for a warship when the fleet is full
  if (G.fleet.length >= maxShips() && G.gold > 90000) {
    const small = [...G.fleet].sort((a, b) => SHIP[a.type].guns - SHIP[b.type].guns)[0];
    const st = yard.filter((t) => t.price < G.gold * 0.5 && t.guns > SHIP[small.type].guns + 8).sort((a, b) => b.guns - a.guns)[0];
    if (st && small !== G.fleet[0]) { sellShip(small.uid); if (buyShip(st.id)) { const s = G.fleet[G.fleet.length - 1]; refitGuns(s.uid, gun, Math.floor(SHIP[s.type].guns * 0.85)); } }
  }
  if (crewMax() > G.crew) hireCrew(Math.min(crewMax() - G.crew, Math.floor(G.gold * 0.3 / 24)));
}

function storyFleetNear(id: number) {
  const f = npcById(id);
  if (!f) return null;
  return distKm(f.lon, f.lat, G.at.lon, G.at.lat) < 120 ? id : null;
}

function knownTradePorts() { return G.knownPorts.filter((id) => PORT[id].kind === 'port' && canEnter(id)); }

/** Most profitable known port within ~25 days. */
function bestTrade(from: string): string {
  const cands = knownTradePorts().filter((id) => id !== from).map((id) => ({ id, d: seaKm(from, id) / cruiseKmPerDay() })).filter((c) => c.d < 25 && c.d > 0.5);
  let best = cands[0]?.id ?? G.lastPort, bv = -1e9;
  for (const c of cands) {
    let held = 0;
    for (const [gid, lot] of Object.entries(G.cargo)) if (!storyGoods().includes(gid)) held += quoteSell(c.id, gid, lot.qty) - lot.cost * lot.qty;
    const v = (Math.max(0, held) + planBuys(from, c.id, 'auto', Math.max(0, G.gold - 1500), freeCap()).reduce((a, x) => a + x.profit, 0)) / (c.d + 2) + Math.random() * 30;
    if (v > bv) { bv = v; best = c.id; }
  }
  return best;
}

function pirateNear(maxKm: number) {
  let best: number | null = null, bd = maxKm;
  for (const f of G.npc) {
    if (!isHostile(f)) continue;
    if (f.kind === 'boss' && G.hero === 'rafael' && G.chapter < 3) continue;
    const d = distKm(f.lon, f.lat, G.at.lon, G.at.lat);
    if (d < bd && odds(f) < 0.7) { bd = d; best = f.id; }
  }
  return best;
}

async function main() {
  await loadWorld();
  newGame(hero);
  if (process.env.RICH) { G.gold = Number(process.env.RICH); }
  storyCheck('start');
  check('start');
  const end = G.day + DAYS;
  const goldLog: string[] = [];
  let guard = 0;
  while (G.day < end && !G.ended && guard++ < 3000) {
    await drainModals();
    if (!G.at.port) { enterPort(G.lastPort); }
    const pid = G.at.port!;
    let dest: string | null = null;
    let point: [number, number] | null = null;
    const goal = G.chapter;

    const t = storyTarget();
    let huntTag: number | null = null;
    if (t?.fleet != null) {
      const f = npcById(t.fleet)!;
      if (odds(f) > 0.7) { prepare(); }
      else { point = [t.lon, t.lat]; huntTag = t.fleet; }
    } else if (t?.port) {
      dest = t.port;
      if (G.hero === 'elena' && goal === 2 && dest === 'cabo' && cargo('arms') < 40) {
        dest = PORT[pid].sells.includes('arms') ? 'cabo' : 'lisbon';
        if (PORT[pid].sells.includes('arms')) { const need = 40 - cargo('arms'); for (const gid of Object.keys(G.cargo)) if (freeCap() < need + 40) sell(pid, gid, G.cargo[gid].qty); buy(pid, 'arms', need); }
      }
      if (G.hero === 'elena' && goal === 3 && dest === 'malacca' && cargo('clove') === 0 && PORT[pid].region <= 3 && (G.gold < 20000 || G.fleet.length < 2)) {
        dest = null; // trade in home waters until the purse can carry the voyage
        if (G.gold > 15000 && G.fleet.length < maxShips()) { const st = yardStock(pid).filter((t) => t.price < G.gold * 0.5).sort((a, b) => b.cap * b.speed - a.cap * a.speed)[0]; if (st) buyShip(st.id); }
      }
      if (G.hero === 'elena' && goal === 3 && (dest === 'ternate' || dest === 'malacca') && (PORT[pid].region === 9 || pid === 'malacca')) {
        const homeDays = seaKm(pid, 'venice') / cruiseKmPerDay() * 0.6; const room = freeCap() - Math.ceil(Math.max(1, G.crew) * 0.04 * homeDays); if (room > 0) { for (const pk of planBuys(pid, 'venice', 'clove', G.gold - 500, Math.min(room, 80))) buy(pid, pk.gid, pk.n); }
        dest = 'venice';
      }
    } else if (t) {
      point = [t.lon, t.lat];
      const pp = findPath(G.at.lon, G.at.lat, t.lon, t.lat);
      const room = (fleetCap() - cargoUnitsSafe()) / (Math.max(G.crew, Math.round(crewMax() * 0.75)) * 0.04);
      if (!pp || estimateDays(pp) * 2.4 + 10 > room) {
        // too far for one cask-load: sail to the known port nearest the spot first
        const hop = knownTradePorts().filter((id) => id !== pid).sort((a, b) => distKm(t.lon, t.lat, PORT[a].lon, PORT[a].lat) - distKm(t.lon, t.lat, PORT[b].lon, PORT[b].lat))[0];
        if (hop && distKm(t.lon, t.lat, PORT[hop].lon, PORT[hop].lat) < distKm(t.lon, t.lat, PORT[pid].lon, PORT[pid].lat) - 300) { dest = hop; point = null; }
      }
    }
    else if (G.hero === 'thomas') {
      const target = DISCOVERIES.filter((d) => !G.found[d.id] && !d.inland && d.cat !== '현상' && d.cat !== '천문')
        .sort((a, b) => distKm(G.at.lon, G.at.lat, a.lon, a.lat) - distKm(G.at.lon, G.at.lat, b.lon, b.lat))[0];
      const unrep = Object.values(G.found).filter((v) => !v.reported).length;
      if (goal === 4) {
        // westward around the world
        const legs = ['laspalmas', 'pernambuco', 'sanjulian', 'tumbes', 'guam', 'manila', 'malacca', 'calicut', 'mozambique', 'saobras', 'lisbon', 'london'];
        let k = (G.flags.simLeg as number) ?? 0;
        if (pid === legs[k]) k++;
        k = Math.min(k, legs.length - 1);
        G.flags.simLeg = k;
        dest = legs[k];
        if (Math.abs(((G.flags.lonAcc as number) || 0) - ((G.flags.lonBase as number) || 0)) >= 350) {
          dest = 'london';
          // still short of 25 finds: go and look before going home
          if (Object.keys(G.found).length < FINDS_ALL) { dest = null; const target = DISCOVERIES.filter((d) => !G.found[d.id] && !d.inland && d.cat !== '현상' && d.cat !== '천문').map((d) => { const q = findPath(G.at.lon, G.at.lat, d.lon, d.lat); return { d, days: q ? estimateDays(q) : 999 }; }).sort((a, b) => a.days - b.days)[0]; if (target) point = [target.d.lon, target.d.lat]; }
        }
      } else if (unrep >= 6 && G.gold < 3000) dest = 'london';
      else if (target && G.gold > 300) {
        const pp = findPath(G.at.lon, G.at.lat, target.lon, target.lat);
        const days = pp ? estimateDays(pp) : 999;
        const room = (fleetCap() - cargoUnitsSafe()) / (Math.max(G.crew, Math.round(crewMax() * 0.75)) * 0.04); // the crew as it will sail, after hiring
        if (days * 2.4 + 10 < room) point = [target.lon, target.lat];
        else { const near = DISCOVERIES.filter((d) => !G.found[d.id] && !d.inland && d.cat !== '현상' && d.cat !== '천문').map((d) => { const q = findPath(G.at.lon, G.at.lat, d.lon, d.lat); return { d, days: q ? estimateDays(q) : 999 }; }).filter((x) => x.days * 2.4 + 10 < room).sort((a, b) => a.days - b.days)[0];
          if (near) point = [near.d.lon, near.d.lat]; }
      }
    }
    if (G.hero === 'rafael' && !dest && !point && G.gold > 20000) prepare();
    if (G.hero === 'thomas' && !dest && point && G.gold < 1500) { point = null; }
    if (G.hero === 'thomas' && !dest && !point && Object.values(G.found).some((v) => !v.reported)) {
      const eng = ['london', 'plymouth', 'bristol'].sort((a, b) => seaKm(pid, a) - seaKm(pid, b))[0];
      if (seaKm(pid, eng) / cruiseKmPerDay() < 30) dest = eng;
    }
    if (!dest && !point && G.gold < 800) { const q = G.quests.find((x) => x.kind === 'deliver' && x.to); if (q) dest = q.to!; }
    if (!dest && !point) dest = bestTrade(pid);
    if (dest === pid) dest = bestTrade(pid);
    // long passages go port to port, as a captain watching the water casks would
    if (dest && seaKm(pid, dest) / cruiseKmPerDay() > 45 && !(G.hero === 'thomas' && G.chapter === 4 && G.flags.step === 1)) {
      const speed = cruiseKmPerDay();
      const capDays = (fleetCap() - cargoUnitsSafe()) / (Math.max(1, G.crew) * 0.04);
      const reach = Math.min(70, capDays * 0.55);
      const hops = PORTS.filter((x) => canEnter(x.id)).map((x) => x.id).filter((k) => k !== pid && seaKm(pid, k) / speed <= reach && seaKm(k, dest!) < seaKm(pid, dest!) - 300);
      if (hops.length) dest = hops.sort((a, b) => seaKm(a, dest!) - seaKm(b, dest!))[0];
    }

    if (point && !dest) { const pp = findPath(G.at.lon, G.at.lat, point[0], point[1]); pointDays = pp ? Math.ceil(estimateDays(pp) * 2.4 + 10) : 40; }
    portBusiness(dest);
    if (dest) {
      const p = PORT[dest];
      await sailTo(p.lon, p.lat, dest, G.hero === 'rafael' ? () => pirateNear(250) : undefined);
    } else if (point) {
      // sail to a point, search there, then return to the nearest known port
      await sailTo(point[0], point[1], null, huntTag != null ? () => storyFleetNear(huntTag!) : G.hero === 'rafael' ? () => pirateNear(400) : undefined);
      for (let k = 0; k < 4 && nearbyDiscovery(); k++) search();
      await drainModals();
      if (G.hero === 'rafael') { const id = pirateNear(600); if (id != null) await fight(id); await drainModals(); }
      if (!G.at.port) {
        // the nearest port by sea, not as the crow flies (the Red Sea is not the Mediterranean)
        const near = knownTradePorts().sort((a, b) => distKm(G.at.lon, G.at.lat, PORT[a].lon, PORT[a].lat) - distKm(G.at.lon, G.at.lat, PORT[b].lon, PORT[b].lat)).slice(0, 8)
          .map((id) => { const q = findPath(G.at.lon, G.at.lat, PORT[id].lon, PORT[id].lat); return { id, d: q ? estimateDays(q) : 999 }; }).sort((a, b) => a.d - b.d)[0].id;
        await sailTo(PORT[near].lon, PORT[near].lat, near);
      }
    }
    if (supplyDays() < 0) note('negative supply days');
    if (process.env.TRACE && G.hero === 'thomas' && G.chapter === 4) note(`at ${pid} → ${dest ?? point} finds ${Object.keys(G.found).length} lonDone ${Math.round(Math.abs(((G.flags.lonAcc as number) || 0) - ((G.flags.lonBase as number) || 0)))} leg ${G.flags.simLeg}`);
    if (process.env.TRACE2 && G.day < Number(process.env.TRACE2)) note(`at ${pid} → ${dest ?? point} gold ${G.gold} cargo ${JSON.stringify(Object.fromEntries(Object.entries(G.cargo).map(([k, l]) => [k, l.qty])))} crew ${G.crew} loan ${G.loan} debt ${G.flags.debt}`);
    if (process.env.TRACE && G.hero === 'elena' && G.chapter === 3) note(`at ${pid} → ${dest ?? point} clove ${cargo('clove')} sold ${G.flags.cloveVenice ?? 0} gold ${G.gold} fleet ${G.fleet.length} cap ${fleetCap()}`);
    if (goldLog.length < Math.floor((G.day - (end - DAYS)) / 180)) goldLog.push(`d${Math.floor(G.day)}:${Math.round(G.gold / 1000)}k/${G.fleet.length}s`);
  }
  const f = Object.keys(G.found).length;
  console.log(JSON.stringify({
    hero, seed, days: Math.round(G.day - (end - DAYS)), ended: !!G.ended, chapter: G.chapter, goal: chapterGoal().title,
    gold: G.gold, deposit: G.deposit, loan: G.loan, debt: G.flags.debt, rank: G.rank, fleet: G.fleet.map((s) => s.type), crew: G.crew,
    fame: G.fame, found: f, visited: G.tally.visited.length, lonAcc: Math.round((G.flags.lonAcc as number) || 0), pirates: G.tally.pirates, quests: G.quests.length,
    ...stats,
  }));
  console.log('chapters:', chapterLog.join(' | '));
  if (voyageLog.length) {
    const r1 = voyageLog.map(([e, , a]) => a / e).sort((a, b) => a - b), r2 = voyageLog.map(([, w, a]) => a / w).sort((a, b) => a - b);
    const q = (r: number[], f: number) => r[Math.floor(r.length * f)].toFixed(2);
    console.log(`voyages ${voyageLog.length}: actual/harbour-estimate median ${q(r1, 0.5)} p90 ${q(r1, 0.9)} | actual/route-estimate median ${q(r2, 0.5)} p90 ${q(r2, 0.9)}`);
  }
  console.log('gold:', goldLog.join(' '));
  console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'no problems');
  process.exit(0);
}
main().catch((e) => { console.error('CRASH', e); console.log(problems.join('\n')); process.exit(1); });
void DISCOVERY; void usedCap;
