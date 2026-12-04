// Protagonist chapters. Each chapter has a goal, a check and a scene.
import { G, openModal, emit } from '../store';
import { PORT } from '../data/ports';
import { HERO } from '../data/people';
import { addFame, log } from './progress';
import { spawnFleet } from './npc';
import { isFriendlyPort } from '../rules';

export interface Line { who: string | null; text: string }
export interface Scene { title: string; latin: string; lines: Line[]; ending?: boolean }

const H = () => HERO[G.hero].name.split(' ')[0];

export function chapterGoal(): { title: string; text: string; progress?: [number, number] } {
  const c = G.chapter;
  if (G.hero === 'elena') {
    if (c <= 1) return { title: '제1장 · 빚의 무게', text: `베네치아 은행에서 가문의 빚을 모두 갚아라. 기한 ${due()}.`, progress: [20000 - ((G.flags.debt as number) ?? 0), 20000] };
    if (c === 2) return { title: '제2장 · 향료의 길', text: '말루쿠 제도의 정향 50상자를 베네치아로 가져와 팔아라.', progress: [Math.min(50, (G.flags.cloveVenice as number) || 0), 50] };
    if (c === 3) return { title: '제3장 · 공화국의 별', text: '총자산 30만 두카트를 모으고, 투자로 우호 항구 3곳을 확보하라.', progress: [Math.min(300000, G.gold + G.deposit), 300000] };
  }
  if (G.hero === 'thomas') {
    const f = Object.keys(G.found).length;
    if (c <= 1) return { title: '제1장 · 미완의 해도', text: '발견물 5건을 찾아 런던 궁정에 보고하라.', progress: [Math.min(5, reportedCount()), 5] };
    if (c === 2) return { title: '제2장 · 여백의 메모', text: '발견물 15건을 모으고 인도의 항구에 닻을 내려라.', progress: [Math.min(15, f), 15] };
    if (c === 3) return { title: '제3장 · 둥근 세계', text: '지구를 한 바퀴 돌아 런던에 돌아오라. (발견물 25건 이상)', progress: [Math.min(360, Math.abs((G.flags.lonAcc as number) || 0)), 360] };
  }
  if (G.hero === 'rafael') {
    if (c <= 1) return { title: '제1장 · 사략의 깃발', text: '해적 함대 3개를 격파하라.', progress: [Math.min(3, G.tally.pirates), 3] };
    if (c === 2) return { title: '제2장 · 검은 돛의 그림자', text: '전투 명성 1,200을 쌓아 바르텔의 행방을 알아내라.', progress: [Math.min(1200, G.fame.battle), 1200] };
    if (c === 3) return { title: '제3장 · 최후의 해전', text: '카보베르데 남쪽 바다의 "검은 돛" 바르텔 함대를 격파하라.' };
  }
  return { title: '자유 항해', text: '바다는 아직 넓다. 원하는 대로 항해하라.' };
}

function due() { const d = G.flags.debtDue as number; if (!d) return ''; const y = 1522 + Math.floor(d / 365.25); return `${y}년 말`; }
function reportedCount() { return Object.values(G.found).filter((v) => v.reported).length; }
function alliedCount() { return Object.keys(G.ports).filter((pid) => !PORT[pid].nation && isFriendlyPort(pid)).length; }

export function prologue(): Scene {
  if (G.hero === 'elena') return {
    title: '서장 · 석호의 아침', latin: 'Venetiae, MDXXII',
    lines: [
      { who: null, text: '1522년 봄, 베네치아. 안개 낀 운하 위로 종소리가 번진다.' },
      { who: '조반니', text: '아가씨, 채권단이 다녀갔습니다. 이만 두카트. 1524년이 끝나기 전에 갚지 못하면 저택과 상호를 넘기라는군요.' },
      { who: H(), text: '아버지의 선단은 바다에 잠겼고, 남은 건 저 낡은 코그 한 척뿐이네요.' },
      { who: '조반니', text: '코그는 느려도 짐은 많이 싣습니다. 싸게 사서 비싸게 파는 것, 로레단 가는 언제나 그렇게 일어섰지요.' },
      { who: H(), text: '좋아요. 장부를 펴요, 조반니. 오늘부터 이 집의 운명은 바다 위에서 셈하겠어요.' },
      { who: null, text: '시장에서 물건을 사서 시세가 높은 항구에 팔아라. 같은 지역보다 먼 지역일수록 값이 크게 뛴다.' },
    ],
  };
  if (G.hero === 'thomas') return {
    title: '서장 · 스승의 유품', latin: 'Londinium, MDXXII',
    lines: [
      { who: null, text: '1522년 봄, 런던. 템스 강변의 작은 공방에 촛불이 흔들린다.' },
      { who: '하트', text: '선생님이 남기신 건 이 해도 한 장뿐이네. 반은 그렸고, 반은 텅 비었지.' },
      { who: H(), text: '여백마다 메모가 있어요. "남쪽 바다 너머의 문", "얼음과 불의 섬"… 선생님은 무엇을 보셨던 걸까요.' },
      { who: '하트', text: '보지 못했으니 적어 두신 걸세. 이제 자네 눈으로 채울 차례야.' },
      { who: H(), text: '피니스는 빠르고, 망원경도 있어요. 세상의 끝까지 가서 이 해도를 완성하겠습니다.' },
      { who: null, text: '발견물 근처에 가면 오른쪽의 "탐색"이 빛난다. 찾은 것은 자국 항구의 총독부에 보고하라.' },
    ],
  };
  return {
    title: '서장 · 쫓겨난 장교', latin: 'Lisboa, MDXXII',
    lines: [
      { who: null, text: '1522년 봄, 리스본. 벨렝의 탑 아래로 함대가 줄지어 떠난다. 그 대열에 라파엘의 자리는 없다.' },
      { who: '멘데스', text: '함장님, 궁정에서 사략 허가장이 나왔습니다. 해군은 버렸어도 왕실은 우리 칼이 아쉬운 모양이지요.' },
      { who: H(), text: '해군이 아니라 내가 그들을 버린 거야, 티아구. 무고한 어선을 불태우라는 명령을 따를 순 없었으니까.' },
      { who: '멘데스', text: '그리고… 바르텔의 검은 돛을 아조레스 근처에서 봤다는 어부가 있습니다.' },
      { who: H(), text: '형의 배를 가라앉힌 놈. 서두르진 않겠다. 바다가 그놈을 내 앞에 데려다줄 때까지 칼을 갈아 두지.' },
      { who: null, text: '해적 함대를 격파해 명성을 쌓아라. 지도 위의 함대를 누르면 정보를 볼 수 있다.' },
    ],
  };
}

export function storyCheck(trigger: string) {
  if (!G || G.ended) return;
  if (G.chapter === 0) G.chapter = 1;
  const at = G.at.port;
  if (G.hero === 'elena') {
    const debt = (G.flags.debt as number) ?? 0;
    if (G.chapter === 1 && debt > 0 && G.day > (G.flags.debtDue as number) && !G.flags.debtLate) {
      G.flags.debtLate = 1;
      G.flags.debt = Math.round(debt * 1.3);
      G.flags.debtDue = (G.flags.debtDue as number) + 365;
      play({ title: '채권단의 방문', latin: 'Creditores', lines: [
        { who: null, text: '기한이 지났다. 검은 옷의 채권단 대리인이 로레단 저택의 문을 두드렸다.' },
        { who: '대리인', text: '공화국의 법은 자비롭지 않습니다만, 저희는 장사꾼입니다. 이자를 얹어 1년을 더 드리지요.' },
        { who: H(), text: '…반드시 갚겠어요. 이자까지 전부.' },
      ] });
    }
    if (G.chapter === 1 && debt <= 0) {
      G.chapter = 2; addFame('trade', 150);
      play({ title: '빚을 갚은 날', latin: 'Debitum Solutum', lines: [
        { who: null, text: '은행 창구에서 마지막 금화가 저울에 올랐다. 서기가 장부에 굵은 줄을 긋는다.' },
        { who: '조반니', text: '아가씨… 아니, 이제 로레단 가의 당주시군요.' },
        { who: H(), text: '빚은 끝났지만 이제 시작이에요. 포르투갈 사람들이 희망봉을 돌아 후추를 실어 나르는 동안, 베네치아는 알렉산드리아만 바라보고 있잖아요.' },
        { who: '조반니', text: '정향이 나는 말루쿠 제도까지 직접 가시겠다는 겁니까? 세상 반대편입니다.' },
        { who: H(), text: '그러니까 가야죠. 정향 50상자를 리알토에 내려놓으면, 아무도 로레단을 무시하지 못할 거예요.' },
      ] });
    }
    if (G.chapter === 2 && ((G.flags.cloveVenice as number) || 0) >= 50) {
      G.chapter = 3; addFame('trade', 400);
      play({ title: '정향의 귀환', latin: 'Caryophyllum', lines: [
        { who: null, text: '리알토 시장에 정향 향이 진동한다. 상인들이 몰려들어 로레단의 창고를 기웃거린다.' },
        { who: '조반니', text: '총독 각하께서 만찬에 초대하셨습니다. 십인 위원회도 아가씨 이름을 입에 올리고요.' },
        { who: H(), text: '이제 하나만 남았어요. 이 도시 누구도 넘볼 수 없는 상가. 각지의 항구에 우리 상관을 세우는 거예요.' },
      ] });
    }
    if (G.chapter === 3 && G.gold + G.deposit >= 300000 && alliedCount() >= 3) ending();
  }
  if (G.hero === 'thomas') {
    const f = Object.keys(G.found).length;
    if (G.chapter === 1 && reportedCount() >= 5 && at === 'london' && trigger === 'report') {
      G.chapter = 2; G.gold += 5000; if (!G.items.includes('quadrant')) G.items.push('quadrant');
      play({ title: '왕실의 후원', latin: 'Patronus Regius', lines: [
        { who: null, text: '화이트홀 궁. 국왕 앞에 펼쳐진 해도 위로 새로 그린 해안선이 반짝인다.' },
        { who: '궁정 대신', text: '폐하께서 기뻐하신다. 5천 두카트와 왕실 천문관의 사분의를 하사하노라.' },
        { who: H(), text: '감사합니다. 그런데 스승님의 메모 중 하나가 마음에 걸립니다. "인도의 별 아래에서 다음 장을 펼쳐라."' },
        { who: '하트', text: '인도라… 희망봉을 돌아야 하네. 젊은 친구, 진짜 바다는 지금부터야.' },
      ] });
    }
    if (G.chapter === 2 && f >= 15 && G.tally.visited.some((p) => PORT[p].region === 7)) {
      G.chapter = 3; addFame('explore', 300);
      for (const id of ['magellan', 'moai', 'galapagos']) if (!G.hints.includes(id) && !G.found[id]) G.hints.push(id);
      play({ title: '여백의 메모', latin: 'Marginalia', lines: [
        { who: null, text: '인도의 밤하늘 아래, 토머스는 해도 뒷면에 비친 촛불 그림자에서 숨은 글씨를 발견했다.' },
        { who: H(), text: '"세상은 둥글다. 서쪽으로 간 자가 동쪽에서 돌아온다. 남쪽 대륙 끝의 문을 지나라."' },
        { who: '하트', text: '한 해 전 에스파냐 배 한 척이 세상을 돌아 돌아왔다는 소문은 들었네. 거의 모두 죽었다지.' },
        { who: H(), text: '그래도 돌아왔잖아요. 이 해도의 마지막 여백은 지구 한 바퀴예요.' },
      ] });
    }
    if (G.chapter === 3 && Math.abs((G.flags.lonAcc as number) || 0) >= 360 && at === 'london' && f >= 25) ending();
  }
  if (G.hero === 'rafael') {
    if (G.chapter === 1 && G.tally.pirates >= 3) {
      G.chapter = 2; addFame('battle', 150); G.gold += 3000;
      play({ title: '사략선장의 이름', latin: 'Corsarius', lines: [
        { who: null, text: '리스본 항구에 소문이 돈다. 해적을 셋이나 바다에 묻은 사략선이 있다고.' },
        { who: '멘데스', text: '해군 제독이 직접 포상금을 보냈습니다. 3천 두카트. 체면이 말이 아니겠군요.' },
        { who: H(), text: '돈은 배와 포에 쓰자. 바르텔은 아직 내 이름을 모른다. 알게 될 때쯤이면 늦었을 거야.' },
      ] });
    }
    if (G.chapter === 2 && G.fame.battle >= 1200) {
      G.chapter = 3;
      const f = spawnFleet('boss', -22, 11, { lon: -21.5, lat: 10.5, level: 8, name: '검은 돛', captain: '바르텔', questId: undefined });
      if (f) {
        (f as typeof f & { home: [number, number] }).home = [-21.5, 10.5];
        f.ships[0].name = '흑익호';
        f.ships[0].crew = Math.round(f.ships[0].crew * 1.2);
        f.ships[0].guns += 8;
      }
      G.hints.push('__bartel');
      play({ title: '검은 돛의 그림자', latin: 'Vela Nigra', lines: [
        { who: null, text: '포로로 잡은 해적 하나가 목숨을 구걸하며 입을 열었다.' },
        { who: '포로', text: '바르텔 두목은… 카보베르데 남쪽 바다에서 노예선과 금 운반선을 노립니다. 검은 돛 세 척, 대포가 많아요.' },
        { who: H(), text: '형의 배도 그 바다에서 사라졌지. 티아구, 포탄과 화약을 실어라. 끝을 낼 때다.' },
        { who: '멘데스', text: '물과 식량도 넉넉히요. 놈들은 도망치는 법을 압니다. 우리도 쫓는 법을 알고요.' },
      ] });
    }
    if (G.chapter === 3 && G.flags.bartelDefeated) ending();
  }
  emit();
}

function ending() {
  if (G.ended) return;
  G.ended = true;
  log('이야기의 끝에 다다랐다. 그러나 항해는 계속된다.', 'story');
  const lines: Line[] = G.hero === 'elena' ? [
    { who: null, text: '1년 뒤, 베네치아 대운하. 로레단 저택의 창고마다 세상 끝에서 온 물건이 가득하다.' },
    { who: '조반니', text: '알렉산드리아, 리스본, 말라카까지… 로레단의 깃발이 걸린 상관이 바다를 잇고 있습니다.' },
    { who: H(), text: '아버지, 보고 계세요? 바다에서 잃은 걸 바다에서 되찾았어요.' },
    { who: null, text: '공화국은 그녀를 "바다의 상인"이라 불렀다. 로레단 가의 이름은 리알토의 돌에 새겨졌다.' },
  ] : G.hero === 'thomas' ? [
    { who: null, text: '런던, 화이트홀. 마침내 완성된 세계 해도가 국왕 앞에 펼쳐졌다.' },
    { who: '하트', text: '서쪽으로 떠나 동쪽에서 돌아오다니. 자네 스승도 하늘에서 웃고 계실 걸세.' },
    { who: H(), text: '해도는 완성됐지만 바다는 아직 끝나지 않았어요. 여백은 언제나 다시 생기니까요.' },
    { who: null, text: '토머스 렌의 해도는 이후 백 년 동안 항해자들의 길잡이가 되었다.' },
  ] : [
    { who: null, text: '검은 돛이 불길 속에 가라앉는다. 바르텔의 깃발이 바다 위에 떠올랐다가 사라졌다.' },
    { who: '멘데스', text: '끝났습니다, 함장님. 형님도 이제 편히 쉬실 겁니다.' },
    { who: H(), text: '…돌아가자, 티아구. 리스본으로.' },
    { who: null, text: '국왕은 라파엘을 해군 제독으로 복권시켰다. 그러나 그는 끝내 사략선의 갑판을 떠나지 않았다고 전해진다.' },
  ];
  play({ title: '종장', latin: 'Finis Coronat Opus', lines, ending: true });
}

export function play(s: Scene) { openModal('scene', s); }
