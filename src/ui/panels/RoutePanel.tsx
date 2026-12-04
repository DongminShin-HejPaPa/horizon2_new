import { useMemo, useState } from 'preact/hooks';
import { useGame, toast } from '../../game/store';
import { PORT } from '../../game/data/ports';
import { GOOD } from '../../game/data/goods';
import { REGIONS } from '../../game/data/world';
import { seaKm } from '../../game/data/seadist';
import { buyPrice } from '../../game/systems/economy';
import { cruiseKmPerDay } from '../../game/systems/sailing';
import {
  MAX_STOPS, addStop, clearRoute, lapEstimate, moveStop, removeStop, routeProblem, setStop, startAuto, stopAuto,
} from '../../game/systems/traderoute';
import { fmt } from '../../game/rules';
import type { AutoStop } from '../../game/types';
import { Icon } from '../kit/Icon';

const SELL: { id: AutoStop['sell']; name: string }[] = [
  { id: 'profit', name: '이익 날 때만' },
  { id: 'all', name: '모두' },
  { id: 'none', name: '팔지 않음' },
];
const buyLabel = (b: string) => (b === 'auto' ? '자동' : b === 'none' ? '안 함' : GOOD[b]?.name ?? '—');
const sellLabel = (s: AutoStop['sell']) => SELL.find((x) => x.id === s)!.name;

export function RoutePanel() {
  const g = useGame();
  const a = g.auto;
  const stops = a?.stops ?? [];
  const [open, setOpen] = useState<number | null>(null);
  const [picking, setPicking] = useState(stops.length < 2);
  const [q, setQ] = useState('');
  const speed = cruiseKmPerDay();

  const sig = stops.map((s) => `${s.port}:${s.buy}`).join('|');
  const est = useMemo(() => lapEstimate(), [sig, Math.floor(g.day), Math.round(g.gold / 250), g.fleet.length]);
  const problem = routeProblem();

  const from = stops.length ? stops[stops.length - 1].port : g.at.port ?? g.lastPort;
  const cands = useMemo(() => g.knownPorts
    .filter((id) => PORT[id].kind === 'port' && id !== stops[stops.length - 1]?.port)
    .map((id) => ({ id, km: seaKm(from, id) }))
    .sort((x, y) => x.km - y.km), [from, g.knownPorts.length, sig]);
  const shown = q ? cands.filter((c) => PORT[c.id].name.includes(q) || REGIONS[PORT[c.id].region].name.includes(q)) : cands;

  const start = () => { if (startAuto()) toast('교역 항로 자동 운항을 시작했다.', 'good'); };
  const stop = () => { stopAuto(); toast('자동 운항을 멈췄다. 지금 가던 항로는 그대로 간다.'); };

  return (
    <div class="cap-grid wide route-panel">
      <section class="col">
        <div class="h-sec">기항지 <span class="tiny muted" style="font-weight:400">{stops.length}/{MAX_STOPS} · 마지막 기항지에서 첫 기항지로 돌아온다</span></div>
        {stops.length === 0 && <p class="small muted serif" style="margin:.2rem 0 .6rem">돌고 싶은 항구를 순서대로 더하세요. 각 항구에서 팔고, 다음 항구에서 비싸게 팔릴 물건을 사서 싣는다.</p>}
        <div class="rt-list">
          {stops.map((s, k) => {
            const p = PORT[s.port];
            const isOpen = open === k;
            const next = a?.on && a.i === k;
            return (
              <div key={`${s.port}-${k}`} class={`rt-stop ${isOpen ? 'open' : ''} ${next ? 'next' : ''}`}>
                <button class="rt-head" onClick={() => setOpen(isOpen ? null : k)}>
                  <span class="rt-num num">{k + 1}</span>
                  <span class="grow">
                    <span class="t serif">{p.name}{next && <span class="tiny rubric"> · 향하는 중</span>}</span>
                    <span class="s">매입 {buyLabel(s.buy)} · 매각 {sellLabel(s.sell)}</span>
                  </span>
                  <Icon name={isOpen ? 'up' : 'down'} />
                </button>
                {isOpen && (
                  <div class="rt-opts">
                    <div class="rt-lbl">매입 <span class="muted">— 다음 기항지 {PORT[stops[(k + 1) % stops.length]?.port]?.name ?? ''}에서 팔 물건</span></div>
                    <div class="rt-chips">
                      <button class={`rt-chip ${s.buy === 'auto' ? 'on' : ''}`} onClick={() => setStop(k, { buy: 'auto' })}>자동 · 가장 이익</button>
                      {p.sells.map((gid) => (
                        <button key={gid} class={`rt-chip ${s.buy === gid ? 'on' : ''}`} onClick={() => setStop(k, { buy: gid })}>
                          {GOOD[gid].name} <span class="num tiny">{Math.round(buyPrice(s.port, gid))}</span>
                        </button>
                      ))}
                      <button class={`rt-chip ${s.buy === 'none' ? 'on' : ''}`} onClick={() => setStop(k, { buy: 'none' })}>사지 않음</button>
                    </div>
                    <div class="rt-lbl">매각</div>
                    <div class="seg">
                      {SELL.map((x) => <button key={x.id} class={s.sell === x.id ? 'on' : ''} onClick={() => setStop(k, { sell: x.id })}>{x.name}</button>)}
                    </div>
                    <div class="rt-tools">
                      <button class="btn ghost sm" disabled={k === 0} onClick={() => { moveStop(k, -1); setOpen(k - 1); }}><Icon name="up" /> 앞으로</button>
                      <button class="btn ghost sm" disabled={k === stops.length - 1} onClick={() => { moveStop(k, 1); setOpen(k + 1); }}><Icon name="down" /> 뒤로</button>
                      <button class="btn ghost sm" onClick={() => { removeStop(k); setOpen(null); }}><Icon name="close" /> 빼기</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {stops.length < MAX_STOPS && (picking ? (
          <div class="rt-pick">
            <div class="flex gap-s" style="align-items:center">
              <input class="search f1" style="margin:0;width:auto" placeholder="항구 검색" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
              {stops.length >= 2 && <button class="btn ghost sm" onClick={() => { setPicking(false); setQ(''); }}>닫기</button>}
            </div>
            <div class="rows scroll rt-cands">
              {shown.map(({ id, km }) => (
                <button key={id} class="row tap" onClick={() => { addStop(id); setQ(''); if (stops.length + 1 >= MAX_STOPS) setPicking(false); }}>
                  <span class="grow"><span class="t serif">{PORT[id].name}</span><span class="s">{REGIONS[PORT[id].region].name}</span></span>
                  <span class="tiny muted num">{stops.length || g.at.port ? `약 ${Math.max(1, Math.round(km / speed))}일` : ''}</span>
                  <Icon name="plus" />
                </button>
              ))}
              {!shown.length && <p class="small muted" style="padding:.5rem">맞는 항구가 없다.</p>}
            </div>
          </div>
        ) : (
          <button class="btn ghost block" style="margin-top:.5rem" onClick={() => setPicking(true)}><Icon name="plus" /> 기항지 더하기</button>
        ))}
      </section>

      <section class="col">
        <div class="h-sec">운항 계획 <span class="tiny muted" style="font-weight:400">지금 시세와 자금 기준</span></div>
        {est.legs.length ? (
          <>
            <div class="rt-legs">
              {est.legs.map((l, k) => (
                <div class="rt-leg" key={k}>
                  <div class="serif"><b>{PORT[l.from].name}</b> → {PORT[l.to].name} <span class="tiny muted num">약 {Math.max(1, Math.round(l.days))}일</span></div>
                  <div class="small num">
                    {l.picks.length ? l.picks.map((p) => `${GOOD[p.gid].name} ${p.n}`).join(' · ') : <span class="muted">싣지 않음</span>}
                    {l.profit > 0 && <b class="gain"> +{fmt(Math.round(l.profit))}</b>}
                  </div>
                </div>
              ))}
            </div>
            <div class="rt-total">
              <span>한 바퀴 약 <b class="num">{Math.round(est.days)}일</b></span>
              <span>예상 이익 <b class={`num ${est.profit > 0 ? 'gain' : ''}`}>{est.profit > 0 ? '+' : ''}{fmt(Math.round(est.profit))}</b></span>
            </div>
          </>
        ) : <p class="small muted serif">기항지를 둘 이상 정하면 항해 일수와 예상 이익을 계산한다.</p>}

        {a?.on && (
          <div class="rt-status">
            <b class="serif">운항 중</b> · {a.loops + 1}바퀴째 · 기항 {a.legs}회 · 누적 <b class={a.profit >= 0 ? 'gain' : 'loss'}>{a.profit >= 0 ? '+' : '−'}{fmt(Math.abs(a.profit))}</b>
          </div>
        )}
        <div class="flex gap-s" style="margin-top:.7rem">
          {a?.on
            ? <button class="btn lg f1" onClick={stop}><Icon name="stop" /> 자동 운항 멈추기</button>
            : <button class="btn red lg f1" disabled={!!problem} onClick={start}><Icon name="play" /> 자동 운항 시작</button>}
          {stops.length > 0 && !a?.on && <button class="btn ghost lg" onClick={() => { clearRoute(); setPicking(true); }}>비우기</button>}
        </div>
        {problem && stops.length > 0 && !a?.on && <p class="tiny loss" style="margin:.4rem 0 0">{problem}</p>}
        <p class="tiny muted serif" style="margin:.7rem 0 0;line-height:1.6">
          기항할 때마다 보급·수리·선원 충원을 알아서 마치고 바로 출항한다. 폭풍 같은 일은 확인만 하면 계속 가고,
          해적과 마주치면 선장의 결정을 기다린다. 기함이 크게 상하거나 돈이 모자라면, 또는 지도를 눌러 직접 항로를 정하면 멈춘다.
        </p>
      </section>
    </div>
  );
}
