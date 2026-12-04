import { useState } from 'preact/hooks';
import { useGame } from '../../game/store';
import { borrow, deposit, loanLimit, payDebt, repay, withdraw } from '../../game/game';
import { fmt } from '../../game/rules';
import { fmtDate } from '../../game/data/world';

export function Bank({ pid }: { pid: string }) {
  const g = useGame();
  const [amt, setAmt] = useState(1000);
  const steps = [1000, 5000, 20000, 100000];
  const debt = (g.flags.debt as number) || 0;
  return (
    <div class="scroll" style="height:100%">
      <div class="seg" style="margin-bottom:.8rem">
        {steps.map((v) => <button key={v} class={amt === v ? 'on' : ''} onClick={() => setAmt(v)}>{fmt(v)}</button>)}
      </div>
      <div class="tv-grid">
        <section>
          <div class="h-sec">예금 <span class="tiny muted" style="font-weight:400">월 0.5%</span></div>
          <div class="big-num num">{fmt(g.deposit)}</div>
          <div class="flex gap-s">
            <button class="btn sm" disabled={g.gold <= 0} onClick={() => deposit(amt)}>맡기기</button>
            <button class="btn ghost sm" disabled={g.deposit <= 0} onClick={() => withdraw(amt)}>찾기</button>
            <button class="btn ghost sm" disabled={g.deposit <= 0} onClick={() => withdraw(g.deposit)}>전액</button>
          </div>
        </section>
        <section>
          <div class="h-sec">대출 <span class="tiny muted" style="font-weight:400">월 2% · 한도 {fmt(loanLimit())}</span></div>
          <div class="big-num num loss">{fmt(g.loan)}</div>
          {g.loanDue > 0 && (g.day > g.loanDue
            ? <div class="tiny loss">상환 기한 {fmtDate(g.loanDue)} 경과 · 이자 월 4%</div>
            : <div class="tiny muted">상환 기한 {fmtDate(g.loanDue)} · 넘기면 이자가 두 배</div>)}
          <div class="flex gap-s" style="margin-top:.3rem">
            <button class="btn sm" disabled={g.loan >= loanLimit()} onClick={() => borrow(amt)}>빌리기</button>
            <button class="btn ghost sm" disabled={g.loan <= 0 || g.gold <= 0} onClick={() => repay(amt)}>갚기</button>
            <button class="btn ghost sm" disabled={g.loan <= 0 || g.gold <= 0} onClick={() => repay(g.loan)}>전액</button>
          </div>
        </section>
      </div>
      {g.hero === 'elena' && pid === 'venice' && debt > 0 && (
        <section class="debt frame" style="margin-top:1rem">
          <div class="h-sec">로레단 가의 빚</div>
          <div class="flex gap" style="align-items:baseline">
            <div class="big-num num loss">{fmt(debt)}</div>
            <span class="small muted">기한 {fmtDate(g.flags.debtDue as number)}</span>
          </div>
          <div class="flex gap-s">
            <button class="btn red sm" disabled={g.gold <= 0} onClick={() => payDebt(amt)}>{fmt(Math.min(amt, debt))} 갚기</button>
            <button class="btn ghost sm" disabled={g.gold <= 0} onClick={() => payDebt(debt)}>가능한 만큼</button>
          </div>
        </section>
      )}
    </div>
  );
}
