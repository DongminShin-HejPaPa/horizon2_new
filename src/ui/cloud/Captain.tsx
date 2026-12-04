import { useState } from 'preact/hooks';
import { G, closeModal, setUI, toast, ui } from '../../game/store';
import { hasSave, load, readRaw, save, summarize } from '../../game/save';
import { fmt } from '../../game/rules';
import {
  claim, cleanName, cloudOn, nameProblem, push, register, resolveConflict, suggestName, useCloud, type CloudStatus,
} from '../../game/cloud';
import { Modal } from '../kit/Modal';
import { Icon } from '../kit/Icon';

/** Name a new captain, or take up one used on another device. */
export function CaptainForm({ onDone, onSkip }: { onDone?: () => void; onSkip?: () => void }) {
  const [mode, setMode] = useState<'new' | 'load'>('new');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const submit = async (e?: Event) => {
    e?.preventDefault();
    const bad = nameProblem(name);
    if (bad) { setErr(bad); return; }
    setBusy(true); setErr(null);
    const n = cleanName(name);
    const r = mode === 'new' ? await register(n) : await claim(n);
    setBusy(false);
    if (r === 'error') { setErr('서버에 연결하지 못했습니다. 잠시 뒤 다시 해 보세요.'); setOffline(true); return; }
    if (r === 'taken') { setErr('이미 누군가 쓰는 이름입니다. 직접 쓰던 이름이라면 아래 ‘불러오기’로 들어오세요.'); return; }
    if (r === 'notfound') { setErr('그 이름으로 저장된 항해가 없습니다. 철자를 확인해 보세요.'); return; }
    if (r === 'unreadable') { setErr('클라우드의 기록을 이 브라우저에서 읽지 못했습니다. 최신 브라우저에서 다시 해 보세요.'); return; }
    if (mode === 'new') toast(`선장 ‘${n}’ 등록. 다른 기기에서도 이 이름으로 이어 할 수 있다.`, 'good', 4200);
    else toast(r === 'empty' ? `선장 ‘${n}’로 들어왔다. 아직 저장된 항해는 없다.` : `‘${n}’의 항해를 불러왔다.`, 'good', 3600);
    onDone?.();
  };

  const isNew = mode === 'new';
  return (
    <form class="captain-form" onSubmit={submit}>
      <label class="cf-label" for="captain-name">
        <span class="serif">{isNew ? '선장 이름' : '불러올 선장 이름'}</span>
        <span class="fell muted">{isNew ? 'Nomen Navarchi' : 'Navarchus Redux'}</span>
      </label>
      <div class="cf-row">
        <input
          id="captain-name" class="cf-input" value={name} maxLength={16} autoComplete="off" autoCapitalize="off" spellcheck={false}
          placeholder={isNew ? '예: 은빛갈매기-4821' : '쓰던 선장 이름'}
          onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(null); }}
        />
        {isNew && <button type="button" class="btn ghost" onClick={() => { setName(suggestName()); setErr(null); }}>추천</button>}
      </div>
      {err ? <p class="cf-note loss">{err}</p> : isNew ? (
        <p class="cf-note"><b>비밀번호 없이 이 이름이 곧 열쇠입니다.</b> 이름을 아는 사람은 누구나 이 항해를 불러오고 덮어쓸 수 있으니, 다른 사람이 짐작할 수 없는 이름으로 정하세요.</p>
      ) : (
        <p class="cf-note">다른 기기에서 쓰던 이름을 넣으면 그 항해를 이어 합니다.{hasSave() && ' 이 기기에 있던 항해는 불러온 항해로 바뀝니다.'}</p>
      )}
      <button class="btn lg block" type="submit" disabled={busy || !name.trim()}>
        {busy ? '닿는 중…' : isNew ? '이 이름으로 시작' : '불러오기'}
      </button>
      <div class="cf-links">
        <button type="button" class="linkish" onClick={() => { setMode(isNew ? 'load' : 'new'); setErr(null); setName(''); }}>
          {isNew ? '이미 쓰던 이름이 있나요? 불러오기' : '새 이름으로 시작하기'}
        </button>
        {offline && onSkip && <button type="button" class="linkish" onClick={onSkip}>나중에 하기</button>}
      </div>
    </form>
  );
}

const ago = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return '방금';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
};
export function statusText(status: CloudStatus, dirty: boolean, syncedAt: number) {
  if (status === 'saving') return '클라우드에 저장하는 중…';
  if (status === 'error') return '연결 실패 · 곧 다시 시도한다';
  if (status === 'conflict') return '다른 기기의 항해와 엇갈렸다';
  if (dirty) return '아직 올리지 않은 진행이 있다';
  return syncedAt ? `${ago(syncedAt)} 클라우드에 저장됨` : '클라우드 연결됨';
}

/** Menu card: who you are in the cloud and a save button. */
export function CloudCard() {
  const { profile, status } = useCloud();
  const [, tick] = useState(0);
  if (!cloudOn) return null;
  if (!profile) {
    return (
      <section class="cloud-card">
        <div class="h-sec">클라우드 저장</div>
        <p class="small serif">선장 이름을 정하면 진행이 클라우드에 저장되어, 기기를 바꾸거나 브라우저 기록이 지워져도 이어서 할 수 있다.</p>
        <div class="captain-inline"><CaptainForm onDone={() => tick((v) => v + 1)} /></div>
      </section>
    );
  }
  return (
    <section class="cloud-card">
      <div class="h-sec">클라우드 저장</div>
      <div class="kv"><span>선장 이름</span><b class="serif">{profile.name}</b></div>
      <div class={`small ${status === 'error' || status === 'conflict' ? 'loss' : 'muted'}`} style="margin:.2rem 0 .6rem">{statusText(status, profile.dirty, profile.syncedAt)}</div>
      <button class="btn block" disabled={status === 'saving'} onClick={() => { if (G && ui.screen !== 'title') save(); void push(true); }}>
        <Icon name="save" /> 지금 클라우드에 저장
      </button>
      <p class="tiny muted serif" style="margin:.6rem 0 0;line-height:1.6">
        입항할 때, 항해 중에는 1분 남짓마다, 앱을 닫거나 다른 앱으로 넘어갈 때 저절로 올라간다.
        다른 기기에서는 타이틀의 ‘불러오기’에 이 이름을 넣으면 된다. 이름이 곧 열쇠이니 남에게 알려 주지 말자.
      </p>
    </section>
  );
}

/** Two devices moved the same captain on separately: pick the voyage to keep. */
export function ConflictModal({ cloudRaw, rev }: { cloudRaw: string; rev: number }) {
  const local = summarize(readRaw());
  const cloud = summarize(cloudRaw);
  const choose = async (keep: 'local' | 'cloud') => {
    closeModal();
    await resolveConflict(keep, cloudRaw, rev);
    if (keep === 'cloud' && G) {
      // a voyage is under way on this device: switch to the one just brought in
      load();
      setUI({ screen: G.at.port ? 'port' : 'sea', facility: 'harbor', panel: null, paused: true });
    }
    toast(keep === 'cloud' ? '클라우드의 항해로 바꿨다.' : '이 기기의 항해를 클라우드에 올렸다.', 'good');
  };
  const card = (label: string, s: ReturnType<typeof summarize>, keep: 'local' | 'cloud') => (
    <button class="cmp-card" onClick={() => void choose(keep)}>
      <span class="h-sub">{label}</span>
      {s ? <>
        <b class="serif">{s.hero}</b>
        <span class="small num">{s.date}</span>
        <span class="small">{s.where} · <span class="num">{fmt(s.gold)}</span> 두카트</span>
      </> : <span class="small muted">기록 없음</span>}
      <span class="cmp-pick">이 항해 남기기</span>
    </button>
  );
  return (
    <Modal sub="Duae Chartae" title="두 기기의 항해가 엇갈렸습니다" onClose={closeModal}>
      <p class="serif" style="margin:0 0 .8rem">같은 선장 이름으로 두 기기에서 따로 항해했다. 남길 쪽을 고르면 다른 쪽은 사라진다.</p>
      <div class="cmp">
        {card('이 기기', local, 'local')}
        {card('클라우드', cloud, 'cloud')}
      </div>
    </Modal>
  );
}
