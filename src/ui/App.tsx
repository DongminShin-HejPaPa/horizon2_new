import { lazy, Suspense } from 'preact/compat';
import { useUI } from '../game/store';
import { Title } from './screens/Title';
import { NewGame } from './screens/NewGame';
import { PortScreen } from './screens/Port';
import { SeaScreen } from './screens/Sea';
import { Modals } from './modals/Modals';
import { Panels } from './panels/Panels';
import { UpdateNotice, UpdateScreen } from './Update';

const BattleScreen = lazy(() => import('../battle/BattleScreen'));

export function App() {
  const ui = useUI();
  return (
    <>
      <div class="rotate">
        <svg viewBox="0 0 64 64"><rect x="20" y="8" width="24" height="44" rx="3" /><path d="M29 46h6" /></svg>
        <p>호라이즌은 가로 화면으로 즐기는 항해 게임입니다.<br />기기를 가로로 돌려 주세요.</p>
        <small>ROTA NAVEM</small>
      </div>
      {ui.screen === 'title' && <Title />}
      {ui.screen === 'newgame' && <NewGame />}
      {ui.screen === 'port' && <PortScreen />}
      {ui.screen === 'sea' && <SeaScreen />}
      {ui.screen === 'battle' && <Suspense fallback={<div class="screen paper center"><span class="h-sub">전열을 가다듬는 중…</span></div>}><BattleScreen /></Suspense>}
      {ui.panel && <Panels />}
      <Modals />
      <UpdateNotice />
      <UpdateScreen />
      <div class="toast-wrap">
        {ui.toasts.map((t) => <div key={t.id} class={`toast ${t.tone ?? ''}`}>{t.text}</div>)}
      </div>
    </>
  );
}
