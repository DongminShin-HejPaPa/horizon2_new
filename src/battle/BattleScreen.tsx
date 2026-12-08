import { useEffect, useRef, useState } from 'preact/hooks';
import { B, BW, BH, onBattle, bEmit, reach, moveUnit, fire, board, endTurn, autoPlayer, retreat, leaveBattle, inRange, dist, alive, animating, unitAt, checkEnd, wait1, type Unit } from './engine';
import { SHIP, CANNON } from '../game/data/ships';
import { NATIONS } from '../game/data/world';
import { G } from '../game/store';
import { drawShip } from '../ui/MapView';
import { paperNoise } from '../map/render';
import { Icon } from '../ui/kit/Icon';
import { Duel } from './Duel';
import { setScene } from '../audio';
import { sceneArt } from '../ui/kit/art';
import { regionAt } from '../game/rules';

function useBattle() {
  const [, set] = useState(0);
  useEffect(() => onBattle(() => set((v) => v + 1)), []);
  return B;
}

export default function BattleScreen() {
  useEffect(() => setScene('battle'), []);
  const b = useBattle();
  const cv = useRef<HTMLCanvasElement>(null);
  const [target, setTarget] = useState<number | null>(null);
  const geo = useRef({ cell: 40, ox: 0, oy: 0, w: 0, h: 0, dpr: 1 });
  const tref = useRef<number | null>(null);
  tref.current = target;

  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0, alive_ = true;
    let sea: HTMLImageElement | null = null;
    const pat = ctx.createPattern(paperNoise(), 'repeat');
    // the sea the fight is on: the Mediterranean, the open ocean or tropical water (drawn when its picture has loaded)
    const r0 = regionAt(G.at.lon, G.at.lat);
    const seaUrl = sceneArt(r0 === 2 || r0 === 3 ? 'sea-med' : Math.abs(G.at.lat) < 24 ? 'sea-tropic' : 'sea-ocean');
    if (seaUrl) { const im = new Image(); im.decoding = 'async'; im.onload = () => { sea = im; }; im.src = seaUrl; }
    const resize = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      c.width = r.width * dpr; c.height = r.height * dpr;
      const cell = Math.floor(Math.min(r.width / BW, r.height / BH));
      geo.current = { cell, ox: (r.width - cell * BW) / 2, oy: (r.height - cell * BH) / 2, w: r.width, h: r.height, dpr };
    };
    resize();
    window.addEventListener('resize', resize);
    const loop = (t: number) => {
      if (!alive_) return;
      draw(ctx, geo.current, t, pat, tref.current, sea);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive_ = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  if (!b) return null;
  const sel = b.units.find((u) => u.id === b.sel) ?? null;
  const tgt = b.units.find((u) => u.id === target && alive(u)) ?? null;
  const myTurn = b.phase === 'player' && !b.auto;

  const tap = (e: PointerEvent) => {
    if (!B || !myTurn || animating() || B.duel) return;
    const r = cv.current!.getBoundingClientRect();
    const { cell, ox, oy } = geo.current;
    const x = Math.floor((e.clientX - r.left - ox) / cell), y = Math.floor((e.clientY - r.top - oy) / cell);
    if (x < 0 || y < 0 || x >= BW || y >= BH) return;
    const u = unitAt(x, y);
    if (u && u.side === 0) { B.sel = u.id; setTarget(null); onBattleRefresh(); return; }
    if (!sel || !alive(sel)) return;
    if (u && u.side === 1) {
      if (!sel.acted && !inRange(sel, u) && dist(sel, u) > 1 && !sel.moved) {
        // move into range automatically
        const R = CANNON[sel.cannon].range;
        // in range if possible (keeping a little distance), otherwise close in as far as the wind allows
        let best: [number, number][] | null = null, bs = -1e9;
        for (const [k, p] of reach(sel)) {
          const [cx, cy] = k.split(',').map(Number);
          const d = dist({ x: cx, y: cy }, u);
          if (d < 1) continue;
          const s = d <= R ? 1000 - Math.abs(d - Math.max(2, R - 1)) * 3 - p.length : -d * 10 - p.length;
          if (s > bs) { bs = s; best = p; }
        }
        if (best) moveUnit(sel, best);
      }
      setTarget(u.id);
      return;
    }
    if (!u) {
      const p = reach(sel).get(`${x},${y}`);
      if (p) { moveUnit(sel, p); setTarget(null); }
    }
  };
  const onBattleRefresh = () => bEmit();

  const doFire = () => { if (sel && tgt && inRange(sel, tgt) && !sel.acted) { fire(sel, tgt); setTarget(null); afterAct(); } };
  const boardPath = (): [number, number][] | null => {
    if (!sel || !tgt || sel.acted) return null;
    if (dist(sel, tgt) === 1) return [];
    let best: [number, number][] | null = null;
    for (const [k, p] of reach(sel)) {
      const [cx, cy] = k.split(',').map(Number);
      if (dist({ x: cx, y: cy }, tgt) === 1 && (!best || p.length < best.length)) best = p;
    }
    return best;
  };
  const bp = myTurn ? boardPath() : null;
  const doBoard = () => {
    const path = boardPath();
    if (!sel || !tgt || !path) return;
    const go = () => { if (!B || !alive(sel) || !alive(tgt)) return; const r = board(sel, tgt); setTarget(null); if (r === 'done') afterAct(); };
    if (path.length) { moveUnit(sel, path); setTimeout(go, 140 * path.length + 80); } else go();
  };
  const afterAct = () => {
    setTimeout(() => {
      if (!B || checkEnd()) return;
      const next = B.units.find((u) => u.side === 0 && alive(u) && !u.acted);
      if (next) B.sel = next.id;
      onBattleRefresh();
    }, 450);
  };
  const toggleAuto = () => { if (!B) return; B.auto = !B.auto; onBattleRefresh(); if (B.auto && B.phase === 'player') autoPlayer(); };
  const f = G.npc.find((x) => x.id === b.fleetId);

  return (
    <div class="screen battle">
      <div class="bt-field">
        <canvas ref={cv} class="fill" style="width:100%;height:100%;touch-action:none" onPointerUp={tap as unknown as (e: Event) => void} />
        <div class="bt-wind paper-glass">
          <svg viewBox="0 0 30 30" width="26" height="26"><g transform={`rotate(${b.wind.dir} 15 15)`}><path d="M15 25V6M15 4l-4 7h8z" stroke="#8e2c1f" stroke-width="1.8" fill="#8e2c1f" /></g></svg>
          {b.turn === 1 && b.phase === 'player' && <span class="tiny">바람을 따라가면 빠르고, 거슬러 가면 이동력이 두 배로 든다</span>}
        </div>
      </div>
      <aside class="bt-side paper">
        <div class="bt-head">
          <div>
            <div class="h-sub">Proelium · 제<span class="num">{b.turn}</span>턴</div>
            <div class="serif" style="font-weight:800">{b.phase === 'player' ? (b.auto ? '자동 전투 중' : '아군의 차례') : b.phase === 'enemy' ? '적의 차례' : '전투 종료'}</div>
          </div>
          <span class="chip red" style={f?.nation ? `color:${NATIONS[f.nation].color}` : ''}>{b.enemyName}</span>
        </div>
        {b.phase !== 'over' ? (
          <>
            {sel && <UnitCard u={sel} label="선택한 배" />}
            {tgt && <UnitCard u={tgt} label="목표" />}
            <div class="bt-actions">
              <button class="btn sm" disabled={!myTurn || !sel || !tgt || sel.acted || !inRange(sel, tgt)} onClick={doFire}><Icon name="cannon" /> 포격</button>
              <button class="btn sm red" disabled={!bp} onClick={doBoard}><Icon name="sword" /> 접현</button>
              <button class="btn ghost sm" disabled={!myTurn || !sel || sel.acted} onClick={() => { if (sel) { wait1(sel); afterAct(); } }}>대기</button>
            </div>
            <button class="btn block" disabled={!myTurn || animating()} onClick={() => { setTarget(null); endTurn(); }}>턴 종료 <Icon name="next" /></button>
            <div class="flex gap-s">
              <button class={`btn sm f1 ${b.auto ? 'verd' : 'ghost'}`} onClick={toggleAuto}>{b.auto ? '자동 해제' : '자동 전투'}</button>
              <button class="btn ghost sm f1" disabled={!myTurn} onClick={retreat}>퇴각</button>
            </div>
            <div class="bt-log scroll">{b.log.slice(0, 6).map((l, i) => <div key={i} class={i === 0 ? '' : 'muted'}>{l}</div>)}</div>
          </>
        ) : (
          <div class="col gap" style="flex:1">
            <div class="h-title">{b.result?.win ? '승리' : b.result?.fled ? '이탈' : '패배'}</div>
            <div class="bt-log scroll">{b.log.slice(0, 8).map((l, i) => <div key={i}>{l}</div>)}</div>
            <button class="btn red block" onClick={leaveBattle}>전장을 떠난다</button>
          </div>
        )}
      </aside>
      {b.duel && <Duel />}
    </div>
  );
}

function UnitCard({ u, label }: { u: Unit; label: string }) {
  const t = SHIP[u.type];
  return (
    <div class={`bt-unit ${u.side ? 'enemy' : ''}`}>
      <div class="tiny muted">{label}{u.flag ? ' · 기함' : ''}</div>
      <div class="serif" style="font-weight:800">{t.name} {u.name !== t.name ? u.name : ''}</div>
      <div class="meter red" style="margin:.25rem 0"><i style={`width:${(u.hp / u.maxHp) * 100}%`} /></div>
      <div class="tiny num">내구 {Math.round(u.hp)}/{u.maxHp} · 선원 {u.crew} · {CANNON[u.cannon].name} {u.guns}문(사거리 {CANNON[u.cannon].range})</div>
      {u.side === 0 && <div class="tiny muted">{u.acted ? '행동 완료' : u.moved ? '이동 완료 · 공격 가능' : `이동력 ${u.mp}`}</div>}
    </div>
  );
}

// ------------------------------------------------------------------
function draw(ctx: CanvasRenderingContext2D, g: { cell: number; ox: number; oy: number; w: number; h: number; dpr: number }, t: number, pat: CanvasPattern | null, target: number | null, sea: HTMLImageElement | null) {
  if (!B) return;
  const { cell, ox, oy, w, h, dpr } = g;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#c3cab3';
  ctx.fillRect(0, 0, w, h);
  if (sea) {
    // cover the field, drifting very slowly so the water seems to move; a pale wash keeps the ships readable
    const k = Math.max(w / sea.width, h / sea.height) * 1.06;
    const dx = (w - sea.width * k) / 2 + Math.sin(t / 9000) * w * 0.012, dy = (h - sea.height * k) / 2 + Math.cos(t / 11000) * h * 0.012;
    ctx.drawImage(sea, dx, dy, sea.width * k, sea.height * k);
    ctx.fillStyle = 'rgba(214,220,200,.28)'; ctx.fillRect(0, 0, w, h);
  }
  // swell lines
  ctx.strokeStyle = 'rgba(52,70,60,.16)'; ctx.lineWidth = 1;
  for (let y = 10; y < h; y += 18) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y + Math.sin(x / 40 + t / 1400 + y) * 2.5);
    ctx.stroke();
  }
  if (pat) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .5; ctx.fillStyle = pat; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  // grid
  ctx.strokeStyle = 'rgba(42,32,23,.16)';
  for (let x = 0; x <= BW; x++) { ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + BH * cell); ctx.stroke(); }
  for (let y = 0; y <= BH; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + BW * cell, oy + y * cell); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(42,32,23,.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(ox, oy, BW * cell, BH * cell);

  const sel = B.units.find((u) => u.id === B!.sel);
  const busy = animating();
  if (sel && alive(sel) && B.phase === 'player' && !B.auto && !busy) {
    for (const k of reach(sel).keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(62,106,96,.2)';
      ctx.fillRect(ox + x * cell + 2, oy + y * cell + 2, cell - 4, cell - 4);
    }
    if (!sel.acted) {
      for (const u of B.units) {
        if (u.side !== 1 || !alive(u)) continue;
        const cx = ox + (u.x + 0.5) * cell, cy = oy + (u.y + 0.5) * cell;
        if (inRange(sel, u)) { ctx.strokeStyle = 'rgba(142,44,31,.85)'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(cx, cy, cell * 0.46, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      }
    }
    const sx = ox + (sel.x + 0.5) * cell, sy = oy + (sel.y + 0.5) * cell;
    ctx.strokeStyle = '#2a2017'; ctx.lineWidth = 2;
    ctx.strokeRect(sx - cell / 2 + 2, sy - cell / 2 + 2, cell - 4, cell - 4);
  }
  const tg = B.units.find((u) => u.id === target);
  if (tg && alive(tg)) {
    const cx = ox + (tg.x + 0.5) * cell, cy = oy + (tg.y + 0.5) * cell;
    ctx.strokeStyle = '#8e2c1f'; ctx.lineWidth = 2.2;
    const r = cell * 0.42;
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx - r * 0.5, cy); ctx.moveTo(cx + r, cy); ctx.lineTo(cx + r * 0.5, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy - r * 0.5); ctx.moveTo(cx, cy + r); ctx.lineTo(cx, cy + r * 0.5); ctx.stroke();
  }

  const now = performance.now();
  const posOf = (u: Unit): [number, number] => {
    const mv = B!.anims.find((a) => a.kind === 'move' && a.a === u.id && now < a.t0 + a.dur);
    if (mv && mv.path) {
      const k = Math.max(0, Math.min(0.9999, (now - mv.t0) / mv.dur)) * (mv.path.length - 1);
      const i = Math.floor(k), f = k - i;
      const [x1, y1] = mv.path[i], [x2, y2] = mv.path[i + 1];
      return [ox + (x1 + (x2 - x1) * f + 0.5) * cell, oy + (y1 + (y2 - y1) * f + 0.5) * cell];
    }
    return [ox + (u.x + 0.5) * cell, oy + (u.y + 0.5) * cell];
  };

  for (const u of B.units) {
    const sink = B.anims.find((a) => a.kind === 'sink' && a.a === u.id && now >= a.t0 && now < a.t0 + a.dur);
    if (u.gone && !sink) continue;
    const [x, y] = posOf(u);
    ctx.save();
    if (sink) { const k = (now - sink.t0) / sink.dur; ctx.globalAlpha = 1 - k; ctx.translate(0, k * cell * 0.3); }
    const pirate = u.side === 1 && (B.enemyKind === 'pirate' || B.enemyKind === 'boss');
    const nat = u.side === 0 ? NATIONS[G.nation].color : pirate ? '#111' : '#6b5a44';
    const s = Math.min(1.9, cell / 34) * (SHIP[u.type].hp > 180 ? 1.12 : SHIP[u.type].hp < 70 ? 0.85 : 1);
    drawShip(ctx, x, y + 4 + Math.sin(t / 500 + u.id) * 1.2, s, u.side === 0, pirate ? '#3b342c' : '#f4ecd8', nat, u.side === 0 ? '#2a2017' : '#3b2a1c');
    ctx.restore();
    if (sink) continue;
    // hp bar
    const bw = cell * 0.7;
    ctx.fillStyle = 'rgba(42,32,23,.25)'; ctx.fillRect(x - bw / 2, y + cell * 0.32, bw, 3.5);
    ctx.fillStyle = u.side === 0 ? '#3e6a60' : '#8e2c1f'; ctx.fillRect(x - bw / 2, y + cell * 0.32, bw * (u.hp / u.maxHp), 3.5);
    ctx.font = `600 ${Math.max(9, cell * 0.2)}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillStyle = '#2a2017';
    ctx.fillText(`${u.crew}`, x, y - cell * 0.36);
    if (u.flag) { ctx.fillStyle = u.side === 0 ? '#a88438' : '#8e2c1f'; ctx.beginPath(); ctx.arc(x - bw / 2 - 4, y + cell * 0.34, 3, 0, Math.PI * 2); ctx.fill(); }
    if (u.side === 0 && u.acted && B.phase === 'player') { ctx.fillStyle = 'rgba(42,32,23,.3)'; ctx.fillText('완료', x, y + cell * 0.48); }
  }

  for (const a of B.anims) {
    if (now < a.t0 || now > a.t0 + a.dur) continue;
    const k = (now - a.t0) / a.dur;
    const ua = B.units.find((u) => u.id === a.a)!;
    const [ax, ay] = posOf(ua);
    if (a.kind === 'shot' && a.b) {
      const ub = B.units.find((u) => u.id === a.b)!;
      const [bx, by] = posOf(ub);
      for (let i = 0; i < 3; i++) {
        const kk = Math.max(0, Math.min(1, k * 1.4 - i * 0.12));
        if (kk <= 0 || kk >= 1) continue;
        const px = ax + (bx - ax) * kk, py = ay + (by - ay) * kk - Math.sin(kk * Math.PI) * cell * 0.5;
        ctx.fillStyle = '#1c150f'; ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = `rgba(240,235,220,${0.8 - k * 0.8})`;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(ax + (i - 1.5) * 6, ay - 6 - k * 10, 5 + k * 8, 0, Math.PI * 2); ctx.fill(); }
      if (k > 0.65) { ctx.fillStyle = `rgba(142,44,31,${(1 - k) * 2})`; ctx.beginPath(); ctx.arc(bx, by, cell * 0.3 * (k - 0.5) * 2, 0, Math.PI * 2); ctx.fill(); }
    } else if (a.kind === 'board' && a.b) {
      const ub = B.units.find((u) => u.id === a.b)!;
      const [bx, by] = posOf(ub);
      ctx.strokeStyle = `rgba(42,32,23,${1 - k})`; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(ax, ay - 8 + i * 4); ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 20, bx, by - 8 + i * 4); ctx.stroke(); }
    } else if (a.kind === 'float') {
      ctx.font = `800 ${Math.max(12, cell * 0.3)}px "Nanum Myeongjo", serif`; ctx.textAlign = 'center';
      ctx.fillStyle = a.color ?? '#2a2017'; ctx.globalAlpha = 1 - k;
      ctx.fillText(a.text ?? '', ax, ay - cell * 0.4 - k * 18);
      ctx.globalAlpha = 1;
    }
  }
}
