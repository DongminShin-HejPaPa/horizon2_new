// The voyage simulation: movement, supplies, daily events, discoveries.
import { G, emit, ui, setUI, toast, openModal } from '../store';
import { SHIP } from '../data/ships';
import { PORT, PORTS } from '../data/ports';
import { DISCOVERIES } from '../data/discoveries';
import { windAt, sailFactor } from './wind';
import { reveal, fogVersion } from './fog';
import { findPath, pathLengthKm, type Pt } from '../../map/path';
import { distKm, bearing } from '../../map/geo';
import { clamp, duty, crewMin, DAILY_RATION, supplyDays } from '../rules';
import { dailyEvents } from './events';
import { npcTick, npcDaily } from './npc';
import { monthlyCheck, enterPort } from '../game';
import { addXp, addFame, log } from './progress';
import { storyCheck } from './story';
import { save } from '../save';
import { expireQuests } from './quests';
import { autoArrive, stopAuto } from './traderoute';
import { jo } from '../josa';

export const DAYS_PER_SEC = 0.75;

export function sightRadius() {
  return 1.5 + (G.items.includes('spyglass') ? 0.7 : 0) + duty('know') / 200;
}

/** Fleet speed in km/day for a heading. */
export function fleetSpeed(heading: number, lon = G.at.lon, lat = G.at.lat) {
  const w = windAt(lon, lat, G.day);
  let v = 1e9;
  for (const s of G.fleet) {
    const t = SHIP[s.type];
    const dmg = 0.75 + 0.25 * (s.hp / s.maxHp);
    const sv = t.speed * sailFactor(heading, w, t.rig) * dmg;
    v = Math.min(v, sv);
  }
  const need = crewMin();
  const crewF = G.crew >= need ? 1 : 0.35 + 0.65 * (G.crew / Math.max(1, need));
  const nav = 0.88 + (duty('sea') / 100) * 0.26;
  const quad = G.items.includes('quadrant') ? 1.06 : 1;
  const mor = G.morale < 30 ? 0.9 : 1;
  const calm = G.calm > 0 ? 0.25 : 1;
  return v * 31 * crewF * nav * quad * mor * calm;
}

/** Typical km/day over a long passage (mixed winds), for quick voyage estimates. */
export function cruiseKmPerDay() {
  let v = 1e9;
  for (const s of G.fleet) {
    const t = SHIP[s.type];
    v = Math.min(v, t.speed * (0.75 + 0.25 * (s.hp / s.maxHp)) * (t.rig === 'square' ? 0.56 : 0.62));
  }
  const need = crewMin();
  const crewF = G.crew >= need ? 1 : 0.35 + 0.65 * (G.crew / Math.max(1, need));
  const nav = 0.88 + (duty('sea') / 100) * 0.26;
  return Math.max(20, v * 31 * crewF * nav * (G.items.includes('quadrant') ? 1.06 : 1));
}

export function planRoute(lon: number, lat: number, dest: string | null) {
  const p = findPath(G.at.lon, G.at.lat, lon, lat);
  if (!p || p.length < 2) return null;
  return { pts: p, km: pathLengthKm(p) };
}

export function estimateDays(pts: Pt[]) {
  let days = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
    const km = distKm(x1, y1, x2, y2);
    const h = bearing(x1, y1, x2, y2);
    // sample wind at segment midpoint, assume current season
    days += km / Math.max(20, fleetSpeed(h, (x1 + x2) / 2, (y1 + y2) / 2));
  }
  return days;
}

export function setRoute(pts: Pt[], dest: string | null) {
  G.route = { pts, i: 1, dest };
  setUI({ paused: false });
  emit();
}

export function stopRoute() {
  G.route = null;
  setUI({ paused: true });
  emit();
}

let lastFog = -1;
let warnedLow = false;

/** Advance the simulation by dtReal seconds. */
export function seaTick(dtReal: number) {
  if (!G || G.at.port || !G.route || ui.paused || ui.modal) return;
  let budget = Math.min(0.5, dtReal) * DAYS_PER_SEC * ui.speed;
  while (budget > 1e-6 && G.route && !ui.paused && !ui.modal) {
    const dt = Math.min(0.08, budget);
    budget -= dt;
    step(dt);
  }
  if (fogVersion !== lastFog) lastFog = fogVersion;
}

function step(dt: number) {
  const r = G.route!;
  const target = r.pts[r.i];
  const h = bearing(G.at.lon, G.at.lat, target[0], target[1]);
  const speed = fleetSpeed(h);
  let km = speed * dt;
  // move along waypoints
  while (km > 0 && G.route) {
    const tgt = r.pts[r.i];
    const d = distKm(G.at.lon, G.at.lat, tgt[0], tgt[1]);
    const hd = bearing(G.at.lon, G.at.lat, tgt[0], tgt[1]);
    G.at.heading = hd;
    if (d <= km) {
      const dLon = tgt[0] - G.at.lon;
      G.flags.lonAcc = ((G.flags.lonAcc as number) || 0) + dLon;
      G.at.lon = tgt[0]; G.at.lat = tgt[1];
      km -= d;
      r.i++;
      if (r.i >= r.pts.length) { arrive(); break; }
    } else {
      const rad = (hd * Math.PI) / 180;
      const dLat = (km * Math.cos(rad)) / 110.57;
      const dLon = (km * Math.sin(rad)) / (111.32 * Math.max(0.05, Math.cos((G.at.lat * Math.PI) / 180)));
      G.at.lat += dLat; G.at.lon += dLon;
      G.flags.lonAcc = ((G.flags.lonAcc as number) || 0) + dLon;
      km = 0;
    }
  }
  if (G.at.lon > 180) G.at.lon -= 360;
  if (G.at.lon < -180) G.at.lon += 360;
  if (G.route) {
    const tgt = G.route.pts[Math.min(G.route.i, G.route.pts.length - 1)];
    if (Math.abs(tgt[0] - G.at.lon) > 180) {
      const sh = tgt[0] > G.at.lon ? -360 : 360;
      G.route.pts = G.route.pts.map(([x, y]) => [x + sh, y] as Pt);
    }
  }

  // time & supplies
  const before = Math.floor(G.day);
  G.day += dt;
  G.daysAtSea += dt;
  G.sinceFresh += dt;
  const ration = Math.max(1, G.crew) * DAILY_RATION * dt;
  G.water = Math.max(0, G.water - ration);
  G.food = Math.max(0, G.food - ration);
  reveal(G.at.lon, G.at.lat, sightRadius());
  npcTick(dt);
  if (Math.floor(G.day) !== before) daily();
}

function daily() {
  if (G.calm > 0) G.calm--;
  const leadF = 1.35 - duty('lead') / 100 * 0.7;
  let dm = -0.22 * leadF;
  if (G.daysAtSea > 45) dm -= 0.25 * leadF;
  if (G.water <= 0 || G.food <= 0) {
    dm -= 3;
    const lost = Math.max(1, Math.round(G.crew * 0.03));
    G.crew = Math.max(0, G.crew - lost);
    toast(`${G.water <= 0 ? '식수' : '식량'}가 바닥나 선원 ${lost}명이 쓰러졌다.`, 'bad');
  }
  G.morale = clamp(G.morale + dm, 0, 100);
  const sd = supplyDays();
  if (sd <= 5 && !warnedLow && G.water > 0 && G.food > 0) { warnedLow = true; toast(`보급이 ${sd}일분밖에 남지 않았다.`, 'bad'); }
  if (sd > 8) warnedLow = false;
  monthlyCheck();
  expireQuests();
  checkPorts();
  checkPhenomena();
  npcDaily();
  storyCheck('sea');
  if (dailyEvents()) setUI({ paused: true });
  if (G.crew <= 0) wreck();
  if (Math.floor(G.day) % 10 === 0) save();
  emit();
}

function arrive() {
  const dest = G.route?.dest ?? null;
  G.route = null;
  setUI({ paused: true });
  if (dest) {
    const p = PORT[dest];
    if (p.nation && p.nation !== G.nation && G.relations[p.nation] <= -40) {
      toast(`${jo(p.name, '은')} 입항을 거부했다. (${p.nation} 관계 악화)`, 'bad');
      stopAuto();
      return;
    }
    if (autoArrive(dest)) { emit(); return; }
    enterPort(dest);
    setUI({ screen: 'port', facility: PORT[dest].kind === 'anchorage' ? 'harbor' : 'market', panel: null });
  } else storyCheck('arrive'); // stopping at a point of the story's (a wreck site) must count even between daily checks
  emit();
}

function checkPorts() {
  const r = sightRadius() + 0.6;
  for (const p of PORTS) {
    if (G.knownPorts.includes(p.id)) continue;
    if (Math.abs(p.lat - G.at.lat) > r + 1) continue;
    if (distKm(G.at.lon, G.at.lat, p.lon, p.lat) < r * 105) {
      G.knownPorts.push(p.id);
      addXp('explore', 25);
      addFame('explore', 8);
      toast(`새 항구 발견 — ${p.name}`, 'good');
      log(`해도에 없던 항구 ${jo(p.name, '을')} 찾았다.`, 'find');
    }
  }
}

const AUTO = new Set(['현상', '천문']);
function checkPhenomena() {
  for (const d of DISCOVERIES) {
    if (!AUTO.has(d.cat) || G.found[d.id]) continue;
    if (distKm(G.at.lon, G.at.lat, d.lon, d.lat) < 300) foundDiscovery(d.id);
  }
}

export function nearbyDiscovery() {
  if (!G || G.at.port) return null;
  let best = null as null | { id: string; km: number };
  for (const d of DISCOVERIES) {
    if (d.inland || G.found[d.id] || AUTO.has(d.cat)) continue;
    if (Math.abs(d.lat - G.at.lat) > 2.5) continue;
    const km = distKm(G.at.lon, G.at.lat, d.lon, d.lat);
    if (km < 150 && (!best || km < best.km)) best = { id: d.id, km };
  }
  return best;
}

export function foundDiscovery(id: string) {
  if (G.found[id]) return;
  G.found[id] = { d: Math.floor(G.day), reported: false };
  G.hints = G.hints.filter((h) => h !== id);
  addXp('explore', 40);
  for (const q of G.quests) if (q.kind === 'survey' && q.discovery === id) q.due = -1; // mark complete
  log(`발견: ${DISCOVERIES.find((d) => d.id === id)!.name}`, 'find');
  openModal('discovery', { id });
  setUI({ paused: true });
  storyCheck('find');
  emit();
}

/** Land a search party. Costs half a day. */
export function search() {
  const near = nearbyDiscovery();
  G.day += 0.5;
  if (!near) {
    toast('주변을 샅샅이 뒤졌지만 아무것도 찾지 못했다.');
    emit();
    return;
  }
  const chance = clamp(0.45 + duty('know') / 180 + (G.items.includes('spyglass') ? 0.15 : 0) - near.km / 600, 0.15, 0.95);
  if (Math.random() < chance) foundDiscovery(near.id);
  else { toast('흔적은 보이는데 확신할 수 없다. 다시 살펴보자.'); emit(); }
}

function wreck() {
  stopAuto();
  setUI({ paused: true });
  G.route = null;
  openModal('wreck');
}

export function anchorNearestKnown() {
  // used after battle loss etc: tow to last port
  const p = PORT[G.lastPort];
  enterPort(p.id);
  setUI({ screen: 'port', facility: 'harbor' });
}
