import { useState } from 'preact/hooks';
import { useGame, openModal, G } from '../../game/store';
import type { ConfirmData } from '../modals/Modals';
import { PORT } from '../../game/data/ports';
import { NATIONS, NATION_IDS, TITLES, COURTS, titleName } from '../../game/data/world';
import { buyMarque, invest, promote, reportAll, unreported, GIFT, ENVOY, isRoyalCourt, canAskEnvoy, relationMeaning, giftGovernor, royalEnvoy } from '../../game/game';
import { nextRank } from '../../game/systems/progress';
import { fmt, isFriendlyPort, nationShare, portEco, totalFame } from '../../game/rules';
import { Icon } from '../kit/Icon';
import type { NationId } from '../../game/types';

function askImprove(n: NationId, kind: 'gift' | 'envoy') {
  const cfg = kind === 'gift' ? GIFT : ENVOY;
  const now = Math.round(G.relations[n]);
  const next = Math.min(100, now + cfg.gain);
  const data: ConfirmData = {
    sub: kind === 'gift' ? 'Donum' : 'Legatio',
    title: kind === 'gift' ? `${NATIONS[n].short} 총독에게 선물` : `${NATIONS[n].name}에 ${COURTS[G.nation].envoy} 파견`,
    lines: [
      ['비용', `${fmt(cfg.cost)} 두카트`],
      ['관계', `${now} → ${next}`],
      ['지금', relationMeaning(now)],
      ['그 뒤', relationMeaning(next)],
    ],
    note: '관계가 −30 아래면 그 나라 해군이 공격해 오고, −40 이하면 항구에 들어갈 수 없다. 50 이상이면 그 나라 항구에서 우리 항구처럼 값을 잘 쳐준다. 틀어진 관계는 달마다 조금씩 저절로 풀린다.',
    ok: kind === 'gift' ? '선물을 바친다' : '사절을 보낸다',
    onOk: () => (kind === 'gift' ? giftGovernor(n) : royalEnvoy(n)),
  };
  openModal('confirm', data);
}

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
  const c = COURTS[g.nation];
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
                  <button class="btn sm red" onClick={() => { const r = reportAll(pid); if (r) openModal('report', r); }}><Icon name="scroll" /> {list.length}건 보고{p.capital ? ` (${c.palace} 가산)` : ''}</button>
                </>
              )}
            </>
          )}
          {own && p.capital && (
            <>
              <div class="h-sec" style="margin-top:.9rem">{c.rank}</div>
              <dl class="kv">
                <dt>현재</dt><dd>{titleName(g.rank, g.nation)}</dd>
                <dt>총 명성</dt><dd class="num">{fmt(fame)}</dd>
                {next && <><dt>다음 {c.rank}</dt><dd class="num">{titleName(g.rank + 1, g.nation)} · {fmt(next.fame)}</dd></>}
              </dl>
              <button class="btn sm" style="margin-top:.5rem" disabled={nr < 0} onClick={promote}><Icon name="star" /> {c.titles ? '대평의회에 자리 청하기' : '알현하여 작위 청하기'}</button>
              <div class="h-sec" style="margin-top:.9rem">사략 허가</div>
              {g.flags.marque ? <p class="small serif">{c.marque}의 사략 허가장을 지니고 있다. 적대국 선박을 공격해도 본국의 문책을 받지 않는다.</p> : (
                <button class="btn ghost sm" disabled={g.gold < 3000 || g.fame.battle < 200} onClick={buyMarque}><Icon name="scroll" /> 허가장 청원 3,000 {g.fame.battle < 200 ? '(전투 명성 200)' : ''}</button>
              )}
            </>
          )}
          {p.nation && p.nation !== g.nation && (
            <>
              <div class="h-sec" style="margin-top:.4rem">총독에게 선물</div>
              <p class="tiny muted serif" style="margin:0 0 .5rem">상인도 할 수 있는 외교다. 총독에게 선물을 바쳐 {NATIONS[p.nation].short}의 노여움을 달랜다. 관계 +{GIFT.gain}.</p>
              <button class="btn ghost sm" disabled={g.gold < GIFT.cost} onClick={() => askImprove(p.nation as NationId, 'gift')}>선물 {fmt(GIFT.cost)}</button>
            </>
          )}
          {isRoyalCourt(pid) && (
            <>
              <div class="h-sec" style="margin-top:.9rem">사절 파견 청원</div>
              {canAskEnvoy() ? (
                <>
                  <p class="tiny muted serif" style="margin:0 0 .5rem">{c.titles ? '대평의회에 자리를 얻은 이는 공화국에 다른 나라로 사절을 보내 달라 청할 수 있다.' : '궁정에 자리를 얻은 귀족은 국왕께 다른 나라로 사절을 보내 달라 청할 수 있다.'} 선물과 경비 {fmt(ENVOY.cost)}, 관계 +{ENVOY.gain}.</p>
                  <div class="flex gap-s" style="flex-wrap:wrap">
                    {NATION_IDS.filter((n) => n !== g.nation && g.relations[n] < 100).map((n) => (
                      <button key={n} class="btn ghost sm" disabled={g.gold < ENVOY.cost} onClick={() => askImprove(n, 'envoy')}>{NATIONS[n].short} <span class="num tiny">{Math.round(g.relations[n])}</span></button>
                    ))}
                  </div>
                </>
              ) : (
                <p class="tiny muted serif" style="margin:0">사절은 {c.titles ? '공화국' : '국왕'}이 보낸다. {titleName(ENVOY.rank, g.nation)} 이상의 {c.rank}를 얻어야 청할 수 있다. 그 전에는 각 나라 항구의 총독에게 직접 선물을 바치자.</p>
              )}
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
