import type { HeroId, ItemDef, NationId, OfficerDef, Stats } from '../types';

const S = (lead: number, sea: number, trade: number, know: number, valor: number, gun: number): Stats => ({ lead, sea, trade, know, valor, gun });

export const STAT_NAMES: Record<keyof Stats, string> = {
  lead: '통솔', sea: '항해', trade: '교섭', know: '학식', valor: '무용', gun: '포술',
};
export const STAT_HINT: Record<keyof Stats, string> = {
  lead: '사기·접현전',
  sea: '속도·폭풍 회피',
  trade: '매매 가격',
  know: '발견·탐사',
  valor: '일기토·접현전',
  gun: '포격 피해',
};

export interface HeroDef {
  id: HeroId; name: string; latin: string; age: number; nation: NationId; port: string; title: string; motto: string;
  stats: Stats; gold: number; ship: { type: string; name: string; guns: number; cannon: string }; crew: number; officer: string;
  pitch: string; goal: string; reveal: [number, number, number, number][]; difficulty: string;
}

export const HEROES: HeroDef[] = [
  {
    id: 'elena', name: '엘레나 로레단', latin: 'Elena Loredan', age: 24, nation: 'VEN', port: 'venice', title: '상인', motto: 'Fides et Merces',
    stats: S(52, 48, 84, 66, 38, 34), gold: 3000, ship: { type: 'cog', name: '라 스펠라', guns: 6, cannon: 'falconet' }, crew: 30, officer: 'barbaro',
    pitch: '3년 전 바다에서 선단과 아버지를 함께 잃은 베네치아 상가의 딸. 남은 것은 빚 문서와 낡은 코그 한 척뿐이다.',
    goal: '가문의 빚 2만 두카트를 갚고, 베네치아 제일의 상가를 일으켜라.',
    reveal: [[-12, 72, 42, 30], [26, 48, 50, 10]], difficulty: '교역 중심 · 입문 추천',
  },
  {
    id: 'thomas', name: '토머스 렌', latin: 'Thomas Wren', age: 21, nation: 'ENG', port: 'london', title: '탐험가', motto: 'Ultra Horizontem',
    stats: S(50, 72, 46, 82, 44, 40), gold: 2000, ship: { type: 'pinnace', name: '그레이스', guns: 8, cannon: 'saker' }, crew: 28, officer: 'hart',
    pitch: '스승인 왕실 지도 제작자가 미완의 세계 해도 한 장을 남기고 남쪽 바다에서 소식이 끊겼다. 여백에는 알 수 없는 메모가 가득하다.',
    goal: '세계의 경이를 찾아 해도를 채우고, 지구를 한 바퀴 돌아 런던으로 돌아와라.',
    reveal: [[-12, 72, 42, 30], [-26, 68, -12, 50]], difficulty: '탐험 중심 · 자유도 높음',
  },
  {
    id: 'rafael', name: '라파엘 소자', latin: 'Rafael Sousa', age: 29, nation: 'POR', port: 'lisbon', title: '사략선장', motto: 'Nec Pluribus Timor',
    stats: S(70, 58, 36, 40, 80, 74), gold: 1500, ship: { type: 'redonda', name: '산 가브리엘', guns: 12, cannon: 'saker' }, crew: 46, officer: 'mendes',
    pitch: '부당한 명령을 거부해 해군에서 쫓겨난 전직 장교. 3년 전 형의 배를 침몰시킨 "검은 돛"의 행방을 쫓고 있다.',
    goal: '왕실의 사략 허가를 받아 해적을 소탕하고, 검은 돛의 바르텔을 바다에서 끝장내라.',
    reveal: [[-12, 72, 42, 30], [-26, 30, 12, 0]], difficulty: '전투 중심 · 긴장감 높음',
  },
];
export const HERO: Record<HeroId, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h])) as Record<HeroId, HeroDef>;

export const OFFICERS: OfficerDef[] = [
  { id: 'barbaro', name: '조반니 바르바로', latin: 'Giovanni Barbaro', nation: 'VEN', port: 'venice', stats: S(40, 38, 78, 70, 26, 20), wage: 0, fame: 0, bio: '로레단 가의 늙은 회계사. 주판알보다 빠르게 이문을 셈한다.' },
  { id: 'hart', name: '니컬러스 하트', latin: 'Nicholas Hart', nation: 'ENG', port: 'london', stats: S(48, 76, 34, 58, 40, 36), wage: 0, fame: 0, bio: '북해와 아이슬란드 어장을 수십 년 오간 도선사. 말수가 적다.' },
  { id: 'mendes', name: '티아구 멘데스', latin: 'Tiago Mendes', nation: 'POR', port: 'lisbon', stats: S(66, 52, 30, 32, 74, 58), wage: 0, fame: 0, bio: '라파엘과 함께 해군을 떠난 갑판장. 칼과 의리 하나로 살아왔다.' },
  { id: 'vaz', name: '이네스 바스', latin: 'Inês Vaz', nation: 'POR', port: 'porto', stats: S(46, 72, 52, 60, 38, 40), wage: 70, fame: 0, bio: '도선사 집안의 딸. 해도를 읽는 눈이 누구보다 빠르다.' },
  { id: 'ortega', name: '마테오 오르테가', latin: 'Mateo Ortega', nation: 'ESP', port: 'seville', stats: S(58, 50, 40, 36, 68, 76), wage: 90, fame: 150, bio: '레반테에서 이름을 날린 포수. 화약 냄새를 향수처럼 여긴다.' },
  { id: 'dubois', name: '앙리 뒤부아', latin: 'Henri Dubois', nation: 'FRA', port: 'nantes', stats: S(44, 46, 74, 54, 36, 30), wage: 80, fame: 100, bio: '소금과 포도주로 돈을 번 상인. 사람 보는 눈이 매섭다.' },
  { id: 'ferrante', name: '루치아 페란테', latin: 'Lucia Ferrante', nation: null, port: 'genoa', stats: S(54, 66, 64, 72, 42, 44), wage: 110, fame: 300, bio: '제노바 은행가의 조카. 항해술과 천문학을 독학했다.' },
  { id: 'kemal', name: '케말 레이스', latin: 'Kemal Reis', nation: 'OTT', port: 'algiers', stats: S(72, 74, 30, 46, 78, 70), wage: 160, fame: 900, bio: '바르바리 해안 출신의 노련한 선장. 누구의 깃발 아래서든 이겨 왔다.' },
  { id: 'brandt', name: '오토 브란트', latin: 'Otto Brandt', nation: 'HAN', port: 'lubeck', stats: S(62, 60, 58, 44, 60, 52), wage: 100, fame: 250, bio: '한자 상선의 전직 선장. 북방 항로와 상관 사정에 밝다.' },
  { id: 'greene', name: '에드워드 그린', latin: 'Edward Greene', nation: 'ENG', port: 'plymouth', stats: S(60, 64, 34, 40, 66, 72), wage: 95, fame: 200, bio: '플리머스 출신 포술장. 파도 위에서도 과녁을 맞힌다.' },
  { id: 'ana', name: '아나 피게이라', latin: 'Ana Figueira', nation: 'POR', port: 'goa', stats: S(50, 58, 70, 74, 36, 34), wage: 140, fame: 800, bio: '고아에서 태어난 통역관. 여섯 개 언어로 흥정한다.' },
  { id: 'rashid', name: '라시드 이븐 마지드', latin: 'Rashid ibn Majid', nation: null, port: 'malindi', stats: S(48, 88, 46, 80, 34, 28), wage: 180, fame: 1200, bio: '인도양의 별자리를 손바닥처럼 아는 도선사. 이름난 항해서의 후손이라 한다.' },
  { id: 'chen', name: '천 웨이', latin: 'Chen Wei', nation: null, port: 'quanzhou', stats: S(56, 66, 76, 64, 50, 46), wage: 170, fame: 1500, bio: '해금령을 피해 바다를 누비는 상인. 남중국해의 섬마다 친구가 있다.' },
  { id: 'saya', name: '이마이 사야', latin: 'Imai Saya', nation: null, port: 'sakai', stats: S(58, 50, 66, 58, 82, 48), wage: 190, fame: 2000, bio: '사카이 상가의 딸이자 검술가. 거래도 칼도 망설임이 없다.' },
  { id: 'mendoza', name: '디에고 멘도사', latin: 'Diego Mendoza', nation: 'ESP', port: 'havana', stats: S(70, 62, 44, 40, 72, 66), wage: 150, fame: 1000, bio: '신대륙 정복 전쟁의 생존자. 그때 이야기는 결코 하지 않는다.' },
  { id: 'tupa', name: '투파크', latin: 'Tupaq', nation: null, port: 'tumbes', stats: S(54, 60, 50, 86, 58, 30), wage: 120, fame: 1800, bio: '해안 제국의 기록관. 매듭 끈으로 별과 바다를 기록한다.' },
  { id: 'baek', name: '백무현', latin: 'Baek Muhyeon', nation: null, port: 'busan', stats: S(64, 70, 54, 62, 70, 64), wage: 170, fame: 1600, bio: '수군 출신의 포구 무관. 왜구와의 싸움에서 화포를 다뤘다.' },
  { id: 'nzinga', name: '음벰바 은징가', latin: 'Mbemba Nzinga', nation: null, port: 'mpinda', stats: S(66, 48, 60, 62, 70, 40), wage: 110, fame: 700, bio: '콩고 왕실의 사절. 포르투갈어와 라틴어를 유창하게 구사한다.' },
];
export const OFFICER: Record<string, OfficerDef> = Object.fromEntries(OFFICERS.map((o) => [o.id, o]));

export const ROLE_NAMES = { mate: '부선장', navigator: '항해장', purser: '회계장', gunner: '포술장' } as const;
export const ROLE_STAT = { mate: 'lead', navigator: 'sea', purser: 'trade', gunner: 'gun' } as const;
export const ROLE_HINT = { mate: '통솔: 사기 유지·접현전', navigator: '항해: 속도·폭풍', purser: '교섭: 매매 가격', gunner: '포술: 포격 피해' } as const;

export const ITEMS: ItemDef[] = [
  { id: 'spyglass', name: '망원경', price: 1800, desc: '시야가 넓어지고, 근처의 발견물을 찾기 쉬워진다.', regions: [0, 1, 2, 3], kind: 'tool' },
  { id: 'quadrant', name: '사분의', price: 3200, desc: '천측으로 위치를 바로잡아 항해 속도가 6% 오른다.', regions: [1, 2, 3, 6], kind: 'tool' },
  { id: 'lime', name: '라임즙 통', price: 900, desc: '오랜 항해에서 괴혈병을 막아 준다.', regions: [1, 2, 4, 7, 11], kind: 'tool' },
  { id: 'cat', name: '배 고양이', price: 300, desc: '쥐 떼가 식량을 축내지 못하게 한다.', regions: [0, 1, 2, 3, 6, 7, 10], kind: 'charm' },
  { id: 'medicine', name: '약상자', price: 1400, desc: '열병과 역병이 돌 때 선원의 희생을 줄인다.', regions: [2, 3, 6, 7], kind: 'tool' },
  { id: 'medal', name: '성 니콜라스 메달', price: 2400, desc: '선원의 수호성인. 폭풍 피해를 30% 줄인다.', regions: [1, 2, 3], kind: 'charm' },
  { id: 'saber', name: '다마스쿠스 검', price: 5200, desc: '물결무늬 강철 검. 일기토 공격력이 오른다.', regions: [3, 6], kind: 'arms' },
  { id: 'cuirass', name: '강철 흉갑', price: 3800, desc: '일기토에서 받는 피해를 줄인다.', regions: [0, 1, 2], kind: 'arms' },
  { id: 'katana', name: '타치', price: 6800, desc: '사카이 장인이 벼린 휜 칼. 일기토 공격력이 크게 오른다.', regions: [10], kind: 'arms' },
  { id: 'chart_africa', name: '아프리카 연안 해도', price: 3500, desc: '아프리카 해안선 전체가 해도에 그려진다.', regions: [1, 4], kind: 'chart' },
  { id: 'chart_india', name: '인도양 해도', price: 6000, desc: '아라비아에서 실론까지의 바다가 그려진다.', regions: [5, 6, 7], kind: 'chart' },
  { id: 'chart_east', name: '동방 해도', price: 8000, desc: '말라카에서 중국, 일본까지의 바다가 그려진다.', regions: [7, 8], kind: 'chart' },
  { id: 'chart_west', name: '서인도 해도', price: 5500, desc: '카리브와 신대륙 해안이 그려진다.', regions: [1, 11], kind: 'chart' },
];
export const ITEM: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export const CHART_AREAS: Record<string, [number, number, number, number][]> = {
  chart_africa: [[-26, 36, 52, -38]],
  chart_india: [[32, 32, 82, -12]],
  chart_east: [[92, 42, 142, -10]],
  chart_west: [[-100, 32, -34, -10]],
};

// Pirate & navy captain names for encounters
export const PIRATE_NAMES = [
  '외눈 고메스', '붉은 아이샤', '뱀장어 피에로', '갈고리 핸슨', '살쾡이 무라드', '검은 수염의 이반', '안개 속의 리', '해골 마르탱',
  '은니 카를로스', '철갑 볼프', '바다표범 오웬', '독사 하미드', '창백한 유키', '쌍칼 디오구', '늑대 소렌',
];
