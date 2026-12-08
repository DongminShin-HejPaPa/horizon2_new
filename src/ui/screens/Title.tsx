import { useEffect, useState } from 'preact/hooks';
import { MapView } from '../MapView';
import { setUI, toast, openModal } from '../../game/store';
import { hasSave, load, saveInfo } from '../../game/save';
import { G } from '../../game/store';
import { Icon } from '../kit/Icon';
import { fmt } from '../../game/rules';
import { claim, cloudOn, useCloud } from '../../game/cloud';
import { CaptainForm, statusText } from '../cloud/Captain';
import { needsTap, setMusic, setScene, start as startMusic, useMusic } from '../../audio';
import { sceneArt } from '../kit/art';
import { useUpdate } from '../../update';
import { startUpdate } from '../Update';

export function goFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (!document.fullscreenElement && window.matchMedia('(pointer: coarse)').matches) {
      const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.();
      Promise.resolve(p).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
    }
  } catch { /* not supported */ }
}

let skipped = false;
let taps = 0; // five taps on the edition line open the screen-info box // "나중에 하기" holds for this visit only

export function Title() {
  const { profile, status } = useCloud(); // re-renders when the cloud brings in another device's voyage
  const [, refresh] = useState(0);
  const [confirmNew, setConfirmNew] = useState(false);
  const [fetching, setFetching] = useState(false);
  const info = saveInfo();
  const saved = hasSave() && !!info;
  const askName = cloudOn && !profile && !skipped;
  const music = useMusic();
  const { pending } = useUpdate();
  // browsers allow sound only after a tap: the first screen asks for one, so the music begins with the title
  const [tapped, setTapped] = useState(false);
  const gate = needsTap() && !tapped;
  useEffect(() => setScene('title'), []);
  // the title painting is fetched after the first frame, so the screen appears at once; the moving chart stays
  // underneath until the picture has faded in, then stops drawing
  const titleArt = sceneArt('title');
  const [art, setArt] = useState<'none' | 'in' | 'shown'>('none');
  useEffect(() => {
    if (!titleArt) return;
    let alive = true;
    const go = () => { const im = new Image(); im.decoding = 'async'; im.onload = () => { if (alive) { setArt('in'); setTimeout(() => alive && setArt('shown'), 1400); } }; im.src = titleArt; };
    const id = 'requestIdleCallback' in window ? (window as unknown as { requestIdleCallback: (f: () => void, o: object) => number }).requestIdleCallback(go, { timeout: 600 }) : setTimeout(go, 200);
    return () => { alive = false; void id; };
  }, []);

  const cont = () => {
    goFullscreen();
    if (!load()) return;
    setUI({ screen: G.at.port ? 'port' : 'sea', facility: 'harbor', panel: null, paused: true });
  };
  const fresh = () => { goFullscreen(); setUI({ screen: 'newgame' }); };
  const fromCloud = async () => {
    if (!profile) return;
    setFetching(true);
    const r = await claim(profile.name);
    setFetching(false);
    toast(r === 'ok' ? '클라우드의 항해를 불러왔다.' : r === 'empty' ? '클라우드에 저장된 항해가 아직 없다.' : r === 'unreadable' ? '클라우드의 기록을 읽지 못했다.' : '클라우드에 닿지 못했다.', r === 'ok' ? 'good' : 'bad');
  };

  return (
    <div class="screen title-screen">
      {art !== 'shown' && <MapView mode="title" />}
      {art !== 'none' && <img class="fill title-art" src={titleArt} alt="" />}
      <div class={`fill title-veil${art !== 'none' ? ' on-art' : ''}`} />
      <div class={`title-card ${askName ? 'asking' : ''}`}>
        <div class="title-mark">
          <div class="fellsc title-latin">Chronica · Ultra · Horizontem</div>
          <h1 class="title-logo fellsc">Horizon</h1>
          <div class="title-ko serif">수평선 너머의 연대기</div>
          <div class="title-rule" />
          <div class="fell title-year">Anno Domini MDXXII</div>
        </div>
        {gate ? (
          <div class="title-gate">
            <span class="serif">화면을 누르면 항해가 시작됩니다</span>
            <span class="fell">Tange, et vela dabimus</span>
          </div>
        ) : askName ? (
          <CaptainForm onDone={() => refresh((v) => v + 1)} onSkip={() => { skipped = true; refresh((v) => v + 1); }} />
        ) : (
          <div class="title-actions">
            {pending && (
              <button class="btn red lg block stack" onClick={startUpdate}>
                <span>새 버전 받기</span>
                <span class="title-save">새 항해 일지가 도착했습니다 · {pending.time}</span>
              </button>
            )}
            {saved && !confirmNew && (
              <button class="btn lg block stack" onClick={cont}>
                <span>이어서 항해</span>
                <span class="title-save">{info!.hero} · {info!.date} · {info!.where} · {fmt(info!.gold)}</span>
              </button>
            )}
            {!saved && profile && profile.rev > 0 && (
              <button class="btn ghost lg block" disabled={fetching} onClick={() => void fromCloud()}>
                <Icon name="save" /> {fetching ? '불러오는 중…' : '클라우드에서 불러오기'}
              </button>
            )}
            {confirmNew ? (
              <div class="title-confirm paper">
                <p class="small serif">지금의 항해({info!.hero} · {info!.date})를 지우고 새로 시작할까요?{profile && ' 클라우드의 기록도 새 항해로 바뀝니다.'}</p>
                <div class="flex gap-s">
                  <button class="btn red f1" onClick={fresh}>새로 시작</button>
                  <button class="btn ghost f1" onClick={() => setConfirmNew(false)}>취소</button>
                </div>
              </div>
            ) : (
              <button class={`btn lg block ${saved ? 'ghost' : ''}`} onClick={() => (saved ? setConfirmNew(true) : fresh())}>
                <Icon name="fleet" /> 새 항해
              </button>
            )}
            {profile && (
              <div class="title-captain">
                선장 <b>{profile.name}</b> · <span class={status === 'error' || status === 'conflict' ? 'loss' : ''}>{statusText(status, profile.dirty, profile.syncedAt)}</span>
              </div>
            )}
          </div>
        )}
      </div>
      {gate && <button class="fill title-gate-hit" aria-label="시작" onClick={() => { startMusic(); setTapped(true); if (pending) startUpdate(); }} />}
      {/* at the top, where nothing can cut it off; five taps open the screen-info box */}
      <button class="title-edition" aria-label="최근 업데이트" onClick={(e) => { e.stopPropagation(); if (++taps >= 5) { taps = 0; openModal('diag'); } }}>Editio {__EDITION__.time}{__EDITION__.commit && ` · ${__EDITION__.commit}`}</button>
      <button class="title-sound icon-btn" onClick={() => setMusic(!music)} aria-label={music ? '음악 끄기' : '음악 켜기'}>
        <Icon name={music ? 'sound' : 'mute'} />
      </button>
      <div class="title-foot">
        <span class="fell">Mare incognitum · 미지의 바다가 기다린다</span>
      </div>
    </div>
  );
}
