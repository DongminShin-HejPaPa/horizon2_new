import { useEffect, useRef, useState } from 'preact/hooks';
import { useGame, useUI, setUI } from '../../game/store';
import { setScene, themeForPort } from '../../audio';
import { PORT } from '../../game/data/ports';
import { NATIONS, COURTS } from '../../game/data/world';
import { portArt, roomArt } from '../kit/art';
import { Icon } from '../kit/Icon';
import { TopStats } from '../kit/TopStats';
import { Market } from '../port/Market';
import { Shipyard } from '../port/Shipyard';
import { Tavern } from '../port/Tavern';
import { Guild } from '../port/Guild';
import { Governor } from '../port/Governor';
import { Bank } from '../port/Bank';
import { Shop } from '../port/Shop';
import { Harbor } from '../port/Harbor';
import { shopStock } from '../../game/game';
import { portEco } from '../../game/rules';

export function facilitiesFor(pid: string) {
  const p = PORT[pid];
  const list: { id: string; name: string; icon: string; latin: string }[] = [];
  if (p.kind === 'port') {
    list.push({ id: 'market', name: '시장', icon: 'market', latin: 'Forum' });
    list.push({ id: 'yard', name: '조선소', icon: 'yard', latin: 'Navale' });
    list.push({ id: 'tavern', name: '주점', icon: 'tavern', latin: 'Taberna' });
    if (p.size >= 2) list.push({ id: 'guild', name: '상관', icon: 'guild', latin: 'Collegium' });
    list.push({ id: 'gov', name: p.capital && p.nation ? COURTS[p.nation].palace : '총독부', icon: 'palace', latin: p.capital && p.nation ? COURTS[p.nation].palaceLatin : 'Curia' });
    if (p.size >= 3) list.push({ id: 'bank', name: '은행', icon: 'bank', latin: 'Banco' });
    if (shopStock(pid).length) list.push({ id: 'shop', name: '잡화점', icon: 'shop', latin: 'Taberna Mercium' });
  }
  list.push({ id: 'harbor', name: p.kind === 'anchorage' ? '정박지' : '항구', icon: 'harbor', latin: 'Portus' });
  return list;
}

export function PortScreen() {
  const g = useGame();
  const ui = useUI();
  const pid = g?.at.port;
  useEffect(() => { if (pid) setScene(themeForPort(pid)); }, [pid]);
  // on arrival the port's engraving is shown whole for a moment, with its name; a tap goes straight in.
  // The eye beside the facility name shows it again.
  const [view, setView] = useState<'arrive' | 'peek' | null>(null);
  // (held back while a story scene or report is open, so the arrival is not spent unseen beneath it)
  const owed = useRef<string | null>(null);
  useEffect(() => { owed.current = pid && portArt(pid) ? pid : null; setView(null); }, [pid]);
  const blocked = !!ui.modal;
  useEffect(() => {
    if (blocked || !owed.current || owed.current !== pid) return;
    owed.current = null;
    setView('arrive');
    const t = setTimeout(() => setView((v) => (v === 'arrive' ? null : v)), 1600);
    return () => { clearTimeout(t); setView((v) => (v === 'arrive' ? null : v)); };
  }, [pid, blocked]);
  if (!g || !g.at.port) return null;
  const p = PORT[g.at.port];
  const fac = facilitiesFor(p.id);
  const cur = fac.find((f) => f.id === ui.facility) ?? fac[0];
  return (
    <div class="screen paper port">
      <header class="port-head">
        <div class="port-title">
          <div class="port-name serif">{p.name}</div>
          <div class="fell muted port-latin">{p.latin}</div>
        </div>
        <div class="port-meta">
          {p.nation
            ? <span class="chip" style={`color:${NATIONS[p.nation].color}`}><i class="dot" style={`background:${NATIONS[p.nation].color}`} />{NATIONS[p.nation].short}</span>
            : <span class="chip">{p.culture}</span>}
          {p.kind === 'port' && <span class="chip">경제 {portEco(p.id).toFixed(1)}</span>}
        </div>
        <TopStats />
      </header>
      <div class="port-body">
        <nav class="port-rail scroll">
          {fac.map((f) => (
            <button key={f.id} class={`rail-btn ${cur.id === f.id ? 'on' : ''}`} onClick={() => setUI({ facility: f.id })}>
              <Icon name={f.icon} size="1.35rem" />
              <span class="serif">{f.name}</span>
            </button>
          ))}
        </nav>
        <main class="port-main">
          <PortArt pid={p.id} facility={cur.id} />
          <div class="port-pane-head">
            <span class="h-title" style="font-size:1.1rem">{cur.name}</span>
            <span class="fell muted">{cur.latin}</span>
            {cur.id === 'harbor' && <span class="port-desc serif muted">{p.desc}</span>}
            {portArt(p.id) && <button class="icon-btn port-eye" aria-label="항구 풍경 보기" onClick={() => setView('peek')}><Icon name="eye" size="1.15rem" /></button>}
          </div>
          <div class="port-pane">
            {cur.id === 'market' && <Market pid={p.id} />}
            {cur.id === 'yard' && <Shipyard pid={p.id} />}
            {cur.id === 'tavern' && <Tavern pid={p.id} />}
            {cur.id === 'guild' && <Guild pid={p.id} />}
            {cur.id === 'gov' && <Governor pid={p.id} />}
            {cur.id === 'bank' && <Bank pid={p.id} />}
            {cur.id === 'shop' && <Shop pid={p.id} />}
            {cur.id === 'harbor' && <Harbor pid={p.id} />}
          </div>
        </main>
      </div>
      {view && (
        <div class={`port-view${view === 'peek' ? ' peek' : ''}`} onClick={() => setView(null)}>
          <div class="port-view-art" style={`background-image:url(${portArt(p.id)})`} />
          <div class="port-view-name">
            <span class="fell">{p.latin}</span>
            <b class="serif">{p.name}</b>
            <span class="port-view-meta">{p.nation ? NATIONS[p.nation].name : `${p.culture} · 독립 항구`}</span>
          </div>
          {view === 'peek' && <div class="port-view-hint">화면을 누르면 돌아갑니다</div>}
        </div>
      )}
    </div>
  );
}

/** Which of the four worlds a port's buildings belong to, for the engraved rooms behind each facility. */
export function zoneOf(pid: string): 'eu' | 'isl' | 'asia' | 'nw' {
  const p = PORT[pid];
  if (p.region >= 11) return 'nw';
  if (p.region >= 7) return 'asia';
  if (p.nation === 'OTT' || (p.region >= 5 && p.region <= 6) || ['북아프리카', '이집트', '레반트', '사헬'].includes(p.culture)) return 'isl';
  return 'eu';
}

/** An engraving pressed into the parchment: the port's own view at the quay, the room's (or, failing that, a faint
 *  view of the port) behind the other facilities. Ink only, so the paper shows through; it fades where the text sits. */
function PortArt({ pid, facility }: { pid: string; facility: string }) {
  const room = facility === 'harbor' ? undefined : roomArt(`${zoneOf(pid)}-${facility}`);
  const url = room ?? portArt(pid);
  if (!url) return null;
  const strong = facility === 'harbor' || !!room;
  return <div class={`port-art${strong ? ' strong' : ''}`} key={url} style={`background-image:url(${url})`} aria-hidden="true" />;
}
