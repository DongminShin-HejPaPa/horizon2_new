import { useGame } from '../../game/store';
import { buyItem, shopStock } from '../../game/game';
import { fmt } from '../../game/rules';
import { Icon } from '../kit/Icon';

const KIND_ICON = { tool: 'shop', chart: 'chart', arms: 'sword', charm: 'star' };
const ITEM_ICON: Record<string, string> = { quadrant: 'quadrant', lime: 'barrel', cat: 'cat', medicine: 'medicine', medal: 'medal', cuirass: 'cuirass' };

export function Shop({ pid }: { pid: string }) {
  const g = useGame();
  const stock = shopStock(pid);
  return (
    <div class="scroll" style="height:100%">
      {stock.map((it) => {
        const owned = g.items.includes(it.id);
        return (
          <div class="card-row" key={it.id}>
            <Icon name={ITEM_ICON[it.id] ?? KIND_ICON[it.kind]} size="1.6rem" />
            <div class="grow">
              <b class="serif">{it.name}</b>
              <div class="tiny muted serif">{it.desc}</div>
            </div>
            {owned ? <span class="chip verd">보유</span> : (
              <button class="btn sm" disabled={g.gold < it.price} onClick={() => buyItem(it.id)}>{fmt(it.price)}</button>
            )}
          </div>
        );
      })}
    </div>
  );
}
