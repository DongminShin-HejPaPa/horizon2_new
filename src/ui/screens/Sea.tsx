import { useEffect, useState } from 'preact/hooks';
import { useGame, useUI, setUI, toast, openModal, G } from '../../game/store';
import { PORT } from '../../game/data/ports';
import { REGIONS } from '../../game/data/world';
import { MapView, mapCtl, type Hit } from '../MapView';
import { TopStats } from '../kit/TopStats';
import { Icon } from '../kit/Icon';
import { estimateDays, nearbyDiscovery, planRoute, search, setRoute, stopRoute } from '../../game/systems/sailing';
import { windAt, windName, windStrName } from '../../game/systems/wind';
import { enterPort } from '../../game/game';
import { canEnter, crewMax, fmt, regionAt, supplyDays } from '../../game/rules';
import { holdAuto, stopAuto } from '../../game/systems/traderoute';
import { distKm, isIce } from '../../map/geo';
import type { Pt } from '../../map/path';
import { jo } from '../../game/josa';
import { chapterGoal } from '../../game/systems/story';
import { setScene } from '../../audio';

interface Preview { pts: Pt[]; dest: string | null; days: number; label: string }

export function SeaScreen() {
  const g = useGame();
  const ui = useUI();
  const [pv, setPv] = useState<Preview | null>(null);
  useEffect(() => { mapCtl.preview = pv ? { pts: pv.pts, dest: pv.dest } : null; }, [pv]);
  useEffect(() => () => { mapCtl.preview = null; }, []);
  useEffect(() => setScene('sea'), []);
  // A standing trade route sails on by itself once events are dealt with, unless the captain holds it.
  useEffect(() => {
    const a = G?.auto;
    if (!a?.on || a.hold || !G.route || pv || ui.modal || ui.panel || ui.screen !== 'sea' || !ui.paused) return;
    if (G.fleet[0].hp < G.fleet[0].maxHp * 0.3) { stopAuto('기함이 크게 상해 자동 운항을 멈췄다. 가까운 항구에서 수리하자.'); return; }
    const t = setTimeout(() => { if (G.auto?.on && !G.auto.hold && !ui.modal && !ui.panel) setUI({ paused: false }); }, 350);
    return () => clearTimeout(t);
  }, [ui.modal, ui.paused, ui.panel, pv, g?.auto?.on, g?.auto?.hold]);
  if (!g || g.at.port) return null;

  const nearPort = g.knownPorts.map((id) => ({ id, km: distKm(g.at.lon, g.at.lat, PORT[id].lon, PORT[id].lat) }))
    .filter((x) => x.km < 75).sort((a, b) => a.km - b.km)[0];
  const disc = nearbyDiscovery();
  const sailing = !!g.route && !ui.paused;
  const w = windAt(g.at.lon, g.at.lat, g.day);
  const region = REGIONS[regionAt(g.at.lon, g.at.lat)];
  const sd = supplyDays();
  const goal = chapterGoal();

  const enter = (id: string) => {
    if (!canEnter(id)) { toast(`${jo(PORT[id].name, '은')} 우리 배의 입항을 거부한다.`, 'bad'); return; }
    stopAuto();
    stopRoute();
    setPv(null);
    enterPort(id);
    setUI({ screen: 'port', facility: PORT[id].kind === 'anchorage' ? 'harbor' : 'market' });
  };

  const onTap = (h: Hit) => {
    if (ui.modal) return;
    if (h.kind === 'fleet') { setUI({ paused: true }); openModal('fleet', { id: h.id }); return; }
    if (h.kind === 'self') { setUI({ panel: 'fleet', paused: true }); return; }
    if (h.kind === 'land') { toast(isIce(h.lon, h.lat) ? '얼어붙은 바다다. 어떤 배도 이 얼음을 뚫지 못한다.' : '육지다. 바다나 항구를 눌러 항로를 정하자.'); return; }
    if (h.kind === 'port' && distKm(G.at.lon, G.at.lat, PORT[h.id].lon, PORT[h.id].lat) < 75) { enter(h.id); return; }
    const [lon, lat] = h.kind === 'port' ? [PORT[h.id].lon, PORT[h.id].lat] : [h.lon, h.lat];
    const r = planRoute(lon, lat, h.kind === 'port' ? h.id : null);
    if (!r) { toast('그곳으로 가는 바닷길을 찾지 못했다.', 'bad'); return; }
    setUI({ paused: true });
    setPv({ pts: r.pts, dest: h.kind === 'port' ? h.id : null, days: estimateDays(r.pts), label: h.kind === 'port' ? PORT[h.id].name : '지정 해역' });
  };

  const go = () => {
    if (!pv) return;
    if (G.auto?.on) { stopAuto(); toast('직접 항로를 정해 교역 항로 자동 운항을 해제했다.'); }
    setRoute(pv.pts, pv.dest);
    mapCtl.follow = true;
    setPv(null);
  };

  const remain = g.route ? estimateDays([[g.at.lon, g.at.lat], ...g.route.pts.slice(g.route.i)]) : 0;

  return (
    <div class="screen sea">
      <MapView mode="sea" onTap={onTap} />
      <div class="hud hud-tl paper-glass">
        <div class="wind" title="바람">
          <svg viewBox="0 0 40 40" width="38" height="38">
            <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="1" />
            <text x="20" y="8.5" text-anchor="middle" font-size="6" fill="currentColor" font-family="IM Fell English SC, serif">N</text>
            <g transform={`rotate(${w.dir} 20 20)`}>
              <path d="M20 31V11M20 9l-4 7h8z" stroke="#8e2c1f" stroke-width={1 + w.str * 1.6} fill="#8e2c1f" stroke-linejoin="round" />
            </g>
          </svg>
          <div>
            <div class="serif" style="font-weight:800">{windName(w.dir)} · {windStrName(w.str)}</div>
            <div class="tiny muted">{region.name} · <span class="fell">{region.latin}</span></div>
          </div>
        </div>
        <div class="vits">
          <div class="vit" title="식수·식량"><Icon name="water" /><b class={`num ${sd < 8 ? 'loss' : ''}`}>{sd}일</b></div>
          <div class="vit" title="선원"><Icon name="crew" /><b class="num">{g.crew}<span class="muted tiny">/{crewMax()}</span></b></div>
          <div class="vit" title="사기"><Icon name="morale" /><b class={`num ${g.morale < 30 ? 'loss' : ''}`}>{Math.round(g.morale)}</b></div>
          <div class="vit" title="항해 일수"><Icon name="anchor" /><b class="num">{Math.floor(g.daysAtSea)}일째</b></div>
        </div>
        {!g.ended && (
          <button class="hud-goal" onClick={() => setUI({ panel: 'captain', paused: true })}>
            <span class="hud-goal-k">목표</span><span class="hud-goal-t">{goal.text}</span>
          </button>
        )}
      </div>
      <div class="hud hud-tr paper-glass"><TopStats compact /></div>

      <div class="hud hud-r">
        {disc && <button class="rail-round pulse" onClick={() => { setUI({ paused: true }); search(); }}><Icon name="expedition" /><span>탐색</span></button>}
        {nearPort && <button class="rail-round red" onClick={() => enter(nearPort.id)}><Icon name="anchor" /><span>입항</span></button>}
        <button class="rail-round" onClick={() => { mapCtl.follow = true; mapCtl.focus(g.at.lon, g.at.lat); }}><Icon name="locate" /><span>내 배</span></button>
        <button class="rail-round" onClick={() => mapCtl.zoom(0.5)}><Icon name="zoomout" /><span>축소</span></button>
        <button class="rail-round" onClick={() => mapCtl.zoom(2)}><Icon name="zoomin" /><span>확대</span></button>
      </div>

      <div class="hud hud-bc">
        {pv ? (
          <div class="route-card paper frame-ink">
            <div class="grow">
              <div class="serif" style="font-weight:800">{pv.label} <span class="tiny muted">항로</span></div>
              <div class="small num">
                약 <b>{Math.ceil(pv.days)}일</b> · 보급 <b class={sd < pv.days * 1.1 ? 'loss' : 'gain'}>{sd}일분</b>
                {sd < pv.days * 1.1 && <span class="loss"> — 부족할 수 있다</span>}
              </div>
            </div>
            <button class="btn ghost sm" onClick={() => setPv(null)}>취소</button>
            <button class="btn red sm" onClick={go}><Icon name="play" /> 출항</button>
          </div>
        ) : g.route && g.auto?.on ? (
          <div class="route-card paper frame-ink auto">
            <div class="grow">
              <div class="serif" style="font-weight:800">
                <span class="auto-tag">교역 항로</span> {jo(g.route.dest ? PORT[g.route.dest].name : '…', '으로')} <span class="tiny muted num">{g.auto.i + 1}/{g.auto.stops.length}</span>
              </div>
              <div class="small num muted">약 {Math.ceil(remain)}일 · {g.auto.loops + 1}바퀴째 · 누적 <b class={g.auto.profit >= 0 ? 'gain' : 'loss'}>{g.auto.profit >= 0 ? '+' : '−'}{fmt(Math.abs(g.auto.profit))}</b></div>
            </div>
            <div class="seg">
              {[1, 2, 4].map((s) => <button key={s} class={ui.speed === s ? 'on' : ''} onClick={() => setUI({ speed: s })}>{s}×</button>)}
            </div>
            {sailing
              ? <button class="btn ghost sm" onClick={() => holdAuto(true)}><Icon name="pause" /> 정지</button>
              : <button class="btn red sm" onClick={() => holdAuto(false)}><Icon name="play" /> 재개</button>}
            <button class="btn ghost sm" onClick={() => setUI({ panel: 'route', paused: true })} aria-label="교역 항로 설정"><Icon name="route" /></button>
          </div>
        ) : g.route ? (
          <div class="route-card paper frame-ink">
            <div class="grow">
              <div class="serif" style="font-weight:800">{jo(g.route.dest ? PORT[g.route.dest].name : '지정 해역', '으로')}</div>
              <div class="small num muted">남은 거리 약 {Math.ceil(remain)}일</div>
            </div>
            <div class="seg">
              {[1, 2, 4].map((s) => <button key={s} class={ui.speed === s ? 'on' : ''} onClick={() => setUI({ speed: s })}>{s}×</button>)}
            </div>
            {sailing
              ? <button class="btn ghost sm" onClick={() => setUI({ paused: true })}><Icon name="pause" /> 정지</button>
              : <button class="btn red sm" onClick={() => setUI({ paused: false })}><Icon name="play" /> 재개</button>}
            <button class="btn ghost sm" onClick={stopRoute} aria-label="항로 취소"><Icon name="close" /></button>
          </div>
        ) : (
          <div class="hint-chip serif">바다나 항구를 눌러 항로를 정하세요</div>
        )}
      </div>
    </div>
  );
}
