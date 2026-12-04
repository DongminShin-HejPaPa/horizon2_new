import type { PortDef } from '../types';

const P = (
  id: string, name: string, latin: string, lat: number, lon: number, nation: PortDef['nation'], culture: string,
  region: number, size: 1 | 2 | 3, sells: string[], desc: string, extra: Partial<PortDef> = {},
): PortDef => ({ id, name, latin, lat, lon, nation, culture, region, size, kind: 'port', sells, desc, ...extra });

const A = (id: string, name: string, latin: string, lat: number, lon: number, region: number, desc: string): PortDef =>
  ({ id, name, latin, lat, lon, nation: null, culture: '무인', region, size: 1, kind: 'anchorage', sells: [], desc });

export const PORTS: PortDef[] = [
  // ── 서유럽·대서양 (1)
  P('lisbon', '리스본', 'Lisboa', 38.69, -9.2, 'POR', '이베리아', 1, 3, ['wine', 'salt', 'oil', 'arms', 'sugar'], '테주 강 하구의 왕도. 인도에서 돌아온 배들이 부두를 메우고, 후추 냄새가 창고 거리에 배어 있다.', { capital: true, known: true }),
  P('porto', '포르투', 'Porto', 41.15, -8.7, 'POR', '이베리아', 1, 2, ['wine', 'linen', 'salt'], '도루 강을 따라 포도주 통이 내려오는 항구. 조선공들의 망치 소리가 끊이지 않는다.', { known: true }),
  P('seville', '세비야', 'Sevilla', 36.8, -6.38, 'ESP', '이베리아', 1, 3, ['wine', 'oil', 'wool', 'arms', 'salt'], '과달키비르 강을 거슬러 오르는 교역청의 도시. 신대륙으로 향하는 모든 허가가 이곳에서 나온다.', { capital: true, known: true }),
  P('funchal', '푼샬', 'Funchal', 32.63, -16.9, 'POR', '대서양 제도', 1, 1, ['sugar', 'wine'], '마데이라 섬의 사탕수수 항구. 절벽 위 계단식 밭이 바다까지 내려온다.', { known: true }),
  P('laspalmas', '라스팔마스', 'Las Palmas', 28.12, -15.4, 'ESP', '대서양 제도', 1, 2, ['sugar', 'wine', 'salt'], '카나리아 제도의 중계항. 서쪽 바다로 떠나는 배들의 마지막 보급지.', { known: true }),
  P('angra', '앙그라', 'Angra', 38.64, -27.2, 'POR', '대서양 제도', 1, 1, ['wheat', 'wine'], '아소르스 제도의 항구. 인도와 신대륙에서 돌아오는 배들이 숨을 고르는 곳.', { known: true }),
  P('nantes', '낭트', 'Nantes', 47.25, -2.25, 'FRA', '프랑스', 1, 2, ['wine', 'salt', 'linen', 'wheat'], '루아르 강 어귀의 상업 도시. 소금과 포도주를 실은 거룻배가 북쪽으로 오간다.', { known: true }),
  P('bordeaux', '보르도', 'Burdigala', 45.55, -1.1, 'FRA', '프랑스', 1, 2, ['wine', 'wheat'], '지롱드 강 하구. 붉은 포도주의 대부분이 이곳에서 잉글랜드로 실려 간다.', { known: true }),

  // ── 북유럽 (0)
  P('london', '런던', 'Londinium', 51.48, 0.55, 'ENG', '잉글랜드', 0, 3, ['woolcloth', 'wool', 'beer', 'arms', 'iron'], '템스 강의 왕도. 양모 상인 조합이 도시의 실권을 쥐고 있다.', { capital: true, known: true }),
  P('plymouth', '플리머스', 'Plymouth', 50.34, -4.15, 'ENG', '잉글랜드', 0, 2, ['wool', 'cod', 'beer'], '서쪽 바다를 향한 군항. 바다 사나이들의 선술집이 언덕마다 붙어 있다.', { known: true }),
  P('bristol', '브리스틀', 'Bristol', 51.5, -2.7, 'ENG', '잉글랜드', 0, 2, ['woolcloth', 'cod', 'iron'], '서쪽 대양의 어장을 아는 어부들의 항구. 대구와 소문이 함께 거래된다.', { known: true }),
  P('dublin', '더블린', 'Dublinum', 53.35, -6.1, 'ENG', '아일랜드', 0, 1, ['linen', 'cheese', 'beer'], '리피 강 어귀의 성곽 도시. 습한 바람과 리넨의 고장.', { known: true }),
  P('havre', '르아브르', 'Le Havre', 49.48, 0.05, 'FRA', '프랑스', 0, 2, ['linen', 'wheat', 'arms', 'wine'], '국왕의 명으로 막 세워진 새 항구. 갓 쌓은 성벽에서 회반죽 냄새가 난다.', { capital: true, known: true }),
  P('antwerp', '안트베르펜', 'Antverpia', 51.4, 3.9, 'ESP', '플랑드르', 0, 3, ['woolcloth', 'linen', 'arms', 'copper', 'cheese'], '스헬데 강의 거대한 시장. 유럽의 모든 화폐와 상품이 이 도시의 증권거래소를 지난다.', { known: true }),
  P('amsterdam', '암스테르담', 'Amstelodamum', 52.4, 4.75, 'ESP', '홀란트', 0, 2, ['cheese', 'beer', 'timber', 'cod'], '운하와 둑 위에 세운 도시. 발트해 곡물이 이곳 창고를 거쳐 남쪽으로 간다.', { known: true }),
  P('hamburg', '함부르크', 'Hamburgum', 53.85, 8.95, 'HAN', '한자', 0, 2, ['beer', 'copper', 'iron', 'linen'], '엘베 강 어귀의 한자 도시. 맥주 양조장이 수백에 이른다.', { known: true }),
  P('lubeck', '뤼베크', 'Lubeca', 54.0, 10.9, 'HAN', '한자', 0, 3, ['cod', 'salt', 'fur', 'timber', 'wheat'], '한자 동맹의 맹주. 일곱 개의 첨탑 아래에서 북해와 발트해의 교역이 결정된다.', { capital: true, known: true }),
  P('copenhagen', '코펜하겐', 'Hafnia', 55.68, 12.65, null, '덴마크', 0, 2, ['cod', 'wheat', 'cheese'], '외레순 해협의 관문. 지나는 모든 배가 왕에게 통행세를 낸다.', { known: true }),
  P('bergen', '베르겐', 'Bergae', 60.4, 5.15, null, '노르웨이', 0, 1, ['cod', 'fur', 'timber'], '피오르 깊숙한 곳의 목조 부두. 말린 대구가 산처럼 쌓여 있다.', { known: true }),
  P('stockholm', '스톡홀름', 'Holmia', 59.32, 18.3, null, '스웨덴', 0, 1, ['iron', 'copper', 'timber', 'fur'], '섬들 사이에 앉은 새 왕국의 도읍. 산에서 캐낸 구리와 철이 모인다.', { known: true }),
  P('danzig', '단치히', 'Gedanum', 54.4, 18.7, 'HAN', '한자', 0, 2, ['wheat', 'timber', 'fur'], '비스와 강의 곡물 항구. 폴란드 평원의 밀이 이곳에서 배에 오른다.', { known: true }),
  P('riga', '리가', 'Riga', 57.0, 24.0, 'HAN', '한자', 0, 1, ['fur', 'timber', 'wheat'], '모피와 밀랍의 항구. 동쪽 숲에서 온 상인들이 겨울 장을 연다.', { known: true }),

  // ── 서지중해 (2)
  P('malaga', '말라가', 'Malaca', 36.7, -4.42, 'ESP', '이베리아', 2, 2, ['wine', 'oil', 'sugar'], '지브롤터를 넘어선 첫 항구. 건포도와 달콤한 포도주로 이름났다.', { known: true }),
  P('valencia', '발렌시아', 'Valentia', 39.45, -0.3, 'ESP', '이베리아', 2, 2, ['rice', 'silk', 'oil', 'saffron'], '오렌지 과수원과 비단 직조의 도시. 무어인이 남긴 수로가 들판을 적신다.', { known: true }),
  P('barcelona', '바르셀로나', 'Barcino', 41.36, 2.2, 'ESP', '카탈루냐', 2, 3, ['woolcloth', 'arms', 'wine', 'oil'], '아라곤 왕관의 바다 관문. 해사 법전이 처음 쓰인 오래된 상업 도시.', { known: true }),
  P('marseille', '마르세유', 'Massilia', 43.28, 5.33, 'FRA', '프로방스', 2, 2, ['oil', 'wine', 'linen', 'arms'], '프랑스 남쪽의 오래된 항구. 레반트에서 오는 비단과 향료가 북쪽으로 오른다.', { known: true }),
  P('genoa', '제노바', 'Genua', 44.4, 8.92, null, '제노바', 2, 3, ['arms', 'linen', 'oil', 'glass'], '은행가와 선장의 공화국. 산 조르조 은행이 왕들에게 돈을 빌려준다.', { known: true }),
  P('naples', '나폴리', 'Neapolis', 40.83, 14.27, 'ESP', '이탈리아', 2, 2, ['wheat', 'silk', 'oil', 'wine'], '화산 아래의 붐비는 왕국 수도. 시장마다 노래가 흐른다.', { known: true }),
  P('palermo', '팔레르모', 'Panormus', 38.13, 13.38, 'ESP', '시칠리아', 2, 2, ['wheat', 'sugar', 'oil'], '시칠리아의 곡창 항구. 노르만과 아랍의 건축이 한 거리에 섞여 있다.', { known: true }),
  P('tunis', '튀니스', 'Tunes', 36.85, 10.3, null, '북아프리카', 2, 2, ['oil', 'carpet', 'wheat'], '하프스 왕조의 항구. 시장에는 사하라를 건너온 금 이야기가 돈다.', { known: true }),
  P('algiers', '알제', 'Algerium', 36.78, 3.07, 'OTT', '북아프리카', 2, 2, ['oil', 'carpet', 'arms'], '바르바리 해적의 본거지로 이름난 흰 도시. 술탄의 깃발이 막 올라갔다.', { known: true }),
  P('ceuta', '세우타', 'Septem', 35.9, -5.3, 'POR', '북아프리카', 2, 1, ['wheat', 'salt'], '해협 남쪽의 포르투갈 요새. 바다 건너 유럽이 손에 잡힐 듯 보인다.', { known: true }),

  // ── 동지중해 (3)
  P('venice', '베네치아', 'Venetiae', 45.4, 12.45, 'VEN', '베네치아', 3, 3, ['glass', 'woolcloth', 'silk', 'arms', 'saffron'], '석호 위의 공화국. 조병창에서는 하루에 갤리선 한 척이 진수된다고 한다.', { capital: true, known: true }),
  P('ragusa', '라구사', 'Ragusa', 42.63, 18.1, null, '달마티아', 3, 2, ['salt', 'wool', 'oil'], '성벽에 둘러싸인 작은 상업 공화국. 오스만과 베네치아 사이에서 교묘히 줄을 탄다.', { known: true }),
  P('candia', '칸디아', 'Candia', 35.35, 25.13, 'VEN', '크레타', 3, 2, ['wine', 'oil', 'cheese'], '크레타 섬의 베네치아 요새 도시. 달콤한 말바시아 포도주의 고향.', { known: true }),
  P('famagusta', '파마구스타', 'Famagusta', 35.12, 33.97, 'VEN', '키프로스', 3, 1, ['sugar', 'cotton', 'salt'], '키프로스의 성채 항구. 레반트로 가는 배들의 마지막 기독교 항구.', { known: true }),
  P('istanbul', '이스탄불', 'Constantinopolis', 41.0, 28.98, 'OTT', '오스만', 3, 3, ['carpet', 'silk', 'saffron', 'coffee', 'copper'], '두 대륙에 걸친 술탄의 도읍. 금각만에 정박한 배의 돛대가 숲을 이룬다.', { capital: true, known: true }),
  P('beirut', '베이루트', 'Berytus', 33.9, 35.48, 'OTT', '레반트', 3, 2, ['silk', 'cotton', 'saffron'], '레바논 산맥 아래의 항구. 다마스쿠스의 대상이 이곳까지 내려온다.', { known: true }),
  P('alexandria', '알렉산드리아', 'Alexandria', 31.2, 29.88, 'OTT', '이집트', 3, 3, ['pepper', 'cotton', 'wheat', 'incense', 'carpet'], '홍해를 건너온 향료가 지중해와 만나는 곳. 베네치아 상관이 오랫동안 이 교역을 쥐어 왔다.', { known: true }),
  P('kaffa', '카파', 'Theodosia', 45.03, 35.4, 'OTT', '흑해', 3, 1, ['wheat', 'fur', 'salt'], '흑해 북쪽의 옛 제노바 식민지. 초원의 모피와 곡물이 모인다.', { known: true }),

  // ── 서아프리카 (4)
  P('arguin', '아르긴', 'Arguim', 20.6, -16.45, 'POR', '사헬', 4, 1, ['gold', 'salt', 'ivory'], '사막과 바다가 만나는 섬 요새. 대상들이 사금과 소금을 바꾸러 온다.', { known: true }),
  P('cabo', '히베이라그란드', 'Ribeira Grande', 14.92, -23.62, 'POR', '대서양 제도', 4, 1, ['salt', 'sugar', 'cotton'], '카보베르데 제도의 바람 부는 항구. 남쪽으로 가는 배들이 물을 싣는다.', { known: true }),
  P('elmina', '엘미나', 'São Jorge da Mina', 5.08, -1.35, 'POR', '기니', 4, 2, ['gold', 'ivory', 'pepper'], '황금 해안의 하얀 성채. 내륙의 금이 이 성의 문을 지나 리스본으로 간다.', { known: true }),
  P('saotome', '상투메', 'São Tomé', 0.33, 6.74, 'POR', '기니', 4, 1, ['sugar'], '적도 위의 화산섬. 거대한 사탕수수 농장이 섬을 덮고 있다.'),
  P('mpinda', '음핀다', 'Mpinda', -6.1, 12.3, null, '콩고 왕국', 4, 1, ['ivory', 'copper'], '콩고 강 어귀의 왕국 항구. 국왕은 포르투갈 사제를 궁정에 두고 있다.'),

  // ── 동아프리카 (5)
  A('saobras', '상브라스 만', 'Aguada de São Brás', -34.18, 22.15, 5, '희망봉을 돈 배들이 물을 긷는 만. 원주민 목동들이 소를 몰고 해변에 나타난다.'),
  P('sofala', '소팔라', 'Sofala', -20.15, 34.75, 'POR', '스와힐리', 5, 1, ['gold', 'ivory'], '모노모타파 왕국의 금이 흘러나오는 항구. 모래톱이 많아 입항이 까다롭다.'),
  P('mozambique', '모잠비크', 'Moçambique', -15.03, 40.75, 'POR', '스와힐리', 5, 2, ['ivory', 'gold', 'rice'], '인도 항로의 중간 기착지. 계절풍을 기다리는 배들로 섬이 붐빈다.'),
  P('kilwa', '킬와', 'Quiloa', -8.95, 39.55, null, '스와힐리', 5, 1, ['ivory', 'gold'], '산호석으로 지은 궁전이 남은 옛 술탄국. 영광은 기울었으나 시장은 여전하다.'),
  P('zanzibar', '잔지바르', 'Zanzibar', -6.15, 39.18, null, '스와힐리', 5, 1, ['ivory', 'rice', 'ginger'], '향긋한 섬의 항구. 다우선들이 계절풍을 타고 아라비아와 오간다.'),
  P('mombasa', '몸바사', 'Mombaça', -4.05, 39.7, null, '스와힐리', 5, 2, ['ivory', 'gold', 'rice'], '산호초 너머의 강성한 도시. 포르투갈인을 몹시 경계한다.'),
  P('malindi', '말린디', 'Melinde', -3.22, 40.13, null, '스와힐리', 5, 1, ['ivory', 'cotton'], '포르투갈의 오랜 우방. 인도양을 건널 도선사를 구할 수 있는 곳.'),
  P('mogadishu', '모가디슈', 'Magadoxo', 2.03, 45.35, null, '소말리', 5, 1, ['cotton', 'incense', 'ivory'], '흰 돌집이 늘어선 해안 도시. 직물과 유향이 거래된다.'),

  // ── 아라비아 (6)
  P('aden', '아덴', 'Aden', 12.78, 45.0, null, '예멘', 6, 2, ['coffee', 'incense', 'pearl'], '사화산 분화구 안에 자리 잡은 요새 항구. 홍해의 문지기.'),
  P('jeddah', '제다', 'Gidda', 21.48, 39.15, 'OTT', '헤자즈', 6, 2, ['coffee', 'incense', 'carpet'], '성지로 향하는 순례자들의 항구. 산호초 사이로 좁은 물길이 나 있다.'),
  P('muscat', '무스카트', 'Mascate', 23.62, 58.6, 'POR', '오만', 6, 1, ['pearl', 'incense', 'cotton'], '바위산에 둘러싸인 작은 항구. 포르투갈 요새가 만 입구를 지킨다.'),
  P('hormuz', '호르무즈', 'Ormuz', 27.1, 56.48, 'POR', '페르시아', 6, 2, ['pearl', 'carpet', 'silk', 'saffron'], '소금 섬 위의 부유한 도시. "세상이 반지라면 호르무즈는 그 보석"이라는 말이 있다.'),
  P('basra', '바스라', 'Bassora', 29.85, 48.65, null, '메소포타미아', 6, 1, ['wheat', 'carpet', 'cotton'], '두 강이 만나 바다로 흐르는 곳. 바그다드로 가는 대상이 출발한다.'),

  // ── 인도 (7)
  P('diu', '디우', 'Dio', 20.7, 71.0, null, '구자라트', 7, 2, ['calico', 'cotton', 'indigo'], '구자라트 술탄국의 섬 항구. 포르투갈이 오래도록 탐내 온 요충지.'),
  P('goa', '고아', 'Goa', 15.48, 73.78, 'POR', '인도', 7, 3, ['pepper', 'calico', 'gems', 'cinnamon'], '포르투갈령 인도의 수도. 강가의 교회와 시장이 나란히 서 있다.'),
  P('calicut', '캘리컷', 'Calicut', 11.25, 75.73, null, '말라바르', 7, 3, ['pepper', 'ginger', 'calico', 'cinnamon'], '자모린이 다스리는 향료 해안의 중심. 이곳 후추가 세계의 값을 정한다.'),
  P('cochin', '코친', 'Cochim', 9.97, 76.2, 'POR', '말라바르', 7, 2, ['pepper', 'ginger', 'rice'], '석호에 기댄 항구. 포르투갈과 손잡은 왕이 다스린다.'),
  P('colombo', '콜롬보', 'Columbo', 6.94, 79.82, null, '실론', 7, 2, ['cinnamon', 'gems', 'ivory'], '실론 섬 서쪽의 항구. 숲에서 벗긴 계피 껍질이 다발로 묶여 온다.'),
  P('masuli', '마술리파트남', 'Masulipatam', 16.17, 81.18, null, '코로만델', 7, 1, ['calico', 'indigo', 'gems'], '코로만델 해안의 면직물 항구. 염색 장인들의 마을이 이어진다.'),
  P('chittagong', '치타공', 'Chatigam', 22.3, 91.75, null, '벵골', 7, 2, ['rice', 'calico', 'sugar'], '벵골 만 동쪽 끝의 항구. 비옥한 삼각주의 쌀이 넘쳐난다.'),

  // ── 동남아시아 (8)
  P('pegu', '페구', 'Pegu', 16.45, 96.35, null, '버마', 8, 1, ['gems', 'rice', 'timber'], '황금 탑의 도시로 가는 강 하구. 루비 상인들이 은밀히 거래한다.'),
  P('ayutthaya', '아유타야', 'Odia', 13.45, 100.6, null, '시암', 8, 2, ['rice', 'timber', 'ivory', 'camphor'], '시암 왕국 수도로 이어지는 짜오프라야 강 어귀.'),
  P('malacca', '말라카', 'Malaca', 2.18, 102.22, 'POR', '말레이', 8, 3, ['pepper', 'clove', 'camphor', 'timber', 'calico'], '동서양 바닷길의 매듭. 해협을 지나는 모든 배가 이곳에서 계절풍을 기다린다.'),
  P('banten', '반텐', 'Bantam', -5.98, 106.12, null, '자와', 8, 2, ['pepper', 'rice', 'sandalwood'], '자와 섬 서쪽 끝의 후추 항구. 중국 정크와 아랍 다우가 함께 정박한다.'),
  P('brunei', '브루나이', 'Burnei', 4.95, 114.9, null, '보르네오', 8, 1, ['camphor', 'timber'], '물 위에 지은 마을의 왕국. 보르네오 숲의 장뇌가 귀하게 거래된다.'),

  // ── 향료 제도·필리핀 (9)
  P('ternate', '테르나테', 'Ternate', 0.8, 127.33, null, '말루쿠', 9, 1, ['clove'], '화산이 솟은 작은 섬. 세상의 정향은 거의 다 이 근처 섬에서 난다.'),
  P('ambon', '암본', 'Amboino', -3.7, 128.15, null, '말루쿠', 9, 1, ['clove', 'sandalwood'], '깊은 만을 품은 섬. 정향 나무가 언덕을 덮었다.'),
  P('banda', '반다', 'Banda', -4.52, 129.88, null, '말루쿠', 9, 1, ['nutmeg'], '육두구가 자라는 유일한 섬들. 한 줌의 씨앗이 유럽에서는 금값이다.'),
  P('cebu', '세부', 'Zubu', 10.3, 123.95, null, '비사야', 9, 1, ['rice', 'gold', 'pearl'], '이국 함대가 한 해 전 십자가를 세우고 떠난 섬. 추장의 태도는 조심스럽다.'),
  P('manila', '마닐라', 'Maynila', 14.58, 120.93, null, '루손', 9, 2, ['rice', 'gold', 'pearl', 'sugar'], '넓은 만 안쪽의 이슬람 왕국. 중국 상선이 해마다 비단을 싣고 온다.'),

  // ── 동아시아 (10)
  P('canton', '광저우', 'Cantão', 22.75, 113.65, null, '명', 10, 3, ['silk', 'porcelain', 'tea', 'sugar'], '주강 어귀의 대도시. 외국 상인은 엄격한 규정 아래에서만 거래할 수 있다.'),
  P('quanzhou', '천주', 'Zayton', 24.85, 118.7, null, '명', 10, 2, ['silk', 'porcelain', 'tea', 'camphor'], '한때 세계 최대의 항구라 불린 곳. 해금령 아래에서도 밀무역이 끊이지 않는다.'),
  P('ningbo', '영파', 'Liampó', 29.95, 121.85, null, '명', 10, 2, ['silk', 'porcelain', 'tea', 'copper'], '저장 해안의 항구. 앞바다 섬에서 밀무역 시장이 열린다는 소문이 있다.'),
  P('naha', '나하', 'Lequio', 26.2, 127.65, null, '류큐', 10, 1, ['sugar', 'lacquer', 'silver'], '류큐 왕국의 중계 항구. 중국과 일본, 남방의 물건이 고루 모인다.'),
  P('busan', '부산포', 'Pusan', 35.08, 129.05, null, '조선', 10, 1, ['copper', 'rice', 'tea'], '조선 남쪽의 포구. 대마도와의 교역이 허락된 몇 안 되는 창구다.'),
  P('hakata', '하카타', 'Facata', 33.62, 130.38, null, '일본', 10, 2, ['silver', 'lacquer', 'copper'], '규슈의 상인 도시. 대륙과의 교역으로 부를 쌓은 상가들이 자치를 꾸린다.'),
  P('sakai', '사카이', 'Sacay', 34.57, 135.43, null, '일본', 10, 2, ['silver', 'lacquer', 'arms'], '해자로 둘러싸인 자유 상업 도시. 상인 회합이 영주보다 큰 힘을 가졌다.'),

  // ── 카리브 (11)
  P('santodomingo', '산토도밍고', 'Santo Domingo', 18.45, -69.9, 'ESP', '에스파뇰라', 11, 2, ['sugar', 'tobacco', 'cacao'], '신대륙 최초의 도시. 돌로 지은 대성당이 막 완성되어 간다.'),
  P('sanjuan', '산후안', 'San Juan', 18.48, -66.12, 'ESP', '보링켄', 11, 1, ['sugar', 'tobacco'], '푸른 만의 요새 섬. 대서양을 건너온 배가 처음 만나는 항구 중 하나.'),
  P('havana', '아바나', 'La Habana', 23.18, -82.38, 'ESP', '쿠바', 11, 2, ['tobacco', 'sugar', 'cacao'], '좁은 입구 안쪽의 넓은 항만. 귀국 선단이 모여 함께 출항한다.'),
  P('veracruz', '베라크루스', 'Veracruz', 19.2, -96.1, 'ESP', '누에바 에스파냐', 11, 2, ['silver', 'cacao', 'gold'], '정복자들이 상륙한 해안. 내륙 대제국의 보물이 이 항구를 통해 나간다.'),
  P('nombre', '놈브레데디오스', 'Nombre de Dios', 9.6, -79.45, 'ESP', '파나마', 11, 1, ['silver', 'gold', 'pearl'], '지협의 카리브 쪽 항구. 태평양 쪽에서 노새가 은을 지고 넘어온다.'),
  P('santamarta', '산타마르타', 'Santa Marta', 11.28, -74.25, 'ESP', '티에라 피르메', 11, 1, ['gold', 'pearl', 'tobacco'], '눈 덮인 산맥이 바다에서 보이는 해안. 진주 채취선이 드나든다.'),
  P('cumana', '쿠마나', 'Cumaná', 10.48, -64.2, 'ESP', '진주 해안', 11, 1, ['pearl', 'cacao'], '진주 해안의 작은 정착지. 잠수부들이 하루 종일 바다에 뛰어든다.'),

  // ── 남아메리카 (12)
  P('pernambuco', '페르남부쿠', 'Pernambuco', -8.05, -34.85, 'POR', '브라질', 12, 1, ['brazilwood', 'sugar', 'tobacco'], '붉은 염료 나무를 실어 내는 교역소. 숲이 바다까지 이어진다.'),
  P('saovicente', '상비센트', 'São Vicente', -23.97, -46.35, 'POR', '브라질', 12, 1, ['brazilwood', 'sugar'], '남쪽 해안의 작은 섬 정착지. 내륙 고원으로 오르는 길이 시작된다.'),
  P('plata', '라플라타', 'Río de la Plata', -34.6, -58.3, 'ESP', '라플라타', 12, 1, ['silver', 'fur'], '바다처럼 넓은 강 어귀. "은의 강"이라는 이름은 아직 꿈에 가깝다.'),
  A('sanjulian', '산훌리안 만', 'Puerto San Julián', -49.3, -67.6, 12, '바람이 끝없이 부는 남쪽 만. 거인의 발자국을 봤다는 선원들의 이야기가 전해진다.'),

  // ── 태평양 연안 (13)
  P('panama', '파나마', 'Panamá', 8.95, -79.5, 'ESP', '파나마', 13, 1, ['pearl', 'gold', 'silver'], '남쪽 바다에 세운 첫 도시. 남방의 황금 제국에 대한 소문이 무성하다.'),
  P('tumbes', '툼베스', 'Túmbez', -3.55, -80.45, null, '잉카', 13, 1, ['gold', 'silver', 'cotton'], '산맥 너머 거대한 제국의 북쪽 항구. 황금 장신구를 단 관리들이 해안을 다스린다.'),
  P('acapulco', '아카풀코', 'Acapulco', 16.85, -99.88, 'ESP', '누에바 에스파냐', 13, 1, ['silver', 'cacao'], '산으로 둘러싸인 천연 항만. 태평양 건너편을 꿈꾸는 자들이 모인다.'),
  A('guam', '괌', 'Islas de los Ladrones', 13.45, 144.65, 13, '대양 한가운데의 섬. 날렵한 카누를 탄 섬사람들이 배를 둘러싼다.'),
  A('sthelena', '세인트헬레나', 'Santa Helena', -15.95, -5.72, 4, '대서양 한복판의 외딴섬. 맑은 샘과 야생 염소가 있어 귀환 선단이 들른다.'),
];

export const PORT: Record<string, PortDef> = Object.fromEntries(PORTS.map((p) => [p.id, p]));
