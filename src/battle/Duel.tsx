import { sceneArt } from '../ui/kit/art';
import { useState } from 'preact/hooks';
import { B, resolveDuel } from './engine';
import { G } from '../game/store';
import { HERO } from '../game/data/people';
import { npcById } from '../game/systems/npc';
import { Crest, Monogram } from '../ui/kit/Crest';
import { Portrait, PAINTED } from '../ui/kit/Portrait';
import { pick, rnd } from '../game/rules';

type Move = 'slash' | 'thrust' | 'guard';
const NAME: Record<Move, string> = { slash: '내려베기', thrust: '찌르기', guard: '막기' };
const DESC: Record<Move, string> = { slash: '찌르기를 꺾는다', thrust: '막기를 뚫는다', guard: '내려베기를 흘린다' };
const BEATS: Record<Move, Move> = { slash: 'thrust', thrust: 'guard', guard: 'slash' };
const TELL: Record<Move, string[]> = {
  slash: ['상대가 칼을 머리 위로 높이 치켜든다.', '어깨에 힘이 잔뜩 들어갔다.'],
  thrust: ['상대가 몸을 낮추고 칼끝을 겨눈다.', '발끝이 앞으로 미끄러진다.'],
  guard: ['상대가 칼을 세워 몸을 가린다.', '한 걸음 물러서며 숨을 고른다.'],
};

const DUEL_ART = sceneArt('res-duel');
export function Duel() {
  const f = B ? npcById(B.fleetId) : null;
  const boss = B?.enemyKind === 'boss';
  const foeName = boss ? '바르텔' : f?.captain || (f?.kind === 'pirate' ? f.name : '적 함장');
  const myVal = G.stats.valor + (G.items.includes('katana') ? 15 : G.items.includes('saber') ? 10 : 0);
  const foeVal = 42 + (f?.level ?? 2) * 5 + (boss ? 16 : 0);
  const armor = G.items.includes('cuirass') ? 0.75 : 1;
  const [hp, setHp] = useState({ me: 100, foe: 100 });
  const [round, setRound] = useState(1);
  const [next, setNext] = useState<Move>(() => pick(['slash', 'thrust', 'guard'] as Move[]));
  const [tell, setTell] = useState(() => makeTell(next));
  const [last, setLast] = useState<string | null>(null);
  const [done, setDone] = useState<null | boolean>(null);

  function makeTell(m: Move) {
    if (Math.random() < 0.3) return '상대의 표정을 읽을 수 없다.';
    const real = Math.random() < 0.72 ? m : pick((['slash', 'thrust', 'guard'] as Move[]).filter((x) => x !== m));
    return pick(TELL[real]);
  }

  const play = (mine: Move) => {
    if (done !== null) return;
    const theirs = next;
    const dmg = (a: number, b: number) => Math.round(18 * Math.sqrt(a / b) * rnd(0.85, 1.2));
    let me = hp.me, foe = hp.foe;
    let text = `${NAME[mine]} 대 ${NAME[theirs]} — `;
    if (BEATS[mine] === theirs) { const d = dmg(myVal, foeVal) + (mine === 'guard' ? 4 : 0); foe -= d; text += `적중! 상대에게 ${d}의 피해.`; }
    else if (BEATS[theirs] === mine) { const d = Math.round(dmg(foeVal, myVal) * armor); me -= d; text += `당했다! ${d}의 피해.`; }
    else if (mine === 'guard') text += '서로 노려볼 뿐 칼이 닿지 않았다.';
    else { const d1 = Math.round(8 * rnd(0.8, 1.2)), d2 = Math.round(8 * rnd(0.8, 1.2) * armor); foe -= d1; me -= d2; text += `칼날이 엇갈렸다. 상대 −${d1}, 나 −${d2}.`; }
    me = Math.max(0, me); foe = Math.max(0, foe);
    setHp({ me, foe });
    setLast(text);
    if (foe <= 0 || me <= 0 || round >= 12) {
      setDone(foe <= 0 ? true : me <= 0 ? false : foe < me);
      return;
    }
    const n = pick(['slash', 'thrust', 'guard'] as Move[]);
    setNext(n); setTell(makeTell(n)); setRound(round + 1);
  };

  return (
    <div class="scrim duel-scrim" style={DUEL_ART ? `background-image:linear-gradient(rgba(26,19,12,.55),rgba(26,19,12,.55)),url(${DUEL_ART})` : ''}>
      <div class="duel paper frame corners">
        <div class="duel-head"><span class="h-sub">Singulare Certamen</span><span class="h-title">일기토 · {round}합</span></div>
        <div class="duel-row">
          <div class="duelist">
            <Crest hero={G.hero} size={64} />
            <b class="serif">{HERO[G.hero].name.split(' ')[0]}</b>
            <div class="meter verd" style="width:100%"><i style={`width:${hp.me}%`} /></div>
            <span class="tiny num">무용 {myVal}</span>
          </div>
          <div class="duel-vs fellsc">vs</div>
          <div class="duelist">
            {PAINTED[foeName] ? <Portrait who={foeName} size={72} /> : <Monogram name={foeName} size={64} color="#8e2c1f" />}
            <b class="serif">{foeName}</b>
            <div class="meter red" style="width:100%"><i style={`width:${hp.foe}%`} /></div>
            <span class="tiny num">무용 {foeVal}</span>
          </div>
        </div>
        <p class="serif duel-tell">{done === null ? tell : done ? '상대가 무릎을 꿇었다. 적선의 선원들이 무기를 내려놓는다.' : '칼이 손에서 튕겨 나갔다… 선원들이 당신을 끌고 물러난다.'}</p>
        {last && <p class="small duel-last">{last}</p>}
        {done === null ? (
          <div class="duel-moves">
            {(['slash', 'thrust', 'guard'] as Move[]).map((m) => (
              <button key={m} class="btn" onClick={() => play(m)}>
                <span>{NAME[m]}</span><span class="tiny" style="opacity:.75;font-family:var(--f-sans);font-weight:400">{DESC[m]}</span>
              </button>
            ))}
          </div>
        ) : (
          <button class="btn red block" onClick={() => resolveDuel(done)}>{done ? '나포한다' : '물러선다'}</button>
        )}
      </div>
    </div>
  );
}
