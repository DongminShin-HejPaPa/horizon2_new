import { useEffect, useState } from 'preact/hooks';
import { Fragment } from 'preact';
import { setScene } from '../../audio';
import { useUI, closeModal, G, setUI, toast, openModal, emit } from '../../game/store';
import { Modal } from '../kit/Modal';
import { Icon } from '../kit/Icon';
import { Crest, Monogram } from '../kit/Crest';
import { PORT } from '../../game/data/ports';
import { DISCOVERY } from '../../game/data/discoveries';
import { SHIP } from '../../game/data/ships';
import { NATIONS, TITLES, COURTS, titleName } from '../../game/data/world';
import { sceneArt, warm } from '../kit/art';
import { refit, viewportInfo } from '../../viewport';
import { HERO } from '../../game/data/people';
import { GOOD } from '../../game/data/goods';
import type { SeaEvent } from '../../game/systems/events';
import type { Scene } from '../../game/systems/story';
import { estimateDays, planRoute, setRoute } from '../../game/systems/sailing';
import { buySupplies, depart, enterPort, renameShip, supplyCostFor } from '../../game/game';
import { isHostile, npcById, odds, oddsLabel, surrenderCargo, tribute, tryEscape } from '../../game/systems/npc';
import { fmt, supplyDays, freeCap, crewMin, fleetCap, consignUnits, DAILY_RATION } from '../../game/rules';
import { mapCtl } from '../MapView';
import { startBattle } from '../../battle/engine';
import { fmtDate } from '../../game/data/world';
import type { Pt } from '../../map/path';
import { save } from '../../game/save';
import { jo } from '../../game/josa';
import { ConflictModal } from '../cloud/Captain';
import { stopAuto } from '../../game/systems/traderoute';
import { CheatModal } from '../cheat/Cheat';
import { Portrait, hasPortrait, PAINTED } from '../kit/Portrait';

// each opened modal is a fresh component: two scenes in a row must not share the line counter
const modalIds = new WeakMap<object, number>();
let modalSeq = 0;
export function Modals() {
  const ui = useUI();
  const m = ui.modal;
  if (!m) return null;
  let id = modalIds.get(m);
  if (!id) { id = ++modalSeq; modalIds.set(m, id); }
  return <Fragment key={id}>{modalFor(m)}</Fragment>;
}
function modalFor(m: { kind: string; data?: unknown }) {
  switch (m.kind) {
    case 'route': return <RouteModal {...(m.data as { dest: string })} />;
    case 'event': return <EventModal e={m.data as SeaEvent} />;
    case 'encounter': case 'fleet': return <FleetModal id={(m.data as { id: number }).id} approach={m.kind === 'encounter'} />;
    case 'discovery': return <DiscoveryModal id={(m.data as { id: string }).id} />;
    case 'scene': return <SceneModal s={m.data as Scene} />;
    case 'diag': return <DiagModal />;
    case 'title': return <TitleModal rank={(m.data as { rank: number }).rank} />;
    case 'report': return <ReportModal r={m.data as { gold: number; fame: number; list: { name: string }[] }} />;
    case 'expfail': return <Modal sub="Expeditio" title="빈손의 귀환" onClose={closeModal} foot={<button class="btn" onClick={closeModal}>확인</button>}><p class="serif">탐사대는 {(m.data as { days: number }).days}일 동안 헤맨 끝에 아무것도 찾지 못하고 돌아왔다. 학식이 높은 항해사가 있다면 성공 확률이 오른다.</p></Modal>;
    case 'rename': return <RenameModal uid={(m.data as { uid: number }).uid} />;
    case 'wreck': return <WreckModal />;
    case 'battle-result': return <BattleResult r={m.data as BattleSummary} />;
    case 'ending': return <EndingModal />;
    case 'ledger': return <CheatModal />;
    case 'confirm': return <ConfirmModal {...(m.data as ConfirmData)} />;
    case 'cloud-conflict': return <ConflictModal {...(m.data as { cloudRaw: string; rev: number })} />;
    default: return null;
  }
}

// ---------------------------------------------------------------
function RouteModal({ dest }: { dest: string }) {
  const [r] = useState(() => {
    const p = PORT[dest];
    const pl = planRoute(p.lon, p.lat, dest);
    return pl ? { ...pl, days: estimateDays(pl.pts) } : null;
  });
  const p = PORT[dest];
  const g = G;
  if (!r) return <Modal title="항로 없음" onClose={closeModal}><p>그 항구로 가는 바닷길을 찾지 못했다.</p></Modal>;
  const need = Math.ceil(r.days * 1.25) + 3;
  const sd = supplyDays();
  const c = supplyCostFor(need);
  const fits = c.w + c.f <= freeCap();
  // the most days of water and food the hold could carry if it held nothing else
  const holdDays = Math.floor((fleetCap() - consignUnits() - Object.values(G.cargo).reduce((a, l) => a + l.qty, 0)) / (Math.max(1, G.crew) * DAILY_RATION * 2));
  const tooFar = holdDays < r.days * 1.1;
  const go = () => {
    if (G.auto?.on) stopAuto();
    if (!depart()) { closeModal(); return; }
    setRoute(r.pts as Pt[], dest);
    mapCtl.follow = true;
    mapCtl.preview = null;
    closeModal();
    setUI({ screen: 'sea', paused: false, panel: null });
  };
  return (
    <Modal sub="Iter" title={`${p.name} 항로`} onClose={closeModal}
      foot={<>
        <button class="btn ghost" onClick={closeModal}>닫기</button>
        <button class="btn red" onClick={go}><Icon name="play" /> 출항</button>
      </>}>
      <dl class="kv" style="font-size:.95rem">
        <dt>항해 거리</dt><dd class="num">{fmt(r.km)} km</dd>
        <dt>예상 일수</dt><dd class="num">약 {Math.ceil(r.days)}일 <span class="tiny muted">(바람에 따라 달라짐)</span></dd>
        <dt>현재 보급</dt><dd class={`num ${sd < r.days * 1.15 ? 'loss' : 'gain'}`}>{sd}일분</dd>
        <dt>선원</dt><dd class={`num ${g.crew < crewMin() ? 'loss' : ''}`}>{g.crew}명 {g.crew < crewMin() ? '(부족)' : ''}</dd>
      </dl>
      {tooFar && (
        <p class="small loss serif" style="margin:.6rem 0 0">이 함대는 물과 식량을 {holdDays}일분까지만 실을 수 있다. 중간 항구에 들러 보급하며 가자.</p>
      )}
      {sd < need && !tooFar && (
        <div class="callout">
          <span class="small serif">여유 있게 {need}일분으로 채우려면 식수 {c.w}, 식량 {c.f} · <b class="num">{fmt(c.cost)}</b></span>
          <button class="btn sm" disabled={c.cost > g.gold || !fits} onClick={() => { buySupplies(c.w, c.f); emit(); }}>{fits ? '보급하기' : '선창 부족'}</button>
        </div>
      )}
      <p class="tiny muted serif" style="margin:.6rem 0 0">{p.desc}</p>
    </Modal>
  );
}

const EVENT_ART: Record<string, string> = {
  Tempestas: 'ev-storm', Scorbutus: 'ev-scurvy', Mures: 'ev-rats', Febris: 'ev-fever',
  Incendium: 'ev-fire', Naufragium: 'ev-flotsam', Epistula: 'ev-bottle', Seditio: 'ev-mutiny',
};
function EventModal({ e }: { e: SeaEvent }) {
  return (
    <Modal sub={e.latin} title={e.title} tone={e.tone === 'bad' ? 'bad' : undefined} art={sceneArt(EVENT_ART[e.latin])}
      foot={<button class="btn" onClick={closeModal}>계속</button>}>
      <p class="serif event-text">{e.text}</p>
      <ul class="event-lines">{e.lines.map((l, i) => <li key={i} class={e.tone === 'bad' ? 'loss' : e.tone === 'good' ? 'gain' : ''}>{l}</li>)}</ul>
    </Modal>
  );
}

function FleetModal({ id, approach }: { id: number; approach: boolean }) {
  const f = npcById(id);
  const [msg, setMsg] = useState<string | null>(null);
  if (!f) { closeModal(); return null; }
  const hostile = isHostile(f);
  const est = oddsLabel(odds(f));
  const kindName = f.kind === 'pirate' ? '해적' : f.kind === 'boss' ? '해적 두목' : f.kind === 'navy' ? '해군' : '상선';
  const counts: Record<string, number> = {};
  for (const s of f.ships) counts[s.type] = (counts[s.type] ?? 0) + 1;
  const fight = () => { closeModal(); startBattle(f.id); };
  const escape = () => {
    if (tryEscape(f)) { toast('바람을 잡아 따돌렸다.', 'good'); closeModal(); setUI({ paused: false }); }
    else { toast('따라잡혔다! 싸울 수밖에 없다.', 'bad'); fight(); }
  };
  const pay = () => {
    const t = tribute(f);
    if (G.gold < t) { toast('바칠 돈이 모자란다.', 'bad'); return; }
    G.gold -= t; f.cooldown = 8; f.aware = 0; f.dest = null;
    toast(`통행료 ${fmt(t)}를 내고 지나갔다.`);
    closeModal(); setUI({ paused: false }); emit();
  };
  const hasGoods = Object.keys(G.cargo).length > 0;
  const giveCargo = () => {
    surrenderCargo(f);
    toast('선창의 화물을 넘겨주고 목숨을 건졌다.', 'bad');
    closeModal(); setUI({ paused: false }); emit();
  };
  const hail = () => {
    if (f.kind === 'merchant') {
      const g = Object.keys(f.cargo ?? {})[0];
      setMsg(g ? `“${jo(GOOD[g].name, '을')} 싣고 가는 길이오. 요즘 ${PORT[G.lastPort].name} 근처는 조용하더군.”` : '“좋은 바람이 함께하길.”');
    } else setMsg('“용무가 없다면 거리를 두시오.”');
  };
  const attackPeaceful = !hostile && f.kind !== 'pirate';
  return (
    <Modal sub={approach ? 'Hostes appropinquant' : 'Classis'} title={f.kind === 'boss' ? '검은 돛 — 바르텔' : f.name} tone={hostile ? 'bad' : undefined}
      onClose={approach ? undefined : () => { closeModal(); }}
      foot={approach ? <>
        {f.kind === 'pirate' && (G.gold >= tribute(f) || !hasGoods
          ? <button class="btn ghost" disabled={G.gold < tribute(f)} onClick={pay}>통행료 {fmt(tribute(f))}</button>
          : <button class="btn ghost" onClick={giveCargo}>화물을 넘긴다</button>)}
        <button class="btn ghost" onClick={escape}>도주</button>
        <button class="btn red" onClick={fight}><Icon name="sword" /> 교전</button>
      </> : <>
        {!hostile && <button class="btn ghost" onClick={hail}>교신</button>}
        <button class="btn ghost" onClick={() => { closeModal(); }}>지나치기</button>
        <button class="btn red" onClick={fight}><Icon name="cannon" /> 공격</button>
      </>}>
      <div class="flex gap" style="align-items:center">
        {PAINTED[f.captain] || PAINTED[f.name] ? <Portrait who={PAINTED[f.captain] ? f.captain : f.name} size={64} /> : <Monogram name={f.kind === 'boss' ? '바' : f.name} size={46} color={hostile ? '#8e2c1f' : '#2a2017'} />}
        <div class="f1">
          <div class="small">{kindName}{f.nation ? ` · ${NATIONS[f.nation].name}` : ''}</div>
          <div class="small">{Object.entries(counts).map(([t, n]) => `${SHIP[t].name} ${n}척`).join(' · ')}</div>
          <div class="small">추정 전력 <b class={est[1]}>{est[0]}</b></div>
        </div>
      </div>
      {approach && <p class="serif" style="margin:.7rem 0 0">{f.kind === 'boss' ? '수평선 위로 검은 돛 세 장이 솟아오른다. 바르텔이다.' : '돛을 올린 함대가 우리 쪽으로 곧장 다가온다. 포문이 열리는 것이 보인다.'}</p>}
      {attackPeaceful && <p class="tiny loss" style="margin:.6rem 0 0">공격하면 {f.nation ? NATIONS[f.nation].short : '해당 세력'}과의 관계가 크게 나빠진다{G.flags.marque ? '' : '. 사략 허가가 없어 본국의 신망도 떨어진다'}.</p>}
      {msg && <p class="serif rumor" style="margin-top:.6rem">{msg}</p>}
    </Modal>
  );
}

/** discoveries that share a painting already made for the story */
const DISC_ART: Record<string, string> = { magellan: 'th-strait' };
function DiscoveryModal({ id }: { id: string }) {
  const d = DISCOVERY[id];
  const art = sceneArt(DISC_ART[id] ?? `d-${id}`);
  return (
    <Modal sub={`Inventum · ${d.cat}`} title={d.name} art={art}
      foot={<button class="btn" onClick={() => { closeModal(); }}>해도에 기록</button>}>
      <div class="disc">
        {!art && <svg viewBox="0 0 60 60" width="64" height="64" class="disc-star"><path d="M30 4l6.5 17.5L55 23l-14.5 11.5L45 53 30 42.5 15 53l4.5-18.5L5 23l18.5-1.5z" fill="none" stroke="#a88438" stroke-width="2" /><circle cx="30" cy="30" r="5" fill="#8e2c1f" /></svg>}
        <p class="serif event-text f1">{d.desc}</p>
      </div>
      <p class="small muted">본국 항구의 총독부나 궁정에 보고하면 {fmt(d.reward)} 두카트와 명성을 받는다.</p>
    </Modal>
  );
}

/** Every size the phone reports, to find out why the game sometimes does not reach the bottom of the screen. */
function DiagModal() {
  const [text, setText] = useState(viewportInfo());
  return (
    <Modal sub="Mensura" title="화면 정보" onClose={closeModal} top wide>
      <div class="flex gap-s" style="align-items:center;margin-bottom:.4rem">
        <span class="tiny muted serif f1">화면 아래에 빈 띠가 보일 때 이 창을 캡처해 보내 주세요. 원인을 찾는 데 씁니다.</span>
        <button class="btn ghost sm" onClick={() => { refit(); setTimeout(() => setText(viewportInfo()), 700); }}>다시 맞추기</button>
      </div>
      <pre class="diag">{text}</pre>
    </Modal>
  );
}

/** The backdrop in force at line i: the last one named at or before it, else the scene's own. */
function artAt(s: Scene, i: number) {
  for (let k = i; k >= 0; k--) if (s.lines[k].art) return sceneArt(s.lines[k].art);
  return sceneArt(s.art);
}

function SceneModal({ s }: { s: Scene }) {
  const [i, setI] = useState(0);
  const line = s.lines[i];
  const art = artAt(s, i);
  useEffect(() => { warm(art); warm(artAt(s, i + 1 < s.lines.length ? i + 1 : i)); }, [s, i]);
  // the three captains speak with their seals; everyone else with a monogram
  const seal = (who: string) => (Object.keys(HERO) as (keyof typeof HERO)[]).find((id) => HERO[id].name.split(' ')[0] === who);
  const end = () => { closeModal(); if (s.ending) openModal('ending'); };
  const next = () => { if (i < s.lines.length - 1) setI(i + 1); else end(); };
  if (art) return <CinemaScene s={s} i={i} art={art} next={next} end={end} seal={seal} />;
  return (
    <div class="scrim scene-scrim" onClick={next}>
      <div class="scene paper frame corners" onClick={(e) => { e.stopPropagation(); next(); }}>
        <div class="scene-head">
          <span class="h-sub">{s.latin}</span>
          <span class="h-title" style="font-size:1.05rem">{s.title}</span>
          <span class="f1" />
          <button class="btn ghost xs" onClick={(e) => { e.stopPropagation(); end(); }}>건너뛰기</button>
        </div>
        <div class="scene-body">
          {line.who ? (
            <div class="flex gap" style="align-items:flex-start">
              {hasPortrait(line.who) ? <Portrait who={line.who} size={PAINTED[line.who] ? 84 : 60} /> : seal(line.who) ? <Crest hero={seal(line.who)!} size={54} /> : <Monogram name={line.who} size={50} />}
              <div class="f1">
                <div class="scene-who serif">{line.who}</div>
                <p class="serif scene-text" key={i}>{line.text}</p>
              </div>
            </div>
          ) : <p class="serif scene-text narr" key={i}>{line.text}</p>}
        </div>
        <div class="scene-foot tiny muted"><span class="num">{i + 1} / {s.lines.length}</span><span>화면을 누르면 계속</span></div>
      </div>
    </div>
  );
}

/** A scene with a painting, played like a film: the picture fills the screen and is shown alone for a moment
 *  (and again whenever it changes), the words come as subtitles in a low band at the foot, the title sits as a
 *  caption in the corner, and the eye button hides the words to look at the picture. A tap during the pause
 *  brings the words at once. */
function CinemaScene({ s, i, art, next, end, seal }: { s: Scene; i: number; art: string; next: () => void; end: () => void; seal: (w: string) => string | undefined }) {
  const line = s.lines[i];
  const [shown, setShown] = useState(''); // the painting whose quiet moment is over
  const [peek, setPeek] = useState(false);
  const pausing = shown !== art;
  useEffect(() => {
    if (shown === art) return;
    const t = setTimeout(() => setShown(art), shown ? 900 : 1300);
    return () => clearTimeout(t);
  }, [art, shown]);
  const tap = () => {
    if (peek) { setPeek(false); return; }
    if (pausing) { setShown(art); return; }
    next();
  };
  const face = line.who ? (hasPortrait(line.who) ? <Portrait who={line.who} size={PAINTED[line.who] ? 64 : 52} /> : seal(line.who) ? <Crest hero={seal(line.who) as keyof typeof HERO} size={46} tone="light" /> : <Monogram name={line.who} size={44} />) : null;
  return (
    <div class={`scrim cinema${pausing || peek ? ' bare' : ''}`} onClick={tap}>
      <img class="cinema-art" key={art} src={art} alt="" decoding="async" />
      <div class="cinema-cap">
        <span class="fell">{s.latin}</span>
        <b class="serif">{s.title}</b>
      </div>
      <div class="cinema-tools">
        <button class="cinema-btn" aria-label={peek ? '글 보기' : '그림만 보기'} onClick={(e) => { e.stopPropagation(); setPeek(!peek); }}><Icon name={peek ? 'scroll' : 'eye'} /></button>
        <button class="cinema-btn" onClick={(e) => { e.stopPropagation(); end(); }}>건너뛰기</button>
      </div>
      <div class="cinema-sub" key={i}>
        {face && <div class="cinema-face">{face}</div>}
        <div class="cinema-words">
          {line.who && <div class="cinema-who serif">{line.who}</div>}
          <p class={`serif cinema-text${line.who ? '' : ' narr'}`}>{line.text}</p>
        </div>
        <span class="cinema-step num">{i + 1}/{s.lines.length}</span>
      </div>
      {peek && <div class="cinema-hint">화면을 누르면 글이 돌아옵니다</div>}
    </div>
  );
}

function TitleModal({ rank }: { rank: number }) {
  const t = TITLES[rank];
  const c = COURTS[G.nation];
  const name = titleName(rank, G.nation);
  return (
    <Modal sub="Dignitas" title={`${name} ${c.rank} 수여`} art={sceneArt('res-title')} foot={<button class="btn" onClick={closeModal}>감사히 받들겠습니다</button>}>
      <div class="center" style="flex-direction:column;gap:.6rem;padding:.4rem 0">
        <Crest hero={G.hero} size={84} motto={HERO[G.hero].motto} />
        <p class="serif" style="text-align:center;margin:0">{c.grant(name)}<br />이제 함대를 <b>{t.ships}척</b>까지 거느릴 수 있으며, 매달 <b>{fmt(t.stipend)}</b> 두카트의 봉록을 받는다.</p>
      </div>
    </Modal>
  );
}

function ReportModal({ r }: { r: { gold: number; fame: number; list: { name: string }[] } }) {
  return (
    <Modal sub="Relatio" title="발견 보고" foot={<button class="btn" onClick={closeModal}>물러나기</button>}>
      <p class="serif">{r.list.map((d) => d.name).join(', ')}에 대한 보고서가 받아들여졌다.</p>
      <dl class="kv"><dt>포상금</dt><dd class="num gain">+{fmt(r.gold)}</dd><dt>모험 명성</dt><dd class="num gain">+{fmt(r.fame)}</dd></dl>
    </Modal>
  );
}

function RenameModal({ uid }: { uid: number }) {
  const s = G.fleet.find((x) => x.uid === uid);
  const [v, setV] = useState(s?.name ?? '');
  if (!s) return null;
  return (
    <Modal title="배 이름 짓기" onClose={closeModal} foot={<button class="btn" onClick={() => { renameShip(uid, v); closeModal(); }}>정하기</button>}>
      <input class="text-in serif" value={v} maxLength={14} onInput={(e) => setV((e.target as HTMLInputElement).value)} />
    </Modal>
  );
}

function WreckModal() {
  const recover = () => {
    const pid = G.lastPort;
    G.crew = Math.max(crewMin(), 8);
    G.morale = 30;
    G.cargo = {};
    G.gold = Math.round(G.gold * 0.7);
    for (const s of G.fleet) s.hp = Math.max(s.hp, Math.round(s.maxHp * 0.3));
    G.route = null;
    enterPort(pid);
    closeModal();
    setUI({ screen: 'port', facility: 'harbor' });
  };
  return (
    <Modal sub="Naufragium" title="유령선" tone="bad" art={sceneArt('res-wreck')} foot={<button class="btn" onClick={recover}>{PORT[G.lastPort].name}에서 다시 시작</button>}>
      <p class="serif">갑판 위에 움직이는 사람이 아무도 없다. 표류하던 배는 지나가던 어선에 발견되어 {PORT[G.lastPort].name}까지 끌려갔다. 화물은 모두 사라졌고, 남은 돈의 일부를 구조비로 치렀다.</p>
    </Modal>
  );
}

export interface BattleSummary { win: boolean; fled?: boolean; gold: number; captured: string[]; sunk: number; lostShips: string[]; fame: number; goods: [string, number][]; enemy: string }
function BattleResult({ r }: { r: BattleSummary }) {
  const done = () => { closeModal(); save(); setUI({ paused: false }); };
  return (
    <Modal sub={r.win ? 'Victoria' : r.fled ? 'Fuga' : 'Clades'} title={r.win ? '승리' : r.fled ? '이탈' : '패배'} tone={r.win ? 'good' : 'bad'} art={sceneArt(r.win ? 'res-win' : 'res-loss')}
      foot={<button class="btn" onClick={done}>항해 계속</button>}>
      <p class="serif">{r.win ? `${jo(r.enemy, '을')} 격파했다.` : r.fled ? '포연을 뚫고 전장을 벗어났다.' : '함대는 큰 피해를 입고 간신히 물러났다.'}</p>
      <dl class="kv">
        {r.gold > 0 && <><dt>노획 금화</dt><dd class="num gain">+{fmt(r.gold)}</dd></>}
        {r.goods.length > 0 && <><dt>노획 화물</dt><dd>{r.goods.map(([g, n]) => `${GOOD[g].name} ${n}`).join(', ')}</dd></>}
        {r.captured.length > 0 && <><dt>나포</dt><dd>{r.captured.join(', ')}</dd></>}
        {r.sunk > 0 && <><dt>격침</dt><dd class="num">{r.sunk}척</dd></>}
        {r.lostShips.length > 0 && <><dt>잃은 배</dt><dd class="loss">{r.lostShips.join(', ')}</dd></>}
        {r.fame > 0 && <><dt>전투 명성</dt><dd class="num gain">+{r.fame}</dd></>}
      </dl>
    </Modal>
  );
}

function EndingModal() {
  const g = G;
  useEffect(() => setScene('title'), []);
  const h = HERO[g.hero];
  return (
    <Modal sub="Finis" title={`${h.name}의 항해`} wide
      foot={<>
        <button class="btn ghost" onClick={() => { closeModal(); save(); setUI({ screen: 'title' }); }}>타이틀로</button>
        <button class="btn red" onClick={() => { closeModal(); save(); }}>계속 항해하기</button>
      </>}>
      <div class="flex gap-l" style="align-items:center">
        <Crest hero={g.hero} size={110} motto={h.motto} />
        <dl class="kv f1">
          <dt>항해 종료일</dt><dd>{fmtDate(g.day)}</dd>
          <dt>{COURTS[g.nation].rank}</dt><dd>{titleName(g.rank, g.nation)}</dd>
          <dt>총자산</dt><dd class="num">{fmt(g.gold + g.deposit - g.loan)}</dd>
          <dt>교역 이익</dt><dd class="num">{fmt(g.tally.profit)}</dd>
          <dt>발견물</dt><dd class="num">{Object.keys(g.found).length}건</dd>
          <dt>방문 항구</dt><dd class="num">{g.tally.visited.length}곳</dd>
          <dt>격파·나포</dt><dd class="num">{g.tally.sunk + g.tally.captured}척</dd>
        </dl>
      </div>
      <p class="serif muted" style="margin:.8rem 0 0">이야기는 끝났지만 바다는 계속된다. 남은 발견물과 항구가 당신을 기다린다.</p>
    </Modal>
  );
}

export { enterPort };

// ---------------------------------------------------------------
export interface ConfirmData { sub?: string; title: string; lines: [string, string][]; note?: string; ok: string; onOk: () => void }
/** A question before spending: what it is, what changes, what it is good for. */
function ConfirmModal({ sub, title, lines, note, ok, onOk }: ConfirmData) {
  return (
    <Modal sub={sub} title={title} onClose={closeModal}
      foot={<>
        <button class="btn ghost" onClick={closeModal}>그만두기</button>
        <button class="btn red" onClick={() => { closeModal(); onOk(); }}>{ok}</button>
      </>}>
      <dl class="kv">{lines.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
      {note && <p class="small serif muted" style="margin:.7rem 0 0;line-height:1.6">{note}</p>}
    </Modal>
  );
}
