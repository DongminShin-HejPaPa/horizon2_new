import { useState } from 'preact/hooks';
import { MapView } from '../MapView';
import { setUI } from '../../game/store';
import { hasSave, load, saveInfo } from '../../game/save';
import { G } from '../../game/store';
import { Icon } from '../kit/Icon';
import { fmt } from '../../game/rules';

export function goFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (!document.fullscreenElement && window.matchMedia('(pointer: coarse)').matches) {
      const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.();
      Promise.resolve(p).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
    }
  } catch { /* not supported */ }
}

export function Title() {
  const [info] = useState(() => saveInfo());
  const cont = () => {
    goFullscreen();
    if (!load()) return;
    setUI({ screen: G.at.port ? 'port' : 'sea', facility: 'harbor', panel: null, paused: true });
  };
  return (
    <div class="screen title-screen">
      <MapView mode="title" />
      <div class="fill title-veil" />
      <div class="title-card">
        <div class="title-mark">
          <div class="fellsc title-latin">Chronica · Ultra · Horizontem</div>
          <h1 class="title-logo fellsc">Horizon</h1>
          <div class="title-ko serif">수평선 너머의 연대기</div>
          <div class="title-rule" />
          <div class="fell title-year">Anno Domini MDXXII</div>
        </div>
        <div class="title-actions">
          {hasSave() && info && (
            <button class="btn lg block" onClick={cont}>
              <span>이어서 항해</span>
              <span class="title-save">{info.hero} · {info.date} · {info.where} · {fmt(info.gold)}</span>
            </button>
          )}
          <button class={`btn lg block ${hasSave() ? 'ghost' : ''}`} onClick={() => { goFullscreen(); setUI({ screen: 'newgame' }); }}>
            <Icon name="fleet" /> 새 항해
          </button>
        </div>
      </div>
      <div class="title-foot fell">Mare incognitum · 미지의 바다가 기다린다</div>
    </div>
  );
}
