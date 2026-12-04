import type { CannonType, ShipType } from '../types';

export const SHIP_TYPES: ShipType[] = [
  { id: 'barca', name: '바르카', latin: 'Barca', hp: 42, crewMin: 6, crewMax: 22, cap: 60, guns: 4, speed: 6.2, agility: 8, rig: 'lateen', price: 1800, regions: [0, 1, 2, 3, 4, 11, 12, 13], minSize: 1, desc: '연안을 오가는 작은 돛배. 싸고 다루기 쉽지만 대양에서는 위태롭다.' },
  { id: 'caravel', name: '카라벨', latin: 'Caravela Latina', hp: 72, crewMin: 10, crewMax: 40, cap: 120, guns: 8, speed: 7.2, agility: 9, rig: 'lateen', price: 5200, regions: [1, 2, 4, 11, 13], minSize: 1, desc: '삼각돛을 단 날렵한 탐험선. 맞바람을 거슬러 오르는 데 능하다.' },
  { id: 'redonda', name: '카라벨 레돈다', latin: 'Caravela Redonda', hp: 88, crewMin: 12, crewMax: 52, cap: 150, guns: 12, speed: 7.6, agility: 7, rig: 'mixed', price: 8400, regions: [1, 2, 11], minSize: 2, desc: '앞돛대에 사각돛을 더한 카라벨. 순풍과 역풍 모두에 고르게 강하다.' },
  { id: 'pinnace', name: '피니스', latin: 'Pinnace', hp: 78, crewMin: 14, crewMax: 56, cap: 135, guns: 12, speed: 8.0, agility: 9, rig: 'square', price: 11000, regions: [0, 1], minSize: 2, desc: '북해의 빠른 소형 범선. 정찰과 탐사, 추격에 쓰인다.' },
  { id: 'cog', name: '코그', latin: 'Cogge', hp: 100, crewMin: 14, crewMax: 55, cap: 300, guns: 8, speed: 5.1, agility: 3, rig: 'square', price: 8800, regions: [0, 3], minSize: 1, desc: '둥글고 깊은 선체의 화물선. 느리지만 짐을 많이 싣는다.' },
  { id: 'nau', name: '나우', latin: 'Nau', hp: 145, crewMin: 24, crewMax: 120, cap: 380, guns: 18, speed: 6.4, agility: 4, rig: 'square', price: 18500, regions: [0, 1, 2, 3, 7], minSize: 2, desc: '높은 선루를 가진 대양 상선. 인도 항로의 주력이다.' },
  { id: 'carrack', name: '캐럭', latin: 'Carraca', hp: 235, crewMin: 50, crewMax: 220, cap: 660, guns: 28, speed: 5.8, agility: 3, rig: 'square', price: 42000, regions: [0, 1, 2, 3, 7], minSize: 3, desc: '거대한 선체의 무장 상선. 바다 위의 성채라 불린다.' },
  { id: 'galleon', name: '갤리온', latin: 'Galeón', hp: 265, crewMin: 60, crewMax: 260, cap: 560, guns: 40, speed: 6.8, agility: 5, rig: 'square', price: 60000, regions: [0, 1, 11], minSize: 3, desc: '낮고 긴 선체의 신형 전열선. 화력과 항해 성능을 함께 갖췄다.' },
  { id: 'galley', name: '갤리', latin: 'Galea', hp: 110, crewMin: 120, crewMax: 260, cap: 110, guns: 6, speed: 6.0, agility: 9, rig: 'oar', price: 15000, regions: [2, 3], minSize: 2, desc: '수많은 노꾼이 젓는 지중해의 전투선. 바람과 무관하게 움직인다.' },
  { id: 'galleass', name: '갈레아스', latin: 'Galeazza', hp: 195, crewMin: 200, crewMax: 400, cap: 260, guns: 32, speed: 5.3, agility: 4, rig: 'oar', price: 38000, regions: [3], minSize: 3, desc: '노와 돛을 함께 쓰는 거대 전함. 베네치아 조병창만이 만든다.', only: ['venice'] },
  { id: 'dhow', name: '다우', latin: 'Dhow', hp: 64, crewMin: 8, crewMax: 36, cap: 130, guns: 4, speed: 7.0, agility: 8, rig: 'lateen', price: 4200, regions: [5, 6, 7], minSize: 1, desc: '계절풍을 타는 인도양의 삼각돛배. 못 없이 야자 끈으로 판재를 엮었다.' },
  { id: 'baghla', name: '바글라', latin: 'Baghlah', hp: 150, crewMin: 25, crewMax: 110, cap: 380, guns: 14, speed: 6.6, agility: 5, rig: 'lateen', price: 20000, regions: [6, 7], minSize: 2, desc: '큰 선미루를 가진 아라비아의 대형 다우. 먼 교역에 쓰인다.' },
  { id: 'junk', name: '정크', latin: 'Junco', hp: 125, crewMin: 20, crewMax: 90, cap: 330, guns: 12, speed: 6.3, agility: 5, rig: 'mixed', price: 14500, regions: [8, 10], minSize: 2, desc: '대나무 살을 넣은 돛과 칸막이 선창을 가진 튼튼한 배.' },
  { id: 'fuchuan', name: '복선', latin: 'Fuchuan', hp: 205, crewMin: 60, crewMax: 200, cap: 560, guns: 24, speed: 5.8, agility: 3, rig: 'mixed', price: 36000, regions: [10], minSize: 3, desc: '푸젠의 대형 정크. 높은 선루와 단단한 선체로 해적을 물리친다.' },
];
export const SHIP: Record<string, ShipType> = Object.fromEntries(SHIP_TYPES.map((s) => [s.id, s]));

export const CANNONS: CannonType[] = [
  { id: 'falconet', name: '팔코넷', dmg: 1.0, range: 3, price: 110, weight: 1 },
  { id: 'saker', name: '세이커', dmg: 1.45, range: 4, price: 240, weight: 2 },
  { id: 'culverin', name: '컬버린', dmg: 1.8, range: 5, price: 460, weight: 3 },
  { id: 'cannon', name: '대포', dmg: 2.6, range: 3, price: 640, weight: 4 },
];
export const CANNON: Record<string, CannonType> = Object.fromEntries(CANNONS.map((c) => [c.id, c]));

// Ship names offered when buying
export const SHIP_NAMES = [
  '산타 마리아', '보아 에스페란사', '레알', '산 가브리엘', '플로르 데 라 마르', '그레이스', '머메이드', '펠리시타',
  '라 스펠라', '포르투나', '알바', '노르트슈테른', '성 니콜라스', '빅토리아', '콘셉시온', '에스트렐라', '라 로사',
  '알바트로스', '세레나', '파이살', '바람의 딸', '북극성', '해오름', '산 조르조', '아우로라', '마르가리타',
];
