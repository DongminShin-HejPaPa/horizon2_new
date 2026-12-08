// Watches the screen size. On iPhone a home-screen app could show a dark band under the game (as tall as the
// status bar in portrait) after launch or a turn: the game's layer kept a stale clip. The game is no longer a
// fixed layer of its own (theme.css); here its layer is also rebuilt after every size change, and the sizes the
// phone reports are kept for the screen-info box.
const app = document.getElementById('app')!;
const iosApp = (navigator as Navigator & { standalone?: boolean }).standalone === true; // home-screen app on iPhone
let last = 0;
function height() {
  const vv = window.visualViewport;
  let h = Math.max(window.innerHeight, vv ? vv.height : 0, document.documentElement.clientHeight);
  // a home-screen app fills the whole screen: in landscape its height is the screen's short side
  if (iosApp) {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
    h = Math.max(h, window.innerWidth > window.innerHeight ? short : long);
  }
  return Math.round(h);
}
/** For the screen-info box (menu, or five taps on the edition line): every size the phone reports. */
export function viewportInfo() {
  const vv = window.visualViewport;
  const r = (el: Element | null) => { if (!el) return '-'; const b = el.getBoundingClientRect(); return `${Math.round(b.width)}×${Math.round(b.height)} @${Math.round(b.top)}`; };
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const safe = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map((x) => Math.round(parseFloat(x))).join('/');
  probe.remove();
  const bottom = document.elementFromPoint(window.innerWidth / 2, window.innerHeight - 2);
  const deep = document.elementFromPoint(window.innerWidth / 2, height() - 2);
  const name = (el: Element | null) => (el ? (el.id || el.className || el.tagName).toString().slice(0, 30) : 'none');
  return [
    `edition ${__EDITION__.commit} (${__EDITION__.time})`,
    `inner ${window.innerWidth}×${window.innerHeight}  outer ${window.outerWidth}×${window.outerHeight}`,
    `visual ${vv ? `${Math.round(vv.width)}×${Math.round(vv.height)} top ${Math.round(vv.offsetTop)} scale ${vv.scale}` : '-'}`,
    `screen ${screen.width}×${screen.height}  dpr ${devicePixelRatio}  ${screen.orientation?.type ?? ''}`,
    `html ${document.documentElement.clientWidth}×${document.documentElement.clientHeight}  body ${r(document.body)}`,
    `app ${r(app)}  set ${last}  screen-el ${r(document.querySelector('.screen'))}`,
    `safe t/r/b/l ${safe}  standalone ${iosApp}  display ${['fullscreen', 'standalone', 'minimal-ui', 'browser'].find((m) => matchMedia(`(display-mode: ${m})`).matches) ?? '?'}`,
    `bottom edge: ${name(bottom)} | at ${height() - 2}: ${name(deep)}  scroll ${window.scrollX},${window.scrollY}`,
    navigator.userAgent.replace(/.*?\(/, '(').slice(0, 90),
  ].join('\n');
}
/** Measure again now (the "다시 맞추기" button). */
export function refit() { last = 0; settle(); }

function measure() {
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
  const h = height();
  if (!h || h === last) return;
  const first = !last;
  last = h;
  if (first) return;
  // a fresh compositing layer for the game: drops any clip kept from the old size
  app.style.transform = 'translateZ(0)';
  requestAnimationFrame(() => requestAnimationFrame(() => { app.style.transform = ''; }));
  // canvases size themselves on window resize; a toolbar change alone does not always send one
  window.dispatchEvent(new Event('resize'));
}
/** iPhone reports the final size a little late: look again a few times. */
function settle() { measure(); for (const ms of [80, 250, 600, 1200, 2500]) setTimeout(measure, ms); }
settle();
window.addEventListener('resize', measure);
window.addEventListener('orientationchange', settle);
window.addEventListener('pageshow', settle);
window.visualViewport?.addEventListener('resize', settle);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') settle(); });
// a touch is a cheap moment to check again (reading the size costs nothing when it has not changed)
document.addEventListener('touchend', measure, { passive: true, capture: true });
