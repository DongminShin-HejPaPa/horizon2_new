// The loading screen while a new version comes in, and the notice that one is waiting.
import { useEffect, useState } from 'preact/hooks';
import { applyUpdate, useUpdate } from '../update';
import { sceneArt } from './kit/art';
import { G, useUI } from '../game/store';
import { save } from '../game/save';
import { Icon } from './kit/Icon';

const BUSY = [
  '조선소에서 거대한 캐럭선의 용골을 놓고 있습니다',
  '이스탄불 바자르에서 양탄자 값을 흥정하고 있습니다',
  '리스본 부두에서 후추 자루를 세고 있습니다',
  '베네치아 조병창에서 갤리선에 노를 끼우고 있습니다',
  '돛 꿰매는 사람들이 새 돛폭을 잇고 있습니다',
  '왕실 지도 제작자가 해도의 여백을 채우고 있습니다',
  '주점에서 선원들이 새 뱃노래를 맞춰 보고 있습니다',
  '배 고양이가 창고의 쥐를 쫓고 있습니다',
  '말라카 시장에서 정향 향기가 퍼지고 있습니다',
  '갑판장이 화약통을 하나하나 세고 있습니다',
  '조반니가 장부의 마지막 줄을 다시 맞춰 보고 있습니다',
  '하트가 사분의로 북극성의 높이를 재고 있습니다',
  '총독궁 서기가 새 칙령에 붉은 밀랍을 찍고 있습니다',
  '포수들이 컬버린 포신을 닦고 있습니다',
  '카보베르데 샘에서 물통을 채우고 있습니다',
  '라임즙 통의 마개를 단단히 막고 있습니다',
  '도선사가 암초 사이 물길을 다시 재고 있습니다',
  '사카이 장인이 타치의 날을 벼리고 있습니다',
];

export function UpdateScreen() {
  const { busy, prog } = useUpdate();
  const [k, setK] = useState(() => Math.floor(Math.random() * BUSY.length));
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setK((x) => (x + 1 + Math.floor(Math.random() * 3)) % BUSY.length), 1500);
    return () => clearInterval(t);
  }, [busy]);
  if (!busy) return null;
  const art = sceneArt('title');
  return (
    <div class="update-screen">
      {art && <img class="update-art" src={art} alt="" />}
      <div class="update-card">
        <div class="fellsc update-latin">Nova Editio</div>
        <div class="serif update-title">새 항해 일지가 도착했습니다</div>
        <div class="update-sea"><span class="update-ship"><Icon name="fleet" /></span></div>
        <p class="serif update-msg" key={k}>{BUSY[k]}…</p>
        <div class="update-prog num">{prog[1] ? `새 해도 ${prog[0]} / ${prog[1]}장` : '항구와 연락하는 중'}</div>
      </div>
    </div>
  );
}

/** Start the update: whatever is in progress is saved first. */
export function startUpdate() {
  if (G) save();
  void applyUpdate();
}

/** During play, a small notice in the corner when a new version is waiting (not in battle). */
export function UpdateNotice() {
  const { pending, busy } = useUpdate();
  const ui = useUI();
  if (!pending || busy || (ui.screen !== 'port' && ui.screen !== 'sea') || ui.modal) return null;
  return (
    <button class="update-notice" onClick={startUpdate}>
      <b class="serif">새 버전이 도착했습니다</b><span>눌러서 받기 · 진행은 저장됩니다</span>
    </button>
  );
}
