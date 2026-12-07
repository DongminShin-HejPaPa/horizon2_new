// Engraved profile portraits, in the manner of 16th-century portrait medals: a line-drawn head facing
// right, hatched shadow, dark hair, hat and clothes, inside an oval frame. Every character is a recipe.
import { Monogram } from './Crest';
// Painted portraits: drop <id>.webp into src/assets/portraits (scripts/dev/portrait.py makes one).
// Only the file names are bundled; each picture loads when its face is first shown.
const FILES = import.meta.glob('../../assets/portraits/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const NAMES: Record<string, string[]> = {
  elena: ['엘레나', '엘레나 로레단'], thomas: ['토머스', '토머스 렌'], rafael: ['라파엘', '라파엘 소자'],
  giovanni: ['조반니', '조반니 바르바로'], hart: ['하트', '니컬러스 하트'], mendes: ['멘데스', '티아구 멘데스'],
  carbone: ['카르보네'], chairman: ['위원장'], clerk: ['서기'], lope: ['로페'], agent: ['대리인'], minister: ['궁정 대신'],
  bartel: ['바르텔'], duimo: ['두이모'], bruno: ['장부선 선장 브루노', '브루노'],
  vaz: ['이네스 바스'], ortega: ['마테오 오르테가'], dubois: ['앙리 뒤부아'], ferrante: ['루치아 페란테'], kemal: ['케말 레이스'],
  brandt: ['오토 브란트'], greene: ['에드워드 그린'], ana: ['아나 피게이라'], rashid: ['라시드 이븐 마지드'], chen: ['천 웨이'],
  saya: ['이마이 사야'], mendoza: ['디에고 멘도사'], tupa: ['투파크'], baek: ['백무현'], nzinga: ['음벰바 은징가'],
  gomes: ['외눈 고메스'], aisha: ['붉은 아이샤'], piero: ['뱀장어 피에로'], hansen: ['갈고리 핸슨'], murad: ['살쾡이 무라드'],
  ivan: ['검은 수염의 이반'], li: ['안개 속의 리'], martin: ['해골 마르탱'], carlos: ['은니 카를로스'], wolf: ['철갑 볼프'],
  owen: ['바다표범 오웬'], hamid: ['독사 하미드'], yuki: ['창백한 유키'], diogo: ['쌍칼 디오구'], soren: ['늑대 소렌'],
};
export const PAINTED: Record<string, string> = {};
for (const [path, url] of Object.entries(FILES)) {
  const id = path.split('/').pop()!.replace('.webp', '');
  for (const n of NAMES[id] ?? []) PAINTED[n] = url;
}

type Hair = 'short' | 'wavy' | 'long' | 'net' | 'bald' | 'braid' | 'tail' | 'none';
type Beard = 'none' | 'stubble' | 'short' | 'full' | 'long' | 'goatee' | 'mustache';
type Hat = 'none' | 'beret' | 'knit' | 'turban' | 'biretta' | 'coif' | 'veil' | 'morion' | 'bandana' | 'gat' | 'scholar' | 'skullcap' | 'plume' | 'band' | 'kufi' | 'tophat';
type Collar = 'ruff' | 'high' | 'open' | 'fur' | 'robe' | 'armor' | 'wrap' | 'hanbok';
interface Face { nose?: number; hook?: number; chin?: number; jaw?: number; brow?: number; lips?: number; age?: number; fem?: boolean }
interface Spec { face: Face; hair: Hair; grey?: boolean; beard?: Beard; hat?: Hat; collar: Collar; patch?: boolean; glasses?: boolean; earring?: boolean; accent?: string }

const INK = '#2a2017', PAPER = '#f3ead3', MID = '#6e5640', RED = '#8e2c1f', GOLD = '#a88438';

export const PORTRAITS: Record<string, Spec> = {
  엘레나: { face: { fem: true, nose: 0.2, chin: -0.2, lips: 0.6 }, hair: 'net', collar: 'high', earring: true, accent: RED },
  토머스: { face: { nose: 0.4, chin: 0.1 }, hair: 'wavy', beard: 'none', hat: 'beret', collar: 'open' },
  라파엘: { face: { nose: 0.6, hook: 0.3, chin: 0.4, jaw: 0.6 }, hair: 'wavy', beard: 'short', collar: 'high' },
  조반니: { face: { nose: 0.7, hook: 0.5, chin: -0.2, age: 1 }, hair: 'bald', grey: true, beard: 'mustache', glasses: true, collar: 'robe' },
  하트: { face: { nose: 0.8, chin: 0.2, age: 1 }, hair: 'short', grey: true, beard: 'full', hat: 'knit', collar: 'open' },
  멘데스: { face: { nose: 0.9, jaw: 1, chin: 0.3, age: 0.4 }, hair: 'short', beard: 'full', hat: 'bandana', earring: true, collar: 'open' },
  카르보네: { face: { nose: 1, hook: 1, chin: 0.5, age: 0.7 }, hair: 'short', grey: true, beard: 'goatee', hat: 'biretta', collar: 'fur', accent: RED },
  위원장: { face: { nose: 0.7, hook: 0.6, chin: 0.2, age: 1 }, hair: 'short', grey: true, beard: 'long', hat: 'skullcap', collar: 'robe', accent: RED },
  서기: { face: { nose: 0.5, chin: -0.4, age: 0.6 }, hair: 'short', hat: 'skullcap', glasses: true, collar: 'robe' },
  로페: { face: { nose: 0.8, hook: 0.4, jaw: 0.8, age: 0.5 }, hair: 'long', beard: 'stubble', hat: 'bandana', patch: true, earring: true, collar: 'open', accent: RED },
  대리인: { face: { nose: 0.9, chin: 0.6, jaw: -0.5, age: 0.5 }, hair: 'short', beard: 'mustache', hat: 'tophat', collar: 'high' },
  '궁정 대신': { face: { nose: 0.6, chin: 0.3, age: 0.8 }, hair: 'short', grey: true, beard: 'goatee', hat: 'plume', collar: 'ruff' },
  // officers
  '이네스 바스': { face: { fem: true, nose: 0.3 }, hair: 'braid', hat: 'coif', collar: 'open' },
  '마테오 오르테가': { face: { nose: 0.8, jaw: 0.8, age: 0.4 }, hair: 'short', beard: 'mustache', hat: 'morion', collar: 'armor' },
  '앙리 뒤부아': { face: { nose: 0.6, chin: 0.1, age: 0.5 }, hair: 'wavy', beard: 'short', hat: 'beret', collar: 'high', accent: GOLD },
  '루치아 페란테': { face: { fem: true, nose: 0.4, chin: 0.1 }, hair: 'net', collar: 'ruff' },
  '케말 레이스': { face: { nose: 0.9, hook: 0.6, jaw: 0.7, age: 0.6 }, hair: 'none', beard: 'full', hat: 'turban', collar: 'robe', accent: RED },
  '오토 브란트': { face: { nose: 0.6, jaw: 0.9, chin: 0.4, age: 0.6 }, hair: 'short', beard: 'short', hat: 'knit', collar: 'fur' },
  '에드워드 그린': { face: { nose: 0.5, chin: 0.3, age: 0.3 }, hair: 'short', beard: 'stubble', hat: 'beret', collar: 'open' },
  '아나 피게이라': { face: { fem: true, nose: 0.4, lips: 0.6 }, hair: 'long', hat: 'veil', collar: 'wrap', earring: true },
  '라시드 이븐 마지드': { face: { nose: 0.8, hook: 0.5, age: 1 }, hair: 'none', grey: true, beard: 'long', hat: 'turban', collar: 'robe' },
  '천 웨이': { face: { nose: 0.4, chin: 0.1, age: 0.5 }, hair: 'none', beard: 'mustache', hat: 'scholar', collar: 'wrap' },
  '이마이 사야': { face: { fem: true, nose: 0.3, chin: 0.2 }, hair: 'tail', collar: 'wrap', accent: RED },
  '디에고 멘도사': { face: { nose: 0.8, jaw: 0.8, chin: 0.4, age: 0.6 }, hair: 'short', beard: 'full', hat: 'morion', collar: 'armor' },
  투파크: { face: { nose: 0.9, hook: 0.6, chin: 0.2, age: 0.5 }, hair: 'long', hat: 'band', collar: 'wrap', accent: GOLD },
  백무현: { face: { nose: 0.5, chin: 0.3, age: 0.5 }, hair: 'none', beard: 'goatee', hat: 'gat', collar: 'hanbok' },
  '음벰바 은징가': { face: { nose: 0.6, lips: 0.8, jaw: 0.5, age: 0.4 }, hair: 'short', beard: 'short', hat: 'kufi', collar: 'robe', accent: GOLD },
};
// story speakers are called by their given name; officers by their full name
PORTRAITS['조반니 바르바로'] = PORTRAITS.조반니;
PORTRAITS['니컬러스 하트'] = PORTRAITS.하트;
PORTRAITS['티아구 멘데스'] = PORTRAITS.멘데스;

export const hasPortrait = (who: string) => !!PAINTED[who] || !!PORTRAITS[who];

type P = [number, number];
/** A smooth closed curve through points (Catmull-Rom, written as cubic Béziers). */
function spline(pts: P[], closed = true) {
  const n = pts.length;
  const at = (i: number) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return closed ? d + 'Z' : d;
}

function headPoints(f: Face): P[] {
  const n = f.nose ?? 0.5, h = f.hook ?? 0, c = f.chin ?? 0, j = f.jaw ?? 0, l = f.lips ?? 0.3, fem = f.fem ? 1 : 0;
  return [
    [44, 21], [55, 22.5], [61.5, 29 + fem], [64, 37], [65.5, 43],
    [64.6, 46.6], // bridge
    [67 + n * 2.6, 51.5 + h * 0.6], [70 + n * 3.6 - fem, 57 + h * 1.6], // nose
    [67.5 + n * 0.8, 59.8 + h * 0.6], [66.2, 60.6], // under the nose
    [67.3 + l * 0.8, 62.8], [65.8, 64.4], [67 + l * 0.9, 66.2], // lips
    [64.6, 68.6], [66 + c * 1.6, 72.5 + j * 0.6], [64 + c, 76 + j], // chin
    [57, 79 + j * 1.4], [55.5, 82], // under the jaw
    [56.5, 89], [58, 100], [36, 100], [38, 84], // neck
    [31, 74], [27.5, 58], [30, 37], [36, 26],
  ];
}

function Hatch({ id, angle = 45, gap = 2.2, w = 0.5, op = 0.35 }: { id: string; angle?: number; gap?: number; w?: number; op?: number }) {
  return (
    <pattern id={id} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      <line x1="0" y1="0" x2="0" y2={gap} stroke={INK} stroke-width={w} opacity={op} />
    </pattern>
  );
}

let uid = 0;

export function Portrait({ who, size = 56 }: { who: string; size?: number }) {
  const img = PAINTED[who];
  if (img) {
    return (
      <span class="portrait-painted" style={`width:${size}px;height:${size}px`}>
        <img src={img} alt={who} width={size} height={size} decoding="async" draggable={false} />
      </span>
    );
  }
  const s = PORTRAITS[who];
  if (!s) return <Monogram name={who} size={size} />;
  const id = `pt${++uid}`;
  const f = s.face;
  const age = f.age ?? 0;
  const hairFill = s.grey ? '#9a8a74' : INK;
  const head = spline(headPoints(f));
  const accent = s.accent ?? MID;
  const j = f.jaw ?? 0;

  return (
    <svg class="portrait" width={size} height={size * 1.18} viewBox="0 0 100 118" role="img" aria-label={who}>
      <defs>
        <clipPath id={`${id}c`}><ellipse cx="50" cy="59" rx="45" ry="55" /></clipPath>
        <Hatch id={`${id}h`} angle={35} />
        <Hatch id={`${id}k`} angle={-30} gap={1.6} op={0.55} />
        <Hatch id={`${id}g`} angle={60} gap={1.4} op={0.6} w={0.6} />
      </defs>
      <ellipse cx="50" cy="59" rx="47.5" ry="57.5" fill={PAPER} stroke={INK} stroke-width="1.6" />
      <g clip-path={`url(#${id}c)`}>
        <rect x="0" y="0" width="100" height="118" fill={`url(#${id}h)`} opacity="0.55" />
        <g transform="translate(48 58) scale(1.1) translate(-48 -56)">
        {/* shoulders and clothes */}
        <Clothes kind={s.collar} accent={accent} id={id} />
        {/* long hair falls behind the neck */}
        {(s.hair === 'long' || s.hair === 'braid' || s.hair === 'tail') && <HairBack kind={s.hair} fill={hairFill} id={id} />}
        {/* the head */}
        <path d={head} fill={PAPER} stroke={INK} stroke-width="1.3" stroke-linejoin="round" />
        {/* shadow on the far side of the face and neck */}
        <path d={spline([[36, 30], [32, 50], [34, 72], [42, 86], [40, 104], [36, 104], [30, 80], [28, 50]], true)} fill={`url(#${id}k)`} opacity="0.8" />
        <path d="M44 80 Q52 86 56 82" fill="none" stroke={INK} stroke-width="0.6" opacity="0.5" />
        <path d={spline([[50, 54], [56, 57], [58, 64], [54, 72], [48, 70], [46, 60]])} fill={`url(#${id}k)`} opacity="0.35" />
        <path d={`M${66.2 + (f.nose ?? 0.5)} 58.2 q1.2 0.8 2.2 0.2`} fill="none" stroke={INK} stroke-width="0.7" />
        {age > 0.6 && <path d="M58 54 Q60 58 62 59" fill="none" stroke={INK} stroke-width="0.6" opacity="0.6" />}
        {/* ear */}
        {s.hair !== 'long' && s.hat !== 'turban' && s.hat !== 'veil' && s.hat !== 'coif' && s.hair !== 'net' && (
          <path d="M44 48 C40 46 38 52 40 58 C41 61 44 61 45 58" fill={PAPER} stroke={INK} stroke-width="1" />
        )}
        {/* eye and brow */}
        <path d={`M57.5 47.6 Q60 46 62.3 47.4 Q60 49.4 57.5 47.6Z`} fill={INK} />
        <path d={`M56.5 ${43.4 - (f.fem ? 0.6 : 0)} Q60 ${41.6 - (f.fem ? 0.8 : 0)} 63.6 43.2`} fill="none" stroke={s.grey ? MID : INK} stroke-width={f.fem ? 0.8 : 1.4} stroke-linecap="round" />
        {f.fem && <path d="M58 46.3 L57 45.3 M59.4 45.9 L58.8 44.8 M60.8 45.9 L60.6 44.8" stroke={INK} stroke-width="0.5" />}
        <path d="M66.4 64.6 Q64.8 65 63.6 64.4" fill="none" stroke={INK} stroke-width="0.8" />
        {s.patch && <>
          <path d="M33 38 L66 50" stroke={INK} stroke-width="1.2" />
          <ellipse cx="60" cy="47.6" rx="3.6" ry="3" fill={INK} />
        </>}
        {s.glasses && <>
          <circle cx="61" cy="48" r="3.2" fill="none" stroke={INK} stroke-width="0.9" />
          <path d="M57.8 48 L45 47" stroke={INK} stroke-width="0.7" />
        </>}
        {s.beard && s.beard !== 'none' && <Beard kind={s.beard} fill={hairFill} jaw={j} chin={f.chin ?? 0} id={id} />}
        <HairFront kind={s.hair} fill={hairFill} fem={!!f.fem} id={id} hidden={s.hat === 'turban' || s.hat === 'veil' || s.hat === 'coif' || s.hat === 'gat' || s.hat === 'scholar'} />
        {s.earring && <circle cx="42.5" cy="62.5" r="1.6" fill={s.accent === RED ? GOLD : PAPER} stroke={INK} stroke-width="0.6" />}
        {s.hat && s.hat !== 'none' && <HatShape kind={s.hat} accent={accent} id={id} />}
        </g>
      </g>
      <ellipse cx="50" cy="59" rx="45" ry="55" fill="none" stroke={INK} stroke-width="0.6" />
    </svg>
  );
}

function Clothes({ kind, accent, id }: { kind: Collar; accent: string; id: string }) {
  const body = 'M4 118 C6 102 18 93 35 90 L60 90 C78 93 92 102 96 118 Z';
  return (
    <g>
      <path d={body} fill={INK} />
      <path d={body} fill={`url(#${id}g)`} opacity="0.3" />
      {kind === 'ruff' && <path d={spline([[34, 90], [40, 86], [48, 88], [56, 86], [62, 90], [60, 97], [52, 100], [44, 99], [36, 98]])} fill={PAPER} stroke={INK} stroke-width="0.9" />}
      {kind === 'ruff' && <path d="M38 92 L40 97 M44 90 L45 98 M50 90 L50 99 M56 90 L55 97" stroke={INK} stroke-width="0.6" />}
      {kind === 'high' && <path d="M38 90 L58 88 L60 98 L40 99 Z" fill={accent} stroke={INK} stroke-width="0.8" />}
      {kind === 'high' && <path d="M40 94 L59 93" stroke={GOLD} stroke-width="0.8" stroke-dasharray="1.5 1.2" />}
      {kind === 'open' && <path d="M50 95 L56 108 L62 95 Z" fill={PAPER} stroke={INK} stroke-width="0.8" />}
      {kind === 'fur' && <path d={spline([[22, 104], [30, 96], [40, 97], [48, 102], [58, 98], [70, 98], [80, 106], [76, 114], [26, 114]])} fill={MID} stroke={INK} stroke-width="0.8" />}
      {kind === 'fur' && <path d="M30 100 l2 4 M38 101 l1 5 M46 104 l1 5 M60 102 l1 5 M68 102 l2 5" stroke={PAPER} stroke-width="0.7" opacity="0.6" />}
      {kind === 'robe' && <path d="M40 93 C46 104 52 110 58 118 L64 118 C58 108 56 100 58 93 Z" fill={accent} opacity="0.9" />}
      {kind === 'armor' && <>
        <path d="M22 118 C24 104 34 97 50 97 C66 97 76 104 78 118 Z" fill="#8a7a66" stroke={INK} stroke-width="0.9" />
        <path d="M30 108 Q50 100 70 108 M26 114 Q50 106 74 114" fill="none" stroke={INK} stroke-width="0.7" />
        <circle cx="64" cy="104" r="1.1" fill={INK} />
      </>}
      {kind === 'wrap' && <path d="M40 93 L58 93 L66 118 L56 118 L50 102 Z" fill={accent} stroke={INK} stroke-width="0.8" />}
      {kind === 'hanbok' && <>
        <path d="M40 93 L58 93 L66 118 L56 118 L50 102 Z" fill={PAPER} stroke={INK} stroke-width="0.8" />
        <path d="M48 99 L60 110" stroke={INK} stroke-width="2.2" />
      </>}
    </g>
  );
}

function HairBack({ kind, fill, id }: { kind: Hair; fill: string; id: string }) {
  if (kind === 'braid') return <path d="M34 50 C26 66 30 84 36 100 L42 100 C38 86 36 70 40 54 Z" fill={fill} />;
  if (kind === 'tail') return <path d={spline([[36, 26], [24, 30], [18, 46], [22, 70], [28, 84], [32, 80], [28, 60], [32, 40]])} fill={fill} />;
  return <g><path d={spline([[30, 30], [22, 52], [22, 80], [30, 100], [44, 104], [44, 70], [40, 40]])} fill={fill} /><path d={spline([[30, 30], [22, 52], [22, 80], [30, 100], [44, 104], [44, 70], [40, 40]])} fill={`url(#${id}g)`} opacity="0.3" /></g>;
}

function HairFront({ kind, fill, fem, id, hidden }: { kind: Hair; fill: string; fem: boolean; id: string; hidden: boolean }) {
  if (hidden || kind === 'none') return null;
  const strands = <path d="M38 30 Q46 36 50 30 M34 40 Q42 44 46 38 M32 52 Q38 54 42 48" fill="none" stroke={PAPER} stroke-width="0.6" opacity="0.4" />;
  if (kind === 'bald') return <path d={spline([[30, 46], [28, 60], [32, 72], [36, 68], [36, 56], [38, 48]])} fill={fill} />;
  if (kind === 'net') return (
    <g>
      <path d={spline([[56, 24], [44, 19], [32, 26], [26, 42], [30, 56], [38, 54], [40, 40], [48, 32], [58, 31]])} fill={fill} />
      <ellipse cx="30" cy="40" rx="10" ry="11" fill={fill} />
      <path d="M22 36 Q30 30 38 38 M21 44 Q30 38 39 46 M24 50 Q30 46 37 52 M26 32 L34 50 M31 30 L37 46" fill="none" stroke={GOLD} stroke-width="0.6" />
      <path d="M58 31 Q50 30 46 34" fill="none" stroke={fill} stroke-width="1.4" />
    </g>
  );
  const wav = kind === 'wavy';
  const base: P[] = fem
    ? [[58, 30], [56, 22], [44, 18], [32, 24], [26, 40], [28, 60], [34, 64], [38, 50], [42, 38], [50, 32]]
    : [[60, 30], [57, 22], [45, 18.5], [33, 23], [28, 36], [29, 52], [34, 58], [38, 54], [37, 44], [44, 36], [52, 32]];
  if (wav) { base[0] = [61, 33]; base[5] = [27, 54]; }
  const d = spline(base);
  return <g><path d={d} fill={fill} />{wav && <path d={d} fill={`url(#${id}g)`} opacity="0.25" />}{strands}</g>;
}

function Beard({ kind, fill, jaw, chin, id }: { kind: Beard; fill: string; jaw: number; chin: number; id: string }) {
  const cx = 64 + chin, cy = 76 + jaw;
  const must = <path d="M58.6 61.4 Q64 59.6 68.6 61.6 Q66.4 64.2 62.4 63.8 Q59.6 63.6 58.6 62.8 Z" fill={fill} />;
  const tex = (d: string) => <path d={d} fill={`url(#${id}g)`} opacity="0.35" />;
  if (kind === 'mustache') return must;
  if (kind === 'stubble') return <path d={spline([[43, 58], [48, 64], [56, 67], [62, 67], [65.4, 68], [cx + 1.6, cy], [cx - 1, cy + 2.6], [56, 81], [47, 80], [42, 68]])} fill={fill} opacity="0.26" />;
  if (kind === 'goatee') {
    const d = spline([[62.4, 66.8], [65.6, 67.6], [cx + 2.2, cy + 1], [cx + 1, cy + 6], [cx - 2, cy + 6], [61, 74], [61, 69]]);
    return <g>{must}<path d={d} fill={fill} />{tex(d)}</g>;
  }
  const len = kind === 'long' ? 15 : kind === 'full' ? 7 : 2.5;
  const d = spline([[42.5, 54], [46, 61], [52, 65.6], [58.6, 66.6], [62.4, 66.8], [65.6, 67.6], [cx + 2.4, cy + len * 0.45], [cx + 0.6, cy + len], [cx - 4, cy + len + 1], [54, cy + len * 0.65], [47, 80 + jaw], [41.5, 68]]);
  return <g><path d={d} fill={fill} />{tex(d)}{must}</g>;
}

function HatShape({ kind, accent, id }: { kind: Hat; accent: string; id: string }) {
  switch (kind) {
    case 'beret': return <path d={spline([[24, 30], [36, 14], [56, 12], [70, 20], [64, 26], [44, 26], [30, 34]])} fill={INK} />;
    case 'knit': return <g><path d={spline([[28, 34], [32, 18], [46, 12], [60, 18], [63, 30], [46, 28]])} fill={MID} stroke={INK} stroke-width="0.9" /><path d="M30 33 Q46 26 63 30" fill="none" stroke={INK} stroke-width="2.4" /><path d="M36 22 l0 6 M42 18 l0 8 M48 16 l0 10 M54 18 l0 9" stroke={INK} stroke-width="0.5" opacity="0.6" /></g>;
    case 'bandana': return <g><path d={spline([[28, 36], [32, 20], [46, 15], [60, 20], [64, 32], [48, 30]])} fill={accent} stroke={INK} stroke-width="0.9" /><path d="M30 34 L20 44 L24 46 L32 38 Z" fill={accent} stroke={INK} stroke-width="0.8" /></g>;
    case 'turban': return <g><path d={spline([[24, 38], [26, 18], [44, 8], [62, 14], [68, 30], [56, 34], [40, 36]])} fill={PAPER} stroke={INK} stroke-width="1" /><path d="M28 32 Q46 18 66 26 M26 24 Q44 14 62 18 M30 36 Q48 28 66 32" fill="none" stroke={INK} stroke-width="0.7" />{accent === RED && <circle cx="56" cy="22" r="2" fill={RED} />}</g>;
    case 'biretta': return <g><path d="M28 32 L30 14 L60 12 L64 30 Q46 26 28 32Z" fill={accent} stroke={INK} stroke-width="0.9" /><path d="M44 13 L44 28" stroke={INK} stroke-width="0.6" /></g>;
    case 'skullcap': return <path d={spline([[30, 28], [38, 17], [52, 15], [60, 22], [48, 24]])} fill={accent} stroke={INK} stroke-width="0.8" />;
    case 'coif': return <g><path d={spline([[24, 40], [28, 20], [44, 14], [60, 20], [62, 32], [56, 30], [46, 26], [36, 34], [34, 56], [30, 64], [24, 58]])} fill={PAPER} stroke={INK} stroke-width="1" /><path d="M58 30 Q60 40 58 48" fill="none" stroke={INK} stroke-width="0.6" /></g>;
    case 'veil': return <g><path d={spline([[22, 44], [26, 20], [44, 13], [60, 18], [63, 30], [56, 31], [46, 27], [38, 36], [38, 70], [44, 100], [24, 104], [18, 74]])} fill={accent} opacity="0.9" stroke={INK} stroke-width="0.9" /><path d="M58 30 Q50 32 42 40" fill="none" stroke={GOLD} stroke-width="0.8" /></g>;
    case 'morion': return <g><path d="M18 38 Q24 30 30 30 L58 30 Q66 30 74 22 Q70 34 60 36 L26 36 Q22 38 18 38Z" fill="#8a7a66" stroke={INK} stroke-width="0.9" /><path d={spline([[30, 30], [32, 16], [44, 8], [56, 16], [58, 30]])} fill="#8a7a66" stroke={INK} stroke-width="0.9" /><path d="M36 14 Q44 2 54 14" fill="#8a7a66" stroke={INK} stroke-width="0.9" /><path d="M34 24 Q44 18 56 24" fill="none" stroke={INK} stroke-width="0.6" /></g>;
    case 'gat': return <g><ellipse cx="45" cy="28" rx="30" ry="3.4" fill={INK} opacity="0.85" /><path d="M34 27 L35 8 Q45 5 55 8 L56 27 Z" fill={INK} opacity="0.85" /><path d="M54 29 Q60 50 62 70" fill="none" stroke={INK} stroke-width="0.6" /></g>;
    case 'scholar': return <g><path d={spline([[28, 32], [30, 16], [44, 10], [58, 14], [62, 28], [46, 26]])} fill={INK} /><path d="M26 22 L14 18 L14 24 L28 26 Z" fill={INK} /></g>;
    case 'plume': return <g><path d={spline([[24, 30], [34, 16], [54, 14], [68, 22], [60, 26], [40, 26]])} fill={INK} /><path d="M30 20 C20 6 36 0 50 10 C40 8 34 12 30 20Z" fill={PAPER} stroke={INK} stroke-width="0.8" /></g>;
    case 'band': return <g><path d="M30 30 Q46 22 63 28 L63 32 Q46 26 30 34 Z" fill={accent} stroke={INK} stroke-width="0.7" /><path d="M34 31 l2 -3 M40 29 l2 -3 M46 28 l2 -3 M52 28 l2 -3 M58 28 l2 -3" stroke={INK} stroke-width="0.6" /></g>;
    case 'kufi': return <g><path d={spline([[30, 30], [32, 16], [46, 12], [60, 18], [62, 28], [46, 26]])} fill={accent} stroke={INK} stroke-width="0.9" /><path d="M34 22 L58 22 M33 26 L60 26" stroke={INK} stroke-width="0.6" stroke-dasharray="2 1.5" /></g>;
    case 'tophat': return <g><path d="M20 30 Q44 24 70 30 L68 33 Q44 27 22 33 Z" fill={INK} /><path d="M30 29 L32 6 Q46 3 58 6 L60 28 Z" fill={INK} /><path d="M31 24 L59 23" stroke={MID} stroke-width="1.4" /></g>;
    default: return null;
  }
  void id;
}
