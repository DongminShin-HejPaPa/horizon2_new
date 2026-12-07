// Game creation and the port-side actions.
import { G, emit, setGame, toast, openModal } from './store';
import type { GameState, HeroId, NationId, Role, Ship } from './types';
import { HERO, OFFICER, ITEM, CHART_AREAS } from './data/people';
import { SHIP, CANNON, SHIP_NAMES } from './data/ships';
import { PORT, PORTS } from './data/ports';
import { NATIONS, NATION_IDS, TITLES, dayFromDate, titleName } from './data/world';
import { DISCOVERY } from './data/discoveries';
import { clamp, court, crewMax, fleetCap, freeCap, maxShips, pick, portEco, usedCap, DAILY_RATION, shipName } from './rules';
import { reveal, revealRect, resetFog } from './systems/fog';
import { addFame, addXp, log, nextRank } from './systems/progress';
import { WATER_PRICE, FOOD_PRICE } from './systems/economy';
import { nearestSea } from '../map/geo';
import { storyCheck } from './systems/story';
import { save } from './save';
import { revealChart } from './chart';

export function makeShip(type: string, name: string, guns?: number, cannon = 'falconet'): Ship {
  const t = SHIP[type];
  const uid = G ? G.nextUid++ : Math.floor(Math.random() * 1e6);
  return { uid, type, name, hp: t.hp, maxHp: t.hp, guns: guns ?? Math.floor(t.guns / 2), cannon };
}

export function newGame(hero: HeroId) {
  const h = HERO[hero];
  const relations = Object.fromEntries(NATION_IDS.map((n) => [n, 10])) as Record<NationId, number>;
  relations[h.nation] = 60;
  // the Porte is wary of Christian fleets; Venice keeps an uneasy peace with it for the Levant trade
  if (h.nation !== 'OTT') relations.OTT = h.nation === 'VEN' ? 5 : -15;
  if (h.nation === 'OTT') NATION_IDS.forEach((n) => { if (n !== 'OTT') relations[n] = -10; });
  const p = PORT[h.port];
  const g: GameState = {
    v: 1, hero, name: h.name, nation: h.nation, day: dayFromDate(1522, 3, 14), gold: h.gold, deposit: 0, loan: 0, loanDue: 0,
    stats: { ...h.stats }, xp: { trade: 0, explore: 0, battle: 0 }, fame: { trade: 0, explore: 0, battle: 0 }, rank: 0,
    fleet: [], nextUid: 1, crew: h.crew, morale: 80, cargo: {}, water: 0, food: 0,
    officers: [{ id: h.officer, role: hero === 'elena' ? 'purser' : hero === 'thomas' ? 'navigator' : 'mate', hiredDay: 0 }],
    items: hero === 'thomas' ? ['spyglass'] : hero === 'rafael' ? ['medal'] : ['cat'],
    at: { port: h.port, lon: p.lon, lat: p.lat, heading: 270 }, route: null, daysAtSea: 0, sinceFresh: 0, lastPort: h.port,
    knownPorts: PORTS.filter((x) => x.known).map((x) => x.id), fog: '', found: {}, hints: [],
    market: {}, ports: {}, relations, quests: [], board: {}, nextQuest: 1, flags: {}, chapter: 0, log: [],
    npc: [], nextNpc: 1, tally: { profit: 0, sunk: 0, captured: 0, pirates: 0, won: 0, voyages: 0, maxDays: 0, visited: [h.port] }, calm: 0,
  };
  setGame(g);
  g.fleet.push(makeShip(h.ship.type, h.ship.name, h.ship.guns, h.ship.cannon));
  if (hero === 'elena') { g.flags.debt = 20000; g.flags.debtDue = dayFromDate(1524, 12, 31); }
  if (hero === 'rafael') g.flags.marque = 1;
  // the margins of Graves's unfinished chart: the first places to look
  if (hero === 'thomas') g.hints.push('geysir', 'causeway', 'teide', 'setecidades');
  const t0 = SHIP[h.ship.type];
  g.water = Math.round(h.crew * DAILY_RATION * 20);
  g.food = Math.round(h.crew * DAILY_RATION * 20);
  void t0;
  resetFog();
  for (const r of h.reveal) revealRect(r[0], r[1], r[2], r[3]);
  for (const id of g.knownPorts) { const q = PORT[id]; reveal(q.lon, q.lat, 1.2); }
  log(`${h.name}, ${p.name}에서 항해를 시작하다.`, 'story');
  storyCheck('start'); // the first objective shows on the chart from the very start
  emit();
}

// ---------------- Port entry ----------------
export function enterPort(pid: string) {
  const p = PORT[pid];
  G.at = { port: pid, lon: p.lon, lat: p.lat, heading: G.at.heading };
  G.route = null;
  G.day = Math.ceil(G.day);
  if (G.daysAtSea > 0) {
    G.tally.voyages++;
    G.tally.maxDays = Math.max(G.tally.maxDays, G.daysAtSea);
    addXp('explore', Math.round(G.daysAtSea * 0.6));
  }
  G.daysAtSea = 0;
  G.sinceFresh = 0;
  G.lastPort = pid;
  if (!G.knownPorts.includes(pid)) G.knownPorts.push(pid);
  if (!G.tally.visited.includes(pid)) {
    G.tally.visited.push(pid);
    addXp('explore', 30);
    addFame('explore', 10);
  }
  G.morale = clamp(G.morale + 6, 0, 100);
  G.npc = G.npc.filter((n) => n.kind === 'boss' || n.questId || n.story);
  completeDeliveries(pid);
  log(`${p.name}에 입항했다.`, 'sea');
  storyCheck('port');
  save();
  emit();
}

function completeDeliveries(pid: string) {
  const done = G.quests.filter((q) => q.kind === 'deliver' && q.to === pid);
  for (const q of done) {
    const late = G.day > q.due;
    const pay = late ? Math.round(q.reward * 0.4) : q.reward;
    G.gold += pay;
    addFame('trade', late ? 2 : q.fame);
    addXp('trade', Math.round(pay / 100));
    toast(`의뢰 완료: ${q.title} (+${pay.toLocaleString()})`, 'good');
    log(`의뢰 "${q.title}"를 완수하고 ${pay.toLocaleString()} 두카트를 받았다.`, 'trade');
  }
  G.quests = G.quests.filter((q) => !done.includes(q));
}

/** Fewest hands that can take the fleet out of harbour. */
export function departMin() { return Math.ceil(G.fleet.reduce((a, s) => a + SHIP[s.type].crewMin, 0) * 0.5); }

/** A captain who cannot pay for hands is never stranded: dockside volunteers sign on for a share of the voyage. */
export function volunteers() {
  const need = departMin() - G.crew;
  if (need <= 0) return 0;
  G.crew += need;
  G.morale = clamp(G.morale - 10, 0, 100);
  log(`돈 대신 항해의 몫을 약속하고 부두의 일꾼 ${need}명을 태웠다.`, 'sea');
  toast(`부두의 일꾼 ${need}명이 몫을 약속받고 승선했다. (사기 −10)`);
  emit();
  return need;
}

export function depart() {
  const pid = G.at.port;
  if (!pid) return false;
  if (G.crew < departMin()) {
    toast(`선원이 너무 적어 출항할 수 없습니다. (최소 ${departMin()}명) 주점이나 항구에서 선원을 구하세요.`, 'bad');
    return false;
  }
  const p = PORT[pid];
  const s = nearestSea(p.lon, p.lat, 12) ?? [p.lon, p.lat];
  G.at = { port: null, lon: s[0], lat: s[1], heading: G.at.heading };
  G.route = null;
  reveal(s[0], s[1], 1.8);
  save();
  emit();
  return true;
}

// ---------------- Harbor ----------------
export function buySupplies(water: number, food: number) {
  water = Math.max(0, Math.round(water)); food = Math.max(0, Math.round(food));
  const room = freeCap();
  if (water + food > room) { const k = room / (water + food); water = Math.floor(water * k); food = Math.floor(food * k); }
  const cost = Math.round(water * WATER_PRICE + food * FOOD_PRICE);
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return false; }
  G.gold -= cost;
  G.water += water; G.food += food;
  emit();
  return true;
}
/** Days of water and food the harbour's chandler will advance on credit to a captain who cannot pay. */
export const CREDIT_DAYS = 12;
export function creditQuote() {
  const c = supplyCostFor(CREDIT_DAYS);
  return { ...c, ok: (c.w || c.f) > 0 && c.cost > G.gold && c.w + c.f <= freeCap() };
}
/** Provisions on credit: added to the bank loan, so no captain is ever stranded without bread. */
export function supplyOnCredit() {
  const q = creditQuote();
  if (!q.ok) return false;
  const cost = Math.ceil(q.cost * 1.2);
  G.water += q.w; G.food += q.f;
  G.loan += cost;
  if (!G.loanDue) G.loanDue = Math.floor(G.day) + 365;
  log(`선구상에게 ${CREDIT_DAYS}일분 보급을 외상으로 받았다. (빚 ${cost.toLocaleString()})`, 'sea');
  toast(`외상으로 ${CREDIT_DAYS}일분 보급을 받았다. 빚 ${cost.toLocaleString()}은 은행에서 갚자.`);
  emit();
  return true;
}

export function sellSupplies() {
  G.water = 0; G.food = 0; emit();
}
export function supplyCostFor(days: number) {
  const need = Math.max(1, G.crew) * DAILY_RATION * days;
  const w = Math.max(0, need - G.water), f = Math.max(0, need - G.food);
  return { w: Math.ceil(w), f: Math.ceil(f), cost: Math.round(Math.ceil(w) * WATER_PRICE + Math.ceil(f) * FOOD_PRICE) };
}

// ---------------- Tavern ----------------
export const CREW_COST = 24;
export function hireCrew(n: number) {
  n = Math.min(n, crewMax() - G.crew);
  if (n <= 0) return;
  const cost = n * CREW_COST;
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return; }
  G.gold -= cost;
  G.crew += n;
  G.morale = clamp(G.morale - Math.round(n / Math.max(10, G.crew) * 6), 0, 100);
  emit();
}
export function dismissCrew(n: number) { G.crew = Math.max(0, G.crew - n); emit(); }
export function treatCrew() {
  const cost = Math.max(60, G.crew * 6);
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return; }
  G.gold -= cost;
  G.morale = clamp(G.morale + 25, 0, 100);
  toast('선원들이 잔을 높이 들었다. 사기가 올랐다.', 'good');
  emit();
}
export function restAtInn() {
  const cost = 40 + G.fleet.length * 20;
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return; }
  G.gold -= cost;
  G.day = Math.floor(G.day) + 1;
  G.morale = clamp(G.morale + 12, 0, 100);
  monthlyCheck();
  emit();
}

export function officersHere(pid: string) {
  // the three captains' own companions sail only with their captain
  const companions = new Set(Object.values(HERO).map((h) => h.officer));
  return Object.values(OFFICER).filter((o) => o.port === pid && !companions.has(o.id) && !G.officers.some((x) => x.id === o.id) && !(G.flags[`gone_${o.id}`]));
}
export function hireOfficer(id: string) {
  const o = OFFICER[id];
  if (G.officers.length >= 6) { toast('더 이상 항해사를 둘 수 없습니다. (최대 6명)', 'bad'); return; }
  const fee = o.wage * 3;
  if (fee > G.gold) { toast('계약금이 부족합니다.', 'bad'); return; }
  G.gold -= fee;
  const taken = new Set(G.officers.map((x) => x.role));
  const role = (['navigator', 'purser', 'gunner', 'mate'] as Role[]).find((r) => !taken.has(r)) ?? null;
  G.officers.push({ id, role, hiredDay: Math.floor(G.day) });
  toast(`${jo(o.name, '이')} 합류했다.`, 'good');
  log(`항해사 ${jo(o.name, '을')} 고용했다.`);
  emit();
}
export function dismissOfficer(id: string) {
  G.officers = G.officers.filter((o) => o.id !== id);
  emit();
}
export function assignRole(id: string, role: Role | null) {
  for (const o of G.officers) if (role && o.role === role) o.role = null;
  const o = G.officers.find((x) => x.id === id);
  if (o) o.role = role;
  emit();
}

// ---------------- Shipyard ----------------
export function yardStock(pid: string) {
  const p = PORT[pid];
  if (p.kind !== 'port') return [];
  return Object.values(SHIP).filter((t) => t.regions.includes(p.region) && p.size >= t.minSize && (!t.only || t.only.includes(pid))
    && (t.id !== 'nau' && t.id !== 'carrack' || p.region !== 7 || p.nation === 'POR'));
}
export function shipValue(s: Ship) {
  const t = SHIP[s.type];
  return Math.round(t.price * 0.5 * (0.5 + 0.5 * s.hp / s.maxHp) + s.guns * CANNON[s.cannon].price * 0.4);
}
export function buyShip(type: string, name?: string) {
  const t = SHIP[type];
  if (G.fleet.length >= maxShips()) { toast(`지금 ${jo(court().rank, '으로')}는 ${maxShips()}척까지 거느릴 수 있습니다.`, 'bad'); return false; }
  if (t.price > G.gold) { toast('자금이 부족합니다.', 'bad'); return false; }
  G.gold -= t.price;
  const used = new Set(G.fleet.map((s) => s.name));
  const nm = name || SHIP_NAMES.find((n) => !used.has(n)) || pick(SHIP_NAMES);
  // a new hull comes with a light battery of falconets; refit or strip it at the yard
  const ship = makeShip(type, nm, Math.floor(t.guns / 2), 'falconet');
  trimCargo();
  G.fleet.push(ship);
  log(`${t.name} ${jo('"' + nm + '"', '을')} 구입했다.`);
  // the captain moves to a clearly bigger ship: the flagship leads, and losing it loses the battle
  const size = (s: Ship) => SHIP[s.type].hp + SHIP[s.type].crewMax + SHIP[s.type].guns * 4;
  if (size(ship) > size(G.fleet[0]) * 1.15) {
    G.fleet = [ship, ...G.fleet.filter((s) => s !== ship)];
    toast(`${t.name} ${nm} 진수! 더 큰 배라 기함으로 삼았다. (조선소에서 바꿀 수 있다)`, 'good', 4200);
  } else toast(`${t.name} ${nm} 진수!`, 'good');
  emit();
  return true;
}
export function sellShip(uid: number) {
  if (G.fleet.length <= 1) { toast('마지막 배는 팔 수 없습니다.', 'bad'); return; }
  const s = G.fleet.find((x) => x.uid === uid);
  if (!s) return;
  const v = shipValue(s);
  G.fleet = G.fleet.filter((x) => x.uid !== uid);
  G.gold += v;
  // crew & cargo overflow
  G.crew = Math.min(G.crew, crewMax());
  trimCargo();
  log(`${SHIP[s.type].name} ${jo('"' + s.name + '"', '을')} ${v.toLocaleString()} 두카트에 팔았다.`);
  emit();
}
export function repairCost(s: Ship) { return Math.round((s.maxHp - s.hp) * (SHIP[s.type].price / SHIP[s.type].hp) * 0.09); }
export function repairAll() {
  let cost = 0;
  for (const s of G.fleet) cost += repairCost(s);
  if (!cost) return;
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return; }
  G.gold -= cost;
  for (const s of G.fleet) s.hp = s.maxHp;
  toast(`수리를 마쳤다. (-${cost.toLocaleString()})`);
  emit();
}
export function refitGuns(uid: number, cannon: string, guns: number) {
  const s = G.fleet.find((x) => x.uid === uid);
  if (!s) return;
  guns = clamp(guns, 0, SHIP[s.type].guns);
  const cost = refitQuote(s, cannon, guns);
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return; }
  G.gold -= cost;
  s.guns = guns; s.cannon = cannon;
  trimCargo();
  emit();
}
export function refitQuote(s: Ship, cannon: string, guns: number) {
  const old = s.guns * CANNON[s.cannon].price * 0.4;
  if (s.cannon === cannon) {
    const d = guns - s.guns;
    return d >= 0 ? d * CANNON[cannon].price : Math.round(d * CANNON[cannon].price * 0.4);
  }
  return Math.round(guns * CANNON[cannon].price - old);
}
export function renameShip(uid: number, name: string) {
  const s = G.fleet.find((x) => x.uid === uid);
  if (s && name.trim()) { s.name = name.trim().slice(0, 14); emit(); }
}

/** Drop supplies and goods that no longer fit. */
export function trimCargo() {
  let over = usedCap() - fleetCap();
  if (over <= 0) return;
  const lost: string[] = [];
  const goods = Object.keys(G.cargo).sort((a, b) => G.cargo[a].cost - G.cargo[b].cost);
  for (const k of goods) {
    if (over <= 0) break;
    const d = Math.min(G.cargo[k].qty, over);
    G.cargo[k].qty -= d; over -= d;
    lost.push(`${GOOD[k].name} ${d}`);
    if (G.cargo[k].qty <= 0) delete G.cargo[k];
  }
  if (over > 0) { const w = Math.min(G.water, over / 2); G.water -= w; over -= w; lost.push(`식수 ${Math.round(w)}`); }
  if (over > 0) { const f = Math.min(G.food, over); G.food -= f; lost.push(`식량 ${Math.round(f)}`); }
  if (lost.length) { const t = `선창이 넘쳐 ${jo(lost.join(', '), '을')} 바다에 버렸다.`; toast(t, 'bad'); log(t); }
}

/** Make a ship the flagship (it leads the line in battle and keeps the fleet together). */
export function setFlagship(uid: number) {
  const i = G.fleet.findIndex((s) => s.uid === uid);
  if (i <= 0) return;
  const [s] = G.fleet.splice(i, 1);
  G.fleet.unshift(s);
  toast(`${jo(shipName(s), '을')} 기함으로 삼았다.`, 'good');
  emit();
}

// ---------------- Shop ----------------
export function shopStock(pid: string) {
  const p = PORT[pid];
  if (p.kind !== 'port' || p.size < 2) return [];
  return Object.values(ITEM).filter((i) => i.regions.includes(p.region));
}
export function buyItem(id: string) {
  const it = ITEM[id];
  if (G.items.includes(id)) return;
  if (it.price > G.gold) { toast('자금이 부족합니다.', 'bad'); return; }
  G.gold -= it.price;
  if (CHART_AREAS[id]) revealChart(id); else G.items.push(id);
  toast(`${jo(it.name, '을')} 손에 넣었다.`, 'good');
  emit();
}

// ---------------- Bank ----------------
export function loanLimit() { return 4000 + Math.round((G.fame.trade + G.fame.explore + G.fame.battle) * 6) + G.rank * 4000; }
export function deposit(n: number) { n = Math.min(n, G.gold); if (n <= 0) return; G.gold -= n; G.deposit += n; emit(); }
export function withdraw(n: number) { n = Math.min(n, G.deposit); if (n <= 0) return; G.deposit -= n; G.gold += n; emit(); }
export function borrow(n: number) {
  n = Math.min(n, loanLimit() - G.loan);
  if (n <= 0) return;
  G.loan += n; G.gold += n;
  if (!G.loanDue) G.loanDue = Math.floor(G.day) + 365;
  emit();
}
export function repay(n: number) {
  n = Math.min(n, G.gold, G.loan);
  if (n <= 0) return;
  G.gold -= n; G.loan -= n;
  if (G.loan <= 0) { G.loan = 0; G.loanDue = 0; }
  emit();
}
export function payDebt(n: number) {
  const debt = (G.flags.debt as number) || 0;
  n = Math.min(n, G.gold, debt);
  if (n <= 0) return;
  G.gold -= n;
  G.flags.debt = debt - n;
  log(`가문의 빚 ${n.toLocaleString()} 두카트를 갚았다. 남은 빚 ${(debt - n).toLocaleString()}.`, 'story');
  storyCheck('debt');
  emit();
}

// ---------------- Governor / palace ----------------
export function invest(pid: string, n: number) {
  if (n > G.gold || n <= 0) return;
  G.gold -= n;
  const ps = (G.ports[pid] ??= { eco: 0, inf: {} });
  const before = portEco(pid);
  ps.eco = Math.min(5, ps.eco + n / (6000 * (1 + (ps.eco || 0) * 0.6)));
  ps.inf[G.nation] = (ps.inf[G.nation] ?? 0) + n;
  const p = PORT[pid];
  if (p.nation && p.nation !== G.nation) G.relations[p.nation] = clamp(G.relations[p.nation] + n / 2000, -100, 100);
  addFame('trade', Math.round(n / 1500));
  if (Math.floor(portEco(pid)) > Math.floor(before)) toast(`${p.name}의 경제가 발전했다.`, 'good');
  log(`${p.name}에 ${n.toLocaleString()} 두카트를 투자했다.`, 'trade');
  storyCheck('invest');
  emit();
}

export function unreported() {
  return Object.entries(G.found).filter(([, v]) => !v.reported).map(([k]) => DISCOVERY[k]);
}
export function canReport(pid: string) {
  const p = PORT[pid];
  return p.nation === G.nation && p.kind === 'port';
}
export function reportAll(pid: string) {
  const list = unreported();
  if (!list.length) return null;
  const mult = PORT[pid].capital ? 1.5 : 1;
  const heroMult = G.hero === 'thomas' ? 1.25 : 1;
  let gold = 0, fame = 0;
  for (const d of list) {
    gold += Math.round(d.reward * heroMult);
    fame += Math.round(d.fame * mult * heroMult);
    G.found[d.id].reported = true;
  }
  G.gold += gold;
  addFame('explore', fame);
  addXp('explore', fame);
  log(`발견물 ${list.length}건을 보고하여 ${gold.toLocaleString()} 두카트와 명성 ${fame}을 얻었다.`, 'find');
  storyCheck('report');
  emit();
  return { gold, fame, list };
}

export function promote() {
  const nr = nextRank();
  if (nr < 0) return false;
  G.rank = nr;
  log(`${titleName(nr, G.nation)} ${jo(court().rank, '을')} 받았다.`, 'story');
  openModal('title', { rank: nr });
  emit();
  return true;
}

export function buyMarque() {
  if (G.flags.marque) return;
  const cost = 3000;
  if (G.gold < cost) { toast('자금이 부족합니다.', 'bad'); return; }
  G.gold -= cost;
  G.flags.marque = 1;
  log(`${jo(court().marque, '으로')}부터 사략 허가장을 받았다.`, 'story');
  toast('사략 허가장을 받았다.', 'good');
  emit();
}

// ---------------- Diplomacy ----------------
/** A gift to a foreign governor: anyone with money can make one, at that nation's own port. */
export const GIFT = { cost: 2000, gain: 5 };
/** A royal envoy: asked of the king at the home capital, which takes a seat at court (baron or above). */
export const ENVOY = { cost: 5000, gain: 15, rank: 2 };
export function isRoyalCourt(pid: string) { const p = PORT[pid]; return !!p.capital && p.nation === G.nation; }
export function canAskEnvoy() { return G.rank >= ENVOY.rank; }

/** What a level of relations means, for the player. */
export function relationMeaning(v: number) {
  if (v <= -40) return '항구에 들어갈 수 없고, 해군이 보이는 대로 공격한다';
  if (v <= -30) return '해군이 적으로 여겨 공격해 온다';
  if (v < 0) return '서먹하다. −30 아래로 떨어지면 해군이 공격한다';
  if (v < 50) return '무난하다. 50 이상이면 그 나라 항구에서 값을 잘 쳐준다';
  return '우호국. 그 나라 항구에서 매입 4% 싸게, 매각 4% 비싸게 거래한다';
}

function improve(nation: NationId, cost: number, gain: number, what: string) {
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return; }
  const before = Math.round(G.relations[nation]);
  G.gold -= cost;
  G.relations[nation] = clamp(G.relations[nation] + gain, -100, 100);
  const after = Math.round(G.relations[nation]);
  toast(`${NATIONS[nation].short}와의 관계 ${before} → ${after}`, 'good', 3200);
  log(`${what}: ${NATIONS[nation].short}와의 관계가 ${before}에서 ${after}로 좋아졌다. (${cost.toLocaleString()} 두카트)`, 'story');
  emit();
}
export function giftGovernor(nation: NationId) { improve(nation, GIFT.cost, GIFT.gain, '총독에게 선물'); }
export function royalEnvoy(nation: NationId) { if (canAskEnvoy()) improve(nation, ENVOY.cost, ENVOY.gain, court().envoy); }

// ---------------- Monthly upkeep ----------------
export function monthlyCheck() {
  const month = Math.floor(G.day / 30.4);
  const last = (G.flags.lastMonth as number) ?? month;
  if (month <= last) { G.flags.lastMonth = month; return; }
  for (let m = last + 1; m <= month; m++) {
    let wages = 0;
    for (const o of G.officers) wages += OFFICER[o.id].wage;
    if (wages) {
      if (G.gold >= wages) G.gold -= wages;
      else { G.gold = 0; G.morale = clamp(G.morale - 10, 0, 100); toast('항해사 급료를 다 치르지 못했다.', 'bad'); }
    }
    const stipend = TITLES[G.rank].stipend + (G.flags.patron && !G.ended ? Number(G.flags.patron) : 0);
    if (stipend) G.gold += stipend;
    if (G.deposit > 0) G.deposit = Math.round(G.deposit * 1.005);
    if (G.loan > 0) {
      const late = G.loanDue > 0 && G.day > G.loanDue;
      G.loan = Math.round(G.loan * (late ? 1.04 : 1.02));
      if (late) toast('대출 상환 기한이 지나 이자가 두 배로 붙었다. 은행에서 갚자.', 'bad');
    }
    // old grudges fade: hostile nations soften a little each month
    for (const n of NATION_IDS) if (n !== G.nation && G.relations[n] < 0) G.relations[n] = Math.min(0, G.relations[n] + 1.5);
  }
  G.flags.lastMonth = month;
  storyCheck('month');
}

export function cargoSummary() {
  return { used: usedCap(), cap: fleetCap(), free: freeCap() };
}

// ---------------- Tavern extras ----------------
export function expeditionCost(id: string) { return 600 + Math.round(DISCOVERY[id].reward * 0.25); }
export function expedition(id: string) {
  const d = DISCOVERY[id];
  const cost = expeditionCost(id);
  if (cost > G.gold) { toast('자금이 부족합니다.', 'bad'); return null; }
  G.gold -= cost;
  const days = 10 + Math.floor(Math.random() * 16);
  G.day = Math.floor(G.day) + days;
  let know = G.stats.know;
  for (const o of G.officers) know = Math.max(know, OFFICER[o.id].stats.know);
  const ok = Math.random() < Math.min(0.92, 0.42 + know / 170);
  monthlyCheck();
  if (ok) {
    G.found[id] = { d: Math.floor(G.day), reported: false };
    G.hints = G.hints.filter((h) => h !== id);
    addXp('explore', 60);
    log(`내륙 탐사대가 ${jo(d.name, '을')} 찾아냈다. (${days}일 소요)`, 'find');
    storyCheck('find');
  } else {
    log(`내륙 탐사대가 ${days}일 만에 빈손으로 돌아왔다.`, 'find');
  }
  emit();
  return { ok, days };
}

export function rumor(pid: string): string {
  const cost = 30;
  if (G.gold < cost) return '주머니가 가벼워 이야기를 들을 수 없다.';
  G.gold -= cost;
  const p = PORT[pid];
  const r = Math.random();
  if (r < 0.5) {
    const cand = Object.values(DISCOVERY).filter((d) => !G.found[d.id] && !G.hints.includes(d.id))
      .sort((a, b) => Math.hypot(a.lon - p.lon, a.lat - p.lat) - Math.hypot(b.lon - p.lon, b.lat - p.lat)).slice(0, 6);
    if (cand.length) {
      const d = pick(cand);
      G.hints.push(d.id);
      emit();
      return `“${d.hint}” — 해도에 표시해 두었다.`;
    }
  }
  if (r < 0.8) {
    const known = PORTS.filter((x) => x.kind === 'port' && G.knownPorts.includes(x.id) && x.id !== pid && x.sells.length);
    const q = pick(known);
    const gid = pick(q.sells);
    emit();
    return `“${q.name}에 가면 ${jo(GOOD_NAME(gid), '을')} 싸게 살 수 있다더군. 거기서 멀리 갈수록 값이 뛰지.”`;
  }
  emit();
  return pick([
    '“요즘 해협 근처에 해적이 부쩍 늘었소. 배를 여러 척 거느리는 게 좋을 거요.”',
    '“폭풍철엔 남쪽 곶을 돌지 마시오. 바다가 배를 삼키니까.”',
    '“인도양은 계절풍을 타야 하오. 여름엔 동쪽으로, 겨울엔 서쪽으로.”',
    '“무역풍을 타고 서쪽으로 가고, 돌아올 땐 북쪽 편서풍을 타는 게 요령이지.”',
    '“신선한 음식 없이 두 달을 넘기면 괴혈병이 돌아요. 라임즙이 약이라더군.”',
    '“작위나 벼슬이 있어야 큰 함대를 거느릴 수 있소. 명성을 쌓고 본국 궁정을 찾아가 보시오.”',
  ]);
}
import { GOOD } from './data/goods';
import { jo } from './josa';
const GOOD_NAME = (id: string) => GOOD[id].name;
