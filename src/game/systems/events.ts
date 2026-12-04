// Random incidents at sea, rolled once per day.
import { G, openModal, toast } from '../store';
import { SHIP } from '../data/ships';
import { GOODS } from '../data/goods';
import { DISCOVERIES } from '../data/discoveries';
import { dateOf } from '../data/world';
import { clamp, crewMax, duty, freeCap, pick, regionAt, rint, rnd, shipName } from '../rules';
import { windAt } from './wind';
import { log } from './progress';
import { trimCargo } from '../game';

export interface SeaEvent { title: string; latin: string; text: string; lines: string[]; tone: 'bad' | 'good' | 'calm' }

function stormChance() {
  const { lon, lat } = G.at;
  const m = dateOf(G.day).m;
  let p = 0.012;
  if (lat < -32) p = 0.06; // southern capes
  if (lat > 44 && (m >= 11 || m <= 2)) p = 0.05; // north Atlantic winter
  if (lon > -95 && lon < -55 && lat > 10 && lat < 30 && m >= 8 && m <= 10) p = 0.07; // hurricanes
  if (lon > 105 && lon < 140 && lat > 10 && lat < 35 && m >= 7 && m <= 9) p = 0.07; // typhoons
  if (lon > 55 && lon < 95 && lat > 0 && lat < 25 && m >= 6 && m <= 8) p = 0.04; // monsoon squalls
  return p * (1.25 - (duty('sea') / 100) * 0.7);
}

export function dailyEvents(): boolean {
  if (Math.random() < stormChance()) { storm(); return true; }
  const w = windAt(G.at.lon, G.at.lat, G.day);
  if (G.calm <= 0 && w.str < 0.22 && Math.random() < 0.08) {
    G.calm = rint(2, 5);
    toast('바람이 멎었다. 돛이 힘없이 늘어진다.', 'bad');
    log('무풍대에 갇혀 배가 거의 나아가지 못했다.', 'sea');
  }
  if (G.sinceFresh > 70 && !G.items.includes('lime') && Math.random() < 0.14) {
    const lost = Math.max(1, Math.round(G.crew * rnd(0.02, 0.05)));
    G.crew = Math.max(0, G.crew - lost);
    G.morale = clamp(G.morale - 5, 0, 100);
    if (!G.flags.scurvyNoted) {
      G.flags.scurvyNoted = 1;
      event({ title: '괴혈병', latin: 'Scorbutus', tone: 'bad', text: '잇몸이 붓고 오래된 상처가 다시 벌어진다. 신선한 음식 없이 너무 오래 바다에 있었다.', lines: [`선원 ${lost}명 사망`, '항구에 들르거나 라임즙을 갖추면 막을 수 있다'] });
      return true;
    }
    toast(`괴혈병으로 선원 ${lost}명을 잃었다.`, 'bad');
  }
  if (!G.items.includes('cat') && G.food > 20 && Math.random() < 0.012) {
    const lost = Math.round(G.food * rnd(0.1, 0.25));
    G.food -= lost;
    event({ title: '쥐 떼', latin: 'Mures', tone: 'bad', text: '식량 창고에서 찍찍거리는 소리가 들린다. 비스킷 통이 갉아 먹혀 텅 비었다.', lines: [`식량 ${lost} 손실`] });
    return true;
  }
  if (Math.abs(G.at.lat) < 20 && Math.random() < 0.006) {
    const lost = Math.min(G.crew, Math.max(1, Math.round(G.crew * rnd(0.03, 0.08) * (G.items.includes('medicine') ? 0.4 : 1))));
    G.crew -= lost;
    G.morale = clamp(G.morale - 6, 0, 100);
    event({ title: '열병', latin: 'Febris', tone: 'bad', text: '뜨거운 바람과 함께 열병이 돌았다. 갑판 아래에서 신음이 끊이지 않는다.', lines: [`선원 ${lost}명 사망`, G.items.includes('medicine') ? '약상자 덕분에 피해를 줄였다' : '약상자가 있었다면…'] });
    return true;
  }
  if (Math.random() < 0.004) {
    const s = pick(G.fleet);
    const d = Math.round(s.maxHp * rnd(0.08, 0.2));
    s.hp = Math.max(1, s.hp - d);
    const lost = Math.min(G.crew, Math.round(G.crew * 0.02));
    G.crew -= lost;
    event({ title: '선상 화재', latin: 'Incendium', tone: 'bad', text: `${shipName(s)}의 취사 화덕에서 불이 번졌다. 모래와 바닷물로 간신히 껐다.`, lines: lost ? [`선체 내구 −${d}`, `선원 ${lost}명이 불길에 목숨을 잃었다`] : [`선체 내구 −${d}`, '다친 사람은 없다'] });
    return true;
  }
  if (Math.random() < 0.02) {
    G.morale = clamp(G.morale + 4, 0, 100);
    toast(pick(['돌고래 떼가 뱃머리를 따라 헤엄친다. 선원들이 환호한다.', '멀리서 고래가 물을 뿜었다. 좋은 징조다.', '맑은 밤, 은하수가 돛 위로 흐른다.']), 'good');
  }
  if (Math.random() < 0.009) {
    const room = freeCap();
    if (room > 4) {
      const g = pick(GOODS.filter((x) => x.base < 120));
      const n = Math.min(room, rint(4, 18));
      const lot = G.cargo[g.id] ?? { qty: 0, cost: 0 };
      lot.cost = (lot.cost * lot.qty) / (lot.qty + n);
      lot.qty += n;
      G.cargo[g.id] = lot;
      event({ title: '표류물', latin: 'Naufragium', tone: 'good', text: '부서진 배의 잔해 사이로 봉인된 나무 상자들이 떠다닌다.', lines: [`${g.name} ${n}개를 건져 올렸다`] });
      return true;
    }
  }
  if (Math.random() < 0.006) {
    const cand = DISCOVERIES.filter((d) => !G.found[d.id] && !G.hints.includes(d.id));
    if (cand.length) {
      const d = pick(cand);
      G.hints.push(d.id);
      event({ title: '유리병 속 편지', latin: 'Epistula', tone: 'calm', text: '파도에 떠밀려 온 병 안에 바랜 편지가 들어 있다.', lines: [`“${d.hint}”`, '해도에 표시해 두었다'] });
      return true;
    }
  }
  if (G.morale < 18 && Math.random() < 0.1) {
    const lost = Math.min(G.crew, Math.max(1, Math.round(G.crew * rnd(0.08, 0.16))));
    G.crew -= lost;
    G.morale = 35;
    event({ title: '선상 반란의 조짐', latin: 'Seditio', tone: 'bad', text: '굶주림과 피로에 지친 선원들이 갑판에 모여 웅성거린다. 몇몇은 보트를 내려 달아났다.', lines: [`선원 ${lost}명 탈주`, '서둘러 항구에 들러 사기를 회복하자'] });
    return true;
  }
  return false;
}

function storm() {
  const reduce = G.items.includes('medal') ? 0.7 : 1;
  const lines: string[] = [];
  const sunk: string[] = [];
  for (const s of [...G.fleet]) {
    const d = Math.round(s.maxHp * rnd(0.06, 0.24) * reduce * (SHIP[s.type].rig === 'oar' ? 1.5 : 1));
    s.hp -= d;
    if (s.hp <= 0 && G.fleet.length > 1) {
      sunk.push(shipName(s));
      G.fleet = G.fleet.filter((x) => x !== s);
    } else s.hp = Math.max(1, s.hp);
  }
  const lost = Math.min(G.crew, Math.round(G.crew * rnd(0, 0.05) * reduce));
  G.crew = Math.min(G.crew - lost, crewMax()); // hands from a sunk ship crowd onto the others, up to what they can hold
  const wl = Math.round(G.water * rnd(0, 0.12));
  G.water -= wl;
  G.morale = clamp(G.morale - 8, 0, 100);
  G.day += rnd(0.3, 1.2);
  lines.push('함대 전체 선체 손상');
  if (lost) lines.push(`선원 ${lost}명이 파도에 휩쓸렸다`);
  if (wl) lines.push(`식수 ${wl} 손실`);
  for (const n of sunk) lines.push(`${n} 침몰`);
  if (sunk.length) trimCargo();
  log(`폭풍을 만났다.${sunk.length ? ' ' + sunk.join(', ') + ' 침몰.' : ''}`, 'sea');
  const region = regionAt(G.at.lon, G.at.lat);
  event({
    title: '폭풍', latin: 'Tempestas', tone: 'bad',
    text: region === 5 || G.at.lat < -30 ? '두 대양이 부딪치는 바다에서 산 같은 파도가 덮쳐 왔다. 돛대가 비명을 지른다.' : '하늘이 검게 내려앉더니 비바람이 몰아쳤다. 밤새 돛을 줄이고 펌프를 돌렸다.',
    lines,
  });
}

function event(e: SeaEvent) { openModal('event', e); }
