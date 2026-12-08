import { useState } from 'preact/hooks';
import { useGame, useUI, setUI, toast, openModal } from '../../game/store';
import { HERO, OFFICER, ROLE_NAMES, ROLE_HINT, STAT_NAMES, STAT_HINT, ITEM } from '../../game/data/people';
import { SHIP, CANNON } from '../../game/data/ships';
import { GOOD } from '../../game/data/goods';
import { PORT } from '../../game/data/ports';
import { DISCOVERIES } from '../../game/data/discoveries';
import { TITLES, COURTS, titleName, fmtDateShort, fmtDate } from '../../game/data/world';
import { assignRole, dismissOfficer } from '../../game/game';
import { chapterGoal } from '../../game/systems/story';
import { duty, fmt, levelOf, xpFor, totalFame, crewMax, crewMin, usedCap, fleetCap, consignUnits, supplyDays } from '../../game/rules';
import { chartedRatio } from '../../game/systems/fog';
import { save, wipe } from '../../game/save';
import { Icon } from '../kit/Icon';
import { Crest } from '../kit/Crest';
import { QuestCard } from '../port/Guild';
import { RoutePanel } from './RoutePanel';
import { CloudCard } from '../cloud/Captain';
import { Portrait } from '../kit/Portrait';
import { sealTapped } from '../cheat/Cheat';
import { setMusic, useMusic } from '../../audio';
import { goFullscreen } from '../screens/Title';
import type { Role, StatKey } from '../../game/types';

const TABS = [
  { id: 'captain', name: '선장', icon: 'person' },
  { id: 'fleet', name: '함대', icon: 'fleet' },
  { id: 'cargo', name: '화물', icon: 'cargo' },
  { id: 'route', name: '항로', icon: 'route' },
  { id: 'log', name: '일지', icon: 'log' },
  { id: 'menu', name: '메뉴', icon: 'menu' },
];

export function Panels() {
  const ui = useUI();
  const g = useGame();
  if (!g) return null;
  const close = () => setUI({ panel: null });
  return (
    <div class="panel-wrap">
      <div class="panel paper">
        <nav class="panel-tabs">
          {TABS.map((t) => (
            <button key={t.id} class={`ptab ${ui.panel === t.id ? 'on' : ''}`} onClick={() => setUI({ panel: t.id })}>
              <Icon name={t.icon} /><span class="serif">{t.name}</span>
            </button>
          ))}
          <span class="f1" />
          <button class="ptab" onClick={close}><Icon name="close" /><span class="serif">닫기</span></button>
        </nav>
        <div class="panel-body scroll">
          {ui.panel === 'captain' && <Captain />}
          {ui.panel === 'fleet' && <Fleet />}
          {ui.panel === 'cargo' && <Cargo />}
          {ui.panel === 'route' && <RoutePanel />}
          {ui.panel === 'log' && <Log />}
          {ui.panel === 'menu' && <Menu />}
        </div>
      </div>
    </div>
  );
}

function Captain() {
  const g = useGame();
  const h = HERO[g.hero];
  const goal = chapterGoal();
  const tracks: ['trade' | 'explore' | 'battle', string][] = [['trade', '교역'], ['explore', '모험'], ['battle', '전투']];
  return (
    <div class="cap-grid">
      <section class="cap-id">
        <div class="cap-seal" onClick={() => sealTapped(() => openModal('ledger'))}><Crest hero={g.hero} size={108} motto={h.motto} /></div>
        <div class="h-title" style="margin-top:.4rem">{h.name}</div>
        <div class="fell muted">{h.latin}</div>
        <div class="flex gap-s" style="justify-content:center;margin-top:.4rem;flex-wrap:wrap">
          <span class="chip solid">{titleName(g.rank, g.nation)}</span><span class="chip">{h.title}</span>
        </div>
        <div class="goal frame" style="margin-top:.8rem">
          <div class="fellsc tiny muted">Propositum</div>
          <div class="serif" style="font-weight:800">{goal.title}</div>
          <div class="small serif">{goal.text}</div>
          {goal.progress && <div class="flex gap-s" style="align-items:center;margin-top:.4rem"><div class="meter red f1"><i style={`width:${Math.max(0, Math.min(100, (goal.progress[0] / goal.progress[1]) * 100))}%`} /></div><span class="tiny num muted">{fmt(goal.progress[0])}/{fmt(goal.progress[1])}</span></div>}
        </div>
      </section>
      <section>
        <div class="h-sec">능력치 <span class="tiny muted" style="font-weight:400">괄호: 담당 항해사 포함</span></div>
        {(Object.keys(STAT_NAMES) as StatKey[]).map((k) => (
          <div class="ng-stat" key={k}>
            <span>{STAT_NAMES[k]}</span>
            <div class="meter f1"><i style={`width:${g.stats[k]}%`} /></div>
            <b class="num">{g.stats[k]}{duty(k) > g.stats[k] && <span class="gain tiny"> ({duty(k)})</span>}</b>
            <span class="tiny muted stat-hint">{STAT_HINT[k]}</span>
          </div>
        ))}
        <div class="h-sec" style="margin-top:.8rem">숙련과 명성</div>
        {tracks.map(([k, n]) => {
          const lv = levelOf(g.xp[k]);
          const a = xpFor(lv), b = xpFor(lv + 1);
          return (
            <div class="ng-stat" key={k}>
              <span>{n}</span>
              <span class="num small" style="width:3em">Lv.{lv}</span>
              <div class="meter gold f1"><i style={`width:${((g.xp[k] - a) / (b - a)) * 100}%`} /></div>
              <b class="num small">명성 {fmt(g.fame[k])}</b>
            </div>
          );
        })}
        <div class="flex small" style="justify-content:space-between;margin-top:.4rem"><span class="muted">총 명성</span><b class="num">{fmt(totalFame())}</b></div>
        <div class="flex small" style="justify-content:space-between"><span class="muted">다음 {COURTS[g.nation].rank}</span><b>{TITLES[g.rank + 1] ? `${titleName(g.rank + 1, g.nation)} · ${fmt(TITLES[g.rank + 1].fame)}` : '—'}</b></div>
      </section>
    </div>
  );
}

function Fleet() {
  const g = useGame();
  const roles: Role[] = ['mate', 'navigator', 'purser', 'gunner'];
  return (
    <div class="cap-grid wide">
      <section>
        <div class="h-sec">함선 <span class="tiny muted" style="font-weight:400">선원 {g.crew}/{crewMax()} · 최소 {crewMin()} · 사기 {Math.round(g.morale)}</span></div>
        {g.fleet.map((s, i) => {
          const t = SHIP[s.type];
          return (
            <div class="card-row" key={s.uid}>
              <div class="grow">
                <div>{i === 0 && <span class="chip red">기함</span>} <b class="serif">{t.name} {s.name}</b></div>
                <div class="meter" style="margin:.3rem 0"><i style={`width:${(s.hp / s.maxHp) * 100}%`} /></div>
                <div class="tiny muted num">내구 {Math.round(s.hp)}/{s.maxHp} · 적재 {t.cap} · 선원 {t.crewMin}–{t.crewMax} · {CANNON[s.cannon].name} {s.guns}문 · 속력 {t.speed}</div>
              </div>
            </div>
          );
        })}
      </section>
      <section>
        <div class="h-sec">항해사 <span class="tiny muted" style="font-weight:400">{g.officers.length}/6</span></div>
        {g.officers.map((o) => {
          const d = OFFICER[o.id];
          return (
            <div class="card-row" key={o.id} style="flex-wrap:wrap">
              <Portrait who={d.name} size={40} />
              <div class="grow">
                <b class="serif">{d.name}</b>
                <div class="tiny muted num">통솔 {d.stats.lead} · 항해 {d.stats.sea} · 교섭 {d.stats.trade} · 학식 {d.stats.know} · 무용 {d.stats.valor} · 포술 {d.stats.gun}</div>
                <div class="seg" style="margin-top:.35rem;flex-wrap:wrap">
                  {roles.map((r) => <button key={r} class={o.role === r ? 'on' : ''} onClick={() => assignRole(o.id, o.role === r ? null : r)} title={ROLE_HINT[r]}>{ROLE_NAMES[r]}</button>)}
                </div>
              </div>
              {d.wage > 0 && <button class="btn ghost xs" onClick={() => dismissOfficer(o.id)}>해고</button>}
            </div>
          );
        })}
        <p class="tiny muted serif">역할을 맡은 항해사의 능력치가 선장보다 높으면 그 값이 적용된다. 항해장은 속도, 회계장은 시세, 포술장은 포격, 부선장은 사기와 접현전을 맡는다.</p>
      </section>
    </div>
  );
}

function Cargo() {
  const g = useGame();
  const ids = Object.keys(g.cargo);
  return (
    <div class="cap-grid wide">
      <section>
        <div class="h-sec">화물 <span class="tiny muted" style="font-weight:400">{usedCap()}/{fleetCap()}</span></div>
        {ids.length === 0 && <p class="small muted serif">선창에 화물이 없다.</p>}
        {ids.map((k) => (
          <div class="row" key={k}>
            <span class="grow"><span class="t serif">{GOOD[k].name}</span><span class="s num">매입가 {fmt(g.cargo[k].cost)}</span></span>
            <b class="num">{g.cargo[k].qty}</b>
          </div>
        ))}
        {consignUnits() > 0 && <div class="row"><span class="grow"><span class="t serif">위탁 화물</span><span class="s">의뢰 운송분</span></span><b class="num">{consignUnits()}</b></div>}
        <div class="row"><span class="grow"><span class="t serif">식수</span><span class="s">{supplyDays()}일분</span></span><b class="num">{Math.floor(g.water)}</b></div>
        <div class="row"><span class="grow"><span class="t serif">식량</span></span><b class="num">{Math.floor(g.food)}</b></div>
      </section>
      <section>
        <div class="h-sec">소지품</div>
        {g.items.length === 0 && <p class="small muted serif">특별한 도구가 없다.</p>}
        {g.items.map((k) => (
          <div class="row" key={k}><span class="grow"><span class="t serif">{ITEM[k].name}</span><span class="s">{ITEM[k].desc}</span></span></div>
        ))}
        <div class="h-sec" style="margin-top:.8rem">재산</div>
        <dl class="kv"><dt>현금</dt><dd class="num">{fmt(g.gold)}</dd><dt>예금</dt><dd class="num">{fmt(g.deposit)}</dd><dt>대출</dt><dd class="num loss">{fmt(g.loan)}</dd>
          {(g.flags.debt as number) > 0 && <><dt>가문의 빚</dt><dd class="num loss">{fmt(g.flags.debt as number)}</dd></>}
        </dl>
      </section>
    </div>
  );
}

function Log() {
  const g = useGame();
  const [tab, setTab] = useState<'log' | 'quest' | 'find' | 'record'>('log');
  const found = DISCOVERIES.filter((d) => g.found[d.id]);
  return (
    <div>
      <div class="seg" style="margin-bottom:.7rem">
        <button class={tab === 'log' ? 'on' : ''} onClick={() => setTab('log')}>항해일지</button>
        <button class={tab === 'quest' ? 'on' : ''} onClick={() => setTab('quest')}>의뢰 {g.quests.length}</button>
        <button class={tab === 'find' ? 'on' : ''} onClick={() => setTab('find')}>발견물 {found.length}/{DISCOVERIES.length}</button>
        <button class={tab === 'record' ? 'on' : ''} onClick={() => setTab('record')}>기록</button>
      </div>
      {tab === 'log' && (
        <div class="logbook">
          {g.log.map((l, i) => <div key={i} class={`log-row log-${l.k ?? ''}`}><span class="num tiny muted">{fmtDateShort(l.d)}</span><span class="serif">{l.t}</span></div>)}
        </div>
      )}
      {tab === 'quest' && (g.quests.length ? g.quests.map((q) => <QuestCard key={q.id} q={q}><span class="chip">{PORT[q.from].name}</span></QuestCard>) : <p class="small muted serif">진행 중인 의뢰가 없다. 큰 항구의 상관에서 의뢰를 받을 수 있다.</p>)}
      {tab === 'find' && (
        <div class="finds">
          {DISCOVERIES.map((d) => {
            const f = g.found[d.id];
            const hinted = g.hints.includes(d.id);
            return (
              <div key={d.id} class={`find ${f ? 'on' : ''}`}>
                <span class="tiny fellsc muted">{d.cat}</span>
                <b class="serif">{f ? d.name : hinted ? '소문 · ?' : '— 미발견 —'}</b>
                <span class="tiny muted serif">{f ? (f.reported ? '보고 완료' : '미보고') : hinted ? d.hint : ''}</span>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'record' && (
        <dl class="kv" style="max-width:28rem">
          <dt>항해 시작</dt><dd>{fmtDate(0 + 72)}</dd>
          <dt>오늘</dt><dd>{fmtDate(g.day)}</dd>
          <dt>해도 완성도</dt><dd class="num">{(chartedRatio() * 100).toFixed(1)}%</dd>
          <dt>방문 항구</dt><dd class="num">{g.tally.visited.length}곳</dd>
          <dt>항해 횟수</dt><dd class="num">{g.tally.voyages}회</dd>
          <dt>최장 항해</dt><dd class="num">{Math.round(g.tally.maxDays)}일</dd>
          <dt>교역 누적 이익</dt><dd class="num">{fmt(g.tally.profit)}</dd>
          <dt>해전 승리</dt><dd class="num">{g.tally.won}회</dd>
          <dt>해적 격파</dt><dd class="num">{g.tally.pirates}회</dd>
          <dt>격침 · 나포</dt><dd class="num">{g.tally.sunk} · {g.tally.captured}척</dd>
          <dt>발견물</dt><dd class="num">{Object.keys(g.found).length}건</dd>
          <dt>경도 누적 이동</dt><dd class="num">{Math.round(Math.abs((g.flags.lonAcc as number) || 0))}°</dd>
        </dl>
      )}
    </div>
  );
}

function Menu() {
  const g = useGame();
  const music = useMusic();
  const [confirm, setConfirm] = useState(false);
  return (
    <div class="menu-grid">
    <div class="menu-list">
      <button class="btn ghost" onClick={() => { save(); toast('항해 기록을 저장했다.', 'good'); }}><Icon name="save" /> 지금 저장</button>
      <button class="btn ghost" onClick={goFullscreen}><Icon name="expand" /> 전체 화면</button>
      <button class="btn ghost" onClick={() => openModal('diag')}><Icon name="info" /> 화면 정보</button>
      <button class="btn ghost" onClick={() => setMusic(!music)}><Icon name={music ? 'sound' : 'mute'} /> 음악 {music ? '끄기' : '켜기'}</button>
      <button class="btn ghost" onClick={() => { save(); setUI({ screen: 'title', panel: null }); }}><Icon name="back" /> 저장하고 타이틀로</button>
      {!confirm ? <button class="btn ghost" onClick={() => setConfirm(true)}><Icon name="close" /> 기록 지우고 새로 시작</button> : (
        <div class="callout"><span class="small serif">{HERO[g.hero].name}의 항해 기록이 모두 지워진다.</span>
          <button class="btn red sm" onClick={() => { wipe(); setUI({ screen: 'newgame', panel: null }); }}>지우기</button>
          <button class="btn ghost sm" onClick={() => setConfirm(false)}>취소</button>
        </div>
      )}
      <p class="tiny muted serif" style="margin-top:1rem">이 기기에는 입항할 때, 항해 중 열흘마다, 앱을 닫을 때 자동으로 저장된다. 지도 데이터 © Natural Earth.</p>
      <p class="tiny muted fell" style="margin:.2rem 0 0">Editio {__EDITION__.time} · {__EDITION__.commit}</p>
    </div>
    <CloudCard />
    </div>
  );
}
