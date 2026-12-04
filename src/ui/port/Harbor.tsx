import { useMemo, useState } from 'preact/hooks';
import { useGame, setUI, openModal, G } from '../../game/store';
import { PORT } from '../../game/data/ports';
import { NATIONS, REGIONS } from '../../game/data/world';
import { buySupplies, depart, supplyCostFor, departMin, hireCrew, volunteers, CREW_COST, creditQuote, supplyOnCredit, CREDIT_DAYS } from '../../game/game';
import { stopAuto } from '../../game/systems/traderoute';
import { DAILY_RATION, fmt, freeCap, fleetCap, usedCap, supplyDays, crewMin } from '../../game/rules';
import { WATER_PRICE, FOOD_PRICE } from '../../game/systems/economy';
import { seaKm } from '../../game/data/seadist';
import { cruiseKmPerDay } from '../../game/systems/sailing';
import { Icon } from '../kit/Icon';
import { mapCtl } from '../MapView';
import { storyTarget } from '../../game/systems/story';

export function Harbor({ pid }: { pid: string }) {
  const g = useGame();
  const [q, setQ] = useState('');
  const perDay = Math.max(1, g.crew) * DAILY_RATION;
  const days = supplyDays();
  const presets = [20, 40, 60, 90, 120];
  const storyPort = storyTarget()?.port;
  const dests = useMemo(() => g.knownPorts.filter((id) => id !== pid)
    .map((id) => ({ id, km: seaKm(pid, id) }))
    .sort((a, b) => (a.id === storyPort ? -1 : b.id === storyPort ? 1 : a.km - b.km)), [pid, g.knownPorts.length, storyPort]);
  const shown = q ? dests.filter((d) => PORT[d.id].name.includes(q) || REGIONS[PORT[d.id].region].name.includes(q)) : dests;
  const lowCrew = g.crew < crewMin();
  const speed = cruiseKmPerDay();

  const short = Math.max(0, departMin() - g.crew);
  const toSea = () => {
    if (G.auto?.on) stopAuto();
    if (!depart()) return;
    mapCtl.preview = null;
    setUI({ screen: 'sea', paused: true, panel: null });
  };
  return (
    <div class="harbor">
      <section class="hb-supply">
        <div class="h-sec">보급</div>
        <div class="sup-grid">
          <div><Icon name="water" /><span class="muted small">식수</span><b class="num">{Math.floor(g.water)}</b></div>
          <div><Icon name="food" /><span class="muted small">식량</span><b class="num">{Math.floor(g.food)}</b></div>
          <div><Icon name="crew" /><span class="muted small">선원</span><b class="num">{g.crew}</b></div>
          <div><Icon name="cargo" /><span class="muted small">선창</span><b class="num">{usedCap()}/{fleetCap()}</b></div>
        </div>
        <div class="small serif" style="margin:.5rem 0">
          현재 <b class="num">{days}일</b>분 · 하루 소모 식수·식량 각 <span class="num">{perDay.toFixed(1)}</span>
        </div>
        <div class="presets">
          {presets.map((d) => {
            const c = supplyCostFor(d);
            const fits = c.w + c.f <= freeCap();
            return (
              <button key={d} class="btn ghost sm" disabled={(!c.w && !c.f) || c.cost > g.gold || !fits} onClick={() => buySupplies(c.w, c.f)}>
                <span>{d}일</span><span class="tiny num muted">{c.w || c.f ? fmt(c.cost) : '충분'}</span>
              </button>
            );
          })}
          <button class="btn ghost sm" disabled={freeCap() < 2} onClick={() => { const room = freeCap(); buySupplies(room / 2, room / 2); }}>
            <span>가득</span><span class="tiny num muted">{fmt(Math.round((freeCap() / 2) * (WATER_PRICE + FOOD_PRICE)))}</span>
          </button>
        </div>
        {days < 10 && creditQuote().ok && (
          <div class="callout">
            <span class="small serif">물과 식량을 살 돈이 모자란다. 선구상이 {CREDIT_DAYS}일분을 외상으로 내주겠다고 한다. (빚 {fmt(Math.ceil(creditQuote().cost * 1.2))})</span>
            <button class="btn sm" onClick={supplyOnCredit}>외상으로 받기</button>
          </div>
        )}
        {short > 0 ? (
          <div class="callout">
            <span class="small serif loss">선원이 모자라 출항할 수 없다. (최소 {departMin()}명, {short}명 부족)</span>
            {g.gold >= short * CREW_COST
              ? <button class="btn sm" onClick={() => hireCrew(short)}>{short}명 고용 · {fmt(short * CREW_COST)}</button>
              : <button class="btn sm" onClick={volunteers}>부두 일꾼 태우기 (사기 −10)</button>}
          </div>
        ) : lowCrew && <p class="small loss" style="margin:.5rem 0 0">선원이 최소 운용 인원({crewMin()})보다 적어 속도가 크게 떨어진다. 주점에서 고용하자.</p>}
        <div class="flex gap-s" style="margin-top:auto;padding-top:.8rem">
          <button class="btn ghost lg" onClick={() => setUI({ panel: 'route' })}><Icon name="route" /> 교역 항로{g.auto?.stops.length ? ` ${g.auto.stops.length}` : ''}</button>
          <button class="btn red lg f1" onClick={toSea}><Icon name="fleet" /> 바다로 나가기</button>
        </div>
      </section>
      <section class="hb-dest">
        <div class="h-sec">목적지 <input class="search" placeholder="항구 검색" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} /></div>
        <div class="rows scroll f1">
          {shown.map(({ id, km }) => {
            const d = PORT[id];
            const est = Math.max(1, Math.round(km / speed));
            return (
              <button key={id} class="row tap" onClick={() => openModal('route', { dest: id, fromPort: pid })}>
                <i class="dot" style={`background:${d.nation ? NATIONS[d.nation].color : '#9b8a6e'}`} />
                <span class="grow">
                  <span class="t serif">{d.name}{d.kind === 'anchorage' && <span class="tiny muted"> · 정박지</span>}{id === storyPort && <span class="chip red" style="margin-left:.4em">이야기</span>}</span>
                  <span class="s">{REGIONS[d.region].name}{g.quests.some((x) => x.to === id) ? ' · 의뢰 목적지' : ''}</span>
                </span>
                <span class="tiny muted num">약 {est}일</span>
                <Icon name="next" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
