// The captain's secret ledger: an editor opened by tapping the captain's seal seven times.
// Changes apply at once; nothing about the save format changes.
import { useState } from 'preact/hooks';
import { useGame, emit, closeModal, setUI, toast } from '../../game/store';
import { NATIONS, NATION_IDS, TITLES, titleName } from '../../game/data/world';
import { STAT_NAMES } from '../../game/data/people';
import { PORT, PORTS } from '../../game/data/ports';
import { SHIP } from '../../game/data/ships';
import { CHART_AREAS } from '../../game/data/people';
import { crewMax, fleetCap, fmt, usedCap } from '../../game/rules';
import { enterPort } from '../../game/game';
import { revealRect } from '../../game/systems/fog';
import { storyCheck } from '../../game/systems/story';
import { save } from '../../game/save';
import type { NationId, StatKey } from '../../game/types';
import { Modal } from '../kit/Modal';
import { Icon } from '../kit/Icon';

let taps: number[] = [];
/** Seven taps within three seconds on the captain's seal. */
export function sealTapped(open: () => void) {
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 3000), now];
  if (taps.length >= 7) { taps = []; open(); }
}

const TABS = [['purse', '재물'], ['captain', '선장'], ['realm', '외교'], ['fleet', '함대'], ['world', '세계']] as const;

function Num({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div class="ch-row">
      <span class="ch-label">{label}</span>
      <button class="btn ghost xs" onClick={() => onChange(Math.max(min, value - step))} aria-label="줄이기"><Icon name="minus" /></button>
      <input class="range f1" type="range" min={min} max={max} step={1} value={value} onInput={(e) => onChange(Number((e.target as HTMLInputElement).value))} />
      <button class="btn ghost xs" onClick={() => onChange(Math.min(max, value + step))} aria-label="늘리기"><Icon name="plus" /></button>
      <b class="num ch-val">{fmt(value)}</b>
    </div>
  );
}

export function CheatModal() {
  const g = useGame();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('purse');
  const [port, setPort] = useState('');
  const touch = () => { g.flags.ledger = 1; emit(); };
  const setGold = (v: number) => { g.gold = Math.max(0, Math.round(v)); touch(); };

  return (
    <Modal sub="Liber Secretus" title="선장의 비밀 장부" wide onClose={() => { save(); closeModal(); }}>
      <div class="seg" style="margin-bottom:.7rem;flex-wrap:wrap">
        {TABS.map(([id, name]) => <button key={id} class={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{name}</button>)}
      </div>

      {tab === 'purse' && (
        <div class="ch-col">
          <div class="ch-row"><span class="ch-label">자금</span><b class="num ch-big">{fmt(g.gold)}</b></div>
          <div class="flex gap-s" style="flex-wrap:wrap">
            {[1000, 10000, 100000, 1000000].map((n) => <button key={n} class="btn ghost sm" onClick={() => setGold(g.gold + n)}>+{fmt(n)}</button>)}
            <button class="btn ghost sm" onClick={() => setGold(0)}>0으로</button>
          </div>
          <div class="flex gap-s" style="align-items:center;margin-top:.4rem">
            <input class="text-in num" style="max-width:12rem" inputMode="numeric" placeholder="원하는 금액" onChange={(e) => { const v = Number((e.target as HTMLInputElement).value.replace(/[^0-9]/g, '')); if (v >= 0) setGold(v); }} />
            <span class="tiny muted">입력 후 다른 곳을 누르면 적용</span>
          </div>
          <div class="ch-row" style="margin-top:.6rem"><span class="ch-label">예금</span><b class="num">{fmt(g.deposit)}</b>
            <button class="btn ghost xs" onClick={() => { g.deposit += 100000; touch(); }}>+100,000</button></div>
          <div class="ch-row"><span class="ch-label">대출</span><b class="num">{fmt(g.loan)}</b>
            <button class="btn ghost xs" onClick={() => { g.loan = 0; g.loanDue = 0; touch(); }}>탕감</button></div>
          {(g.flags.debt as number) > 0 && (
            <div class="ch-row"><span class="ch-label">가문의 빚</span><b class="num">{fmt(g.flags.debt as number)}</b>
              <button class="btn ghost xs" onClick={() => { g.flags.debt = 0; storyCheck('debt'); touch(); }}>탕감</button></div>
          )}
        </div>
      )}

      {tab === 'captain' && (
        <div class="ch-col">
          {(Object.keys(STAT_NAMES) as StatKey[]).map((k) => (
            <Num key={k} label={STAT_NAMES[k]} value={g.stats[k]} min={1} max={99} step={5} onChange={(v) => { g.stats[k] = v; touch(); }} />
          ))}
          <div class="h-sec" style="margin-top:.5rem">명성</div>
          {(['trade', 'explore', 'battle'] as const).map((k) => (
            <Num key={k} label={{ trade: '교역', explore: '모험', battle: '전투' }[k]} value={g.fame[k]} min={0} max={30000} step={500} onChange={(v) => { g.fame[k] = v; touch(); }} />
          ))}
          <div class="h-sec" style="margin-top:.5rem">작위</div>
          <div class="seg" style="flex-wrap:wrap">
            {TITLES.map((t, i) => <button key={t.name} class={g.rank === i ? 'on' : ''} onClick={() => { g.rank = i; touch(); }}>{titleName(i, g.nation)}</button>)}
          </div>
          <div style="margin-top:.5rem"><Num label="사기" value={Math.round(g.morale)} min={0} max={100} step={10} onChange={(v) => { g.morale = v; touch(); }} /></div>
        </div>
      )}

      {tab === 'realm' && (
        <div class="ch-col">
          {NATION_IDS.filter((n) => n !== g.nation).map((n: NationId) => (
            <Num key={n} label={NATIONS[n].short} value={Math.round(g.relations[n])} min={-100} max={100} step={10} onChange={(v) => { g.relations[n] = v; touch(); }} />
          ))}
          <div class="flex gap-s" style="margin-top:.4rem">
            <button class="btn ghost sm" onClick={() => { for (const n of NATION_IDS) if (n !== g.nation) g.relations[n] = 60; touch(); }}>모든 나라와 우호(60)</button>
          </div>
        </div>
      )}

      {tab === 'fleet' && (
        <div class="ch-col">
          <p class="small muted" style="margin:0 0 .5rem">선원 {g.crew}/{crewMax()} · 선창 {usedCap()}/{fleetCap()}</p>
          <div class="flex gap-s" style="flex-wrap:wrap">
            <button class="btn ghost sm" onClick={() => { g.crew = crewMax(); touch(); }}>선원 가득</button>
            <button class="btn ghost sm" onClick={() => { for (const s of g.fleet) s.hp = s.maxHp; touch(); }}>모든 배 수리</button>
            <button class="btn ghost sm" onClick={() => { const room = Math.max(0, fleetCap() - usedCap()); g.water += room / 2; g.food += room / 2; touch(); }}>식수·식량 가득</button>
            <button class="btn ghost sm" onClick={() => { for (const s of g.fleet) { s.guns = SHIP[s.type].guns; s.cannon = 'culverin'; } touch(); }}>포 최대 (컬버린)</button>
            <button class="btn ghost sm" onClick={() => { g.morale = 100; touch(); }}>사기 100</button>
          </div>
        </div>
      )}

      {tab === 'world' && (
        <div class="ch-col">
          <div class="flex gap-s" style="flex-wrap:wrap">
            <button class="btn ghost sm" onClick={() => {
              revealRect(-180, 80, 180, -64);
              for (const p of PORTS) if (!g.knownPorts.includes(p.id)) g.knownPorts.push(p.id);
              for (const id of Object.keys(CHART_AREAS)) if (!g.items.includes(id)) g.items.push(id);
              touch(); toast('온 세상의 해도가 펼쳐졌다.', 'good');
            }}>세계 해도 전부 공개</button>
          </div>
          <div class="h-sec" style="margin-top:.6rem">순간 이동</div>
          <div class="flex gap-s" style="align-items:center;flex-wrap:wrap">
            <select class="text-in" style="max-width:14rem" value={port} onChange={(e) => setPort((e.target as HTMLSelectElement).value)}>
              <option value="">항구를 고르세요</option>
              {[...PORTS].sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button class="btn sm" disabled={!port} onClick={() => {
              if (!g.knownPorts.includes(port)) g.knownPorts.push(port);
              g.route = null;
              enterPort(port);
              closeModal();
              setUI({ screen: 'port', facility: PORT[port].kind === 'anchorage' ? 'harbor' : 'market', panel: null });
            }}>그 항구로</button>
          </div>
          <p class="tiny muted" style="margin:.8rem 0 0">이야기의 단계는 바꾸지 않는다. 목표 조건을 채운 뒤 해당 항구에 들르면 이야기가 이어진다.</p>
        </div>
      )}
    </Modal>
  );
}
