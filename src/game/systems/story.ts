// The three captains' stories. Each chapter is a list of steps; a step has a goal, an optional map target,
// a completion test and a scene. The three stories share one past: in 1519 the Venetian Loredan fleet, its
// Portuguese escort and an English chart-maker vanished off Cape Verde. Each captain meets the other two.
import { G, openModal, emit } from '../store';
import type { GameState, NpcFleet } from '../types';
import { PORT } from '../data/ports';
import { addFame, addXp, log } from './progress';
import { spawnFleet } from './npc';
import { isFriendlyPort, maxShips, nearestPort } from '../rules';
import { makeShip } from '../game';
import { distKm } from '../../map/geo';
import { DISCOVERIES } from '../data/discoveries';
import { seaKm } from '../data/seadist';
import { revealChart } from '../chart';
import { SHIP } from '../data/ships';
import { OFFICER } from '../data/people';
import { reveal } from './fog';

/** Thomas's monthly patronage from the Crown. */
export const PATRON = 300;

/** art: a painted backdrop (src/assets/scenes/<art>.webp) shown from this line on. */
export interface Line { who: string | null; text: string; art?: string }
export interface Scene { title: string; latin: string; lines: Line[]; ending?: boolean; art?: string }
export interface Target { lon: number; lat: number; label: string; port?: string; fleet?: number }

interface Step {
  goal: () => string;
  progress?: () => [number, number];
  target?: () => Target | null;
  /** When the step begins: spawn story fleets, take baselines. */
  enter?: () => void;
  /** On every check: put back anything the step needs (a story fleet that was lost). */
  ensure?: () => void;
  done: (trigger: string) => boolean;
  /** Rewards, applied once on completion. */
  finish?: () => void;
  scene?: () => Scene;
  ending?: boolean;
}
interface Chapter { title: string; steps: Step[] }

export const STORY_VERSION = 3;

// ------------------------------------------------------------------ helpers
const num = (k: string) => (G.flags[k] as number) || 0;
const at = (pid: string) => G.at.port === pid;
const portT = (pid: string, label?: string): Target => ({ lon: PORT[pid].lon, lat: PORT[pid].lat, label: label ?? PORT[pid].name, port: pid });
const finds = () => Object.keys(G.found).length;
const reported = () => Object.values(G.found).filter((v) => v.reported).length;
const assets = () => G.gold + G.deposit - G.loan;
const allied = () => Object.keys(G.ports).filter((pid) => PORT[pid] && !PORT[pid].nation && PORT[pid].kind === 'port' && isFriendlyPort(pid)).length;
const cargo = (gid: string) => G.cargo[gid]?.qty ?? 0;
const lonDone = () => Math.abs(num('lonAcc') - num('lonBase'));
/** A scene that plays once, the first time its moment comes. */
function beat(key: string, when: boolean, scene: () => Scene) {
  if (!when || G.flags[`seen_${key}`]) return;
  G.flags[`seen_${key}`] = 1;
  play(scene());
}
/** The nearest discovery the captain has heard of but not yet found (Thomas's chart notes and rumours), nearest
 *  by sea from the last port: the Red Sea is not next door to the Mediterranean. Cached: the chart asks every frame. */
let hintCache: { key: string; id: string | null } = { key: '', id: null };
function hintT(label: string): Target | null {
  const from = G.at.port ?? G.lastPort;
  const key = `${from}|${G.hints.join()}|${Object.keys(G.found).length}`;
  if (hintCache.key !== key) {
    let best: string | null = null, bd = Infinity;
    for (const d of DISCOVERIES) {
      if (!G.hints.includes(d.id) || G.found[d.id] || d.inland) continue;
      const near = nearestPort(d.lon, d.lat);
      const km = seaKm(from, near.port.id) + near.km;
      if (km < bd) { bd = km; best = d.id; }
    }
    hintCache = { key, id: best };
  }
  const d = hintCache.id ? DISCOVERIES.find((x) => x.id === hintCache.id) : null;
  return d ? { lon: d.lon, lat: d.lat, label } : null;
}
/** Thomas's finds needed before India, and before the last voyage home. */
export const FINDS_INDIA = 12, FINDS_ALL = 18;
/** Elena's last goal: the house's worth, after the story's climax (an epilogue, not a second grind). */
const ASSETS_GOAL = 200000;

/** A story fleet is the same in every playthrough: fixed hulls and guns, so the challenge does not swing with luck. */
interface FleetSpec { tag: string; kind: 'pirate' | 'boss'; home: [number, number]; level: number; name: string; captain: string; flagship?: string; boost?: number; types: string[]; cannon: string }

/** The fleet a step is about, spawned once and put back if it was lost. */
function storyFleet(s: FleetSpec): NpcFleet | null {
  if (G.flags[`beat_${s.tag}`]) return null;
  const have = G.npc.find((f) => f.story === s.tag);
  if (have) return have;
  const f = spawnFleet(s.kind, s.home[0], s.home[1], { lon: s.home[0], lat: s.home[1], level: s.level, name: s.name, captain: s.captain, story: s.tag, home: s.home }, s.types.length);
  if (!f) return null;
  f.ships = s.types.map((type) => {
    const t = SHIP[type];
    return { type, hp: t.hp, maxHp: t.hp, crew: Math.round(t.crewMax * 0.85), guns: Math.round(t.guns * 0.9), cannon: s.cannon, name: t.name };
  });
  if (s.flagship) f.ships[0].name = s.flagship;
  if (s.boost) {
    f.ships[0].crew = Math.round(f.ships[0].crew * (1 + s.boost));
    f.ships[0].guns = Math.round(f.ships[0].guns * (1 + s.boost));
    f.ships[0].hp = f.ships[0].maxHp = Math.round(f.ships[0].maxHp * (1 + s.boost / 2));
  }
  return f;
}
/** The pirates Rafael is after: a bounty from the guild first, else the nearest pirate fleet in sight. */
function pirateT(): Target | null {
  const bounty = G.quests.find((q) => q.kind === 'bounty' && q.due !== -1 && q.target?.fleet != null && G.npc.some((f) => f.id === q.target!.fleet));
  const f = bounty ? G.npc.find((x) => x.id === bounty.target!.fleet)
    : G.npc.filter((x) => x.kind === 'pirate' && !x.story && distKm(x.lon, x.lat, G.at.lon, G.at.lat) < 700)
      .sort((a, b) => distKm(a.lon, a.lat, G.at.lon, G.at.lat) - distKm(b.lon, b.lat, G.at.lon, G.at.lat))[0];
  return f ? { lon: f.lon, lat: f.lat, label: '해적', fleet: f.id } : null;
}
/** For balance checks: the story fleet with this tag, freshly made. */
export function storyFleetFor(tag: string) { const spec = [ADRIATIC, LOPE, BARTEL, CARBONE].find((x) => x.tag === tag); return spec ? storyFleet(spec) : null; }
const fleetT = (tag: string, label: string): Target | null => {
  const f = G.npc.find((x) => x.story === tag);
  return f ? { lon: f.lon, lat: f.lat, label, fleet: f.id } : null;
};

// ------------------------------------------------------------------ fleets
// Strength rises chapter by chapter: the wolves are one ship, Lope two, Carbone's ledger ship a merchantman with
// an escort, and the Black Sail a galleon with two fast caravels (about what four mid-sized warships can take on).
const ADRIATIC: FleetSpec = { tag: 'adriatic', kind: 'pirate', home: [17.2, 42.4], level: 3, name: '아드리아의 늑대', captain: '두이모', flagship: '늑대 이빨', boost: 0.2, types: ['redonda'], cannon: 'saker' };
const LOPE: FleetSpec = { tag: 'lope', kind: 'pirate', home: [-17.2, 26.6], level: 3, name: '외눈 로페의 무리', captain: '로페', flagship: '까마귀', boost: 0.2, types: ['redonda', 'caravel'], cannon: 'saker' };
const BARTEL: FleetSpec = { tag: 'bartel', kind: 'boss', home: [-21.5, 10.5], level: 5, name: '검은 돛', captain: '바르텔', flagship: '흑익호', boost: 0.1, types: ['galleon', 'redonda', 'caravel'], cannon: 'culverin' };
const CARBONE: FleetSpec = { tag: 'carbone', kind: 'pirate', home: [7.2, 41.0], level: 3, name: '카르보네의 장부선', captain: '장부선 선장 브루노', flagship: '산 조르조', types: ['nau', 'caravel'], cannon: 'falconet' };
const WRECK: [number, number] = [-23.4, 12.6];

// ------------------------------------------------------------------ Elena
const ELENA: Chapter[] = [
  { title: '빚의 무게', steps: [{
    goal: () => `베네치아 은행에서 가문의 빚을 모두 갚아라. 기한 ${dueText()}.`,
    progress: () => { const total = num('debtTotal') || 20000; return [Math.max(0, total - num('debt')), total]; },
    target: () => portT('venice', '베네치아 은행'),
    ensure: () => {
      const debt = num('debt');
      if (debt > 0 && G.day > num('debtDue') && !G.flags.debtLate) {
        G.flags.debtLate = 1;
        G.flags.debt = Math.round(debt * 1.3);
        G.flags.debtTotal = (num('debtTotal') || 20000) + (num('debt') - debt);
        G.flags.debtDue = num('debtDue') + 365;
        play({ title: '채권단의 방문', latin: 'Creditores', art: 'el-creditors', lines: [
          { who: null, text: '기한이 지났다. 검은 옷의 대리인이 로레단 저택의 문을 두드렸다. 소매에 제노바 카르보네 상회의 문장이 수놓여 있다.' },
          { who: '대리인', text: '공화국의 법은 자비롭지 않습니다만, 카르보네 나리께서는 장사꾼이십니다. 이자를 얹어 한 해를 더 드리지요.' },
          { who: '엘레나', text: '…반드시 갚겠어요. 이자까지 전부. 그리고 이 집 문턱은 다시 넘지 마세요.' },
        ] });
      }
      beat('offer', debt > 0 && debt <= 10000 && at('venice'), () => ({ title: '제노바에서 온 제안', latin: 'Oblatio', art: 'el-offer', lines: [
        { who: null, text: '은행을 나서는 길, 금실 망토를 두른 사내가 로레단 저택 앞 계단에 서 있었다. 제노바 카르보네 상회의 당주, 오타비오 카르보네다.' },
        { who: '카르보네', text: '빚을 절반이나 갚으셨다니 놀랍소. 아버님도 셈이 빠른 분이었지.' },
        { who: '카르보네', text: '남은 빚은 깨끗이 잊어 드리겠소. 그 대신 로레단 상회의 표식과 리알토의 창고를 우리 상회에 넘기시오. 아가씨는 편히 사시면 되오.' },
        { who: '엘레나', text: '로레단의 이름은 빚 문서에 딸려 가는 물건이 아니에요. 남은 돈도 기한 안에 갚겠어요.' },
        { who: '카르보네', text: '생각이 바뀌면 제노바로 사람을 보내시오. 나는 기다리는 데 익숙하니.' },
        { who: '조반니', text: '아가씨, 빚만 받으면 될 사람이 왜 굳이 상회의 표식을 탐낼까요. 저 사람, 우리가 모르는 무언가를 알고 있습니다.' },
      ] }));
    },
    done: () => num('debt') <= 0,
    finish: () => { addFame('trade', 150); },
    scene: () => ({ title: '빚을 갚은 날', latin: 'Debitum Solutum', art: 'el-bank', lines: [
      { who: null, text: '은행 창구에서 마지막 금화가 저울에 올랐다. 서기가 장부에 굵은 줄을 긋는다.' },
      { who: '서기', text: '채권자 카르보네 상회에 전액 상환. 그리고… 담보로 묶여 있던 상자를 돌려드립니다. 고 마르코 로레단 님의 봉인입니다.' },
      { who: '조반니', text: '주인어른의 항해 장부군요. 빚 때문에 은행 금고에 잠겨 있었습니다.' },
      { who: null, text: '마지막 쪽에 아버지의 글씨가 남아 있다. "리스본에서 포르투갈 호위선 산타 클라라와 합류. 소자 함장은 믿을 만하다. 잉글랜드인 그레이브스 씨의 해도를 따라 남쪽으로."' },
      { who: '엘레나', text: '폭풍에 잃은 게 아니었던 걸까요. 아버지는 포르투갈 호위선까지 붙여 떠나셨어요.' },
      { who: '조반니', text: '리스본 부두라면 그 호위선을 기억하는 사람이 있을 겁니다.' },
      { who: '엘레나', text: '리스본으로 가요. 아버지가 마지막으로 닻을 내린 곳부터.' },
    ] }),
  }] },
  { title: '아버지의 장부', steps: [
    {
      goal: () => '아버지 선단이 마지막으로 머문 리스본으로 가서 행적을 알아보라.',
      target: () => portT('lisbon'),
      done: () => at('lisbon'),
      scene: () => ({ title: '리스본의 사략선장', latin: 'Corsarius', art: 'el-tavern', lines: [
        { who: null, text: '리스본, 부두 옆 주점. 호위선 이야기를 꺼내자 구석 자리의 사내가 잔을 내려놓았다.' },
        { who: '라파엘', text: '산타 클라라의 함장 주앙 소자는 내 형이오. 3년 전 베네치아 선단을 호위하다 돌아오지 못했지.' },
        { who: '엘레나', text: '그 선단이 우리 아버지 것이었어요. 다들 폭풍이었다고 하던데요.' },
        { who: '라파엘', text: '살아 돌아온 수부 하나가 그랬소. 폭풍이 아니라 검은 돛이었다고. 바르텔이라는 해적이오. 나는 놈을 쫓고 있소.' },
        { who: '라파엘', text: '해군은 사략선에 화약 한 통 내주지 않소. 무기류 40상자를 카보베르데의 히베이라그란드로 가져와 주시오. 값은 후하게 치르겠소.' },
        { who: '엘레나', text: '장사라면 자신 있어요. 그 대신, 놈을 잡으면 아버지 장부의 마지막 빈칸을 채워 주세요.' },
      ] }),
    },
    {
      goal: () => '무기류 40상자를 싣고 카보베르데의 히베이라그란드로 가라. 라파엘이 기다린다. (리스본·베네치아·제노바 등에서 판다)',
      progress: () => [Math.min(40, cargo('arms')), 40],
      target: () => portT('cabo', '라파엘'),
      done: () => at('cabo') && cargo('arms') >= 40,
      finish: () => {
        const lot = G.cargo.arms; lot.qty -= 40; if (lot.qty <= 0) delete G.cargo.arms;
        G.gold += 6000; addFame('trade', 80); addXp('trade', 120);
      },
      scene: () => ({ title: '히베이라그란드의 약속', latin: 'Pactum', art: 'el-cabo', lines: [
        { who: null, text: '카보베르데, 히베이라그란드. 라파엘의 산 가브리엘호가 무기 상자를 받아 실었다. 금화 6,000두카트가 탁자에 놓였다.' },
        { who: '라파엘', text: '셈이 정확하군. 하나 더 알려 드리지. 그 선단에는 잉글랜드 지도 제작자 그레이브스도 타고 있었소. 런던에 그의 제자가 있다더군.' },
        { who: '엘레나', text: '아버지가 믿은 해도의 주인이네요. 그 해도는 향료의 섬으로 가는 길이었어요.' },
        { who: '라파엘', text: '말루쿠 말이오? 세상 반대편이오. 우리 포르투갈 사람들은 희망봉을 돌아 그곳까지 가지.' },
        { who: '엘레나', text: '아버지가 끝내 가지 못한 길이에요. 로레단의 이름을 다시 세우려면 그 길을 가야겠어요.' },
      ] }),
    },
  ] },
  { title: '향료의 길', steps: [
    {
      goal: () => '베네치아로 돌아가라. 런던에서 손님이 로레단 저택을 찾아왔다.',
      target: () => portT('venice'),
      done: () => at('venice'),
      finish: () => { revealChart('chart_east'); G.flags.cloveBase = num('cloveVenice'); },
      scene: () => ({ title: '런던에서 온 손님', latin: 'Hospes', art: 'el-guest', lines: [
        { who: null, text: '로레단 저택의 응접실. 젊은 잉글랜드인이 낡은 해도 통을 품에 안고 일어섰다.' },
        { who: '토머스', text: '토머스 렌입니다. 에드먼드 그레이브스가 제 스승이었습니다. 스승님이 떠나기 전 런던에 보낸 해도 사본을 가지고 왔어요.' },
        { who: '엘레나', text: '아버지 장부에 그분 이름이 있었어요. 떠나기 전날 밤 쓰신 편지도요. 이건 당신이 가져야 할 것 같아요.' },
        { who: '토머스', text: '…고맙습니다. 그럼 저도 드릴 것이 있습니다. 해도의 동쪽 절반, 말라카에서 말루쿠까지의 바닷길입니다. 정향은 말라카 시장에도 들어온다더군요.' },
        { who: null, text: '동방 해도가 해도에 그려졌다. 말라카에서 향료 제도까지의 항구가 드러났다.' },
        { who: '조반니', text: '아가씨, 이 해도면 정향이 나는 섬까지 길을 잃지 않겠습니다.' },
        { who: '엘레나', text: '정향 50상자를 리알토에 내려놓아요. 그러면 아무도 로레단을 무시하지 못할 거예요.' },
      ] }),
    },
    {
      goal: () => cargo('clove') > 0 ? '정향을 베네치아로 가져가 팔아라.' : '말라카나 말루쿠 제도에서 정향을 사서, 베네치아에서 50상자를 팔아라. 세상 반대편이니 큰 배로, 희망봉을 돌며 중간 항구에서 물과 식량을 채워라.',
      progress: () => [Math.min(50, num('cloveVenice') - num('cloveBase')), 50],
      target: () => (cargo('clove') > 0 ? portT('venice') : portT('malacca', '정향 시장')),
      ensure: () => beat('warehouse', !!G.at.port && ['malacca', 'ternate', 'ambon', 'banda'].includes(G.at.port), () => ({ title: '동방의 창고', latin: 'Horreum', art: 'el-warehouse', lines: [
        { who: null, text: `${PORT[G.at.port!].name}의 부두. 정향 자루를 흥정하던 엘레나의 눈에 창고 구석에 쌓인 나무 상자들이 들어왔다.` },
        { who: '조반니', text: '아가씨, 저 상자의 낙인을 보십시오. 닻 위의 별… 로레단 상회의 표식입니다.' },
        { who: null, text: '상자 안에는 무라노 유리잔이 짚에 싸여 있었다. 3년 전 아버지의 선단이 싣고 떠난 물건이었다.' },
        { who: '창고지기', text: '몇 해 전 제노바 상인들이 넘긴 물건이오. 카르보네 상회라던가. 바다에서 건진 물건이라며 헐값에 내놓았지.' },
        { who: '엘레나', text: '바다에서 건졌다고요? 폭풍에 가라앉은 배에서 유리잔이 한 개도 깨지지 않고요?' },
        { who: '조반니', text: '정향부터 사십시오, 아가씨. 이 상자 하나는 증거로 가져가지요.' },
      ] })),
      done: () => num('cloveVenice') - num('cloveBase') >= 50,
      finish: () => { addFame('trade', 400); },
      scene: () => ({ title: '정향의 귀환', latin: 'Caryophyllum', art: 'el-cloves', lines: [
        { who: null, text: '리알토 시장에 정향 향이 진동한다. 상인들이 로레단의 창고 앞에 줄을 섰다.' },
        G.flags.seen_offer
          ? { who: '조반니', text: '아가씨, 그 제노바 사람이 또 왔습니다. 오타비오 카르보네요.', art: 'el-offer' }
          : { who: '조반니', text: '아가씨, 제노바에서 손님이 오셨습니다. 카르보네 상회의 당주, 오타비오 카르보네입니다.', art: 'el-offer' },
        { who: '카르보네', text: '훌륭하오, 로레단 양. 그 향료 항로, 내게 파시오. 값은 부르는 대로 드리지. 아버님 선단의 보험도 우리 상회가 들어 드렸었소.' },
        { who: '엘레나', text: '아버지 선단의 보험을요? 그런 이야기는 장부 어디에도 없었는데요. 항로는 팔지 않아요.' },
        ...(G.flags.seen_warehouse ? [
          { who: '엘레나', text: '그리고 동방의 창고에서 아버지의 유리잔을 봤어요. 카르보네 상회가 "바다에서 건졌다"며 팔았더군요.' },
          { who: '카르보네', text: '…바다에서 건진 물건이 어디로 흘러가든 내 알 바 아니오.' },
        ] : []),
        { who: '카르보네', text: '바다는 험하다오. 아버님처럼 되지 않기를 바라오.' },
        { who: null, text: '며칠 뒤, 리스본에서 라파엘의 편지가 도착했다.' },
        { who: '라파엘', text: '"바르텔의 부하에게서 들었소. 놈에게 돈을 댄 자는 제노바의 카르보네요. 증거가 될 장부를 실은 배가 제노바를 떠나 알제로 향한다 하오. 사르데냐 서쪽 바다를 지날 것이오."' },
        { who: '라파엘', text: '"카르보네는 제 이름을 숨기려고 그 배에 해적 깃발을 달았소. 해적선을 붙잡는 데에는 허가장이 필요 없지. 조심하시오, 포를 갖춘 호위선이 붙어 있소."' },
      ] }),
    },
  ] },
  { title: '리알토의 그림자', steps: [
    {
      goal: () => '사르데냐 서쪽 바다에서 해적 깃발을 단 카르보네의 장부선을 붙잡아라. 호위선이 붙어 있으니 포와 선원을 갖춘 배를 기함으로 준비하고, 주점에서 포술장을 구해도 좋다. (해도의 함대를 눌러 공격)',
      target: () => fleetT('carbone', '카르보네의 장부선'),
      enter: () => { storyFleet(CARBONE); },
      ensure: () => { storyFleet(CARBONE); },
      done: () => !!G.flags.beat_carbone,
      scene: () => ({ title: '붉은 인장의 장부', latin: 'Codex', art: 'el-ledger', lines: [
        { who: null, text: '나포한 장부선의 선장실. 붉은 밀랍으로 봉인한 장부가 금고 바닥에 숨겨져 있었다.' },
        { who: '조반니', text: '1519년 7월… "검은 돛에 지급, 3,000두카트. 카보베르데 남쪽, 로레단 선단." 그리고 같은 달, 보험금 수령 3만 두카트.' },
        { who: '엘레나', text: '아버지의 배를 가라앉히고, 보험금을 타고, 우리 빚까지 사들였어요. 로레단 가를 통째로 삼키려고.' },
        { who: '조반니', text: '아가씨…' },
        { who: '엘레나', text: '베네치아로 가요, 조반니. 십인 위원회 앞에서 이 장부를 펼칠 거예요.' },
      ] }),
    },
    {
      goal: () => '카르보네의 장부를 베네치아 십인 위원회에 제출하라.',
      target: () => portT('venice', '십인 위원회'),
      done: () => at('venice'),
      finish: () => { G.gold += 20000; addFame('trade', 500); },
      scene: () => ({ title: '십인 위원회', latin: 'Consilium Decem', art: 'council', lines: [
        { who: null, text: '총독궁의 어두운 방. 열 명의 위원이 붉은 장부를 한 장씩 넘긴다.' },
        { who: '위원장', text: '제노바 카르보네 상회는 공화국의 모든 항구에서 거래를 금한다. 몰수한 보험금 가운데 2만 두카트를 로레단 가에 돌려준다.' },
        { who: null, text: '그날 밤, 리스본에서 또 한 통의 편지가 왔다. "바르텔을 바다에 묻었소. 형의 칼과 그레이브스의 해도를 되찾았소. 해도는 런던의 그 젊은이에게 보내겠소. — 라파엘 소자"' },
        { who: '엘레나', text: '아버지, 이제 편히 쉬세요. 로레단은 다시 바다로 나가요.' },
        { who: '조반니', text: '이제 남은 건 하나군요. 이 도시 누구도 넘볼 수 없는 상가.' },
      ] }),
    },
  ] },
  { title: '공화국의 별', steps: [{
    goal: () => `총자산 20만 두카트를 모으고, 독립 항구 3곳에 투자해 우호항으로 만들어라. 항구마다 3,000두카트면 된다. (우호항 ${allied()}/3)`,
    progress: () => [Math.max(0, Math.min(ASSETS_GOAL, assets())), ASSETS_GOAL],
    target: () => {
      if (allied() >= 3) return null;
      // the nearest independent port that is not yet a friend of the house
      const from = G.at.port ?? G.lastPort;
      const cand = G.knownPorts.filter((id) => PORT[id].kind === 'port' && !PORT[id].nation && !isFriendlyPort(id))
        .sort((a, b) => seaKm(from, a) - seaKm(from, b))[0];
      return cand ? portT(cand, '투자할 독립 항구') : null;
    },
    done: () => assets() >= ASSETS_GOAL && allied() >= 3,
    ending: true,
  }] },
];

// ------------------------------------------------------------------ Thomas
const THOMAS: Chapter[] = [
  { title: '미완의 해도', steps: [{
    goal: () => `발견물 5건을 찾아 런던 왕궁에 보고하라.${reported() >= 5 ? ' 런던으로 돌아가라.' : ''}`,
    progress: () => [Math.min(5, reported()), 5],
    target: () => (finds() >= 5 ? portT('london', '화이트홀') : hintT('스승의 메모')),
    done: () => reported() >= 5 && at('london'),
    finish: () => { G.gold += 5000; G.flags.patron = PATRON; if (!G.items.includes('quadrant')) G.items.push('quadrant'); addFame('explore', 100); },
    scene: () => ({ title: '왕실의 후원', latin: 'Patronus Regius', art: 'th-court', lines: [
      { who: null, text: '화이트홀 궁. 국왕 앞에 펼쳐진 해도 위로 새로 그린 해안선이 반짝인다.' },
      { who: '궁정 대신', text: '폐하께서 기뻐하신다. 5천 두카트와 왕실 천문관의 사분의를 하사하노라. 또한 해도가 완성될 때까지 왕실이 다달이 300두카트를 대겠노라.' },
      { who: '하트', text: '이제 말해 줄 때가 됐군. 자네 스승은 3년 전 베네치아 로레단 가의 선단을 타고 리스본을 떠났네. 해도의 서쪽 절반을 품에 안고.' },
      { who: '토머스', text: '그리고 돌아오지 않으셨죠. 그 상가가 아직 베네치아에 있다면, 스승님의 마지막 행적을 알 수 있을 거예요.' },
      { who: '하트', text: '지중해라면 내 눈 감고도 가지. 베네치아로 가세.' },
    ] }),
  }] },
  { title: '베네치아의 편지', steps: [
    {
      goal: () => '베네치아의 로레단 가를 찾아가 스승의 마지막 행적을 물어라.',
      target: () => portT('venice', '로레단 저택'),
      done: () => at('venice'),
      finish: () => { G.gold += 2000; },
      scene: () => ({ title: '로레단 가의 상속녀', latin: 'Heres', art: 'el-guest', lines: [
        { who: null, text: '대운하 옆 로레단 저택. 검은 상복의 젊은 여인이 장부 한 권을 내밀었다.' },
        { who: '엘레나', text: '엘레나 로레단이에요. 아버지 장부에 그레이브스 님이 떠나기 전날 밤 쓰신 편지가 끼워져 있었어요.' },
        { who: null, text: '"해도의 서쪽 절반은 내가 지니고 간다. 내가 돌아오지 못하면 카보베르데 남서쪽 바다를 찾아라. 답은 여백에 있다. — E. G."' },
        { who: '엘레나', text: '아버지 선단도 그 바다에서 사라졌어요. 다들 폭풍이었다고 하지만, 저는 믿지 않아요.' },
        { who: '토머스', text: '제가 가 보겠습니다. 대신 스승님 해도의 동쪽 절반 사본을 드릴게요. 향료의 섬까지 가는 길입니다.' },
        { who: '엘레나', text: '거래 성립이네요. 항해 자금에 보태세요. 그리고 거기서 무엇을 찾든, 저에게도 알려 주세요.' },
      ] }),
    },
    {
      goal: () => '카보베르데 남서쪽 바다에서 로레단 선단의 흔적을 찾아라. (해도에 표시된 곳 근처로 가면 된다)',
      target: () => ({ lon: WRECK[0], lat: WRECK[1], label: '선단이 사라진 바다' }),
      done: () => !G.at.port && distKm(G.at.lon, G.at.lat, WRECK[0], WRECK[1]) < 160,
      finish: () => { addFame('explore', 150); addXp('explore', 150); for (const id of ['elephanta', 'adamspeak', 'tiger']) if (!G.found[id] && !G.hints.includes(id)) G.hints.push(id); },
      scene: () => ({ title: '산호초 위의 돛대', latin: 'Naufragium', art: 'th-wreck', lines: [
        { who: null, text: '산호초 위로 부러진 돛대 하나가 비스듬히 솟아 있다. 썰물에 드러난 모래톱에 쇠테를 두른 상자가 묻혀 있었다.' },
        { who: '하트', text: 'E. G.… 자네 스승의 상자일세. 바닷물이 스며들지 않았어.' },
        { who: '토머스', text: '항해 일지와 메모뿐이에요. 해도 서쪽 절반은… 없어요. 그리고 이건 검게 칠한 돛 조각이네요.' },
        { who: null, text: '그때 수평선에서 돛 하나가 다가왔다. 포르투갈 깃발의 레돈다, 산 가브리엘호다.', art: 'th-sail' },
        { who: '라파엘', text: '이 바다에서 무엇을 찾소? …그 돛 조각, 바르텔의 것이오. 내 형도 이 바다에서 놈에게 당했지.' },
        { who: '토머스', text: '스승님의 해도를 그 해적이 가져갔다는 말씀이군요.' },
        { who: '라파엘', text: '놈을 잡으면 해도는 당신에게 돌려주겠소. 소자 가문의 이름을 걸고.' },
        { who: '토머스', text: '스승님 일지의 마지막 여백에 이렇게 적혀 있어요. "말린디의 별잡이에게 이 일지를 보여라. 인도의 별 아래에서 다음 장을 펼쳐라."' },
        { who: '하트', text: '말린디라면 아프리카 동쪽 해안이야. 희망봉을 돌아야 하네. 물통부터 늘리게.' },
      ] }),
    },
  ] },
  { title: '여백의 메모', steps: [
    {
      goal: () => '스승의 일지가 가리킨 말린디로 가서 "별잡이"를 찾아라. 아프리카 남쪽 끝을 돌아 동쪽 해안을 따라 올라가면 된다.',
      target: () => portT('malindi', '별잡이'),
      done: () => at('malindi'),
      finish: () => {
        addFame('explore', 100);
        const o = OFFICER.rashid;
        if (o && !G.officers.some((x) => x.id === 'rashid') && G.officers.length < 6) {
          // the best star-reader in the Indian Ocean takes the helm; whoever held it moves to first mate if that post is free
          const nav = G.officers.find((x) => x.role === 'navigator');
          if (nav) nav.role = G.officers.some((x) => x.role === 'mate') ? null : 'mate';
          G.officers.push({ id: 'rashid', role: 'navigator', hiredDay: Math.floor(G.day) });
          log(`항해사 라시드 이븐 마지드가 합류했다.`);
        }
      },
      scene: () => {
        const joined = G.officers.some((x) => x.id === 'rashid');
        return { title: '말린디의 별잡이', latin: 'Stellarum Lector', art: 'th-malindi', lines: [
          { who: null, text: '말린디의 부두. 흰 터번을 쓴 노인이 토머스가 내민 일지를 한참 들여다보았다.' },
          { who: '라시드', text: '이 별 기록법은 우리 할아버지의 책에서 나온 것이오. 별의 높이를 손가락 마디로 재는 법이지. 이 잉글랜드인은 할아버지의 책을 읽었군.' },
          { who: '토머스', text: '스승님은 대서양에서 돌아오지 못하셨어요. 그런데 왜 인도양의 별을 적어 두셨을까요?' },
          { who: '라시드', text: '여기 보시오. 남쪽 하늘의 별과 인도 하늘의 별 사이에 숫자가 적혀 있소. 세상의 둘레를 재려 한 거요. 인도의 별 아래에서 이 높이를 다시 재야 답이 나오오.' },
          joined
            ? { who: '라시드', text: '계절풍이 곧 바뀌오. 인도까지는 내가 길잡이가 되어 주리다. 품삯은 그 계산의 답이면 충분하오.' }
            : { who: '라시드', text: '그대 배에는 빈자리가 없군. 자리가 나면 말린디 주점으로 오시오. 그 계산의 답이 궁금하니.' },
          ...(joined ? [{ who: null, text: '라시드 이븐 마지드가 항해사로 합류했다. 계약금은 받지 않았다.' }] : []),
        ] };
      },
    },
    {
      goal: () => `발견물 ${FINDS_INDIA}건을 모으고, 인도의 항구(고아·캘리컷·코친 등)에 닻을 내려라.${finds() >= FINDS_INDIA ? ' 인도로 가라.' : ''}`,
      progress: () => [Math.min(FINDS_INDIA, finds()), FINDS_INDIA],
      target: () => (finds() >= FINDS_INDIA ? portT('calicut', '인도의 별 아래') : hintT('소문의 발견물')),
      done: () => finds() >= FINDS_INDIA && !!G.at.port && PORT[G.at.port].region === 7,
      finish: () => { addFame('explore', 300); },
      scene: () => ({ title: '여백의 메모', latin: 'Marginalia', art: 'th-stars', lines: [
      G.officers.some((x) => x.id === 'rashid')
        ? { who: null, text: '인도의 밤하늘 아래, 라시드가 별의 높이를 재어 불러 주었다. 토머스가 스승의 숫자와 맞춰 보는 동안, 촛불에 그을린 여백에서 레몬즙으로 쓴 숨은 글씨가 떠올랐다.' }
        : { who: null, text: '인도의 밤하늘 아래, 토머스는 스승의 일지를 촛불에 비추다 여백에서 레몬즙으로 쓴 숨은 글씨를 발견했다.' },
      { who: '토머스', text: '"세상은 둥글다. 서쪽으로 간 자가 동쪽에서 돌아온다. 남쪽 대륙 끝의 문을 지나라. 그 길은 해도 서쪽 절반에 있다."' },
      ...(G.officers.some((x) => x.id === 'rashid') ? [{ who: '라시드', text: '그대 스승의 숫자가 맞다면 세상은 사람들 생각보다 훨씬 크오. 서쪽 길은 길고 목마를 거요.' }] : []),
      { who: '하트', text: '에스파냐 배 한 척이 세상을 돌아 돌아왔다는 소문은 들었네. 거의 모두 죽었다지.' },
      { who: null, text: '며칠 뒤 리스본에서 온 상선이 편지 한 통을 전했다.' },
      { who: '라파엘', text: '"바르텔을 바다에 묻었소. 그레이브스의 해도 서쪽 절반을 되찾았소. 리스본에서 기다리겠소. — 라파엘 소자"' },
      { who: '토머스', text: '약속을 지켰군요. 리스본으로 가요, 하트. 해도의 마지막 여백은 지구 한 바퀴예요.' },
    ] }),
    },
  ] },
  { title: '둥근 세계', steps: [
    {
      goal: () => '리스본에서 라파엘을 만나 스승의 해도 서쪽 절반을 받아라.',
      target: () => portT('lisbon', '라파엘'),
      done: () => at('lisbon'),
      finish: () => {
        revealChart('chart_west');
        for (const id of ['magellan', 'moai', 'galapagos']) if (!G.found[id] && !G.hints.includes(id)) G.hints.push(id);
        G.flags.lonBase = num('lonAcc');
        // Rafael's prize: an ocean-going hull for the Pacific, which no pinnace can cross with a full crew
        if (G.fleet.length < maxShips()) {
          const ship = makeShip('nau', '그레이브스', 9, 'saker');
          G.fleet.push(ship);
          G.flags.gotNau = 1;
          log('라파엘에게서 나우 "그레이브스"를 받았다.', 'story');
        } else { G.gold += 15000; G.flags.gotNau = 2; }
      },
      scene: () => ({ title: '되찾은 해도', latin: 'Charta Recepta', art: 'th-belem', lines: [
        { who: null, text: '리스본, 벨렝의 부두. 라파엘이 기름 먹인 가죽 통을 건넸다. 통 안에서 스승의 손때 묻은 해도가 펼쳐졌다.' },
        { who: '라파엘', text: '바르텔의 선실에 있었소. 놈은 이걸 제노바 상인에게 팔 생각이었지. 베네치아의 엘레나 양에게도 빚을 갚았소. 놈의 뒷돈을 댄 자의 편지를 보냈으니.' },
        { who: '토머스', text: '남쪽 대륙 끝의 해협, 그 너머의 끝없는 바다… 스승님은 정말 이 길을 보신 거예요.' },
        { who: '하트', text: '서쪽으로 가서 동쪽에서 돌아오는 길. 물과 식량을 넉넉히, 그리고 라임즙을 잊지 말게.' },
        { who: '라파엘', text: '그 작은 피니스로는 해협 너머의 바다를 못 건너오. 석 달 치 물을 실을 배가 필요하지.' },
        G.flags.gotNau === 1
          ? { who: '라파엘', text: '검은 돛의 함대에서 빼앗은 나우 한 척이 부두에 매여 있소. 가져가시오. 이름은 당신이 지으시오.' }
          : { who: '라파엘', text: '검은 돛의 함대에서 빼앗은 나우를 팔아 1만 5천 두카트를 마련했소. 당신 함대는 이미 꽉 찼으니 돈으로 받으시오.' },
        ...(G.flags.gotNau === 1 ? [{ who: '토머스', text: '…그레이브스호. 스승님 이름으로 하겠습니다.' }, { who: null, text: '나우 "그레이브스"가 함대에 합류했다.' }] : []),
        { who: '라파엘', text: '좋은 바람이 함께하길, 지도장이. 돌아오면 그 해도에 내 이름도 한 줄 적어 주시오.' },
      ] }),
    },
    {
      goal: () => (lonDone() >= 350 && finds() < FINDS_ALL
        ? `지구 일주를 마쳤다. 해도의 여백을 채워 발견물 ${FINDS_ALL}건을 모은 뒤 런던으로 돌아오라. (발견물 ${finds()}/${FINDS_ALL})`
        : `서쪽으로 지구를 한 바퀴 돌아 런던으로 돌아오라. 남쪽 대륙 끝의 해협을 지나 태평양을 건너야 한다. 석 달 치 물과 식량을 실을 배와 라임즙을 갖춰라. 발견물도 ${FINDS_ALL}건 이상 모아야 한다. (발견물 ${finds()}/${FINDS_ALL})`),
      progress: () => (lonDone() >= 350 ? [Math.min(FINDS_ALL, finds()), FINDS_ALL] : [Math.min(360, Math.round(lonDone())), 360]),
      target: () => (lonDone() >= 350 && finds() >= FINDS_ALL ? portT('london', '런던')
        : lonDone() >= 350 ? hintT('남은 여백')
          : !G.found.magellan ? { lon: -70.9, lat: -53.5, label: '남쪽 대륙 끝의 문' }
            : lonDone() < 200 ? portT('guam', '도둑들의 섬') : null),
      ensure: () => {
        beat('strait', !!G.found.magellan, () => ({ title: '남쪽 바다 너머의 문', latin: 'Fretum', art: 'th-strait', lines: [
          { who: null, text: '거센 물살이 휘도는 좁은 해협. 양쪽 기슭에서 밤마다 원주민의 모닥불이 점점이 타오른다.' },
          { who: '하트', text: '자네 스승의 메모, "남쪽 바다 너머의 문"… 바로 여기였군.' },
          { who: '토머스', text: '이 문을 지나면 아무도 끝을 모르는 바다예요. 스승님의 숫자가 맞다면 다음 육지까지 석 달은 걸릴 거예요.' },
          { who: '하트', text: '물통을 다시 세게. 라임즙도. 그 바다에선 바람보다 갈증이 먼저 사람을 죽인다네.' },
          { who: null, text: '스승의 해도 서쪽 끝, 대양 한복판에 작은 섬 하나가 그려져 있다. "도둑들의 섬, 물을 얻을 수 있음."' },
        ] }));
        if (G.flags.seen_strait && !G.knownPorts.includes('guam')) { G.knownPorts.push('guam'); reveal(PORT.guam.lon, PORT.guam.lat, 1.2); }
        // the loop is closed but the chart still has gaps: Hart remembers where to look
        if (lonDone() >= 350 && finds() < FINDS_ALL && !G.flags.thomasGaps) {
          G.flags.thomasGaps = 1;
          const near = DISCOVERIES.filter((d) => !G.found[d.id] && !d.inland && !G.hints.includes(d.id))
            .sort((a, b) => distKm(G.at.lon, G.at.lat, a.lon, a.lat) - distKm(G.at.lon, G.at.lat, b.lon, b.lat)).slice(0, FINDS_ALL - finds() + 2);
          for (const d of near) G.hints.push(d.id);
          play({ title: '남은 여백', latin: 'Lacunae', art: 'th-gaps', lines: [
            { who: '하트', text: '세상을 한 바퀴 돌았네, 토머스. 하지만 해도를 보게. 아직 빈칸이 군데군데 남았어.' },
            { who: '토머스', text: '스승님이라면 빈칸을 남긴 채 돌아가진 않으셨을 거예요. 해도에 표시한 곳들을 마저 채우고 런던으로 가요.' },
          ] });
        }
      },
      done: () => lonDone() >= 350 && at('london') && finds() >= FINDS_ALL,
      ending: true,
    },
  ] },
];

// ------------------------------------------------------------------ Rafael
const RAFAEL: Chapter[] = [
  { title: '사략의 깃발', steps: [{
    goal: () => (G.tally.pirates >= 3 ? '해적 셋을 바다에 묻었다. 가까운 항구에 들러 소식을 들어라.' : '해적 함대 3개를 격파하라. 상관에서 "해적 토벌" 의뢰를 맡으면 해적이 숨은 곳을 알 수 있다. (해도의 함대를 눌러 공격)'),
    progress: () => [Math.min(3, G.tally.pirates), 3],
    target: () => (G.tally.pirates >= 3 ? null : pirateT()),
    ensure: () => beat('wing', G.tally.pirates >= 1 && G.tally.pirates < 3, () => ({ title: '검은 날개', latin: 'Ala Nigra', art: 'ra-wing', lines: [
      { who: null, text: '불타는 해적선의 돛대에서 멘데스가 깃발 하나를 끌어내렸다. 검은 천에 흰 실로 날개 하나가 수놓여 있다.' },
      { who: '멘데스', text: '함장님, 이 표식… 검은 돛의 날개입니다. 이 녀석들, 바르텔에게 몫을 바치던 졸개들이군요.' },
      { who: '라파엘', text: '놈의 그림자가 이 바다까지 뻗어 있다는 거지. 계속 간다, 티아구. 깃털을 하나씩 뽑다 보면 몸통이 나온다.' },
    ] })),
    done: () => G.tally.pirates >= 3 && !!G.at.port,
    finish: () => { addFame('battle', 150); G.gold += 3000; },
    scene: () => ({ title: '사략선장의 이름', latin: 'Corsarius', art: 'ra-bounty', lines: [
      { who: null, text: '항구마다 소문이 돈다. 해적을 셋이나 바다에 묻은 포르투갈 사략선이 있다고.' },
      { who: '멘데스', text: '리스본의 해군 제독이 포상금을 보내왔습니다. 3천 두카트. 체면이 말이 아니겠군요. 그리고 함장님, 알아낸 게 있습니다.' },
      { who: '멘데스', text: '형님의 산타 클라라는 베네치아 로레단 가의 선단을 호위하다 사라졌습니다. 그 집 딸이 지금 베네치아에서 아버지의 빚과 싸우고 있다더군요.' },
      { who: '라파엘', text: '그 집 장부라면 선단이 어디로 가려 했는지 남아 있겠지. 베네치아로 간다, 티아구.' },
    ] }),
  }] },
  { title: '베네치아의 상인', steps: [
    {
      goal: () => '베네치아로 가서 로레단 가의 상속녀를 만나라.',
      target: () => portT('venice', '로레단 저택'),
      done: () => at('venice'),
      scene: () => ({ title: '로레단 가의 상속녀', latin: 'Heres', art: 'el-guest', lines: [
        { who: null, text: '로레단 저택. 장부를 펼친 젊은 여인이 포르투갈 사략선장을 차갑게 올려다보았다.' },
        { who: '엘레나', text: '사략선장이라면 반쯤은 해적 아닌가요? 아버지 장부를 아무에게나 보여 드릴 순 없어요.' },
        { who: '라파엘', text: '그 선단을 호위한 산타 클라라의 함장이 내 형이었소. 나도 그 바다에서 가족을 잃었소.' },
        { who: '엘레나', text: '…요즘 라구사로 가는 우리 배가 두 번이나 해적에게 털렸어요. "아드리아의 늑대"라는 무리예요. 그 일부터 해결해 주시면 장부를 보여 드릴게요.' },
        { who: '라파엘', text: '공정한 거래군. 늑대 사냥이라면 내 일이오.' },
      ] }),
    },
    {
      goal: () => (G.flags.beat_adriatic ? '늑대를 물리쳤다. 베네치아로 돌아가 엘레나에게 알려라.' : '아드리아 해에서 로레단 상선을 노리는 "아드리아의 늑대"를 격파하라.'),
      target: () => (G.flags.beat_adriatic ? portT('venice', '엘레나') : fleetT('adriatic', '아드리아의 늑대')),
      enter: () => { storyFleet(ADRIATIC); },
      ensure: () => { storyFleet(ADRIATIC); },
      done: () => !!G.flags.beat_adriatic && at('venice'),
      finish: () => { G.gold += 5000; },
      scene: () => ({ title: '장부의 마지막 쪽', latin: 'Ultima Pagina', art: 'ra-lastpage', lines: [
        { who: null, text: '늑대의 깃발을 내건 라파엘의 배가 베네치아로 돌아오자, 엘레나가 약속대로 장부를 펼쳤다. 탁자 위에는 금화 5,000두카트도 놓여 있었다.' },
        { who: '엘레나', text: '포탄값이에요. 아버지 선단은 리스본을 떠나 카보베르데를 거쳐 남쪽으로 가려 했어요. 잉글랜드인 그레이브스의 해도를 따라서요.' },
        { who: '엘레나', text: '이상한 게 하나 있어요. 출항 전날 제노바의 카르보네 상회가 화물에 시세의 세 배짜리 보험을 들었어요.' },
        { who: '라파엘', text: '배가 가라앉을수록 돈을 버는 자가 있었다는 거군. 바르텔은 그냥 해적이 아니었소.' },
        { who: '엘레나', text: '놈을 잡으면, 그 뒤에 누가 있었는지 꼭 알려 주세요.' },
      ] }),
    },
  ] },
  { title: '검은 돛의 그림자', steps: [
    {
      goal: () => '카나리아 제도 근해에 나타난 바르텔의 부하 "외눈 로페"를 사로잡아라.',
      target: () => fleetT('lope', '외눈 로페'),
      enter: () => { storyFleet(LOPE); },
      ensure: () => { storyFleet(LOPE); },
      done: () => !!G.flags.beat_lope,
      scene: () => ({ title: '외눈 로페', latin: 'Captivus', art: 'ra-lope', lines: [
        { who: null, text: '돛대에 묶인 로페가 남은 한쪽 눈으로 라파엘을 노려보았다.' },
        { who: '로페', text: '두목은 카보베르데 남쪽, 해도에 없는 바다에 숨어 있소. 암초 사이로 들어가는 길은 우리만 알지. 제노바 놈들이 돈을 대니 대포도 넉넉하고.' },
        { who: '멘데스', text: '해도에 없는 바다라… 함장님, 그 근처 바다를 그리고 다니는 잉글랜드 탐험가가 지금 리스본에 와 있답니다.' },
        { who: '라파엘', text: '리스본으로 돌아간다. 지도장이를 만나 봐야겠군.' },
      ] }),
    },
    {
      goal: () => '리스본에서 잉글랜드 탐험가 토머스 렌을 만나라.',
      target: () => portT('lisbon', '토머스'),
      done: () => at('lisbon'),
      finish: () => { revealChart('chart_africa'); },
      scene: () => ({ title: '지도장이', latin: 'Cartographus', art: 'ra-inn', lines: [
        { who: null, text: '리스본의 여관. 젊은 잉글랜드인이 식탁 위에 젖은 해도를 펼쳤다.' },
        { who: '토머스', text: '토머스 렌입니다. 카보베르데 남서쪽 바다를 직접 쟀어요. 암초 사이로 큰 배가 숨을 만한 만이 하나 있습니다. 여기요.', art: 'ra-cove' },
        { who: '토머스', text: '제 스승 그레이브스도 당신 형님의 배와 함께 그 바다에서 돌아오지 못했습니다. 스승님의 해도 서쪽 절반을 바르텔이 가지고 있을 거예요.', art: 'ra-inn' },
        { who: '라파엘', text: '놈을 쓰러뜨리면 해도는 당신에게 돌려주겠소. 약속하지.' },
        { who: null, text: '토머스의 아프리카 연안 해도가 해도에 그려졌다.' },
        { who: '멘데스', text: '포와 화약, 물과 식량을 가득 싣겠습니다. 이번엔 끝을 내야지요.' },
      ] }),
    },
  ] },
  { title: '최후의 해전', steps: [{
    goal: () => '카보베르데 남쪽 바다의 "검은 돛" 바르텔 함대를 격파하라. 함대를 키우고 포를 갖춘 뒤 도전하라.',
    target: () => fleetT('bartel', '검은 돛'),
    enter: () => { storyFleet(BARTEL); },
    ensure: () => { storyFleet(BARTEL); },
    done: () => !!G.flags.bartelDefeated || !!G.flags.beat_bartel,
    finish: () => { G.gold += 8000; },
    scene: () => ({ title: '흑익호의 선실', latin: 'Vela Nigra', lines: [
      { who: null, text: '검은 돛이 불길 속에 가라앉기 직전, 라파엘은 흑익호의 선실로 뛰어들었다.', art: 'ra-burning' },
      { who: null, text: '벽에는 형 주앙의 칼이 걸려 있었다. 탁자 위에는 기름 먹인 가죽 통 하나와 붉은 밀랍으로 봉한 편지 한 통.', art: 'ra-cabin' },
      { who: '멘데스', text: '이 편지… 제노바 카르보네 상회의 인장입니다. "로레단 선단을 처리한 값, 3,000두카트."' },
      { who: '라파엘', text: '형님. 이제야 찾았습니다.' },
      { who: '라파엘', text: '해도는 지도장이에게, 편지는 베네치아의 엘레나에게. 약속은 지킨다. 베네치아로 간다, 티아구.' },
    ] }),
  }] },
  { title: '약속', steps: [
    {
      goal: () => '베네치아로 가서 카르보네의 편지를 엘레나에게 전하라.',
      target: () => portT('venice', '엘레나'),
      done: () => at('venice'),
      finish: () => { G.gold += 10000; addFame('battle', 300); },
      scene: () => ({ title: '십인 위원회', latin: 'Consilium Decem', art: 'council', lines: [
        { who: null, text: '총독궁. 붉은 밀랍의 편지가 십인 위원회의 탁자 위에 놓였다.' },
        { who: '엘레나', text: '아버지와 당신의 형님을 죽인 건 바다가 아니었어요. 탐욕이었죠. 카르보네 상회는 이제 공화국의 어느 항구에도 발을 들이지 못해요.' },
        { who: '엘레나', text: '로레단 가의 감사예요. 1만 두카트. 그리고 앞으로 로레단의 상선은 당신의 깃발이 지켜 주면 좋겠어요.' },
        { who: '라파엘', text: '해적이 줄면 사략선장은 할 일이 없어지는데. …농담이오. 기꺼이.' },
        { who: '멘데스', text: '함장님, 리스본에서 국왕 전하께서 기다리십니다. 그 지도장이도 리스본에 와 있다는군요.' },
      ] }),
    },
    {
      goal: () => '리스본으로 돌아가 국왕에게 보고하고, 토머스에게 해도를 돌려주어라.',
      target: () => portT('lisbon', '국왕'),
      done: () => at('lisbon'),
      ending: true,
    },
  ] },
];

const STORIES: Record<GameState['hero'], Chapter[]> = { elena: ELENA, thomas: THOMAS, rafael: RAFAEL };

// ------------------------------------------------------------------ engine
function stepIndex() { return num('step'); }
function current(): Step | null {
  const ch = STORIES[G.hero][G.chapter - 1];
  return ch?.steps[stepIndex()] ?? null;
}

export function chapterGoal(): { title: string; text: string; progress?: [number, number] } {
  if (!G) return { title: '', text: '' };
  if (G.ended) return { title: '자유 항해', text: '이야기는 끝났지만 바다는 아직 넓다. 남은 발견물과 항구가 기다린다.' };
  const ch = STORIES[G.hero][Math.max(0, G.chapter - 1)];
  const st = current() ?? ch?.steps[0];
  if (!ch || !st) return { title: '자유 항해', text: '바다는 아직 넓다. 원하는 대로 항해하라.' };
  const steps = ch.steps.length > 1 ? ` (${stepIndex() + 1}/${ch.steps.length})` : '';
  return { title: `제${Math.max(1, G.chapter)}장 · ${ch.title}${steps}`, text: st.goal(), progress: st.progress?.() };
}

/** Goods the current story step asks the captain to carry (kept out of bulk sales and auto-trading). */
export function storyGoods(): string[] {
  if (!G || G.ended) return [];
  if (G.hero === 'elena' && G.chapter === 2 && num('step') === 1) return ['arms'];
  if (G.hero === 'elena' && G.chapter === 3 && num('step') === 1) return ['clove'];
  return [];
}

/** Where the story points on the chart right now. */
export function storyTarget(): Target | null {
  if (!G || G.ended || G.chapter < 1) return null;
  return current()?.target?.() ?? null;
}

function dueText() { const d = num('debtDue'); if (!d) return ''; const y = 1522 + Math.floor(d / 365.25); return `${y}년 말`; }

export function prologue(): Scene {
  if (G.hero === 'elena') return {
    title: '서장 · 석호의 아침', latin: 'Venetiae, MDXXII',
    lines: [
      { who: null, text: '1522년 봄, 베네치아. 안개 낀 운하 위로 종소리가 번진다.', art: 'el-canal' },
      { who: null, text: '3년 전, 로레단 가의 선단은 향료의 길을 찾아 떠났다가 카보베르데 남쪽 바다에서 사라졌다. 사람들은 폭풍이었다고 했다.' },
      { who: '조반니', art: 'el-study', text: '아가씨, 채권단이 다녀갔습니다. 제노바의 카르보네 상회가 주인어른의 빚 문서를 모두 사들였답니다. 이만 두카트, 1524년이 끝나기 전에 갚지 못하면 저택과 상호를 넘기라는군요.' },
      { who: '엘레나', text: '아버지의 선단은 바다에 잠겼고, 남은 건 저 낡은 코그 한 척뿐이네요.', art: 'el-cog' },
      { who: '조반니', text: '코그는 느려도 짐은 많이 싣습니다. 싸게 사서 비싸게 파는 것, 로레단 가는 언제나 그렇게 일어섰지요.' },
      { who: '엘레나', text: '좋아요. 장부를 펴요, 조반니. 오늘부터 이 집의 운명은 바다 위에서 셈하겠어요.' },
      { who: null, text: '시장에서 물건을 사서 시세가 높은 항구에 팔아라. 산지에서 먼 지역일수록 값이 크게 뛴다. 지금 할 일은 왼쪽 위 문장(선장) 패널에서 언제든 볼 수 있다.' },
    ],
  };
  if (G.hero === 'thomas') return {
    title: '서장 · 스승의 유품', latin: 'Londinium, MDXXII', art: 'th-workshop',
    lines: [
      { who: null, text: '1522년 봄, 런던. 템스 강변의 작은 공방에 촛불이 흔들린다.' },
      { who: '하트', text: '3년 전 떠나신 그레이브스 선생님에게선 끝내 소식이 없네. 남은 건 떠나기 전에 보내신 이 해도 한 장뿐이야. 반은 그렸고, 반은 텅 비었지.' },
      { who: '토머스', text: '여백마다 메모가 있어요. "남쪽 바다 너머의 문", "얼음과 불의 섬"… 선생님은 무엇을 보셨던 걸까요.', art: 'th-chart' },
      { who: '하트', text: '보지 못했으니 적어 두신 걸세. 이제 자네 눈으로 채울 차례야.' },
      { who: '토머스', text: '피니스는 빠르고, 망원경도 있어요. 세상의 끝까지 가서 이 해도를 완성하겠습니다. 그리고 선생님이 어디서 멈추셨는지도 알아낼 거예요.' },
      { who: '하트', text: '메모 가운데 몇 곳은 짐작이 가네. 얼음의 섬, 아일랜드 북쪽 해안, 카나리아와 아소르스. 해도에 표시해 두지.' },
      { who: null, text: '스승의 메모가 가리키는 곳이 해도에 표시되었다. 그 근처에 가면 오른쪽의 "탐색"이 빛난다. 찾은 것은 잉글랜드 항구의 총독부나 왕궁에 보고하라.' },
    ],
  };
  return {
    title: '서장 · 쫓겨난 장교', latin: 'Lisboa, MDXXII', art: 'ra-belem',
    lines: [
      { who: null, text: '1522년 봄, 리스본. 벨렝의 탑 아래로 함대가 줄지어 떠난다. 그 대열에 라파엘의 자리는 없다.' },
      { who: '멘데스', text: '함장님, 궁정에서 사략 허가장이 나왔습니다. 해군은 버렸어도 왕실은 우리 칼이 아쉬운 모양이지요.' },
      { who: '라파엘', text: '해군이 아니라 내가 그들을 버린 거야, 티아구. 무고한 어선을 불태우라는 명령을 따를 순 없었으니까.' },
      { who: '멘데스', text: '3년 전 형님의 산타 클라라를 삼킨 "검은 돛" 말입니다. 바르텔이라는 놈이 아직 이 바다 어딘가에 있다고들 합니다.' },
      { who: '라파엘', text: '서두르진 않겠다. 해적을 하나씩 바다에 묻다 보면, 바다가 놈을 내 앞에 데려다줄 테니까.' },
      { who: null, text: '해적 함대를 격파해 명성을 쌓아라. 지도 위의 함대를 누르면 정보를 보고 공격할 수 있다.' },
    ],
  };
}

function enterStep() { current()?.enter?.(); }
/** A port the story sends the captain to goes on the chart, so it can be chosen as a destination. */
function knowTarget(st: Step) {
  const pid = st.target?.()?.port;
  if (pid && !G.knownPorts.includes(pid)) { G.knownPorts.push(pid); reveal(PORT[pid].lon, PORT[pid].lat, 1.2); }
}

export function storyCheck(trigger: string) {
  if (!G || G.ended) return;
  if (G.chapter < 1) { G.chapter = 1; G.flags.step = 0; G.flags.storyV = STORY_VERSION; enterStep(); }
  for (let guard = 0; guard < 8; guard++) {
    const st = current();
    if (!st) break;
    st.ensure?.();
    knowTarget(st);
    if (!st.done(trigger)) break;
    st.finish?.();
    const sc = st.scene?.();
    if (sc) log(`이야기: ${sc.title}`, 'story');
    if (st.ending) { if (sc) play(sc); ending(); break; }
    const chapters = STORIES[G.hero];
    if (stepIndex() + 1 < chapters[G.chapter - 1].steps.length) G.flags.step = stepIndex() + 1;
    else { G.chapter += 1; G.flags.step = 0; }
    if (sc) play(sc);
    if (G.chapter > chapters.length) break;
    enterStep();
  }
  emit();
}

/** Older saves: put the captain at the equivalent point of the current stories. */
export function migrateStory(g: GameState) {
  const v = (g.flags.storyV as number) || 1;
  if (v >= STORY_VERSION) return;
  g.flags.storyV = STORY_VERSION;
  if (v < 2) migrateV1(g);
  // v3: Thomas's third chapter gained a first step (Malindi); a save already in it keeps its place after it.
  if (g.hero === 'thomas' && !g.ended) {
    if (g.chapter === 3) g.flags.step = 1;
    if (g.chapter >= 2 && !g.flags.patron) g.flags.patron = PATRON;
  }
}
function migrateV1(g: GameState) {
  g.flags.step = 0;
  if (g.ended || g.chapter < 1) return;
  const c = g.chapter;
  if (g.hero === 'elena') g.chapter = c >= 3 ? 5 : c === 2 ? 3 : 1;
  if (g.hero === 'thomas') {
    if (c >= 3) { g.chapter = 4; g.flags.step = 1; g.flags.lonBase = 0; } else if (c === 2) g.chapter = 3;
  }
  if (g.hero === 'rafael') {
    if (c >= 3) {
      g.chapter = 4;
      for (const f of g.npc) if (f.kind === 'boss') { f.story = 'bartel'; f.home = f.home ?? BARTEL.home; }
    } else if (c === 2) g.chapter = 2;
  }
  if (g.hero === 'elena' && g.chapter === 3) { g.flags.step = 1; g.flags.cloveBase = 0; }
  g.hints = g.hints.filter((h) => h !== '__bartel');
}

function ending() {
  if (G.ended) return;
  G.ended = true;
  log('이야기의 끝에 다다랐다. 그러나 항해는 계속된다.', 'story');
  const lines: Line[] = G.hero === 'elena' ? [
    { who: null, text: '1년 뒤, 베네치아 대운하. 로레단 저택의 창고마다 세상 끝에서 온 물건이 가득하다.' },
    { who: '조반니', text: '알렉산드리아, 리스본, 말라카까지… 로레단의 깃발이 걸린 상관이 바다를 잇고 있습니다. 호위는 포르투갈의 소자 제독이 맡아 주시고요.' },
    { who: null, text: '총독궁 회랑에는 런던의 토머스 렌이 완성한 세계 해도가 걸렸다. 한쪽 귀퉁이에 작은 글씨가 있다. "로레단 가의 후원으로."' },
    { who: '엘레나', text: '아버지, 보고 계세요? 바다에서 잃은 걸 바다에서 되찾았어요.' },
    { who: null, text: '공화국은 그녀를 "바다의 상인"이라 불렀다. 로레단 가의 이름은 리알토의 돌에 새겨졌다.' },
  ] : G.hero === 'thomas' ? [
    { who: null, text: '런던, 화이트홀. 동쪽 절반과 서쪽 절반이 하나로 이어진 세계 해도가 국왕 앞에 펼쳐졌다.' },
    { who: '하트', text: '서쪽으로 떠나 동쪽에서 돌아오다니. 자네 스승도 하늘에서 웃고 계실 걸세.' },
    { who: null, text: '해도 오른쪽 아래에는 세 사람의 이름이 적혔다. 해도를 되찾아 준 리스본의 라파엘 소자, 항해를 후원한 베네치아의 엘레나 로레단, 그리고 에드먼드 그레이브스.' },
    { who: '토머스', text: '해도는 완성됐지만 바다는 아직 끝나지 않았어요. 여백은 언제나 다시 생기니까요.' },
    { who: null, text: '토머스 렌의 해도는 이후 백 년 동안 항해자들의 길잡이가 되었다.' },
  ] : [
    { who: null, text: '리스본, 벨렝의 부두. 라파엘은 가죽 통 하나를 젊은 잉글랜드인에게 건넸다.' },
    { who: '토머스', text: '스승님의 해도… 약속을 지키셨군요. 이 해도에 당신 이름을 꼭 적겠습니다.' },
    { who: '멘데스', text: '끝났습니다, 함장님. 형님도 이제 편히 쉬실 겁니다.' },
    { who: '라파엘', text: '끝난 건 복수뿐이야, 티아구. 바다는 아직 넓다.' },
    { who: null, text: '국왕은 라파엘을 해군 제독으로 복권시켰다. 그러나 그는 끝내 사략선의 갑판을 떠나지 않았고, 로레단 가의 상선은 언제나 그의 깃발 아래 안전했다고 전해진다.' },
  ];
  play({ title: '종장', latin: 'Finis Coronat Opus', art: `${G.hero === 'elena' ? 'el' : G.hero === 'thomas' ? 'th' : 'ra'}-ending`, lines, ending: true });
}

export function play(s: Scene) { openModal('scene', s); }
