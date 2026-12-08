// Keeps the game exactly the size of the screen. iPhone sometimes lays a full-screen fixed layer out at a stale
// height (a dark band under the game until you leave and return): at launch of a home-screen app, after the
// toolbars hide or after a turn. The height is measured here, from every source that may be right, and given
// to #app; it is measured again after turns, toolbar changes, returns to the page and the first touches.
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
function measure() {
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
  const h = height();
  if (!h || h === last) return;
  last = h;
  document.documentElement.style.setProperty('--app-h', `${h}px`);
  app.classList.add('sized');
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
