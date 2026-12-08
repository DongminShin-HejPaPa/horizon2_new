import { useEffect, useRef, useState } from 'preact/hooks';
import { setScene } from '../../audio';
import { HEROES, STAT_NAMES } from '../../game/data/people';
import { SHIP } from '../../game/data/ships';
import { PORT } from '../../game/data/ports';
import { NATIONS } from '../../game/data/world';
import type { HeroId, StatKey } from '../../game/types';
import { newGame } from '../../game/game';
import { setUI, openModal } from '../../game/store';
import { prologue } from '../../game/systems/story';
import { save } from '../../game/save';
import { Crest } from '../kit/Crest';
import { Portrait } from '../kit/Portrait';
import { Icon } from '../kit/Icon';
import { sceneArt, warm } from '../kit/art';

export function NewGame() {
  const [sel, setSel] = useState<HeroId>('elena');
  const h = HEROES.find((x) => x.id === sel)!;
  useEffect(() => setScene('title'), []);
  // all three paintings are fetched as the page opens, so switching captains cross-fades at once
  useEffect(() => { for (const x of HEROES) warm(sceneArt(`hero-${x.id}`)); }, []);
  const art = sceneArt(`hero-${sel}`);
  // each captain's painting is shown alone for a moment (the whole page on arrival, the description when you
  // switch captains), then the page unfolds over it; a tap brings it at once. The eye shows the painting alone.
  const [bare, setBare] = useState<'all' | 'detail' | null>(art ? 'all' : null);
  const [peek, setPeek] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (!art) return;
    if (!first.current) setBare('detail');
    const t = setTimeout(() => setBare(null), first.current ? 1100 : 800);
    first.current = false;
    return () => clearTimeout(t);
  }, [sel]);
  const unveil = () => { if (peek) setPeek(false); else if (bare) setBare(null); };
  const start = () => {
    newGame(sel);
    save();
    setUI({ screen: 'port', facility: 'harbor', panel: null, paused: true });
    openModal('scene', prologue());
  };
  return (
    <div class={`screen paper ng${art ? ' has-art' : ''}${peek ? ' bare-all' : bare ? ` bare-${bare}` : ''}`} onClickCapture={(e) => { if ((peek || bare === 'all') && !(e.target as HTMLElement).closest('.ng-eye')) { e.stopPropagation(); unveil(); } }} onClick={unveil}>
      {art && <img class="ng-art" key={art} src={art} alt="" decoding="async" />}
      <header class="ng-head">
        <button class="icon-btn" onClick={() => setUI({ screen: 'title' })} aria-label="뒤로"><Icon name="back" /></button>
        <div class="f1">
          <div class="h-sub">Quis navigabit?</div>
          <div class="h-title">누구의 이야기로 항해하시겠습니까</div>
        </div>
        {art && <button class="icon-btn ng-eye" aria-label={peek ? '돌아가기' : '그림만 보기'} onClick={(e) => { e.stopPropagation(); setPeek(!peek); }}><Icon name={peek ? 'scroll' : 'eye'} /></button>}
      </header>
      {peek && <div class="ng-hint">화면을 누르면 돌아갑니다</div>}
      <div class="ng-body">
        <nav class="ng-list">
          {HEROES.map((x) => (
            <button key={x.id} class={`ng-pick ${sel === x.id ? 'on' : ''}`} onClick={() => setSel(x.id)}>
              <Crest hero={x.id} size={46} tone={sel === x.id ? 'light' : 'ink'} />
              <span class="ng-pick-t">
                <b class="serif">{x.name}</b>
                <small>{x.title} · {NATIONS[x.nation].short}</small>
              </span>
            </button>
          ))}
        </nav>
        <section class="ng-detail frame">
          <div class="ng-detail-scroll scroll">
            <div class="flex gap" style="align-items:center">
              <Portrait who={h.name} size={104} />
              <Crest hero={h.id} size={64} motto={h.motto} />
              <div class="f1">
                <div class="fell muted">{h.latin} · {h.age}세</div>
                <div class="h-title" style="font-size:1.5rem">{h.name}</div>
                <div class="flex gap-s" style="flex-wrap:wrap;margin-top:.3rem">
                  <span class="chip solid">{h.title}</span>
                  <span class="chip" style={`color:${NATIONS[h.nation].color}`}>{NATIONS[h.nation].name}</span>
                  <span class="chip red">{h.difficulty}</span>
                </div>
              </div>
            </div>
            <p class="serif ng-pitch">{h.pitch}</p>
            <div class="ng-goal"><span class="fellsc">Propositum</span><p>{h.goal}</p></div>
            <div class="ng-grid">
              <div class="ng-stats">
                {(Object.keys(STAT_NAMES) as StatKey[]).map((k) => (
                  <div class="ng-stat" key={k}>
                    <span>{STAT_NAMES[k]}</span>
                    <div class="meter f1"><i style={`width:${h.stats[k]}%`} /></div>
                    <b class="num">{h.stats[k]}</b>
                  </div>
                ))}
              </div>
              <dl class="kv">
                <dt>출발 항구</dt><dd>{PORT[h.port].name}</dd>
                <dt>기함</dt><dd>{SHIP[h.ship.type].name} {h.ship.name}</dd>
                <dt>선원</dt><dd class="num">{h.crew}명</dd>
                <dt>자금</dt><dd class="num">{h.gold.toLocaleString()} 두카트</dd>
              </dl>
            </div>
          </div>
          <div class="ng-foot">
            <button class="btn red lg" onClick={start}><span>이 인물로 출항</span><Icon name="next" /></button>
          </div>
        </section>
      </div>
    </div>
  );
}
