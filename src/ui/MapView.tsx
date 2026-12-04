import { useEffect, useRef } from 'preact/hooks';
import { MapRenderer } from '../map/render';
import { G, ui } from '../game/store';
import { PORT, PORTS } from '../game/data/ports';
import { DISCOVERY } from '../game/data/discoveries';
import { NATIONS } from '../game/data/world';
import { fog, fogVersion, isCharted } from '../game/systems/fog';
import { seaTick, sightRadius } from '../game/systems/sailing';
import { isHostile } from '../game/systems/npc';
import { storyTarget } from '../game/systems/story';
import { distKm, isLand } from '../map/geo';
import type { Pt } from '../map/path';

export type Hit = { kind: 'port'; id: string } | { kind: 'fleet'; id: number } | { kind: 'self' } | { kind: 'sea'; lon: number; lat: number } | { kind: 'land'; lon: number; lat: number };

/** Shared controller so the HUD can steer the camera without re-rendering the canvas. */
export const mapCtl = {
  r: null as MapRenderer | null,
  follow: true,
  preview: null as { pts: Pt[]; dest: string | null } | null,
  focus(lon: number, lat: number, ppd?: number) {
    if (!this.r) return;
    this.r.cam.x = lon; this.r.cam.y = lat; if (ppd) this.r.cam.ppd = ppd;
    this.r.clampCam();
  },
  zoom(f: number) { if (!this.r) return; this.r.cam.ppd *= f; this.r.clampCam(); },
};

const OCEANS: [string, string, number, number, number][] = [
  ['OCEANUS ATLANTICUS', '대서양', -38, 24, 1], ['OCEANUS AETHIOPICUS', '남대서양', -16, -24, 0.9], ['MARE INDICUM', '인도양', 76, -14, 1],
  ['MARE PACIFICUM', '태평양', -140, -8, 1.1], ['MARE PACIFICUM', '태평양', 168, 14, 1], ['MARE MEDITERRANEUM', '지중해', 17.5, 34.2, 0.55],
  ['MARE GERMANICUM', '북해', 3.2, 56.5, 0.5], ['MARE CHINENSE', '남중국해', 114, 13, 0.6], ['SINUS ARABICUS', '아라비아 해', 63, 15, 0.6],
  ['MARE ANTILLARUM', '카리브 해', -76, 15, 0.6],
];

function hashf(s: string) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 1000; }
export function hintCenter(id: string): [number, number] {
  const d = DISCOVERY[id];
  return [d.lon + (hashf(id) - 0.5) * 3, d.lat + (hashf(id + 'y') - 0.5) * 2.4];
}

export function drawShip(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, right: boolean, sail: string, flag: string, hull = '#2a2017') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(right ? s : -s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // hull
  ctx.beginPath();
  ctx.moveTo(-11, 1); ctx.lineTo(11, 0); ctx.quadraticCurveTo(9, 7, 4, 7.5); ctx.lineTo(-6, 7.5); ctx.quadraticCurveTo(-10, 6, -11, 1); ctx.closePath();
  ctx.fillStyle = hull; ctx.fill();
  ctx.strokeStyle = 'rgba(236,224,195,.55)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(-9, 3.6); ctx.lineTo(9.5, 3); ctx.stroke();
  // masts
  ctx.strokeStyle = hull; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-2, 1); ctx.lineTo(-2, -15); ctx.moveTo(5, 0.5); ctx.lineTo(5, -11); ctx.stroke();
  // sails
  ctx.fillStyle = sail; ctx.strokeStyle = hull; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-7, -13); ctx.quadraticCurveTo(-1, -9, 3, -13); ctx.lineTo(3, -3); ctx.quadraticCurveTo(-2, -1, -7, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1.8, -10); ctx.quadraticCurveTo(6, -7, 9, -10); ctx.lineTo(9, -2.5); ctx.quadraticCurveTo(5.5, -1, 1.8, -2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  // flag
  ctx.fillStyle = flag;
  ctx.beginPath(); ctx.moveTo(-2, -15); ctx.lineTo(-7.5, -16.5); ctx.lineTo(-2, -18); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function spacedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  const w = [...text].reduce((a, c) => a + ctx.measureText(c).width + spacing, -spacing);
  let cx = x - w / 2;
  for (const c of text) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + spacing; }
}

export function MapView({ mode, onTap }: { mode: 'title' | 'sea'; onTap?: (h: Hit) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tapRef = useRef(onTap);
  tapRef.current = onTap;

  useEffect(() => {
    const cv = ref.current!;
    const r = new MapRenderer(cv);
    if (mode === 'sea') { mapCtl.r = r; if (G) { r.cam.x = G.at.lon; r.cam.y = G.at.lat; r.cam.ppd = Math.max(r.cam.ppd, 20); } }
    else { r.cam = { x: -18, y: 34, ppd: Math.max(14, r.h / 30) }; }
    r.clampCam();
    let raf = 0, last = performance.now(), alive = true, t0 = last;
    let vx = 0, vy = 0;
    const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
    let moved = false, pinch0 = 0, ppd0 = 0, lastMove = 0;

    const onResize = () => { r.resize(); r.clampCam(); };
    window.addEventListener('resize', onResize);

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (mode === 'title') {
        r.cam.x += dt * 0.9;
        if (r.cam.x > 180) r.cam.x -= 360;
        r.drawBase(2);
        r.fogVersion = 0;
      } else {
        seaTick(dt);
        if (pointers.size === 0 && (Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01)) {
          r.cam.x -= vx * dt / r.cam.ppd * 60; r.cam.y += vy * dt / r.cam.ppd * 60;
          vx *= Math.pow(0.04, dt); vy *= Math.pow(0.04, dt);
          r.clampCam();
        } else if (mapCtl.follow && G && G.route && !ui.paused && now - lastMove > 1500) {
          let dx = G.at.lon - r.cam.x; dx = ((dx + 540) % 360) - 180;
          r.cam.x += dx * Math.min(1, dt * 2.5); r.cam.y += (G.at.lat - r.cam.y) * Math.min(1, dt * 2.5);
          r.clampCam();
        }
        r.drawBase(3);
        r.fogVersion = fogVersion;
        r.drawFog(fog);
        overlays(r, now - t0);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const down = (e: PointerEvent) => {
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
      vx = vy = 0;
      if (pointers.size === 1) moved = false;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y); ppd0 = r.cam.ppd; moved = true;
      }
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p || mode === 'title') return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      const now = performance.now();
      if (pointers.size === 1) {
        if (!moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 7) moved = true;
        if (moved) {
          r.cam.x -= dx / r.cam.ppd; r.cam.y += dy / r.cam.ppd; r.clampCam();
          const pdt = Math.max(1, now - p.t);
          vx = (dx / pdt) * 16; vy = (dy / pdt) * 16;
          lastMove = now;
        }
      } else if (pointers.size === 2) {
        p.x = e.clientX; p.y = e.clientY;
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const rect = cv.getBoundingClientRect();
        const mx = (a.x + b.x) / 2 - rect.left, my = (a.y + b.y) / 2 - rect.top;
        const [wx, wy] = r.toWorld(mx, my);
        r.cam.ppd = ppd0 * (d / Math.max(10, pinch0));
        r.clampCam();
        const [wx2, wy2] = r.toWorld(mx, my);
        r.cam.x += wx - wx2; r.cam.y += wy - wy2; r.clampCam();
        lastMove = now;
        return;
      }
      p.x = e.clientX; p.y = e.clientY; p.t = now;
    };
    const up = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (!p || mode === 'title') return;
      if (performance.now() - p.t > 90) { vx = 0; vy = 0; }
      if (!moved && pointers.size === 0) {
        const rect = cv.getBoundingClientRect();
        tap(e.clientX - rect.left, e.clientY - rect.top);
      }
    };
    const wheel = (e: WheelEvent) => {
      if (mode === 'title') return;
      e.preventDefault();
      const rect = cv.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const [wx, wy] = r.toWorld(mx, my);
      r.cam.ppd *= Math.exp(-e.deltaY * 0.0015);
      r.clampCam();
      const [wx2, wy2] = r.toWorld(mx, my);
      r.cam.x += wx - wx2; r.cam.y += wy - wy2; r.clampCam();
      lastMove = performance.now();
    };
    const tap = (sx: number, sy: number) => {
      if (!G || !tapRef.current) return;
      let best: Hit | null = null, bd = 26;
      const sr = sightRadius() * 1.7;
      for (const f of G.npc) {
        if (distKm(f.lon, f.lat, G.at.lon, G.at.lat) > sr * 111) continue;
        const [x, y] = r.toScreen(f.lon, f.lat);
        const d = Math.hypot(x - sx, y - sy);
        if (d < bd) { bd = d; best = { kind: 'fleet', id: f.id }; }
      }
      const [px, py] = r.toScreen(G.at.lon, G.at.lat);
      if (Math.hypot(px - sx, py - sy) < 20 && !best) best = { kind: 'self' };
      if (!best) {
        bd = 22;
        for (const id of G.knownPorts) {
          const p = PORT[id];
          const [x, y] = r.toScreen(p.lon, p.lat);
          const d = Math.hypot(x - sx, y - sy);
          if (d < bd) { bd = d; best = { kind: 'port', id }; }
        }
      }
      if (!best) {
        const [lon, lat] = r.toWorld(sx, sy);
        best = isLand(lon, lat) ? { kind: 'land', lon, lat } : { kind: 'sea', lon, lat };
      }
      tapRef.current(best);
    };

    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', wheel, { passive: false });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      if (mapCtl.r === r) mapCtl.r = null;
    };
  }, [mode]);

  return <canvas ref={ref} class="fill" style="width:100%;height:100%;touch-action:none;display:block" />;
}

// ------------------------------------------------------------------
function overlays(r: MapRenderer, t: number) {
  if (!G) return;
  const ctx = r.ctx;
  const ppd = r.cam.ppd;
  ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
  const vis = (x: number, y: number, m = 40) => x > -m && y > -m && x < r.w + m && y < r.h + m;

  // ocean names
  if (ppd < 40) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const [la, ko, lon, lat, s] of OCEANS) {
      const [x, y] = r.toScreen(lon, lat);
      if (!vis(x, y, 200)) continue;
      const size = Math.max(9, Math.min(17, ppd * 0.75 * s));
      ctx.font = `italic ${size}px "IM Fell English", Georgia, serif`;
      ctx.fillStyle = 'rgba(62,74,66,0.62)';
      spacedText(ctx, la, x, y, size * 0.32);
      ctx.font = `${Math.max(9, size * 0.62)}px "Nanum Myeongjo", serif`;
      ctx.fillStyle = 'rgba(62,74,66,0.55)';
      spacedText(ctx, ko, x, y + size * 0.95, size * 0.2);
    }
  }

  // rumour hints
  ctx.setLineDash([4, 4]);
  for (const id of G.hints) {
    const [lon, lat] = hintCenter(id);
    const [x, y] = r.toScreen(lon, lat);
    const rad = Math.max(14, 2.6 * ppd);
    if (!vis(x, y, rad)) continue;
    ctx.strokeStyle = 'rgba(142,44,31,.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(142,44,31,.85)';
    ctx.font = `italic ${Math.max(11, Math.min(18, ppd * 0.6))}px "IM Fell English", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y);
  }
  ctx.setLineDash([]);
  // survey quest areas
  for (const q of G.quests) {
    if (q.kind === 'survey' && q.discovery && !G.found[q.discovery]) {
      const [x, y] = r.toScreen(...hintCenter(q.discovery));
      const rad = Math.max(14, 2.6 * ppd);
      if (!vis(x, y, rad)) continue;
      ctx.strokeStyle = 'rgba(62,106,96,.8)'; ctx.lineWidth = 1.4; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.arc(x, y, rad * 0.8, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  // found discoveries
  for (const id in G.found) {
    const d = DISCOVERY[id];
    if (!d) continue;
    const [x, y] = r.toScreen(d.lon, d.lat);
    if (!vis(x, y)) continue;
    star(ctx, x, y, 5.5, G.found[id].reported ? '#a88438' : '#8e2c1f');
  }

  // ports
  const sizeLbl = ppd >= 14 ? 1 : ppd >= 8 ? 2 : 3;
  const destIds = new Set(G.quests.filter((q) => q.to).map((q) => q.to!));
  for (const p of PORTS) {
    if (!G.knownPorts.includes(p.id)) continue;
    const [x, y] = r.toScreen(p.lon, p.lat);
    if (!vis(x, y)) continue;
    const col = p.nation ? NATIONS[p.nation].color : '#6b5a44';
    ctx.lineWidth = 1.1;
    if (p.kind === 'anchorage') {
      ctx.strokeStyle = '#2a2017'; ctx.fillStyle = '#efe5cc';
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      const rad = p.size === 3 ? 5 : p.size === 2 ? 4 : 3.2;
      ctx.fillStyle = col; ctx.strokeStyle = '#2a2017';
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (p.capital) { ctx.beginPath(); ctx.arc(x, y, rad + 2.6, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (destIds.has(p.id)) {
      ctx.strokeStyle = 'rgba(62,106,96,.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, 10 + Math.sin(t / 300) * 1.5, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.size >= sizeLbl || p.id === G.at.port) {
      ctx.font = `${p.size === 3 ? 700 : 400} ${p.size === 3 ? 12.5 : 11}px "Nanum Myeongjo", serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(239,229,204,.9)';
      ctx.strokeText(p.name, x + 7, y);
      ctx.fillStyle = '#2a2017';
      ctx.fillText(p.name, x + 7, y);
    }
  }

  // trade-route stops: numbered seals beside their ports, the next call filled in
  const ar = G.auto;
  if (ar && ar.stops.length) {
    ctx.font = '700 9.5px "Nanum Myeongjo", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ar.stops.forEach((st, k) => {
      const p = PORT[st.port];
      const [x0, y0] = r.toScreen(p.lon, p.lat);
      const x = x0 - 9, y = y0 - 11;
      if (!vis(x, y)) return;
      const next = ar.on && k === ar.i;
      ctx.lineWidth = 1.2;
      ctx.fillStyle = next ? '#8e2c1f' : '#f3ead3'; ctx.strokeStyle = '#8e2c1f';
      ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = next ? '#f3ead3' : '#8e2c1f';
      ctx.fillText(String(k + 1), x, y + 0.5);
    });
  }

  // the story's current objective: a red seal with a short label
  const st = storyTarget();
  if (st) {
    const [x, y] = r.toScreen(st.lon, st.lat);
    const pulse = 1 + Math.sin(t / 260) * 0.12;
    if (vis(x, y, 60)) {
      ctx.save();
      ctx.translate(x, y - 22);
      ctx.strokeStyle = '#8e2c1f'; ctx.lineWidth = 1.4; ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(0, 22, 13 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#8e2c1f';
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-6.5, 0); ctx.arc(0, -2, 7, Math.PI * 0.86, Math.PI * 0.14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f3ead3'; ctx.font = '700 9px "Nanum Myeongjo", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, -2);
      if (st.fleet == null) { // a fleet already carries its own name under the ship
        ctx.font = '700 11px "Nanum Myeongjo", serif';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(239,229,204,.92)';
        ctx.strokeText(st.label, 0, -16); ctx.fillStyle = '#8e2c1f'; ctx.fillText(st.label, 0, -16);
      }
      ctx.restore();
    } else {
      // off screen: a small arrow at the edge pointing the way
      const cx = r.w / 2, cy = r.h / 2;
      const a = Math.atan2(y - cy, x - cx);
      const ex = cx + Math.cos(a) * (r.w / 2 - 26), ey = cy + Math.sin(a) * (r.h / 2 - 26);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
      ctx.fillStyle = 'rgba(142,44,31,.85)';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-3, 0); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // fleets in sight
  const sr = sightRadius() * 1.7 * 111;
  for (const f of G.npc) {
    if (distKm(f.lon, f.lat, G.at.lon, G.at.lat) > sr && !f.story && !(f.questId && isCharted(f.lon, f.lat))) continue;
    const [x, y] = r.toScreen(f.lon, f.lat);
    if (!vis(x, y)) continue;
    const pirate = f.kind === 'pirate' || f.kind === 'boss';
    const flag = pirate ? '#111' : f.nation ? NATIONS[f.nation].color : '#6b5a44';
    const sail = pirate ? (f.kind === 'boss' ? '#1d1712' : '#3b342c') : '#f1e8d2';
    if (isHostile(f) && f.aware) {
      ctx.strokeStyle = `rgba(142,44,31,${0.5 + Math.sin(t / 180) * 0.3})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y - 4, 16, 0, Math.PI * 2); ctx.stroke();
    }
    if (f.questId || f.story) {
      ctx.strokeStyle = 'rgba(142,44,31,.85)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(x, y - 4, 19, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    drawShip(ctx, x, y + Math.sin(t / 500 + f.id) * 0.8, 0.85, Math.sin((f.heading * Math.PI) / 180) >= 0, sail, flag, pirate ? '#1b1510' : '#3a2d20');
    if (ppd >= 10) {
      ctx.font = '10.5px "Nanum Myeongjo", serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(239,229,204,.85)';
      const label = f.name;
      ctx.strokeText(label, x, y + 17); ctx.fillStyle = pirate ? '#8e2c1f' : '#2a2017'; ctx.fillText(label, x, y + 17);
    }
  }

  // route preview & active route
  const drawRoute = (pts: Pt[], from: number, color: string, dash: number[]) => {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash); ctx.lineCap = 'round';
    ctx.beginPath();
    const [sx, sy] = r.toScreen(G.at.lon, G.at.lat);
    ctx.moveTo(sx, sy);
    let px = sx;
    for (let i = from; i < pts.length; i++) {
      let [x, y] = r.toScreen(pts[i][0], pts[i][1]);
      // keep path continuous across the date line
      const wpx = 360 * ppd;
      while (x - px > wpx / 2) x -= wpx;
      while (px - x > wpx / 2) x += wpx;
      ctx.lineTo(x, y); px = x;
    }
    ctx.stroke(); ctx.setLineDash([]);
    const end = pts[pts.length - 1];
    const [ex, ey] = r.toScreen(end[0], end[1]);
    ctx.strokeStyle = color; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(ex - 5, ey - 5); ctx.lineTo(ex + 5, ey + 5); ctx.moveTo(ex + 5, ey - 5); ctx.lineTo(ex - 5, ey + 5); ctx.stroke();
  };
  if (mapCtl.preview) drawRoute(mapCtl.preview.pts, 1, 'rgba(142,44,31,.9)', [6, 5]);
  else if (G.route) drawRoute(G.route.pts, G.route.i, 'rgba(42,32,23,.75)', [2, 5]);

  // player
  if (!G.at.port) {
    const [x, y] = r.toScreen(G.at.lon, G.at.lat);
    const right = Math.sin((G.at.heading * Math.PI) / 180) >= 0;
    const sailing = !!G.route && !ui.paused;
    if (sailing) {
      ctx.strokeStyle = 'rgba(42,32,23,.25)'; ctx.lineWidth = 1;
      for (let k = 1; k <= 3; k++) {
        ctx.beginPath(); ctx.arc(x + (right ? -1 : 1) * (8 + k * 5), y + 6, 2 + k * 1.3, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(42,32,23,.12)';
    ctx.beginPath(); ctx.ellipse(x, y + 7, 13, 3, 0, 0, Math.PI * 2); ctx.fill();
    drawShip(ctx, x, y + Math.sin(t / 420) * (sailing ? 1.2 : 0.6), 1.15, right, '#f6eedb', NATIONS[G.nation].color, '#2a2017');
  }
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, color: string) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? R * 0.45 : R;
    if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = '#2a2017'; ctx.lineWidth = 0.6; ctx.stroke();
}
