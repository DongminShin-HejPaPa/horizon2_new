import { useEffect } from 'preact/hooks';
import { useGame, G } from '../../game/store';
import { PORT } from '../../game/data/ports';
import { GOOD } from '../../game/data/goods';
import { fmtDateShort } from '../../game/data/world';
import { accept, board, abandon, questReady, turnIn } from '../../game/systems/quests';
import { fmt } from '../../game/rules';
import { Icon } from '../kit/Icon';
import type { Quest } from '../../game/types';

const KIND = { deliver: '운송', procure: '조달', bounty: '토벌', survey: '탐사' };

export function QuestCard({ q, children }: { q: Quest; children?: preact.ComponentChildren }) {
  return (
    <div class="card-row">
      <span class={`chip ${q.kind === 'bounty' ? 'red' : q.kind === 'survey' ? 'verd' : 'gold'}`}>{KIND[q.kind]}</span>
      <div class="grow">
        <div class="serif" style="font-weight:800">{q.title}</div>
        <div class="tiny serif muted">{q.text}</div>
        <div class="tiny num" style="margin-top:.2rem">
          보수 <b>{fmt(q.reward)}</b> · 명성 +{q.fame}
          {q.due > 0 && <> · 기한 {fmtDateShort(q.due)}</>}
          {q.kind === 'deliver' && q.to && <> · 목적지 {PORT[q.to].name}</>}
          {q.kind === 'procure' && q.good && <> · {GOOD[q.good].name} {q.qty}개 (보유 {G.cargo[q.good]?.qty ?? 0})</>}
        </div>
      </div>
      {children}
    </div>
  );
}

export function Guild({ pid }: { pid: string }) {
  const g = useGame();
  useEffect(() => { turnIn(pid); }, [pid]);
  const list = board(pid);
  const mine = g.quests;
  return (
    <div class="scroll" style="height:100%">
      <div class="h-sec">진행 중인 의뢰 <span class="tiny muted" style="font-weight:400">{mine.length}/4</span></div>
      {mine.length === 0 && <p class="small muted serif">맡은 의뢰가 없다.</p>}
      {mine.map((q) => (
        <QuestCard key={q.id} q={q}>
          <div class="col" style="gap:.3rem;align-items:flex-end">
            {questReady(q) && q.from === pid && <button class="btn sm red" onClick={() => turnIn(pid)}><Icon name="check" /> 완료 보고</button>}
            {questReady(q) && q.from !== pid && <span class="chip verd">{PORT[q.from].name}에 보고</span>}
            <button class="btn ghost xs" onClick={() => abandon(q.id)}>포기</button>
          </div>
        </QuestCard>
      ))}
      <div class="h-sec" style="margin-top:.8rem">게시판 <span class="tiny muted" style="font-weight:400">8일마다 새 의뢰</span></div>
      {list.length === 0 && <p class="small muted serif">게시판이 비어 있다.</p>}
      {list.map((q) => (
        <QuestCard key={q.id} q={q}>
          <button class="btn sm" disabled={mine.length >= 4} onClick={() => accept(q)}>수락</button>
        </QuestCard>
      ))}
    </div>
  );
}
