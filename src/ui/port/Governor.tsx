import { useState } from 'preact/hooks';
import { useGame, openModal } from '../../game/store';
import { PORT } from '../../game/data/ports';
import { NATIONS, NATION_IDS, TITLES } from '../../game/data/world';
import { buyMarque, canSendEnvoy, donate, invest, promote, reportAll, unreported } from '../../game/game';
import { nextRank } from '../../game/systems/progress';
import { fmt, isFriendlyPort, nationShare, portEco, totalFame } from '../../game/rules';
import { Icon } from '../kit/Icon';
import type { NationId } from '../../game/types';

export function Governor({ pid }: { pid: string }) {
  const g = useGame();
  const p = PORT[pid];
  const [amt, setAmt] = useState(1000);
  const inf = g.ports[pid]?.inf ?? {};
  const tot = Object.values(inf).reduce((a, b) => a + (b ?? 0), 0);
  const list = unreported();
  const own = p.nation === g.nation;
  const nr = nextRank();
  const fame = totalFame();
  const next = TITLES[g.rank + 1];
  return (
    <div class="scroll gov" style="height:100%">
      <div class="tv-grid">
        <section>
          <div class="h-sec">항구 현황</div>
          <dl class="kv">
            <dt>소속</dt><dd>{p.nation ? NATIONS[p.nation].name : `${p.culture} (독립)`}</dd>
            <dt>경제 규모</dt><dd class="num">{portEco(pid).toFixed(1)} / 12</dd>
            <dt>우리 영향력</dt><dd class="num">{Math.round(nationShare(pid) * 100)}%{isFriendlyPort(pid) && !own ? ' · 우호항' : ''}</dd>
            {!p.nation && p.kind === 'port' && !isFriendlyPort(pid) && <><dt>우호항까지</dt><dd class="num">투자 {fmt(Math.max(0, 3000 - (inf[g.nation] ?? 0)))}</dd></>}
            {p.nation && p.nation !== g.nation && <><dt>{NATIONS[p.nation].short}와의 관계</dt><dd class="num">{Math.round(g.relations[p.nation])}</dd></>}
          </dl>
          {tot > 0 && (
            <div class="inf-bar" title="영향력">
              {(Object.keys(inf) as NationId[]).map((n) => <i key={n} style={`width:${((inf[n] ?? 0) / tot) * 100}%;background:${NATIONS[n].color}`} />)}
            </div>
          )}
          <div class="h-sec" style="margin-top:.9rem">투자</div>
          <p class="tiny muted serif" style="margin:0 0 .5rem">항구 경제가 커지면 매매 시세가 좋아진다. 독립 항구에서 영향력이 과반이면 우호항이 되어 가격 혜택을 받는다.</p>
          <div class="seg" style="margin-bottom:.5rem">
            {[1000, 5000, 20000, 50000].map((v) => <button key={v} class={amt === v ? 'on' : ''} onClick={() => setAmt(v)}>{fmt(v)}</button>)}
          </div>
          <button class="btn sm" disabled={g.gold < amt} onClick={() => invest(pid, amt)}><Icon name="coin" /> {fmt(amt)} 투자</button>
        </section>
        <section>
          {own && (
            <>
              <div class="h-sec">발견 보고</div>
              {list.length === 0 ? <p class="small muted serif">보고할 발견물이 없다.</p> : (
                <>
                  <p class="small serif">{list.map((d) => d.name).join(', ')}</p>
                  <button class="btn sm red" onClick={() => { const r = reportAll(pid); if (r) openModal('report', r); }}><Icon name="scroll" /> {list.length}건 보고{p.capital ? ' (왕궁 가산)' : ''}</button>
                </>
              )}
            </>
          )}
          {own && p.capital && (
            <>
              <div class="h-sec" style="margin-top:.9rem">작위</div>
              <dl class="kv">
                <dt>현재</dt><dd>{TITLES[g.rank].name}</dd>
                <dt>총 명성</dt><dd class="num">{fmt(fame)}</dd>
                {next && <><dt>다음 작위</dt><dd class="num">{next.name} · {fmt(next.fame)}</dd></>}
              </dl>
              <button class="btn sm" style="margin-top:.5rem" disabled={nr < 0} onClick={promote}><Icon name="star" /> 알현하여 작위 청하기</button>
              <div class="h-sec" style="margin-top:.9rem">사략 허가</div>
              {g.flags.marque ? <p class="small serif">왕실의 사략 허가장을 지니고 있다. 적대국 선박을 공격해도 본국의 문책을 받지 않는다.</p> : (
                <button class="btn ghost sm" disabled={g.gold < 3000 || g.fame.battle < 200} onClick={buyMarque}><Icon name="scroll" /> 허가장 청원 3,000 {g.fame.battle < 200 ? '(전투 명성 200)' : ''}</button>
              )}
            </>
          )}
          {p.nation && p.nation !== g.nation && (
            <>
              <div class="h-sec" style="margin-top:.4rem">외교</div>
              <p class="tiny muted serif" style="margin:0 0 .5rem">헌금으로 {NATIONS[p.nation].short}와의 관계를 개선한다. 관계가 −40 이하이면 그 나라 항구에 들어갈 수 없다.</p>
              <button class="btn ghost sm" disabled={g.gold < 2000} onClick={() => donate(2000, p.nation as NationId)}>헌금 2,000</button>
            </>
          )}
          {canSendEnvoy(pid) && NATION_IDS.some((n) => n !== g.nation && g.relations[n] < 0) && (
            <>
              <div class="h-sec" style="margin-top:.9rem">외교 사절</div>
              <p class="tiny muted serif" style="margin:0 0 .5rem">사이가 틀어진 나라에 선물을 들려 사절을 보낸다. 적대한 나라도 달마다 조금씩 노여움을 푼다.</p>
              <div class="flex gap-s" style="flex-wrap:wrap">
                {NATION_IDS.filter((n) => n !== g.nation && g.relations[n] < 0).map((n) => (
                  <button key={n} class="btn ghost sm" disabled={g.gold < 2000} onClick={() => donate(2000, n)}>{NATIONS[n].short} · 2,000</button>
                ))}
              </div>
            </>
          )}
          <div class="h-sec" style="margin-top:.9rem">각국과의 관계</div>
          <div class="rel">
            {NATION_IDS.filter((n) => n !== g.nation).map((n) => (
              <div key={n} class="rel-row">
                <span class="small">{NATIONS[n].short}</span>
                <div class="rel-track"><i style={`left:50%;width:${Math.abs(g.relations[n]) / 2}%;${g.relations[n] < 0 ? `transform:translateX(-100%);background:var(--rubric)` : 'background:var(--verd)'}`} /></div>
                <b class="num tiny">{Math.round(g.relations[n])}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
