import { useGame, setUI } from '../../game/store';
import { fmtDate } from '../../game/data/world';
import { fmt } from '../../game/rules';
import { Icon } from './Icon';
import { Crest } from './Crest';

export function TopStats({ compact }: { compact?: boolean }) {
  const g = useGame();
  if (!g) return null;
  const open = (panel: string) => setUI({ panel, paused: true });
  return (
    <div class="top-stats">
      <div class="ts-date serif">{fmtDate(g.day)}</div>
      <div class="ts-gold num"><Icon name="coin" size="1.05em" />{fmt(g.gold)}</div>
      <div class="ts-btns">
        <button class="icon-btn" onClick={() => open('captain')} aria-label="선장"><Crest hero={g.hero} size={26} /></button>
        <button class="icon-btn" onClick={() => open('fleet')} aria-label="함대"><Icon name="fleet" /></button>
        {!compact && <button class="icon-btn" onClick={() => open('cargo')} aria-label="선창"><Icon name="cargo" /></button>}
        <button class="icon-btn" onClick={() => open('log')} aria-label="항해일지"><Icon name="log" /></button>
        <button class="icon-btn" onClick={() => open('menu')} aria-label="메뉴"><Icon name="menu" /></button>
      </div>
    </div>
  );
}
