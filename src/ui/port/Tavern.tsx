import { useState } from 'preact/hooks';
import { useGame, openModal } from '../../game/store';
import { DISCOVERIES } from '../../game/data/discoveries';
import { STAT_NAMES } from '../../game/data/people';
import { CREW_COST, departMin, expedition, expeditionCost, hireCrew, hireOfficer, officersHere, restAtInn, rumor, treatCrew, volunteers } from '../../game/game';
import { crewMax, crewMin, fmt, totalFame } from '../../game/rules';
import { Icon } from '../kit/Icon';
import { Portrait } from '../kit/Portrait';
import { Stepper } from '../kit/Modal';
import type { StatKey } from '../../game/types';

export function Tavern({ pid }: { pid: string }) {
  const g = useGame();
  const room = crewMax() - g.crew;
  const [n, setN] = useState(Math.max(0, Math.min(room, crewMin() - g.crew > 0 ? crewMin() - g.crew + 5 : room)));
  const [talk, setTalk] = useState<string | null>(null);
  const officers = officersHere(pid);
  const exps = DISCOVERIES.filter((d) => d.inland === pid && !g.found[d.id]);
  const fame = totalFame();
  const hireN = Math.min(n, room);
  return (
    <div class="tavern scroll">
      <div class="tv-grid">
        <section>
          <div class="h-sec">선원</div>
          <div class="flex gap" style="align-items:baseline">
            <b class="num" style="font-size:1.3rem">{g.crew}</b><span class="muted small">/ 최대 {crewMax()} · 최소 운용 {crewMin()}</span>
          </div>
          <div class="meter" style="margin:.35rem 0 .2rem"><i style={`width:${(g.crew / Math.max(1, crewMax())) * 100}%`} /></div>
          <div class="flex small" style="justify-content:space-between"><span class="muted">사기</span><b class="num">{Math.round(g.morale)}</b></div>
          <div class="meter red" style="margin:.2rem 0 .7rem"><i style={`width:${g.morale}%`} /></div>
          {room > 0 ? (
            <>
              <Stepper value={hireN} min={0} max={room} step={5} onChange={setN} />
              <div class="flex gap-s" style="align-items:center;margin-top:.4rem">
                <span class="small num">{hireN}명 · {fmt(hireN * CREW_COST)}</span>
                <span class="f1" />
                <button class="btn sm" disabled={!hireN || hireN * CREW_COST > g.gold} onClick={() => { hireCrew(hireN); setN(0); }}><Icon name="crew" /> 고용</button>
              </div>
            </>
          ) : <p class="small muted">배마다 선원이 가득 찼다.</p>}
          {g.crew < departMin() && g.gold < (departMin() - g.crew) * CREW_COST && (
            <div class="callout">
              <span class="small serif">출항하려면 {departMin() - g.crew}명이 더 있어야 하는데 품삯이 모자란다. 몫을 약속하면 부두의 일꾼들이 따라나선다.</span>
              <button class="btn sm" onClick={volunteers}>일꾼 태우기 (사기 −10)</button>
            </div>
          )}
          <div class="rule" />
          <div class="flex gap-s" style="flex-wrap:wrap">
            <button class="btn ghost sm" disabled={g.gold < Math.max(60, g.crew * 6)} onClick={treatCrew}><Icon name="tavern" /> 한턱 내기 {fmt(Math.max(60, g.crew * 6))}</button>
            <button class="btn ghost sm" disabled={g.gold < 40 + g.fleet.length * 20} onClick={restAtInn}><Icon name="rest" /> 하룻밤 묵기 {40 + g.fleet.length * 20}</button>
          </div>
        </section>
        <section>
          <div class="h-sec">소문</div>
          <div class="rumor serif">{talk ?? '“어이, 선장. 한 잔 사면 재미있는 이야기를 들려주지.”'}</div>
          <button class="btn ghost sm" style="margin-top:.5rem" disabled={g.gold < 30} onClick={() => setTalk(rumor(pid))}><Icon name="tavern" /> 술 한 잔 사기 · 30</button>
          {exps.length > 0 && (
            <>
              <div class="h-sec" style="margin-top:1rem">내륙 탐사</div>
              {exps.map((d) => (
                <div class="row" key={d.id}>
                  <span class="grow"><span class="t serif">{g.hints.includes(d.id) ? d.name : '미지의 유적'}</span><span class="s">{d.hint}</span></span>
                  <button class="btn sm" disabled={g.gold < expeditionCost(d.id)} onClick={() => { const r = expedition(d.id); if (r) openModal(r.ok ? 'discovery' : 'expfail', r.ok ? { id: d.id } : r); }}>
                    <Icon name="expedition" /> {fmt(expeditionCost(d.id))}
                  </button>
                </div>
              ))}
            </>
          )}
        </section>
      </div>
      <div class="h-sec" style="margin-top:.8rem">항해사</div>
      {officers.length === 0 && <p class="small muted serif">오늘은 일자리를 찾는 항해사가 보이지 않는다.</p>}
      {officers.map((o) => {
        const locked = fame < o.fame;
        return (
          <div class="card-row" key={o.id}>
            <Portrait who={o.name} size={48} />
            <div class="grow">
              <div><b class="serif">{o.name}</b> <span class="fell muted small">{o.latin}</span></div>
              <div class="tiny muted serif">{o.bio}</div>
              <div class="statline num">
                {(Object.keys(STAT_NAMES) as StatKey[]).map((k) => <span key={k}>{STAT_NAMES[k]} <b>{o.stats[k]}</b></span>)}
              </div>
            </div>
            <div class="col" style="align-items:flex-end;gap:.3rem">
              <span class="tiny muted num">월급 {o.wage}</span>
              {locked
                ? <span class="chip red">명성 {fmt(o.fame)} 필요</span>
                : <button class="btn sm" disabled={g.gold < o.wage * 3} onClick={() => hireOfficer(o.id)}>계약 {fmt(o.wage * 3)}</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
