// Guild commissions: deliveries, procurement, bounties, surveys.
import { G, emit, toast } from '../store';
import type { Quest } from '../types';
import { PORT, PORTS } from '../data/ports';
import { GOOD, GOODS } from '../data/goods';
import { DISCOVERIES } from '../data/discoveries';
import { distKm, isLand } from '../../map/geo';
import { findPath, pathLengthKm } from '../../map/path';
import { seaKm } from '../data/seadist';
import { freeCap, pick, rint, levelOf } from '../rules';
import { spawnFleet } from './npc';
import { sellPrice } from './economy';
import { addFame, addXp, log } from './progress';

const MAX_ACTIVE = 4;

export function board(pid: string): Quest[] {
  const today = Math.floor(G.day);
  const b = G.board[pid];
  if (b && today - b.d < 8) return b.list;
  const list = generate(pid);
  G.board[pid] = { d: today, list };
  return list;
}

function generate(pid: string): Quest[] {
  const p = PORT[pid];
  const out: Quest[] = [];
  const known = PORTS.filter((x) => x.kind === 'port' && x.id !== pid && G.knownPorts.includes(x.id));
  const near = known.filter((x) => { const d = seaKm(pid, x.id); return d > 300 && d < 5200; });
  const n = p.size + 1;
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    if (r < 0.38 && near.length) {
      const to = pick(near);
      const g = pick(p.sells.length ? p.sells : ['wheat']);
      const qty = rint(2, 6) * 10;
      const km = seaKm(pid, to.id);
      const days = Math.round(km / 105 + 14);
      out.push({ id: G.nextQuest++, kind: 'deliver', from: pid, to: to.id, good: g, qty, reward: Math.round(qty * 1.6 + km * 0.32 * (1 + qty / 80)), due: 0, fame: 8 + Math.round(km / 300), title: `${to.name}행 화물 운송`, text: `${GOOD[g].name} ${qty}개를 ${days}일 안에 ${to.name}까지. 화물은 이쪽에서 싣는다.`, target: { lon: days, lat: 0 } });
    } else if (r < 0.66) {
      const cand = GOODS.filter((g) => !p.sells.includes(g.id) && g.homes.every((h) => h !== p.region));
      const g = pick(cand);
      const qty = rint(2, 5) * 10;
      const unit = sellPrice(pid, g.id);
      const days = rint(60, 140);
      out.push({ id: G.nextQuest++, kind: 'procure', from: pid, to: pid, good: g.id, qty, reward: Math.round(unit * qty * 1.45), due: 0, fame: 10 + Math.round(g.base / 12), title: `${g.name} 조달`, text: `${g.name} ${qty}개를 ${days}일 안에 이 상관으로 가져오면 시세보다 후하게 쳐준다.`, target: { lon: days, lat: 0 } });
    } else if (r < 0.86) {
      const lvl = Math.max(1, levelOf(G.xp.battle) + rint(-1, 2));
      const spot = pirateWaters(p.lon, p.lat);
      if (!spot) continue;
      const [lon, lat] = spot;
      out.push({ id: G.nextQuest++, kind: 'bounty', from: pid, reward: 900 + lvl * 650, due: 0, fame: 25 + lvl * 8, title: '해적 토벌', text: `근해에 출몰하는 해적단을 소탕해 달라. 추정 전력 ${lvl}급. 60일 이내.`, target: { lon, lat, fleet: lvl } });
    } else {
      const cand = DISCOVERIES.filter((d) => !G.found[d.id] && !d.inland && distKm(p.lon, p.lat, d.lon, d.lat) < 6000);
      if (!cand.length) continue;
      const d = pick(cand);
      out.push({ id: G.nextQuest++, kind: 'survey', from: pid, discovery: d.id, reward: Math.round(d.reward * 0.8), due: 0, fame: Math.round(d.fame * 0.5), title: '탐사 의뢰', text: `학자들이 소문의 진위를 알고 싶어 한다. “${d.hint}” 찾아내면 보수를 준다. 180일 이내.`, target: { lon: d.lon, lat: d.lat } });
    }
  }
  return out;
}

/** Open water 2–5 degrees out from a port that a ship can actually reach from it. */
function pirateWaters(lon: number, lat: number): [number, number] | null {
  for (let k = 0; k < 10; k++) {
    const ang = Math.random() * Math.PI * 2, d = 2 + Math.random() * 3;
    const x = lon + (Math.cos(ang) * d) / Math.max(0.35, Math.cos((lat * Math.PI) / 180)), y = lat + Math.sin(ang) * d * 0.8;
    if (Math.abs(y) > 62 || isLand(x, y) || coastNear(x, y)) continue;
    const path = findPath(lon, lat, x, y);
    if (path && pathLengthKm(path) < 1100) return [((x + 540) % 360) - 180, y];
  }
  return null;
}
const coastNear = (x: number, y: number) => isLand(x + 0.4, y) && isLand(x - 0.4, y) && isLand(x, y + 0.4) && isLand(x, y - 0.4);

export function accept(q: Quest): boolean {
  if (G.quests.length >= MAX_ACTIVE) { toast(`의뢰는 동시에 ${MAX_ACTIVE}건까지 맡을 수 있습니다.`, 'bad'); return false; }
  const today = Math.floor(G.day);
  if (q.kind === 'deliver') {
    if (freeCap() < (q.qty ?? 0)) { toast('위탁 화물을 실을 공간이 부족합니다.', 'bad'); return false; }
    q.due = today + (q.target?.lon ?? 60);
    q.target = undefined;
  } else if (q.kind === 'procure') {
    q.due = today + (q.target?.lon ?? 90);
    q.target = undefined;
  } else if (q.kind === 'bounty') {
    q.due = today + 60;
    const t = q.target!;
    const f = spawnFleet('pirate', t.lon, t.lat, { lon: t.lon, lat: t.lat, level: t.fleet, questId: q.id, home: [t.lon, t.lat] });
    if (!f) { toast('해적단의 행방을 놓쳤다. 다른 의뢰를 고르자.', 'bad'); return false; }
    q.target = { lon: f.lon, lat: f.lat, fleet: f.id };
  } else q.due = today + 180;
  G.quests.push(q);
  const b = G.board[q.from];
  if (b) b.list = b.list.filter((x) => x.id !== q.id);
  log(`의뢰 "${q.title}"를 맡았다.`);
  emit();
  return true;
}

export function abandon(id: number) {
  const q = G.quests.find((x) => x.id === id);
  if (!q) return;
  G.quests = G.quests.filter((x) => x.id !== id);
  if (q.kind === 'bounty') G.npc = G.npc.filter((f) => f.questId !== id);
  G.fame.trade = Math.max(0, G.fame.trade - 5);
  emit();
}

/** Turn in procurements and surveys at the issuing port. */
export function turnIn(pid: string) {
  const done: Quest[] = [];
  for (const q of G.quests) {
    if (q.from !== pid) continue;
    if (q.kind === 'procure' && q.good && (G.cargo[q.good]?.qty ?? 0) >= (q.qty ?? 0)) {
      const lot = G.cargo[q.good];
      lot.qty -= q.qty!;
      if (lot.qty <= 0) delete G.cargo[q.good];
      done.push(q);
    } else if (q.kind === 'survey' && q.discovery && G.found[q.discovery]) done.push(q);
    else if (q.kind === 'bounty' && q.due === -1) done.push(q);
  }
  for (const q of done) {
    G.gold += q.reward;
    addFame(q.kind === 'bounty' ? 'battle' : q.kind === 'survey' ? 'explore' : 'trade', q.fame);
    addXp(q.kind === 'bounty' ? 'battle' : q.kind === 'survey' ? 'explore' : 'trade', Math.round(q.reward / 90));
    toast(`의뢰 완료: ${q.title} (+${q.reward.toLocaleString()})`, 'good');
    log(`의뢰 "${q.title}"를 완수했다.`);
  }
  G.quests = G.quests.filter((q) => !done.includes(q));
  if (done.length) emit();
  return done.length;
}

export function expireQuests() {
  const today = Math.floor(G.day);
  const gone = G.quests.filter((q) => q.due > 0 && today > q.due + (q.kind === 'deliver' ? 30 : 0));
  for (const q of gone) {
    toast(`의뢰 기한 만료: ${q.title}`, 'bad');
    G.fame.trade = Math.max(0, G.fame.trade - 5);
    if (q.kind === 'bounty') G.npc = G.npc.filter((f) => f.questId !== q.id);
  }
  if (gone.length) G.quests = G.quests.filter((q) => !gone.includes(q));
}

export function questReady(q: Quest) {
  if (q.kind === 'procure') return (G.cargo[q.good!]?.qty ?? 0) >= (q.qty ?? 0);
  if (q.kind === 'survey') return !!G.found[q.discovery!];
  if (q.kind === 'bounty') return q.due === -1;
  return false;
}
