import { useEffect, useState } from 'preact/hooks';
import { useGame, toast } from '../../game/store';
import { PORT } from '../../game/data/ports';
import { GOOD, CAT_NAME } from '../../game/data/goods';
import { buy, buyPrice, buyRoom, quoteBuy, quoteSell, sell, sellPrice, bestKnownSell } from '../../game/systems/economy';
import { fmt, freeCap, fleetCap, usedCap } from '../../game/rules';
import { Icon } from '../kit/Icon';
import { Stepper } from '../kit/Modal';
import { turnIn } from '../../game/systems/quests';
import { storyGoods } from '../../game/systems/story';

type Sel = { side: 'buy' | 'sell'; gid: string } | null;

function maxAffordable(pid: string, gid: string, gold: number, cap: number) {
  let lo = 0, hi = Math.min(cap, buyRoom(pid, gid));
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (quoteBuy(pid, gid, mid) <= gold) lo = mid; else hi = mid - 1; }
  return lo;
}

export function Market({ pid }: { pid: string }) {
  const g = useGame();
  const [sel, setSel] = useState<Sel>(null);
  const [qty, setQty] = useState(0);
  const p = PORT[pid];
  useEffect(() => { turnIn(pid); }, [pid]);

  const maxBuy = sel?.side === 'buy' ? maxAffordable(pid, sel.gid, g.gold, freeCap()) : 0;
  const maxSell = sel?.side === 'sell' ? g.cargo[sel.gid]?.qty ?? 0 : 0;
  const choose = (s: Sel) => {
    setSel(s);
    if (!s) return;
    if (s.side === 'buy') setQty(maxAffordable(pid, s.gid, g.gold, freeCap()));
    else setQty(g.cargo[s.gid]?.qty ?? 0);
  };
  const questGoods = new Set([...g.quests.filter((q) => q.kind === 'procure').map((q) => q.good), ...storyGoods().filter((x) => !(x === 'clove' && pid === 'venice'))]);
  const cargoIds = Object.keys(g.cargo).sort((a, b) => sellPrice(pid, b) / (g.cargo[b].cost || 1) - sellPrice(pid, a) / (g.cargo[a].cost || 1));

  const total = sel ? (sel.side === 'buy' ? quoteBuy(pid, sel.gid, qty) : quoteSell(pid, sel.gid, qty)) : 0;
  const lot = sel ? g.cargo[sel.gid] : null;
  const profit = sel?.side === 'sell' && lot ? total - lot.cost * qty : 0;
  const best = sel ? bestKnownSell(sel.gid) : null;

  const doDeal = () => {
    if (!sel || qty <= 0) return;
    if (sel.side === 'buy') { if (buy(pid, sel.gid, qty)) { toast(`${GOOD[sel.gid].name} ${qty}개 매입`); setSel(null); } }
    else { const pr = sell(pid, sel.gid, qty); toast(`${GOOD[sel.gid].name} ${qty}개 매각 · ${pr >= 0 ? '이익' : '손실'} ${fmt(Math.abs(pr))}`, pr >= 0 ? 'good' : 'bad'); setSel(null); }
  };
  const sellAll = () => {
    let sum = 0;
    for (const gid of Object.keys(g.cargo)) { if (questGoods.has(gid)) continue; sum += sell(pid, gid, g.cargo[gid].qty); }
    toast(`일괄 매각 · ${sum >= 0 ? '이익' : '손실'} ${fmt(Math.abs(sum))}`, sum >= 0 ? 'good' : 'bad');
    setSel(null);
  };

  return (
    <div class="market">
      <div class="mk-cols">
        <section class="mk-col">
          <div class="h-sec">매입 <span class="tiny muted" style="font-weight:400">이 항구의 물건</span></div>
          <div class="rows scroll mk-list">
            {p.sells.map((gid) => {
              const pr = buyPrice(pid, gid);
              const ratio = pr / GOOD[gid].base;
              const on = sel?.side === 'buy' && sel.gid === gid;
              return (
                <button key={gid} class={`row tap ${on ? 'sel' : ''}`} onClick={() => choose(on ? null : { side: 'buy', gid })}>
                  <span class="grow">
                    <span class="t serif">{GOOD[gid].name}{questGoods.has(gid) && <span class="chip verd" style="margin-left:.4em">{storyGoods().includes(gid) ? '이야기' : '의뢰'}</span>}</span>
                    <span class="s">{CAT_NAME[GOOD[gid].cat]}{g.cargo[gid] ? ` · 보유 ${g.cargo[gid].qty}` : ''}</span>
                  </span>
                  <span class={`tiny ${ratio < 0.75 ? 'gain' : ratio > 1.05 ? 'loss' : 'muted'}`}>{ratio < 0.75 ? '산지가' : ratio > 1.05 ? '비쌈' : '보통'}</span>
                  <b class="num mk-price">{fmt(pr)}</b>
                </button>
              );
            })}
          </div>
        </section>
        <section class="mk-col">
          <div class="h-sec">
            매각 <span class="tiny muted" style="font-weight:400">선창 {usedCap()}/{fleetCap()}</span>
            {cargoIds.length > 1 && <button class="btn ghost xs" style="margin-left:auto" onClick={sellAll}>일괄 매각</button>}
          </div>
          <div class="rows scroll mk-list">
            {cargoIds.length === 0 && <div class="empty serif muted">선창이 비어 있다.</div>}
            {cargoIds.map((gid) => {
              const pr = sellPrice(pid, gid);
              const c = g.cargo[gid];
              const d = pr - c.cost;
              const on = sel?.side === 'sell' && sel.gid === gid;
              return (
                <button key={gid} class={`row tap ${on ? 'sel' : ''}`} onClick={() => choose(on ? null : { side: 'sell', gid })}>
                  <span class="grow">
                    <span class="t serif">{GOOD[gid].name}{questGoods.has(gid) && <span class="chip verd" style="margin-left:.4em">{storyGoods().includes(gid) ? '이야기' : '의뢰'}</span>}</span>
                    <span class="s num">{c.qty}개 · 매입가 {fmt(c.cost)}</span>
                  </span>
                  <span class={`tiny num ${d >= 0 ? 'gain' : 'loss'}`}>{d >= 0 ? '+' : ''}{fmt(d)}</span>
                  <b class="num mk-price">{fmt(pr)}</b>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      {sel && (
        <div class="deal frame-ink paper-hi">
          <div class="deal-info">
            <div class="serif" style="font-weight:800">{GOOD[sel.gid].name} <span class="chip">{sel.side === 'buy' ? '매입' : '매각'}</span></div>
            <div class="tiny muted">
              {sel.side === 'buy'
                ? (best ? `최고 매각처(방문지): ${PORT[best.pid].name} ${fmt(best.price)}` : '아직 다른 항구의 시세를 모른다')
                : `개당 ${fmt(qty ? total / qty : sellPrice(pid, sel.gid))} · ${profit >= 0 ? '이익' : '손실'} ${fmt(Math.abs(profit))}`}
            </div>
          </div>
          <div class="deal-qty">
            <Stepper value={qty} min={0} max={sel.side === 'buy' ? maxBuy : maxSell} step={sel.side === 'buy' ? 5 : 5} onChange={setQty} />
            <div class="flex tiny muted" style="justify-content:space-between"><span class="num">{qty}개</span><span>최대 {sel.side === 'buy' ? maxBuy : maxSell}</span></div>
          </div>
          <div class="deal-total num">{sel.side === 'buy' ? '−' : '+'}{fmt(total)}</div>
          <button class={`btn ${sel.side === 'buy' ? '' : 'red'}`} disabled={qty <= 0} onClick={doDeal}>
            <Icon name={sel.side === 'buy' ? 'cargo' : 'coin'} /> {sel.side === 'buy' ? '사기' : '팔기'}
          </button>
        </div>
      )}
    </div>
  );
}
