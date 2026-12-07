import { useState } from 'preact/hooks';
import { useGame, openModal } from '../../game/store';
import { SHIP, CANNONS, CANNON } from '../../game/data/ships';
import { buyShip, refitGuns, refitQuote, repairAll, repairCost, sellShip, setFlagship, shipValue, yardStock } from '../../game/game';
import { court, fmt, freeCap, maxShips, titleOf } from '../../game/rules';
import { Icon } from '../kit/Icon';
import type { Ship } from '../../game/types';

const RIG = { square: '사각돛', lateen: '삼각돛', mixed: '혼합', oar: '노·돛' };

export function Shipyard({ pid }: { pid: string }) {
  const g = useGame();
  const [tab, setTab] = useState<'fleet' | 'buy'>('fleet');
  const stock = yardStock(pid);
  const rep = g.fleet.reduce((a, s) => a + repairCost(s), 0);
  return (
    <div class="col gap" style="height:100%">
      <div class="flex gap" style="align-items:center;flex-wrap:wrap">
        <div class="seg">
          <button class={tab === 'fleet' ? 'on' : ''} onClick={() => setTab('fleet')}>내 함대 {g.fleet.length}/{maxShips()}</button>
          <button class={tab === 'buy' ? 'on' : ''} onClick={() => setTab('buy')}>신조선 {stock.length}</button>
        </div>
        <span class="f1" />
        <button class="btn sm" disabled={!rep || rep > g.gold} onClick={repairAll}><Icon name="yard" /> 전체 수리 {rep ? fmt(rep) : ''}</button>
      </div>
      <div class="scroll f1">
        {tab === 'fleet' && g.fleet.map((s, i) => <ShipRow key={s.uid} s={s} flagship={i === 0} />)}
        {tab === 'buy' && (stock.length ? stock.map((t) => (
          <div class="card-row" key={t.id}>
            <div class="grow">
              <div class="flex" style="align-items:baseline;gap:.5rem">
                <b class="serif" style="font-size:1.02rem">{t.name}</b><span class="fell muted small">{t.latin}</span>
              </div>
              <div class="tiny muted serif" style="margin:.15rem 0 .35rem">{t.desc}</div>
              <ShipSpecs t={t.id} />
            </div>
            <div class="col" style="align-items:flex-end;gap:.35rem">
              <b class="num">{fmt(t.price)}</b>
              <button class="btn sm" disabled={t.price > g.gold || g.fleet.length >= maxShips()} onClick={() => buyShip(t.id)}>구입</button>
            </div>
          </div>
        )) : <div class="empty serif muted">이 항구의 조선소는 수리만 맡는다.</div>)}
        {tab === 'buy' && g.fleet.length >= maxShips() && <p class="tiny muted">지금의 {court().rank}({titleOf().name})로 거느릴 수 있는 배는 {maxShips()}척까지다. 명성을 쌓아 본국 {court().palace}에서 더 높은 {court().rank}를 받자.</p>}
      </div>
    </div>
  );
}

export function ShipSpecs({ t, s }: { t: string; s?: Ship }) {
  const ty = SHIP[t];
  return (
    <div class="specs num">
      <span>내구 <b>{s ? `${Math.round(s.hp)}/${s.maxHp}` : ty.hp}</b></span>
      <span>적재 <b>{ty.cap}</b></span>
      <span>선원 <b>{ty.crewMin}–{ty.crewMax}</b></span>
      <span>포문 <b>{s ? `${s.guns}/${ty.guns}` : ty.guns}</b></span>
      <span>속력 <b>{ty.speed.toFixed(1)}</b></span>
      <span>선회 <b>{ty.agility}</b></span>
      <span>{RIG[ty.rig]}</span>
    </div>
  );
}

function ShipRow({ s, flagship }: { s: Ship; flagship: boolean }) {
  const g = useGame();
  const [open, setOpen] = useState(false);
  const [cannon, setCannon] = useState(s.cannon);
  const [guns, setGuns] = useState(s.guns);
  const t = SHIP[s.type];
  const quote = refitQuote(s, cannon, guns);
  const extraWeight = guns * CANNON[cannon].weight - s.guns * CANNON[s.cannon].weight;
  const overflow = Math.max(0, extraWeight - freeCap());
  return (
    <div class="card-row" style="flex-direction:column;align-items:stretch">
      <div class="flex gap" style="align-items:center">
        <div class="grow">
          <div class="flex" style="align-items:baseline;gap:.45rem">
            {flagship && <span class="chip red">기함</span>}
            <b class="serif">{t.name}</b>
            <button class="serif" style="font-weight:800;text-decoration:underline dotted" onClick={() => openModal('rename', { uid: s.uid })}>{s.name}</button>
          </div>
          <div class="meter" style="margin:.35rem 0"><i style={`width:${(s.hp / s.maxHp) * 100}%`} /></div>
          <ShipSpecs t={s.type} s={s} />
          <div class="tiny muted">장착 포: {CANNON[s.cannon].name} {s.guns}문 · 포 무게 {s.guns * CANNON[s.cannon].weight}</div>
        </div>
        <div class="col" style="gap:.35rem;align-items:flex-end">
          <button class="btn ghost sm" onClick={() => setOpen(!open)}><Icon name="cannon" /> 포 장착</button>
          {!flagship && <button class="btn ghost sm" onClick={() => setFlagship(s.uid)}>기함으로</button>}
          {!flagship && <button class="btn ghost sm" onClick={() => sellShip(s.uid)}>매각 {fmt(shipValue(s))}</button>}
        </div>
      </div>
      {open && (
        <div class="refit">
          <div class="seg" style="flex-wrap:wrap">
            {CANNONS.map((c) => (
              <button key={c.id} class={cannon === c.id ? 'on' : ''} onClick={() => setCannon(c.id)}>
                {c.name} <span class="tiny">위력{c.dmg} 사거리{c.range}</span>
              </button>
            ))}
          </div>
          <div class="flex gap" style="align-items:center;margin-top:.5rem">
            <span class="small">문 수</span>
            <button class="btn ghost xs" onClick={() => setGuns(Math.max(0, guns - 2))}><Icon name="minus" /></button>
            <b class="num" style="min-width:2.5em;text-align:center">{guns}</b>
            <button class="btn ghost xs" onClick={() => setGuns(Math.min(t.guns, guns + 2))}><Icon name="plus" /></button>
            <span class="tiny muted">최대 {t.guns} · 개당 {fmt(CANNON[cannon].price)}</span>
            <span class="f1" />
            <span class={`num ${quote > 0 ? '' : 'gain'}`}>{quote > 0 ? `−${fmt(quote)}` : `+${fmt(-quote)}`}</span>
            <button class="btn sm" disabled={quote > g.gold || (cannon === s.cannon && guns === s.guns)} onClick={() => { refitGuns(s.uid, cannon, guns); setOpen(false); }}>장착</button>
          </div>
          {overflow > 0 && <p class="tiny loss" style="margin:.4rem 0 0">포가 무거워 선창이 {overflow}만큼 모자라다. 장착하면 값싼 화물부터 그만큼 버리게 된다.</p>}
        </div>
      )}
    </div>
  );
}
